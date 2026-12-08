import { expect, test } from "@playwright/test";
import { mockAuthenticatedSession } from "./fixtures/crm";

test("admin cria uma automação a partir de um modelo e mantém o status desligado", async ({
  page,
}) => {
  let created: Record<string, unknown> | null = null;
  await mockAuthenticatedSession(page, {
    "/v1/automations": async (route) => {
      if (route.request().method() === "POST") {
        created = route.request().postDataJSON();
        return route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({ id: "automation-1", ...created, isActive: false }),
        });
      }
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(created ? [{ id: "automation-1", ...created, isActive: false }] : []),
      });
    },
    "/v1/automations/options": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          tags: [],
          members: [{ id: "user-e2e", name: "Maria Souza" }],
          stages: [{ id: "stage-budget", name: "Orçamento" }],
        }),
      }),
  });

  await page.goto("http://localhost:3000/dashboard/integrations/automations");
  await expect(page.getByRole("heading", { name: "Automações" })).toBeVisible();
  await page.getByRole("button", { name: "Acompanhar pedido de preço" }).click();
  await expect(page.getByLabel("Nome da automação")).toHaveValue("Acompanhar pedido de preço");
  await expect(page.getByLabel("Se a mensagem contiver (opcional)")).toHaveValue("preço");
  await page.getByRole("button", { name: "Salvar automação desligada" }).click();
  await expect(page.getByRole("status")).toContainText("Automação criada e desligada");
  expect(created).toMatchObject({
    trigger: "MESSAGE_RECEIVED",
    condition: { contains: "preço" },
    actions: [{ type: "CREATE_TASK", title: "Retornar sobre preço" }],
  });
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.setViewportSize({ width: 1280, height: 900 });
});
