import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
const btn = (p, name) => p.getByRole("button", { name, exact: true });
const hit = (p, name) => btn(p, name).click();
const saved = (p) => expect(p.locator(".save")).toHaveText("Saved");
const input = (p, label) =>
  [
    "Number locale",
    "Missing measures",
    "Filter rows",
    "Measure",
    "Result to cite",
  ].includes(label)
    ? p.getByRole("combobox", { name: label, exact: true })
    : p.getByLabel(label, { exact: true });
const value = (p, label, v) => input(p, label).fill(v);
const tile = (p) => p.getByTitle("Open Mean Shade by Route");
const rows = (p) => p.locator(".chartPreview .resultTable tbody tr");
const attach = (p, content, name = "survey.csv") =>
  p.locator(".dataLab input[type=file]").setInputFiles({
    name,
    mimeType: "text/csv",
    buffer: Buffer.from(content),
  });
async function shot(p, file) {
  if (process.env.NOESIS_EVIDENCE) {
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({
      path: process.env.NOESIS_EVIDENCE + "/" + file + ".png",
      animations: "disabled",
      style: ".statusLine{visibility:hidden}",
    });
  }
}
async function axe(p) {
  const { violations } = await new AxeBuilder({ page: p }).analyze();
  expect
    .soft(
      violations.map((v) => [
        v.id,
        v.nodes.slice(0, 2).map((n) => [n.target, n.failureSummary]),
      ]),
    )
    .toEqual([]);
}
async function inspect(p) {
  await p.goto("/?data");
  await expect(btn(p, "Import dataset")).toBeEnabled();
}
async function load(p) {
  await inspect(p);
  await hit(p, "Import dataset");
  await expect(rows(p)).toHaveCount(6);
  await saved(p);
}
async function file(p, trigger) {
  const download = p.waitForEvent("download");
  await trigger();
  return readFileSync(await (await download).path());
}
async function out(p, name) {
  await hit(p, "Export");
  return file(p, () => p.getByRole("button", { name }).click());
}
async function restore(p, data) {
  await p.goto("/");
  await hit(p, "Settings");
  await hit(p, "Restore project");
  await p.locator(".taskPage input[type=file]").setInputFiles({
    name: "field.noesis.json",
    mimeType: "application/json",
    buffer: data,
  });
}
test.beforeEach(async ({ page: p }) =>
  p.on("pageerror", (e) => expect.soft(e.message).toBe("")),
);
test("typed preview, chart and equivalent table, filtering, no network and accessibility", async ({
  page: p,
}) => {
  const calls = [];
  p.on("request", (r) => {
    if (r.url().includes("/api/") || /^https:/.test(r.url()))
      calls.push(r.url());
  });
  await inspect(p);
  await expect(input(p, "Unit for Shade")).toHaveValue("min");
  await expect(p.locator(".fieldMapping").nth(1).locator("span")).toHaveText(
    "1",
  );
  await shot(p, "stage6-import");
  await axe(p);
  await hit(p, "Import dataset");
  await expect(rows(p)).toHaveCount(6);
  await expect(rows(p).first().locator("td").first()).toHaveText("17");
  await expect(rows(p).last().locator("td").first()).toHaveText("4.5");
  await expect(p.locator(".chartSummary")).toContainText("17 of 18");
  await shot(p, "stage6-chart");
  await p.getByText("Check with SQL").click();
  await expect(p.locator(".chartQuery pre").first()).toContainText('AVG("B")');
  await p.getByText("Check with SQL").click();
  await axe(p);
  await input(p, "Missing measures").selectOption("Use zero");
  await expect(rows(p).last().locator("td").first()).toHaveText("3");
  await input(p, "Filter rows").selectOption("Period");
  await value(p, "Filter value", "Night");
  await expect(p.getByRole("alert")).toContainText("No values");
  await expect(btn(p, "Save to canvas")).toBeDisabled();
  await value(p, "Filter value", "Noon");
  await value(p, "Limit", "2");
  await expect(rows(p)).toHaveCount(2);
  await expect(p.locator(".resultBar").last()).toContainText("12");
  expect(calls).toEqual([]);
});
test("charts on canvas, exact result citation, Markdown, restore and independent recomputation", async ({
  page: p,
  browser,
}) => {
  await load(p);
  await hit(p, "Save to canvas");
  await expect(tile(p)).toBeVisible();
  await saved(p);
  await shot(p, "stage6-canvas");
  await tile(p).click();
  await hit(p, "Show data table");
  await input(p, "Result to cite").selectOption("1");
  await shot(p, "stage6-reader");
  await axe(p);
  await hit(p, "Cite result in brief");
  await expect(p.locator("article")).toContainText(
    "Canal path — mean Shade = 14 min",
  );
  await p.locator(".rightsReview summary").click();
  await expect(p.locator(".rightsReview li")).toHaveCount(3);
  await expect(p.locator(".rightsReview li").last()).toContainText("Row 2");
  await hit(p, "[3]");
  await expect(input(p, "Result to cite")).toHaveValue("1");
  await p.keyboard.press("Escape");
  await hit(p, "Edit");
  await hit(p, "Blocks");
  await hit(p, "Markdown");
  await hit(p, "Preview");
  const md = String(await out(p, /Brief with references/));
  expect(md).toContain("Chart row 2 · Canal path");
  expect(md).toContain("Mean of Shade (min) by Route");
  const manifest = JSON.parse(await out(p, /Evidence manifest/));
  expect(manifest.citations[2]).toMatchObject({
    row: 2,
    unit: "min",
    revision: 1,
    filename: "shade.csv",
    stale: false,
  });
  const data = await out(p, /Private project backup/);
  const obj = JSON.parse(data);
  expect(obj.schema).toBe(3);
  const chart = obj.project.items.find((i) => i.figure);
  expect(
    obj.project.links.some(
      (l) => l.from === chart.id && l.to === chart.figure.source,
    ),
  ).toBe(true);
  const clean = await browser.newPage();
  try {
    await restore(clean, data);
    await hit(clean, "Restore as new project");
    await saved(clean);
    await hit(clean, "Brief");
    await hit(clean, "Preview");
    await hit(clean, "[3]");
    await expect(input(clean, "Result to cite")).toHaveValue("1");
    await hit(clean, "Rebuild in Data lab");
    await expect(clean.locator(".rebuild")).toContainText("match");
    await expect(rows(clean).nth(1).locator("td").first()).toHaveText("14");
    chart.figure.rows[1].value = -2;
    await restore(clean, Buffer.from(JSON.stringify(obj)));
    await expect(clean.getByRole("alert")).toContainText("Cannot verify");
    await expect(btn(clean, "Restore as new project")).toBeDisabled();
  } finally {
    await clean.close();
  }
});
test("keyboard formula bar, relative references, range copy, stale revision, undo and redo", async ({
  page: p,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await load(p);
  await hit(p, "Save to canvas");
  await tile(p).click();
  await hit(p, "Cite result in brief");
  await saved(p);
  await hit(p, "Data lab");
  await hit(p, "Table");
  const at = (key) => p.locator('td[aria-label^="' + key + ' ·"]');
  await at("A1").click();
  await p.keyboard.press("ArrowRight");
  await expect(at("B1")).toBeFocused();
  await p.keyboard.press("Shift+ArrowRight");
  await p.keyboard.press("Shift+ArrowDown");
  await hit(p, "Copy B1–C2");
  await expect
    .poll(() => p.evaluate(() => navigator.clipboard.readText()))
    .toMatch(/^9\t20\r?\n12\t20$/);
  await axe(p);
  await p.getByText("Add numeric column", { exact: true }).click();
  await value(p, "Column name", "Sun");
  await value(p, "Unit", "min");
  await hit(p, "Add column");
  await expect(at("E1")).toBeFocused();
  const formula = input(p, "Cell value or formula");
  await at("E1").press("Enter");
  await expect(formula).toBeFocused();
  await formula.fill("=E1");
  await formula.press("Enter");
  await expect(p.getByRole("alert")).toContainText("Circular");
  await formula.fill("=C1-B1");
  await hit(p, "Fill down");
  await expect(at("E1")).toHaveText("11");
  await expect(at("E2")).toHaveText("8");
  await expect(at("E18")).toHaveText("Missing");
  await at("B1").click();
  await formula.fill("0");
  await hit(p, "Apply");
  await expect(at("E1")).toHaveText("20");
  await hit(p, "Chart");
  await expect(rows(p)).toHaveCount(6);
  await hit(p, "Resume unsaved edits");
  await expect(at("E1")).toHaveText("20");
  await shot(p, "stage6-grid");
  await hit(p, "Save revision 2");
  await expect(p.locator(".labTools")).toContainText("Revision 2");
  await saved(p);
  await input(p, "Measure").selectOption("Sun (min)");
  await expect(rows(p)).toHaveCount(6);
  await hit(p, "Brief");
  await expect(p.getByRole("alert")).toContainText("older dataset");
  await hit(p, "[3]");
  await expect(p.locator(".oldData")).toContainText("Stale");
  await expect(
    input(p, "Result to cite").locator("option").first(),
  ).toContainText("17 min");
  await p.keyboard.press("Escape");
  await hit(p, "Canvas");
  await expect(tile(p)).toContainText("Stale");
  await p.keyboard.press("Control+z");
  await expect(tile(p)).not.toContainText("Stale");
  await p.keyboard.press("Control+Shift+z");
  await expect(tile(p)).toContainText("Stale");
  await saved(p);
  await p.reload();
  await expect(p.locator(".labTools")).toContainText("Revision 2");
  await hit(p, "Table");
  await expect(at("E1")).toHaveText("20");
  await p.getByText("Original file and steps").click();
  await expect(p.locator("pre")).toContainText("E2 → =C2-B2");
});
test("CSV file import handles malformed rows, decimal comma, signed bars, literal spreadsheet cells and raw export", async ({
  page: p,
}) => {
  await p.goto("/");
  await hit(p, "Add");
  await hit(p, "Import CSV");
  await attach(p, "a,a\n1,2");
  await expect(p.getByRole("alert")).toContainText("unique");
  const csv =
    "\ufeffSite;Change [K]\r\n=2+3;-1,5\r\nOak;0\r\n南;2,5\r\nCafé;NA\r\n";
  await attach(p, csv);
  await expect(input(p, "Type for Change")).toHaveValue("Text");
  await input(p, "Type for Change").selectOption("Number");
  await expect(btn(p, "Import dataset")).toBeDisabled();
  await input(p, "Number locale").selectOption(",");
  await expect(input(p, "Type for Change")).toHaveValue("Number");
  await hit(p, "Import dataset");
  await expect(rows(p)).toHaveCount(3);
  await expect(p.locator(".measureTrack .minus")).toHaveCount(1);
  await expect(rows(p).last()).toContainText("-1.5");
  await hit(p, "Table");
  const safe = String(await file(p, () => hit(p, "Safe CSV")));
  expect(safe).toContain('"\'=2+3","-1.5"');
  expect(safe).toContain("南");
  await p.getByText("Original file and steps").click();
  await hit(p, "Download raw CSV");
  expect((await file(p, () => hit(p, "Download original"))).toString()).toBe(
    csv,
  );
});
test.describe("phone", () => {
  test.use({ hasTouch: true });
  test("small screens, dark mode and touch", async ({ page: p }) => {
    await inspect(p);
    await p.evaluate(() => localStorage.setItem("theme", "Dark"));
    await p.reload();
    for (const screen of ["import", "chart", "grid"]) {
      if (screen === "chart") {
        await hit(p, "Import dataset");
        await expect(rows(p)).toHaveCount(6);
      }
      if (screen === "grid") {
        await btn(p, "Table").tap();
        await expect(p.getByRole("grid")).toBeVisible();
      }
      for (const width of [1024, 850, 768, 390, 360, 320]) {
        await p.setViewportSize({ width, height: 844 });
        await expect(btn(p, "Open sidebar")).toBeVisible();
        await expect
          .poll(() =>
            p
              .locator(".dataLab")
              .evaluate((e) => e.scrollWidth - e.clientWidth),
          )
          .toBeLessThanOrEqual(1);
        if (width === 390) await shot(p, "stage6-phone-" + screen);
      }
      await axe(p);
    }
  });
});
test("account access, cancelled checks, rejected access, then save and reopen", async ({
  page: p,
}) => {
  await p.goto("/?account");
  await hit(p, "Create a local account");
  await value(p, "Username", "tables");
  await value(p, "Password", randomUUID());
  await hit(p, "Create account");
  await hit(p, "New project");
  await value(p, "Project name", "Walks");
  await value(p, "Research question", "Which route?");
  await hit(p, "Create project");
  await hit(p, "Walks");
  await hit(p, "Data lab");
  let release;
  const wait = new Promise((ok) => (release = ok));
  await p.route("**/status", async (r) => {
    await wait;
    await r.continue();
  });
  await hit(p, "Import dataset");
  await hit(p, "Cancel");
  release();
  await expect(p.getByRole("alert")).toContainText("Cancelled");
  await p.unroute("**/status");
  await p.route("**/status", (r) =>
    r.fulfill({ status: 403, json: { message: "Access denied" } }),
  );
  await hit(p, "Import dataset");
  await expect(p.getByRole("alert")).toContainText("confirm edit access");
  await p.unroute("**/status");
  await hit(p, "Import dataset");
  await expect(rows(p)).toHaveCount(6);
  await hit(p, "Save to canvas");
  await expect(tile(p)).toBeVisible();
  await saved(p);
  await p.reload();
  await hit(p, "Walks");
  await hit(p, "Data lab");
  await p.locator(".savedCharts .row").click();
  await hit(p, "Rebuild in Data lab");
  await expect(p.locator(".rebuild")).toContainText("match");
});
test("viewer can inspect a shared chart but cannot import, revise or save", async ({
  page: p,
  browser,
}) => {
  const viewer = await browser.newPage();
  const register = async (page, name) => {
    await page.goto("/?account");
    await hit(page, "Create a local account");
    await value(page, "Username", name);
    await value(page, "Password", randomUUID());
    await hit(page, "Create account");
    await expect(btn(page, "New project")).toBeVisible();
  };
  try {
    await register(p, "walkowner");
    await hit(p, "New workspace");
    await value(p, "Workspace name", "Route team");
    await hit(p, "Create workspace");
    await expect(p.getByRole("heading", { name: "Route team" })).toBeVisible();
    await hit(p, "New project");
    await value(p, "Project name", "At noon");
    await value(p, "Research question", "How much shade?");
    await hit(p, "Create project");
    await hit(p, "At noon");
    await hit(p, "Data lab");
    await hit(p, "Import dataset");
    await hit(p, "Save to canvas");
    await expect(tile(p)).toBeVisible();
    await saved(p);
    await p.getByRole("button", { name: /^Workspaces/ }).click();
    await register(viewer, "walkviewer");
    await hit(p, "Manage access");
    await value(p, "Existing username", "walkviewer");
    await hit(p, "Grant access");
    await expect(btn(p, "Revoke access for walkviewer")).toBeVisible();
    await hit(viewer, "Refresh workspaces");
    await viewer.getByRole("button", { name: /Route team/ }).click();
    await hit(viewer, "At noon");
    await hit(viewer, "Shortcuts");
    await expect(btn(viewer, "Run New note")).toHaveCount(0);
    await expect(btn(viewer, "Run Import a file")).toHaveCount(0);
    await expect(btn(viewer, "Run Open graph")).toBeVisible();
    await hit(viewer, "Back");
    await tile(viewer).click();
    await expect(btn(viewer, "Cite result in brief")).toHaveCount(0);
    await hit(viewer, "Rebuild in Data lab");
    await expect(viewer.locator(".rebuild")).toContainText("match");
    await expect(btn(viewer, "Import CSV")).toHaveCount(0);
    await expect(btn(viewer, "Save to canvas")).toHaveCount(0);
    await hit(viewer, "Table");
    await expect(viewer.getByRole("grid")).toHaveAttribute(
      "aria-readonly",
      "true",
    );
    await expect(input(viewer, "Cell value or formula")).toHaveCount(0);
  } finally {
    await viewer.close();
  }
});

test("A filtered Atlas chart cites the archived release, filter and exact row", async ({
  page: p,
}) => {
  await p.goto("/?atlas");
  await input(p, "Minimum temperature").selectOption("900");
  await p.locator(".atlasTransfer summary").click();
  await p.locator(".atlasTransfer button").first().click();
  await hit(p, "Save to canvas");
  await p.getByTitle("Open Mean daily high by County", { exact: true }).click();
  await hit(p, "Show data table");
  await input(p, "Result to cite").selectOption("0");
  await hit(p, "Cite result in brief");
  await saved(p);
  const manifest = JSON.parse(await out(p, /Evidence manifest/));
  expect(manifest.citations.at(-1)).toMatchObject({
    row: 1,
    atlas: { minimum: 900, index: 42, mode: "month", unit: "F" },
    unit: "°F",
    revision: 1,
    climate: "climdiv-tmaxcy-v1.0.0-20261207",
    boundaries: "cb_2025_us_county_5m",
  });
});

test("Account Atlas transfers require current edit access and retain source on reload", async ({
  page: p,
}) => {
  await p.goto("/?account");
  await hit(p, "Create a local account");
  await value(p, "Username", "atlasowner");
  await value(p, "Password", randomUUID());
  await hit(p, "Create account");
  await hit(p, "New project");
  await value(p, "Project name", "Climate");
  await value(p, "Research question", "Which month?");
  await hit(p, "Create project");
  await hit(p, "Climate");
  await hit(p, "Atlas");
  await hit(p, "San Francisco");
  await p.locator(".atlasTransfer summary").click();
  await p.route("**/status", (r) =>
    r.fulfill({ status: 403, json: { message: "Access denied" } }),
  );
  await hit(p, "July 2024 · 9 counties");
  await expect(p.getByRole("alert")).toContainText("confirm edit access");
  await p.unroute("**/status");
  await hit(p, "July 2024 · 9 counties");
  await expect(rows(p)).toHaveCount(9);
  await saved(p);
  await p.reload();
  await hit(p, "Climate");
  await hit(p, "Data lab");
  await hit(p, "Original in Atlas");
  await expect(btn(p, "San Francisco")).toHaveAttribute("aria-pressed", "true");
});

test("Parquet preview and bounded read-only SQL execute on the imported revision", async ({
  page: p,
}) => {
  await inspect(p);
  await attach(p, "broken", "bad.parquet");
  await expect(p.getByRole("alert")).toContainText("Parquet");
  await p
    .locator(".dataLab input[type=file]")
    .setInputFiles("tests/fixtures/walk.parquet");
  await hit(p, "Import dataset");
  await hit(p, "SQL");
  const field = p.getByRole("textbox", { name: "SQL query" });
  await field.fill(
    "SELECT Route, SUM(Minutes) FROM observations GROUP BY Route ORDER BY Route",
  );
  await hit(p, "Run query");
  await expect(p.locator(".sqlOutput tbody tr").last()).toHaveText("Park20");
  await field.fill("DELETE FROM observations");
  await hit(p, "Run query");
  await expect(p.getByRole("alert")).toContainText("single SELECT");
  await field.fill("SELECT * FROM observations");
  await hit(p, "Run query");
  await expect(p.locator(".sqlOutput tbody tr")).toHaveCount(3);
  await axe(p);
});
