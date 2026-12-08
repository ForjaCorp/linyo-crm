import { expect, test } from "@playwright/test";
import { mockAuthenticatedSession } from "./fixtures/crm";

test("creates a manual lead in the active workspace", async ({ page }) => {
  await mockAuthenticatedSession(page, {
    "/v1/leads/manual": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          contact: { id: "contact-e2e", name: "João Silva", phoneE164: "+5582999999999" },
          leadEvent: {
            id: "lead-event-e2e",
            sourcePlatform: "META_ADS",
            sourceChannel: "PAID_SOCIAL",
          },
          deal: { id: "deal-e2e", status: "OPEN" },
          touchpoint: { id: "touchpoint-e2e", touchpointType: "MANUAL" },
          action: "created",
        }),
      }),
  });
  await page.goto("http://localhost:3000/dashboard/leads/new");

  await page.getByRole("textbox", { name: "Nome *" }).fill("João Silva");
  await page.getByRole("textbox", { name: "Telefone *" }).fill("82999999999");
  await page.getByRole("combobox", { name: "Origem comercial *" }).selectOption("META_ADS");
  await page.getByRole("combobox", { name: "Canal comercial *" }).selectOption("PAID_SOCIAL");
  await page.getByRole("button", { name: "Criar lead" }).click();

  await expect(page.getByText("Lead criado com sucesso!")).toBeVisible();
  await expect(page.getByRole("link", { name: "Abrir contato criado" })).toHaveAttribute(
    "href",
    "/dashboard/contacts/contact-e2e",
  );
});

test("shows the API validation error when manual lead creation fails", async ({ page }) => {
  await mockAuthenticatedSession(page, {
    "/v1/leads/manual": async (route) =>
      route.fulfill({
        contentType: "application/json",
        status: 400,
        body: JSON.stringify({ message: "Telefone inválido" }),
      }),
  });
  await page.goto("http://localhost:3000/dashboard/leads/new");

  await page.getByRole("textbox", { name: "Nome *" }).fill("João Silva");
  await page.getByRole("textbox", { name: "Telefone *" }).fill("82999999999");
  await page.getByRole("combobox", { name: "Origem comercial *" }).selectOption("META_ADS");
  await page.getByRole("combobox", { name: "Canal comercial *" }).selectOption("PAID_SOCIAL");
  await page.getByRole("button", { name: "Criar lead" }).click();

  await expect(page.getByText("Telefone inválido")).toBeVisible();
});

test("moves a deal to the lost stage with a reason", async ({ page }) => {
  let movedToLost = false;
  await mockAuthenticatedSession(page, {
    "/v1/pipelines/default/board": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          pipeline: { id: "pipeline-e2e", name: "Comercial" },
          stages: [
            {
              id: "stage-open",
              name: "Novo",
              stageType: "OPEN",
              deals: movedToLost
                ? []
                : [
                    {
                      id: "deal-e2e",
                      status: "OPEN",
                      pipelineStageId: "stage-open",
                      title: "Proposta Clínica",
                      value: 1000,
                      currency: "BRL",
                      sourcePlatform: "META_ADS",
                      sourceChannel: "PAID_SOCIAL",
                      contact: {
                        id: "contact-e2e",
                        name: "João Silva",
                        phoneE164: "+5582999999999",
                        email: null,
                      },
                    },
                  ],
            },
            { id: "stage-lost", name: "Perdido", stageType: "LOST", deals: [] },
          ],
        }),
      }),
    "/v1/lost-reasons": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify([{ id: "price", name: "Preço" }]),
      }),
    "/v1/deals/deal-e2e/stage": async (route) => {
      movedToLost = true;
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ id: "deal-e2e" }),
      });
    },
  });
  await page.goto("http://localhost:3000/dashboard/pipeline");

  await expect(page.getByText("Proposta Clínica")).toBeVisible();
  await page.getByRole("combobox", { name: "Mover para etapa:" }).selectOption("stage-lost");
  await expect(page.getByRole("heading", { name: "Marcar como Perdido" })).toBeVisible();
  await page.getByRole("combobox", { name: "Motivo da perda *" }).selectOption("price");
  await page.getByRole("button", { name: "Confirmar perda" }).click();

  await expect(page.getByText("Proposta Clínica")).toHaveCount(0);
});

