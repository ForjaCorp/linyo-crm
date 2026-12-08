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
