import { expect, test } from "@playwright/test";
import { mockAuthenticatedSession, mockCrmApi, mockSupabaseAuth, workspace } from "./fixtures/crm";

test("redirects protected routes to login without a session", async ({ page }) => {
  await page.goto("http://localhost:3000/dashboard/contacts");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Linyo CRM" })).toBeVisible();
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
