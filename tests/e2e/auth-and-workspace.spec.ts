import { expect, test } from "@playwright/test";
import { mockAuthenticatedSession, mockCrmApi, mockSupabaseAuth, workspace } from "./fixtures/crm";

test("redirects protected routes to login without a session", async ({ page }) => {
  await page.goto("http://localhost:3000/dashboard/contacts");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "linyo" })).toBeVisible();
});

test("shows the public landing page to visitors and redirects authenticated users", async ({
  page,
}) => {
  await page.goto("http://localhost:3000/");

  await expect(
    page.getByRole("heading", {
      name: /seu atendimento acontece no whatsapp\. seu time precisa de contexto/i,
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

test("admin can use the onboarding and skip optional setup steps", async ({ page }) => {
  await mockAuthenticatedSession(page);
  const workspaceHeaders: string[] = [];
  page.on("request", (request) => {
    const { origin, pathname } = new URL(request.url());
    // /auth/me and /workspaces run before a workspace is chosen.
    if (origin === "http://localhost:4000" && !["/auth/me", "/workspaces"].includes(pathname)) {
      workspaceHeaders.push(
        request.headers()["x-workspace-id"] || `${request.method()} ${pathname}`,
      );
    }
  });
  await mockCrmApi(page, {
    "/v1/contacts": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ items: [], total: 0 }),
      }),
    "/v1/pipelines/default/board": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ pipeline: { id: "pipeline-e2e", name: "Comercial" }, stages: [] }),
      }),
  });
  await page.goto("http://localhost:3000/dashboard");
  await expect(page.getByRole("heading", { name: /vamos deixar o linyo pronto/i })).toBeVisible();
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("heading", { name: "Conecte o WhatsApp da empresa" })).toBeVisible();
  await page.getByRole("button", { name: "Pular por agora" }).click();
  await expect(page.getByRole("heading", { name: "Seu funil já está montado" })).toBeVisible();
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(
    page.getByRole("heading", { name: "Convide quem vai atender seus clientes" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Pular por agora" }).click();
  await expect(page.getByRole("heading", { name: "Tudo pronto para começar" })).toBeVisible();
  await page.getByRole("button", { name: "Ir para o painel" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(workspaceHeaders.length).toBeGreaterThan(0);
  expect(workspaceHeaders.filter((workspaceId) => workspaceId !== workspace.id)).toEqual([]);
});

test("new admin creates a workspace, invites the team, and adds the first lead", async ({
  page,
}) => {
  const newWorkspace = {
    ...workspace,
    id: "workspace-first-run",
    name: "Oficina Exemplo",
    slug: "oficina-exemplo",
  };
  let inviteCreated = false;
  await mockAuthenticatedSession(page, {
    "/workspaces": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(route.request().method() === "POST" ? newWorkspace : []),
      }),
    "/workspaces/members": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ members: [], invites: inviteCreated ? [{ id: "invite-e2e" }] : [] }),
      }),
    "/workspaces/members/invites": async (route) => {
      expect(route.request().postDataJSON()).toMatchObject({
        email: "equipe@oficina-exemplo.test",
        role: "SELLER",
      });
      inviteCreated = true;
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ token: "invite-token-e2e" }),
      });
    },
    "/v1/contacts": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ items: [], total: 0 }),
      }),
    "/v1/pipelines/default/board": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          pipeline: { id: "pipeline-e2e", name: "Comercial" },
          stages: [],
        }),
      }),
    "/v1/whatsapp/accounts": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          route.request().method() === "POST"
            ? { id: "whatsapp-account-e2e", status: "CONNECTING" }
            : { items: [] },
        ),
      }),
    "/v1/whatsapp/accounts/whatsapp-account-e2e/qr-code": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          qrCode:
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jq1sAAAAASUVORK5CYII=",
        }),
      }),
    "/v1/leads/manual": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          contact: { id: "contact-first-run", name: "João Silva", phoneE164: "+5582999999999" },
          leadEvent: {
            id: "lead-event-first-run",
            sourcePlatform: "WHATSAPP",
            sourceChannel: "WHATSAPP",
          },
          deal: { id: "deal-first-run", status: "OPEN" },
          touchpoint: { id: "touchpoint-first-run", touchpointType: "MANUAL" },
          action: "created",
        }),
      }),
  });

  await page.goto("http://localhost:3000/select-workspace");
  await page.getByRole("textbox", { name: "Nome da Empresa / Equipe" }).fill("Oficina Exemplo");
  await page.getByRole("button", { name: "Criar e Acessar" }).click();
  await expect(page).toHaveURL(/\/dashboard\/onboarding$/);

  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("heading", { name: "Conecte o WhatsApp da empresa" })).toBeVisible();
  await page.getByRole("button", { name: "Conectar Agora" }).click();
  await expect(page.getByRole("img", { name: "QR Code WhatsApp" })).toBeVisible();
  await page.getByRole("button", { name: "Pular por agora" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("textbox", { name: "E-mail da pessoa" }).fill("equipe@oficina-exemplo.test");
  await page.getByRole("button", { name: "Criar convite" }).click();
  await expect(page.getByText(/Convite criado/)).toBeVisible();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Ir para o painel" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(inviteCreated).toBe(true);

  await page.getByRole("button", { name: "Novo Lead" }).click();
  await page.getByRole("textbox", { name: "Nome *" }).fill("João Silva");
  await page.getByRole("textbox", { name: "Telefone *" }).fill("82999999999");
  await page.getByRole("combobox", { name: "Origem comercial *" }).selectOption("WHATSAPP");
  await page.getByRole("combobox", { name: "Canal comercial *" }).selectOption("WHATSAPP");
  await page.getByRole("button", { name: "Criar lead" }).click();
  await expect(page.getByText("Lead criado com sucesso!")).toBeVisible();
});

test("admin of a workspace with contacts stays on the dashboard", async ({ page }) => {
  await mockAuthenticatedSession(page);
  await page.goto("http://localhost:3000/dashboard");
  await expect(page.getByText("Contatos cadastrados no seu CRM.")).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("non-admin cannot access workspace onboarding", async ({ page }) => {
  await mockAuthenticatedSession(page);
  await mockCrmApi(page, {
    "/workspaces": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify([{ ...workspace, role: "SELLER" }]),
      }),
  });
  await page.goto("http://localhost:3000/dashboard/onboarding");
  await expect(
    page.getByRole("heading", { name: "Configuração disponível para administradores" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Criar convite" })).toHaveCount(0);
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
