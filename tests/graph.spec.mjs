import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { readFileSync } from "node:fs";
const btn = (p, name) => p.getByRole("button", { name, exact: true });
const hit = (p, name) => btn(p, name).click();
const ready = async (p) =>
  expect(p.locator(".networkMap")).toHaveAttribute("data-ready", "true");
async function shot(p, name) {
  if (process.env.NOESIS_EVIDENCE) {
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({
      path: process.env.NOESIS_EVIDENCE + "/" + name + ".png",
    });
  }
}
async function axe(p) {
  const { violations } = await new AxeBuilder({ page: p }).analyze();
  expect
    .soft(
      violations.map((v) => [
        v.id,
        v.nodes.slice(0, 3).map((n) => [n.target, n.failureSummary]),
      ]),
    )
    .toEqual([]);
}
async function backup(p) {
  await hit(p, "Export");
  const wait = p.waitForEvent("download");
  await p.getByRole("button", { name: /Private project backup/ }).click();
  const value = JSON.parse(readFileSync(await (await wait).path()));
  await expect(p.locator(".taskPage")).toHaveCount(0);
  return value.project;
}
test.beforeEach(async ({ page: p }) =>
  p.on("pageerror", (e) => expect.soft(e.message).toBe("")),
);
test("project graph has a keyboard path, exact backlinks and source-scoped questions", async ({
  page: p,
}) => {
  await p.goto("/?graph");
  await ready(p);
  await expect(p.locator(".networkCount")).toHaveText("7 items · 8 links");
  await shot(p, "stage5-graph");
  await axe(p);
  await p.locator(".networkMap canvas").press("ArrowRight");
  await expect(p.locator(".nodeInfo")).toContainText(
    "How does urban heat affect walkability?",
  );
  await p.locator(".networkMap canvas").press("Enter");
  await expect(p.locator(".taskPage")).toContainText("How does urban heat");
  await p.keyboard.press("Escape");
  await hit(p, "Item index");
  await expect(p.locator(".gList button")).toHaveCount(7);
  await p
    .locator(".gList button")
    .filter({ hasText: "Cooling and tree cover" })
    .click();
  await expect(p.locator(".nodeInfo")).toContainText("Cited in brief");
  await expect(p.locator(".nodeInfo")).toContainText("Backlinks");
  await hit(p, "Focus on neighbors");
  await expect(p.locator(".networkCount")).toContainText("5 items");
  await p
    .locator(".gNeighbor")
    .filter({ hasText: "Tree canopy and daytime" })
    .click();
  await hit(p, "Open item");
  await hit(p, "View in graph");
  await expect(p.locator(".nodeInfo h3")).toHaveText(
    "Tree canopy and daytime urban heat",
  );
  await hit(p, "Ask this source");
  await expect(p.locator(".sourceChoices input:checked")).toHaveCount(1);
  await expect(p.locator(".sourceChoices label.picked")).toContainText(
    "Tree canopy",
  );
  await hit(p, "Graph");
  await hit(p, "Item index");
  await p
    .locator(".gList button")
    .filter({ hasText: "Cooling and tree cover" })
    .click();
  await p.getByRole("button", { name: /Cited in brief/ }).click();
  await p.locator(".inlinecite").last().click();
  await expect(p.locator(".sourceText mark")).toContainText("40%");
});
test("dense sample renders via the worker, tag counts, last edited dates, calendar and mobile reflow", async ({
  page: p,
}) => {
  await p.goto("/?example=graph");
  await hit(p, "Open graph example");
  await ready(p);
  await expect(p.locator(".networkCount")).toContainText(
    "151 items · 270 links",
  );
  await expect(p.locator(".save")).toHaveText("Saved");
  await shot(p, "stage5-atlas");
  await axe(p);
  await hit(p, "Find a tag");
  await p.getByLabel("Search tags").fill("audit");
  await expect(p.locator(".tagEntry")).toHaveCount(1);
  await p.locator(".tagEntry").click();
  await expect(p.locator(".networkCount")).toContainText("60 items");
  await hit(p, "Reset filters");
  await hit(p, "Previous month");
  await hit(p, "Next month");
  const day = p.locator(".gCal .hasItems").first();
  const total = Number(
    (await day.getAttribute("aria-label")).split(" · ")[1].split(" ")[0],
  );
  await day.click();
  await expect(p.locator(".networkCount")).toContainText(total + " item");
  await hit(p, "Reset filters");
  await hit(p, "Graph filters");
  await p.locator(".gOptions select").selectOption("passage");
  await expect(p.locator(".networkCount")).toContainText("12 items");
  await hit(p, "Reset filters");
  await p.getByLabel("Find in graph").fill("nothing here 071");
  await expect(p.locator(".graphEmpty")).toBeVisible();
  await hit(p, "Clear filters");
  await ready(p);
  for (const width of [1200, 1024, 768, 390, 360, 320]) {
    await p.setViewportSize({ width, height: 844 });
    await expect
      .poll(() =>
        p
          .locator("main,header,.switch,.graphCenter,.graphTools,.gLegend")
          .evaluateAll((els) =>
            Math.max(...els.map((e) => e.scrollWidth - e.clientWidth)),
          ),
      )
      .toBeLessThanOrEqual(1);
    if (width === 390) {
      await expect(p.locator(".graphRail")).toHaveCount(0);
      await shot(p, "stage5-graph-phone");
    }
  }
  await hit(p, "Graph details");
  await expect(p.locator(".graphRail")).toBeFocused();
  await hit(p, "Items");
  await p.locator(".gList button").first().click();
  await expect(p.locator(".nodeInfo")).toBeVisible();
  await expect(p.locator(".graphCenter")).toBeHidden();
  await expect(p.locator(".graphRail")).toHaveCSS("position", "static");
  await expect(p.locator(".graphScrim")).toHaveCount(0);
  await expect(p.locator(".graphRail")).toHaveCSS("width", "320px");
  await shot(p, "stage12-graph");
  await axe(p);
  await hit(p, "Back to graph");
  await expect(btn(p, "Graph details")).toBeFocused();
  await axe(p);
});
test("hit testing, drag, panning, labels, zoom and fit never move the canvas", async ({
  page: p,
}) => {
  await p.goto("/?graph");
  await ready(p);
  const before = await backup(p);
  await hit(p, "Zoom graph in");
  await expect(p.locator(".scalePercent")).toHaveText("130%");
  await hit(p, "Zoom graph out");
  await hit(p, "Show graph labels");
  await hit(p, "Fit graph");
  const c = p.locator(".networkMap canvas");
  await p.getByLabel("Find in graph").fill("Fieldwork plan");
  await expect(p.locator(".networkCount")).toContainText("1 item");
  await ready(p);
  const { x, y, width: w, height: h } = await c.boundingBox();
  await p.mouse.move(x + w / 2, y + h / 2 - 7);
  await p.mouse.down();
  await p.mouse.move(x + w / 2 + 60, y + h / 2 + 25, { steps: 5 });
  await p.mouse.up();
  await p.mouse.click(x + w / 2 + 60, y + h / 2 + 25);
  await expect(p.locator(".nodeInfo h3")).toHaveText("Fieldwork plan");
  await p.mouse.move(x + 20, y + 30);
  await p.mouse.down();
  await p.mouse.move(x + 120, y + 140, { steps: 6 });
  await p.mouse.up();
  await p.mouse.wheel(0, -115);
  await expect(p.locator(".scalePercent")).not.toHaveText("100%");
  await hit(p, "Fit graph");
  await hit(p, "Reset filters");
  expect(await backup(p)).toEqual(before);
});
test("changes to the existing connections are reflected, undoable and persistent", async ({
  page: p,
}) => {
  await p.goto("/");
  await expect(btn(p, "Graph")).toBeVisible();
  await p.keyboard.press("Control+k");
  await p.getByLabel("Search", { exact: true }).fill("graph");
  await hit(p, "Graph view");
  await ready(p);
  await hit(p, "Item index");
  await p
    .locator(".gList button")
    .filter({ hasText: "Fieldwork plan" })
    .click();
  await hit(p, "Connect item");
  await p
    .locator(".taskPage select")
    .last()
    .selectOption({ label: "What are heat islands?" });
  await p.getByLabel("Reason").fill("Check the observation site.");
  await p
    .locator(".taskPage form button[type=submit],.taskPage form button.primary")
    .first()
    .click();
  await expect(p.locator(".networkCount")).toContainText("9 links");
  await expect(p.locator(".nodeInfo")).toContainText(
    "Check the observation site.",
  );
  await p.keyboard.press("Control+z");
  await expect(p.locator(".networkCount")).toContainText("8 links");
  await p.keyboard.press("Control+Shift+z");
  await expect(p.locator(".save")).toHaveText("Saved");
  await p.goto("/?graph");
  await expect(p.locator(".networkCount")).toContainText("9 links");
});
test("dark graph, isolated sources and empty results have a usable list alternative", async ({
  page: p,
}) => {
  await p.goto("/?graph");
  await ready(p);
  await p.evaluate(() => localStorage.setItem("theme", "Dark"));
  await p.reload();
  await ready(p);
  await axe(p);
  await hit(p, "New project");
  await p.getByLabel("Project name").fill("Solo");
  await p.getByLabel("Research question").fill("How far?");
  await hit(p, "Create project");
  await hit(p, "Graph");
  await ready(p);
  await expect(p.locator(".networkCount")).toHaveText("1 item · 0 links");
  await hit(p, "Graph filters");
  await p.getByLabel("Hide isolated items").check();
  await expect(p.locator(".graphEmpty")).toBeVisible();
  await hit(p, "Reset filters");
  await hit(p, "Item index");
  await p.locator(".gList button").first().click();
  await expect(p.locator(".nodeInfo")).toContainText("How far?");
  await axe(p);
});
test.describe("touch navigation", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("one tap opens the matching graph inspector and can follow a backlink", async ({
    page: p,
  }) => {
    await p.goto("/?graph");
    await ready(p);
    await p.getByLabel("Find in graph").fill("Fieldwork plan");
    await expect(p.locator(".networkCount")).toHaveText("1 item · 0 links");
    await ready(p);
    const c = p.locator(".networkMap canvas");
    const box = await c.boundingBox();
    await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2 - 7);
    await expect(p.locator(".nodeInfo h3")).toHaveText("Fieldwork plan");
    await p.locator(".gNeighbor").first().tap();
    await expect(p.locator(".nodeInfo h3")).toHaveText(
      "What are heat islands?",
    );
    await btn(p, "Open item").tap();
    await expect(p.locator(".taskPage")).toContainText("US EPA");
  });
});
