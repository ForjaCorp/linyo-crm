import { type Page, expect, test } from "@playwright/test";
import { mockAuthenticatedSession } from "./fixtures/crm";

const deal = {
  id: "deal-drag-e2e",
  status: "OPEN",
  pipelineStageId: "stage-open",
  title: "Proposta Clínica",
  value: 1000,
  currency: "BRL",
  sourcePlatform: "META_ADS",
  sourceChannel: "PAID_SOCIAL",
  contact: {
    id: "contact-drag-e2e",
    name: "João Silva",
    phoneE164: "+5582999999999",
    email: null,
  },
};

async function dragDealToWonStage(page: Page) {
  const handle = page.getByRole("button", { name: "Arrastar oportunidade Proposta Clínica" });
  const target = page.locator('[data-stage-id="stage-won"] h3');
  const sourceBox = await handle.boundingBox();
  const targetBox = await target.boundingBox();
  if (!sourceBox || !targetBox) throw new Error("Alça ou etapa de destino não encontrada");

  const startX = sourceBox.x + sourceBox.width / 2;
  const startY = sourceBox.y + sourceBox.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 12, startY + 12, { steps: 3 });
  await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 2, {
    steps: 12,
  });
  await page.mouse.up();
}

test("moves a deal by dragging it to another stage", async ({ page }) => {
  let moved = false;
  let startPatch!: () => void;
  let finishPatch!: () => void;
  const patchStarted = new Promise<void>((resolve) => {
    startPatch = resolve;
  });
  const patchGate = new Promise<void>((resolve) => {
    finishPatch = resolve;
  });

  await mockAuthenticatedSession(page, {
    "/v1/pipelines/default/board": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          pipeline: { id: "pipeline-e2e", name: "Comercial" },
          stages: [
            { id: "stage-open", name: "Novo", stageType: "OPEN", deals: moved ? [] : [deal] },
            {
              id: "stage-won",
              name: "Ganho",
              stageType: "WON",
              deals: moved ? [{ ...deal, status: "WON", pipelineStageId: "stage-won" }] : [],
            },
          ],
        }),
      }),
    "/v1/lost-reasons": async (route) =>
      route.fulfill({ contentType: "application/json", body: "[]" }),
    "/v1/deals/deal-drag-e2e/stage": async (route) => {
      expect(JSON.parse(route.request().postData() || "{}")).toMatchObject({
        pipelineStageId: "stage-won",
      });
      startPatch();
      await patchGate;
      moved = true;
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ id: deal.id }),
      });
    },
  });
  await page.goto("http://localhost:3000/dashboard/pipeline");

  await dragDealToWonStage(page);
  await patchStarted;
  await expect(page.locator('[data-stage-id="stage-won"] #deal-card-deal-drag-e2e')).toBeVisible();
  finishPatch();
  await expect(page.locator('[data-stage-id="stage-won"] #deal-card-deal-drag-e2e')).toBeVisible();
});

test("asks for a loss reason when dragging a deal to lost on touch", async ({ browser }) => {
  const context = await browser.newContext({
    hasTouch: true,
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  let moved = false;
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
              deals: moved ? [] : [deal],
            },
            {
              id: "stage-lost",
              name: "Perdido",
              stageType: "LOST",
              deals: moved ? [{ ...deal, status: "LOST", pipelineStageId: "stage-lost" }] : [],
            },
          ],
        }),
      }),
    "/v1/lost-reasons": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify([{ id: "price", name: "Preço" }]),
      }),
    "/v1/deals/deal-drag-e2e/stage": async (route) => {
      expect(JSON.parse(route.request().postData() || "{}")).toMatchObject({
        pipelineStageId: "stage-lost",
        lostReasonId: "price",
      });
      moved = true;
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ id: deal.id }),
      });
    },
  });

  try {
    await page.goto("http://localhost:3000/dashboard/pipeline");
    const handle = page.getByRole("button", { name: "Arrastar oportunidade Proposta Clínica" });
    const target = page.locator('[data-stage-id="stage-lost"] h3');
    const sourceBox = await handle.boundingBox();
    const targetBox = await target.boundingBox();
    if (!sourceBox || !targetBox) throw new Error("Alça ou etapa de destino não encontrada");

    const session = await context.newCDPSession(page);
    const touchPoint = (x: number, y: number) => ({
      x,
      y,
      id: 1,
      radiusX: 2,
      radiusY: 2,
      force: 1,
    });
    const start = touchPoint(sourceBox.x + sourceBox.width / 2, sourceBox.y + sourceBox.height / 2);
    const end = touchPoint(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 2);
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [start] });
    await page.waitForTimeout(220);
    await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [start] });
    await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [end] });
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

    await expect(page.getByRole("heading", { name: "Marcar como Perdido" })).toBeVisible();
    await page.getByRole("combobox", { name: "Motivo da perda *" }).selectOption("price");
    await page.getByRole("button", { name: "Confirmar perda" }).click();
    await expect(
      page.locator('[data-stage-id="stage-lost"] #deal-card-deal-drag-e2e'),
    ).toBeVisible();
    expect(moved).toBe(true);
    await session.detach();
  } finally {
    await context.close();
  }
});

