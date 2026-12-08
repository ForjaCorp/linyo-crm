import { expect, test } from "@playwright/test";
import { mockAuthenticatedSession } from "./fixtures/crm";

test("opens global search with the keyboard and opens a contact result", async ({ page }) => {
  await mockAuthenticatedSession(page, {
    "/v1/search": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          contacts: [
            { id: "contact-search", name: "Maria Souza", phoneE164: "+5582999999999", email: null },
          ],
          deals: [],
          conversations: [],
        }),
      }),
    "/v1/contacts/contact-search": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          id: "contact-search",
          workspaceId: "workspace-e2e",
          name: "Maria Souza",
          phoneE164: "+5582999999999",
          email: null,
          originalSource: null,
          lastSource: null,
          firstLeadEventId: null,
          lastLeadEventId: null,
          ownerId: null,
          createdById: "crm-user-e2e",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
          lastInteractionAt: null,
        }),
      }),
    "/v1/timeline": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ items: [], total: 0 }),
      }),
    "/v1/tasks": async (route) =>
      route.fulfill({ contentType: "application/json", body: JSON.stringify([]) }),
    "/v1/members": async (route) =>
      route.fulfill({ contentType: "application/json", body: JSON.stringify([]) }),
  });
  await page.goto("http://localhost:3000/dashboard");
  await expect(page.getByRole("button", { name: /Buscar no CRM/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Boas-vindas/ })).toBeVisible();
  await page.keyboard.press("Control+K");
  const input = page.getByRole("searchbox", { name: "Buscar contatos, oportunidades e conversas" });
  await expect(page.getByRole("dialog", { name: "Busca global" })).toBeVisible();
  await expect(input).toBeFocused();
  await input.fill("Maria");
  await page.getByRole("button", { name: /Maria Souza/ }).waitFor();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/dashboard\/contacts\/contact-search$/);
  await expect(page.getByRole("heading", { name: "Maria Souza" })).toBeVisible();
});

test("opens a deal from global search on another dashboard page and closes with Escape", async ({
  page,
}) => {
  await mockAuthenticatedSession(page, {
    "/v1/search": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          contacts: [],
          deals: [{ id: "deal-search", title: "Proposta Clínica", contactId: "contact-search" }],
          conversations: [],
        }),
      }),
  });
  await page.goto("http://localhost:3000/dashboard/contacts");
  const searchTrigger = page.getByRole("button", { name: /Buscar no CRM/ });
  await expect(searchTrigger).toBeVisible();
  await searchTrigger.click();
  const dialog = page.getByRole("dialog", { name: "Busca global" });
  const input = page.getByRole("searchbox", { name: "Buscar contatos, oportunidades e conversas" });
  await expect(dialog).toBeVisible();
  await input.fill("Proposta");
  await expect(page.getByRole("button", { name: /Proposta Clínica.*Oportunidade/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();

  await searchTrigger.click();
  await input.fill("Proposta");
  await page.getByRole("button", { name: /Proposta Clínica.*Oportunidade/ }).click();
  await expect(page).toHaveURL(/\/dashboard\/pipeline\?dealId=deal-search$/);
});

test("mobile menu exposes all workspace areas with accessible links", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockAuthenticatedSession(page);
  await page.goto("http://localhost:3000/dashboard");

  const menuButton = page.getByRole("button", { name: "Todas as áreas" });
  await menuButton.click();
  const menu = page.getByRole("navigation", { name: "Todas as áreas do CRM" });
  await expect(menu).toBeVisible();
  for (const name of [
    "Início",
    "Funil",
    "Conversas",
    "Contatos",
    "Tarefas",
    "Novo Lead",
    "Configurações",
    "Importar planilhas",
    "Integrações",
  ]) {
    await expect(menu.getByRole("link", { name })).toBeVisible();
  }
  await expect(page.getByRole("button", { name: "Fechar menu", exact: true })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await menu.getByRole("link", { name: "Conversas" }).focus();
  await expect(menu.getByRole("link", { name: "Conversas" })).toBeFocused();
});

test("mobile menu follows the active workspace role", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockAuthenticatedSession(page, {
    "/workspaces": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify([{ id: "workspace-e2e", name: "Clínica Exemplo", role: "SELLER" }]),
      }),
  });
  await page.goto("http://localhost:3000/dashboard");
  await page.getByRole("button", { name: "Todas as áreas" }).click();

  const menu = page.getByRole("navigation", { name: "Todas as áreas do CRM" });
  for (const name of ["Início", "Funil", "Conversas", "Contatos", "Tarefas", "Novo Lead"]) {
    await expect(menu.getByRole("link", { name })).toBeVisible();
  }
  for (const name of ["Automações", "Importar planilhas", "Configuração inicial", "Integrações"]) {
    await expect(menu.getByRole("link", { name })).toHaveCount(0);
  }
});