test("moves a deal to the won stage", async ({ page }) => {
  let movedToWon = false;
  const deal = {
    id: "deal-e2e",
    status: "OPEN",
    pipelineStageId: "stage-open",
    title: "Proposta Clínica",
    value: 1000,
    currency: "BRL",
    sourcePlatform: "META_ADS",
    sourceChannel: "PAID_SOCIAL",
    contact: { id: "contact-e2e", name: "João Silva", phoneE164: "+5582999999999", email: null },
  };
  await mockAuthenticatedSession(page, {
    "/v1/pipelines/default/board": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          pipeline: { id: "pipeline-e2e", name: "Comercial" },
          stages: [
            { id: "stage-open", name: "Novo", stageType: "OPEN", deals: movedToWon ? [] : [deal] },
            {
              id: "stage-won",
              name: "Ganho",
              stageType: "WON",
              deals: movedToWon ? [{ ...deal, status: "WON", pipelineStageId: "stage-won" }] : [],
            },
          ],
        }),
      }),
    "/v1/lost-reasons": async (route) =>
      route.fulfill({ contentType: "application/json", body: JSON.stringify([]) }),
    "/v1/deals/deal-e2e/stage": async (route) => {
      expect(JSON.parse(route.request().postData() || "{}")).toMatchObject({
        pipelineStageId: "stage-won",
      });
      movedToWon = true;
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ id: "deal-e2e" }),
      });
    },
  });
  await page.goto("http://localhost:3000/dashboard/pipeline");

  await page.getByRole("combobox", { name: "Mover para etapa:" }).selectOption("stage-won");
  await expect(page.getByText("Proposta Clínica")).toBeVisible();
});

test("restores the board and shows an error when moving a deal fails", async ({ page }) => {
  await mockAuthenticatedSession(page, {
    "/v1/pipelines/default/board": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          pipeline: { id: "pipeline-e2e", name: "Comercial" },
          stages: [
            {
              id: "stage-open",
              name: "Novo",
              stageType: "OPEN",
              deals: [
                {
                  id: "deal-e2e",
                  status: "OPEN",
                  pipelineStageId: "stage-open",
                  title: "Proposta Clínica",
                  value: null,
                  currency: "BRL",
                  sourcePlatform: null,
                  sourceChannel: null,
                  contact: {
                    id: "contact-e2e",
                    name: "João Silva",
                    phoneE164: "+5582999999999",
                    email: null,
                  },
                },
              ],
            },
            { id: "stage-won", name: "Ganho", stageType: "WON", deals: [] },
          ],
        }),
      }),
    "/v1/lost-reasons": async (route) =>
      route.fulfill({ contentType: "application/json", body: JSON.stringify([]) }),
    "/v1/deals/deal-e2e/stage": async (route) =>
      route.fulfill({
        contentType: "application/json",
        status: 500,
        body: JSON.stringify({ message: "Não foi possível mover a oportunidade." }),
      }),
  });
  await page.goto("http://localhost:3000/dashboard/pipeline");

  await page.getByRole("combobox", { name: "Mover para etapa:" }).selectOption("stage-won");
  await expect(page.getByText("Não foi possível mover a oportunidade.")).toBeVisible();
  await expect(page.getByText("Proposta Clínica")).toBeVisible();
});

test("creates an incoming webhook and displays its generated token", async ({ page }) => {
  await mockAuthenticatedSession(page, {
    "/v1/integrations/incoming-webhooks": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          webhook: { id: "webhook-e2e", name: "Landing page" },
          token: "token-e2e",
        }),
      }),
  });
  await page.goto("http://localhost:3000/dashboard/integrations/incoming-webhooks/new");

  await page.getByRole("textbox", { name: "Nome do Webhook *" }).fill("Landing page");
  await page.getByRole("button", { name: "Criar Webhook" }).click();

  await expect(page.getByText("Webhook criado com sucesso")).toBeVisible();
  await expect(page.getByText("token-e2e", { exact: true })).toBeVisible();
});