test("restores the deal and shows an error when a drag is rejected", async ({ page }) => {
  let startPatch!: () => void;
  let finishPatch!: () => void;
  const patchStarted = new Promise<void>((resolve) => {
    startPatch = resolve;
  });
  const patchGate = new Promise<void>((resolve) => {
    finishPatch = resolve;
  });

  await mockAuthenticatedSession(page, {
    "/v1/pipelines/default/board": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          pipeline: { id: "pipeline-e2e", name: "Comercial" },
          stages: [
            { id: "stage-open", name: "Novo", stageType: "OPEN", deals: [deal] },
            { id: "stage-won", name: "Ganho", stageType: "WON", deals: [] },
          ],
        }),
      }),
    "/v1/lost-reasons": async (route) =>
      route.fulfill({ contentType: "application/json", body: "[]" }),
    "/v1/deals/deal-drag-e2e/stage": async (route) => {
      startPatch();
      await patchGate;
      await route.fulfill({
        contentType: "application/json",
        status: 403,
        body: JSON.stringify({ message: "Você não tem permissão para mover esta oportunidade." }),
      });
    },
  });
  await page.goto("http://localhost:3000/dashboard/pipeline");

  await dragDealToWonStage(page);
  await patchStarted;
  await expect(page.locator('[data-stage-id="stage-won"] #deal-card-deal-drag-e2e')).toBeVisible();
  finishPatch();

  await expect(
    page.getByText("Você não tem permissão para mover esta oportunidade.", { exact: true }),
  ).toBeVisible();
  await expect(page.locator('[data-stage-id="stage-open"] #deal-card-deal-drag-e2e')).toBeVisible();
  await expect(page.locator('[data-stage-id="stage-won"] #deal-card-deal-drag-e2e')).toHaveCount(0);
});

test("moves a deal between stages with the keyboard", async ({ page }) => {
  let moved = false;
  await mockAuthenticatedSession(page, {
    "/v1/pipelines/default/board": async (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          pipeline: { id: "pipeline-e2e", name: "Comercial" },
          stages: [
            { id: "stage-open", name: "Novo", stageType: "OPEN", deals: moved ? [] : [deal] },
            {
              id: "stage-won",
              name: "Ganho",
              stageType: "WON",
              deals: moved ? [{ ...deal, status: "WON", pipelineStageId: "stage-won" }] : [],
            },
          ],
        }),
      }),
    "/v1/lost-reasons": async (route) =>
      route.fulfill({ contentType: "application/json", body: "[]" }),
    "/v1/deals/deal-drag-e2e/stage": async (route) => {
      moved = true;
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ id: deal.id }),
      });
    },
  });
  await page.goto("http://localhost:3000/dashboard/pipeline");

  const handle = page.getByRole("button", { name: "Arrastar oportunidade Proposta Clínica" });
  await handle.focus();
  await page.keyboard.press("Space");
  await expect(page.getByText(/sobre a etapa Novo/)).toBeAttached();
  // dnd-kit can miss a key sent milliseconds after pickup; "Ganho" is last, so repeating is safe.
  await expect(async () => {
    await page.keyboard.press("ArrowRight");
    await expect(page.getByText(/sobre a etapa Ganho/)).toBeAttached({ timeout: 500 });
  }).toPass();
  await page.keyboard.press("Space");

  await expect(page.locator('[data-stage-id="stage-won"] #deal-card-deal-drag-e2e')).toBeVisible();
});
