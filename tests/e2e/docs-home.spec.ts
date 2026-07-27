import { expect, test } from "@playwright/test";

test("renders the internal documentation portal", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("Linyo CRM Docs");
  await expect(page.getByRole("heading", { level: 1, name: "Linyo CRM Docs" })).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 2, name: "1. Documentação de Produto" }),
  ).toBeVisible();
  await expect(page.getByText("Portal de documentação interna do Linyo CRM.")).toBeVisible();
});