test("validates the webhook mapping before calling the API", async ({ page }) => {
  await mockAuthenticatedSession(page);
  await page.goto("http://localhost:3000/dashboard/integrations/incoming-webhooks/new");

  await page.getByRole("textbox", { name: "Nome do Webhook *" }).fill("Landing page");
  await page.getByRole("textbox", { name: "Caminho do Telefone *" }).fill("data.phone!");
  await page.getByRole("button", { name: "Criar Webhook" }).click();

  await expect(
    page.getByText("O mapeamento de telefone deve ser um dot-path válido"),
  ).toBeVisible();
});

test("creates a WhatsApp account with the fake provider response", async ({ page }) => {
  await mockAuthenticatedSession(page, {
    "/v1/whatsapp/accounts": async (route) => {
      if (route.request().method() === "POST") {
        return route.fulfill({
          contentType: "application/json",
          body: JSON.stringify({
            id: "whatsapp-e2e",
            name: "WhatsApp Principal",
            status: "CONNECTING",
            createdAt: "2026-01-01T00:00:00.000Z",
          }),
        });
      }
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ items: [] }),
      });
    },
    "/v1/whatsapp/accounts/whatsapp-e2e/qr-code": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ qrCode: "ZmFrZS1xci1jb2Rl" }),
      }),
  });
  await page.goto("http://localhost:3000/dashboard/inbox");

  await page.getByRole("button", { name: "Conectar Agora" }).click();
  await expect(page.getByRole("img", { name: "QR Code WhatsApp" })).toBeVisible();
  await expect(page.getByText("Conectando...")).toBeVisible();
});

test("shows a clear error when the inbox cannot send a message", async ({ page }) => {
  await mockAuthenticatedSession(page, {
    "/v1/conversations": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          items: [
            {
              id: "conversation-e2e",
              status: "OPEN",
              unreadCount: 0,
              lastMessageAt: null,
              assigneeId: null,
              assignee: null,
              contact: {
                id: "contact-e2e",
                name: "João Silva",
                phoneE164: "+5582999999999",
                email: null,
                avatarUrl: null,
              },
            },
          ],
        }),
      }),
    "/v1/conversations/conversation-e2e/messages": async (route) => {
      if (route.request().method() === "POST") {
        return route.fulfill({
          contentType: "application/json",
          status: 409,
          body: JSON.stringify({
            message: "WhatsApp desconectado. Reconecte para enviar mensagens.",
          }),
        });
      }
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ items: [] }),
      });
    },
  });
  await page.goto("http://localhost:3000/dashboard/inbox?conversationId=conversation-e2e");

  await page.getByPlaceholder("Digite uma mensagem...").fill("Olá, João!");
  await page.getByRole("button", { name: "Enviar mensagem" }).click();

  await expect(
    page.getByText("WhatsApp desconectado. Reconecte para enviar mensagens."),
  ).toBeVisible();
});

test("shows a disconnected WhatsApp error when starting a conversation from a contact", async ({
  page,
}) => {
  await mockAuthenticatedSession(page, {
    "/v1/contacts/contact-e2e": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          id: "contact-e2e",
          name: "João Silva",
          phoneE164: "+5582999999999",
          email: null,
          avatarUrl: null,
        }),
      }),
    "/v1/whatsapp/accounts": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          items: [
            { id: "account-e2e", name: "Principal", status: "CONNECTED", createdAt: "2026-01-01" },
          ],
        }),
      }),
    "/v1/conversations/start": async (route) =>
      route.fulfill({
        contentType: "application/json",
        status: 409,
        body: JSON.stringify({
          message: "WhatsApp desconectado. Reconecte para enviar mensagens.",
        }),
      }),
  });
  await page.goto("http://localhost:3000/dashboard/inbox?contactId=contact-e2e&mode=start");

  await page.getByPlaceholder("Digite a primeira mensagem...").fill("Olá, João!");
  await page.getByRole("button", { name: "Enviar mensagem" }).click();
  await expect(
    page.getByText("WhatsApp desconectado. Reconecte para enviar mensagens."),
  ).toBeVisible();
});

