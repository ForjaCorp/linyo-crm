import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { mockAuthenticatedSession } from "./fixtures/crm";

const conversation = {
  id: "conversation-responsive-e2e",
  status: "OPEN",
  unreadCount: 0,
  lastMessageAt: "2026-01-01T12:00:00.000Z",
  assigneeId: "crm-user-e2e",
  assignee: {
    id: "crm-user-e2e",
    name: "Maria Souza",
    email: "maria@clinica-exemplo.test",
  },
  contact: {
    id: "contact-responsive-e2e",
    name: "João Silva",
    phoneE164: "+5582999999999",
    email: "joao@exemplo.test",
    avatarUrl: null,
  },
};

test("mantém o chat utilizável em larguras responsivas do inbox", async ({ page }) => {
  await mockAuthenticatedSession(page, {
    "/v1/conversations": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ items: [conversation] }),
      }),
    "/v1/conversations/conversation-responsive-e2e/messages": async (route) =>
      route.fulfill({ contentType: "application/json", body: JSON.stringify({ items: [] }) }),
    "/v1/conversations/conversation-responsive-e2e/read": async (route) =>
      route.fulfill({ contentType: "application/json", body: JSON.stringify({}) }),
  });

  await mkdir("test-results/inbox", { recursive: true });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(
    "http://localhost:3000/dashboard/inbox?conversationId=conversation-responsive-e2e",
  );

  const chat = page.getByRole("region", { name: "Conversa ativa" });
  await expect(page.getByRole("heading", { name: "João Silva" })).toBeVisible();

  for (const width of [360, 768, 1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(chat).toBeVisible();
    const chatWidth = await chat.evaluate((element) => element.getBoundingClientRect().width);
    const chatHeight = await chat.evaluate((element) => element.getBoundingClientRect().height);
    const documentWidth = await page.evaluate(() => document.documentElement.scrollWidth);

    expect(chatWidth, `largura do chat em ${width}px`).toBeGreaterThanOrEqual(360);
    expect(chatHeight, `altura do chat em ${width}px`).toBeLessThanOrEqual(800);
    expect(documentWidth, `scroll horizontal em ${width}px`).toBeLessThanOrEqual(width);
    if (width === 768 || width === 1024) {
      const sidebar = await page
        .getByRole("complementary", { name: "Menu principal" })
        .boundingBox();
      expect(sidebar?.width, `menu recolhido em ${width}px`).toBe(64);

      const headerControls = await Promise.all(
        [
          page.getByRole("button", { name: /Clínica Exemplo|Trocar empresa/ }),
          page.getByRole("button", { name: /Buscar no CRM/ }),
          page.getByRole("button", { name: "Menu do usuário" }),
        ].map((element) => element.boundingBox()),
      );
      const [workspaceControl, searchControl, profileControl] = headerControls;
      if (!workspaceControl || !searchControl || !profileControl) {
        throw new Error("Controles do cabeçalho não encontrados");
      }
      expect(workspaceControl.x + workspaceControl.width).toBeLessThanOrEqual(searchControl.x);
      expect(searchControl.x + searchControl.width).toBeLessThanOrEqual(profileControl.x);
    }
    if (width === 360) {
      // On phones the app bars give way to the conversation.
      await expect(page.getByRole("region", { name: "Lista de conversas" })).toBeHidden();
      await expect(page.getByRole("button", { name: "Todas as áreas" })).toBeHidden();
      await expect(page.getByRole("button", { name: "Buscar" })).toBeHidden();
      for (const name of ["Voltar para lista de conversas", "Ações da conversa"]) {
        const target = await page.getByRole("button", { name }).boundingBox();
        expect(target?.height, name).toBeGreaterThanOrEqual(44);
      }
    }
    await page.screenshot({ path: `test-results/inbox/inbox-${width}.png`, fullPage: true });
  }

  await page.setViewportSize({ width: 360, height: 800 });
  const panelTrigger = page.getByRole("button", { name: "Ações da conversa" });
  await panelTrigger.click();
  await page.screenshot({ path: "test-results/inbox/inbox-360-acoes.png" });
  await page.getByRole("button", { name: "Ficha do contato" }).click();
  const contactPanel = page.getByRole("dialog", { name: "Ficha do contato" });
  await expect(contactPanel.getByRole("button", { name: "Arquivar conversa" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(contactPanel).not.toBeVisible();
  await expect(panelTrigger).toBeFocused();
});
