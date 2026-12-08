import { expect, test } from "@playwright/test";
import { mockAuthenticatedSession, mockCrmApi, mockSupabaseAuth, workspace } from "./fixtures/crm";

test("redirects protected routes to login without a session", async ({ page }) => {
  await page.goto("http://localhost:3000/dashboard/contacts");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Linyo CRM" })).toBeVisible();
});

test("shows the public landing page to visitors and redirects authenticated users", async ({
  page,
}) => {
  await page.goto("http://localhost:3000/");

  await expect(
    page.getByRole("heading", {
      name: /seu time vende pelo whatsapp\. organize tudo em um só lugar/i,
    }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/login");

  await mockAuthenticatedSession(page);
  await page.goto("http://localhost:3000/");

  await expect(page).toHaveURL(/\/dashboard$/);
});

test("shows legal documents as review drafts and excludes them from indexing", async ({ page }) => {
  for (const [path, title] of [
    ["/termos", "Termos de Uso"],
    ["/privacidade", "Política de Privacidade"],
  ]) {
    await page.goto(`http://localhost:3000${path}`);
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await expect(page.getByText("RASCUNHO PARA REVISÃO", { exact: true })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex, nofollow",
    );
  }
});

test("signs in with the local Supabase fake and opens the workspace", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockCrmApi(page);
  await page.goto("http://localhost:3000/login");

  await page.getByRole("textbox", { name: "E-mail" }).fill("maria@clinica-exemplo.test");
  await page.getByRole("textbox", { name: "Senha" }).fill("senha-segura");
  await page.getByRole("button", { name: "Entrar" }).click();

  await expect(page).toHaveURL(/\/select-workspace$/);
  await expect(page.getByRole("button", { name: workspace.name })).toBeVisible();
  await page.getByRole("button", { name: workspace.name }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: /Boas-vindas, Maria Souza!/ })).toBeVisible();
});

test("shows invalid login credentials in Portuguese", async ({ page }) => {
  await page.route("https://e2e.supabase.test/auth/v1/token**", (route) =>
    route.fulfill({
      contentType: "application/json",
      status: 400,
      body: JSON.stringify({
        code: 400,
        error_code: "invalid_credentials",
        msg: "Invalid login credentials",
      }),
    }),
  );
  await page.goto("http://localhost:3000/login");

  await page.getByRole("textbox", { name: "E-mail" }).fill("maria@clinica-exemplo.test");
  await page.getByRole("textbox", { name: "Senha" }).fill("senha-incorreta");
  await page.getByRole("button", { name: "Entrar" }).click();

  await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
  await expect(page.getByText("Invalid login credentials")).toHaveCount(0);
});

test("submits registration through the local Supabase fake", async ({ page }) => {
  await mockSupabaseAuth(page);
  await page.goto("http://localhost:3000/signup");

  await page.getByRole("textbox", { name: "E-mail" }).fill("nova@clinica-exemplo.test");
  await page.getByRole("textbox", { name: "Senha" }).fill("senha-segura");
  await page.getByRole("button", { name: "Cadastrar" }).click();

  await expect(
    page.getByText("Cadastro realizado com sucesso! Faça login na tela seguinte."),
  ).toBeVisible();
});

test("requests a password reset through Supabase Auth", async ({ page }) => {
  let recoveryRequest: { email: string; redirect_to: string | null } | undefined;
  await page.route("https://e2e.supabase.test/auth/v1/recover**", async (route) => {
    recoveryRequest = {
      email: route.request().postDataJSON().email,
      redirect_to: new URL(route.request().url()).searchParams.get("redirect_to"),
    };
    await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });
  await page.goto("http://localhost:3000/esqueci-senha");

  await page.getByRole("textbox", { name: "E-mail" }).fill("maria@clinica-exemplo.test");
  await page.getByRole("button", { name: "Enviar link de recuperação" }).click();

  await expect(page.getByText(/se o e-mail estiver cadastrado/i)).toBeVisible();
  expect(recoveryRequest).toEqual({
    email: "maria@clinica-exemplo.test",
    redirect_to: "http://localhost:3000/redefinir-senha",
  });
});

test("updates the password through Supabase Auth", async ({ page }) => {
  await mockAuthenticatedSession(page);
  let updatedPassword: string | undefined;
  await page.route("https://e2e.supabase.test/auth/v1/user", async (route) => {
    updatedPassword = route.request().postDataJSON()?.password;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ id: "user-e2e", email: "maria@clinica-exemplo.test" }),
    });
  });
  await page.goto("http://localhost:3000/redefinir-senha");

  await page.getByRole("textbox", { name: "Nova senha", exact: true }).fill("senha-nova-segura");
  await page.getByRole("textbox", { name: "Confirme a nova senha" }).fill("senha-nova-segura");
  await page.getByRole("button", { name: "Salvar nova senha" }).click();

  await expect(
    page.getByText("Senha atualizada. Você já pode entrar com a nova senha."),
  ).toBeVisible();
  expect(updatedPassword).toBe("senha-nova-segura");
});

test("rejects a password confirmation that does not match", async ({ page }) => {
  await page.goto("http://localhost:3000/redefinir-senha");

  await page.getByRole("textbox", { name: "Nova senha", exact: true }).fill("senha-nova-segura");
  await page.getByRole("textbox", { name: "Confirme a nova senha" }).fill("senha-diferente");
  await page.getByRole("button", { name: "Salvar nova senha" }).click();

  await expect(page.getByText("As senhas não coincidem.", { exact: true })).toBeVisible();
});