test("disconnects WhatsApp and updates the visible status", async ({ page }) => {
  await mockAuthenticatedSession(page, {
    "/v1/whatsapp/accounts": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          items: [
            {
              id: "whatsapp-e2e",
              name: "WhatsApp Principal",
              status: "CONNECTED",
              createdAt: "2026-01-01T00:00:00.000Z",
            },
          ],
        }),
      }),
    "/v1/whatsapp/accounts/whatsapp-e2e/disconnect": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          id: "whatsapp-e2e",
          name: "WhatsApp Principal",
          status: "DISCONNECTED",
          createdAt: "2026-01-01T00:00:00.000Z",
        }),
      }),
  });
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto("http://localhost:3000/dashboard/inbox");

  await page.getByRole("button", { name: "Desconectar" }).click();
  await expect(page.getByText("Desconectado")).toBeVisible();
});

test("sends a message from the inbox and renders it in the thread", async ({ page }) => {
  let messageCreated = false;
  const conversation = {
    id: "conversation-e2e",
    status: "OPEN",
    unreadCount: 0,
    lastMessageAt: null,
    assigneeId: "crm-user-e2e",
    assignee: { id: "crm-user-e2e", name: "Maria Souza", email: "maria@clinica-exemplo.test" },
    contact: {
      id: "contact-e2e",
      name: "João Silva",
      phoneE164: "+5582999999999",
      email: null,
      avatarUrl: null,
    },
  };
  const pendingMessage = {
    id: "message-e2e",
    direction: "OUTBOUND",
    messageType: "TEXT",
    content: "Olá, João!",
    status: "PENDING",
    failureReason: null,
    occurredAt: "2026-01-01T00:00:00.000Z",
  };
  await mockAuthenticatedSession(page, {
    "/v1/conversations": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ items: [conversation] }),
      }),
    "/v1/conversations/conversation-e2e/messages": async (route) =>
      route.fulfill(
        route.request().method() === "POST"
          ? (() => {
              messageCreated = true;
              return { contentType: "application/json", body: JSON.stringify(pendingMessage) };
            })()
          : {
              contentType: "application/json",
              body: JSON.stringify({ items: messageCreated ? [pendingMessage] : [] }),
            },
      ),
  });
  await page.goto("http://localhost:3000/dashboard/inbox?conversationId=conversation-e2e");

  await page.getByPlaceholder("Digite uma mensagem...").fill("Olá, João!");
  await page.getByRole("button", { name: "Enviar mensagem" }).click();

  await expect(page.getByText("Olá, João!")).toBeVisible();
  await expect(page.getByPlaceholder("Digite uma mensagem...")).toHaveValue("");
});

test("lets a seller claim an unassigned conversation and qualify it", async ({ page }) => {
  const conversation = {
    id: "conversation-e2e",
    status: "OPEN",
    unreadCount: 0,
    lastMessageAt: null,
    assigneeId: null,
    assignee: null,
    contact: {
      id: "contact-e2e",
      name: "João Silva",
      phoneE164: "+5582999999999",
      email: null,
      avatarUrl: null,
    },
  };
  await mockAuthenticatedSession(page, {
    "/v1/conversations": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ items: [conversation] }),
      }),
    "/v1/conversations/conversation-e2e/messages": async (route) =>
      route.fulfill({ contentType: "application/json", body: JSON.stringify({ items: [] }) }),
    "/v1/conversations/conversation-e2e/assign": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ ...conversation, assigneeId: "crm-user-e2e" }),
      }),
    "/v1/conversations/conversation-e2e/qualify": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ alreadyQualified: false }),
      }),
  });
  await page.goto("http://localhost:3000/dashboard/inbox?conversationId=conversation-e2e");

  await page.getByRole("button", { name: "Assumir", exact: true }).click();
  await expect(page.getByText("Você está atendendo esta conversa")).toBeVisible();
  await page.getByRole("button", { name: "Virar venda" }).click();
  await expect(page.getByText("Oportunidade criada no funil")).toBeVisible();
});

test("updates and deletes an incoming webhook from its management screens", async ({ page }) => {
  const webhook = {
    id: "webhook-e2e",
    name: "Landing page",
    status: "ACTIVE",
    tokenLast4: "e2e1",
    createdAt: "2026-01-01T00:00:00.000Z",
    fieldMappingJson: { contact: { phone: "lead.phone" } },
  };
  let deleted = false;
  await mockAuthenticatedSession(page, {
    "/v1/integrations/incoming-webhooks": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(deleted ? [] : [webhook]),
      }),
    "/v1/integrations/incoming-webhooks/webhook-e2e": async (route) => {
      if (route.request().method() === "PATCH") {
        return route.fulfill({
          contentType: "application/json",
          body: JSON.stringify({ ...webhook, name: "LP Atualizada" }),
        });
      }
      if (route.request().method() === "DELETE") {
        deleted = true;
        return route.fulfill({
          contentType: "application/json",
          body: JSON.stringify({ ...webhook, status: "INACTIVE" }),
        });
      }
      return route.fulfill({ contentType: "application/json", body: JSON.stringify(webhook) });
    },
  });
  await page.goto(
    "http://localhost:3000/dashboard/integrations/incoming-webhooks/webhook-e2e/edit",
  );

  await page.getByRole("textbox", { name: "Nome do Webhook *" }).fill("LP Atualizada");
  await page.getByRole("button", { name: /Salvar Alterações/i }).click();
  await page.goto("http://localhost:3000/dashboard/integrations/incoming-webhooks");
  await page.getByRole("button", { name: "Excluir" }).click();
  await page.getByRole("button", { name: "Confirmar Exclusão" }).click();

  await expect(page.getByText('Webhook "Landing page" excluído com sucesso.')).toBeVisible();
  await expect(page.getByText("Landing page", { exact: true })).toHaveCount(0);
});

test("manages local settings and updates the default tab loaded in the inbox", async ({ page }) => {
  await mockAuthenticatedSession(page, {
    "/v1/whatsapp/accounts": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ items: [] }),
      }),
  });

  // Go to Settings page
  await page.goto("http://localhost:3000/dashboard/settings");
  await expect(page.getByRole("heading", { name: "CONFIGURAÇÕES DO APARELHO" })).toBeVisible();

  // Test toggle sound notification button switch
  const soundSwitch = page.locator("#toggle-sound");
  await expect(soundSwitch).toHaveAttribute("aria-checked", "true");
  await soundSwitch.click();
  await expect(soundSwitch).toHaveAttribute("aria-checked", "false");

  // Select default filter "Minhas Conversas" (mine)
  const defaultFilterSelect = page.locator("#select-default-filter");
  await expect(defaultFilterSelect).toHaveValue("open");
  await defaultFilterSelect.selectOption("mine");
  await expect(defaultFilterSelect).toHaveValue("mine");

  // Go to Inbox page and verify that "Minhas" tab is loaded by default
  await mockAuthenticatedSession(page, {
    "/v1/conversations?pageSize=100": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ items: [] }),
      }),
  });
  await page.goto("http://localhost:3000/dashboard/inbox");
  const mineTabButton = page.getByRole("button", { name: "Minhas", exact: true });
  await expect(mineTabButton).toHaveClass(/bg-canvas.*text-ink/);
});

test("Enter in the quick reply fields does not send the chat message", async ({ page }) => {
  const posted: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST") posted.push(new URL(request.url()).pathname);
  });
  await mockAuthenticatedSession(page, {
    "/v1/conversations": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          items: [
            {
              id: "conversation-e2e",
              status: "OPEN",
              unreadCount: 0,
              lastMessageAt: null,
              assigneeId: null,
              assignee: null,
              contact: { id: "contact-e2e", name: "João Silva", phoneE164: "+5582999999999" },
            },
          ],
        }),
      }),
    "/v1/conversations/conversation-e2e/messages": async (route) =>
      route.fulfill({ contentType: "application/json", body: JSON.stringify({ items: [] }) }),
  });
  await page.goto("http://localhost:3000/dashboard/inbox?conversationId=conversation-e2e");
  await page.getByPlaceholder("Digite uma mensagem...").fill("rascunho");
  await page.getByText("Criar resposta rápida").first().click();
  await page.getByLabel("Nome da resposta rápida").fill("Oi");
  await page.getByLabel("Texto da resposta rápida").fill("Olá!");
  await page.getByLabel("Texto da resposta rápida").press("Enter");
  await expect.poll(() => posted).toContain("/v1/conversations/quick-replies");
  expect(posted).not.toContain("/v1/conversations/conversation-e2e/messages");
});
