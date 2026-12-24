import { test, expect } from "@playwright/test";
import {
  btn,
  hit,
  shot,
  inspect,
  backup,
  restore,
  reopen,
  fits,
} from "./geoHelpers.mjs";
test.use({ launchOptions: { args: ["--disable-gpu"] } });
const slider = (p, name) => p.getByRole("slider", { name });
const output = (p) => p.locator(".shadeReadout strong");
const start = async (p) => {
  await p.goto("/?shadows");
  await expect(output(p)).toHaveText("44.4%");
};
test.beforeEach(async ({ page: p }) =>
  p.on("pageerror", (e) => expect.soft(e.message).toBe("")),
);
test("Compare 3D, plan and table with the same camera scale, baseline and sensitivity", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1440, height: 960 });
  await start(p);
  await expect(p.locator(".studyTable tbody tr")).toHaveCount(4);
  await expect(p.locator(".studyTable tbody tr").nth(1)).toContainText(
    "6.33 m32.0 m²44.4%",
  );
  await shot(p, "stage9-study");
  await inspect(p);
  await hit(p, "Baseline");
  await expect(output(p)).toHaveText("0.0%");
  await expect(p.locator(".studyTable tr[data-picked=true]")).toContainText(
    "Baseline",
  );
  await hit(p, "Plan");
  await expect(slider(p, "Camera angle")).toHaveCount(0);
  await hit(p, "Proposal");
  await expect(output(p)).toHaveText("44.4%");
  await shot(p, "stage9-plan");
  await hit(p, "3D");
  await slider(p, "Camera angle").press("Home");
  await expect(output(p)).toHaveText("44.4%");
  await slider(p, "Proposed height").press("ArrowRight");
  await expect(output(p)).toHaveText("54.0%");
  await slider(p, "Path setback").press("End");
  await expect(output(p)).toHaveText("0.0%");
  await slider(p, "Solar time").press("End");
  await expect(p.locator(".sceneTop")).toContainText("15:00");
  await hit(p, "Reset study");
  await expect(output(p)).toHaveText("44.4%");
  await p.locator(".geoMethod summary").click();
  await expect(p.locator(".geoMethod")).toContainText("37.65° N");
  await p.locator(".studyReport").scrollIntoViewIfNeeded();
  await shot(p, "stage9-table");
});
test("A county and month carry through both directions without a map or live service", async ({
  page: p,
}) => {
  await p.route("**/bay.json", (r) => r.abort());
  await p.goto("/?atlas");
  await hit(p, "San Francisco");
  await hit(p, "Jan");
  await hit(p, "°C");
  await hit(p, "Study shadows");
  await expect(p.locator(".studyLink")).toContainText(
    "San Francisco · January 2024",
  );
  await expect(p.locator(".sceneTop")).toContainText("15 January 2024");
  await expect(output(p)).toHaveText("100.0%");
  await hit(p, "Back to Atlas");
  await expect(p.locator(".geoReadout")).toContainText("06075");
  await expect(p.locator(".geoReadout")).toContainText("°C");
  await hit(p, "Study shadows");
  await hit(p, "Atlas");
  await expect(p.locator(".countyTable")).toBeVisible();
});
test("Cited input, model and results survive restore. Repeated saves reuse the item and edits form a fresh scenario", async ({
  page: p,
  browser,
}) => {
  await start(p);
  await slider(p, "Proposed height").press("ArrowRight");
  await hit(p, "Cite in brief");
  await expect(p.locator("article")).toContainText("54.0%");
  await reopen(p, "Open shadow study");
  await expect(slider(p, "Proposed height")).toHaveValue("23");
  await expect(p.locator(".geoMethod p").first()).toBeVisible();
  await hit(p, "Save to canvas");
  await expect(
    p.getByRole("button", { name: /Open Shadow study/ }).first(),
  ).toBeVisible();
  const data = await backup(p);
  expect(data.schema).toBe(6);
  expect(data.project.items.filter((i) => i.study)).toHaveLength(1);
  const fresh = await browser.newPage();
  try {
    await restore(fresh, data);
    await hit(fresh, "Restore as new project");
    await expect(fresh.locator(".save")).toHaveText("Saved");
    await hit(fresh, "Brief");
    await reopen(fresh, "Open shadow study");
    await expect(output(fresh)).toHaveText("54.0%");
    await slider(fresh, "Solar time").press("ArrowLeft");
    await hit(fresh, "Cite in brief");
    await expect(fresh.locator("article")).toContainText("11:45");
    const copy = await backup(fresh);
    expect(copy.project.items.filter((i) => i.study)).toHaveLength(2);
    await restore(fresh, { ...copy, schema: 5 });
    await expect(btn(fresh, "Restore as new project")).toBeDisabled();
    copy.project.items.find((i) => i.study).study.height = 30;
    await restore(fresh, copy);
    await expect(btn(fresh, "Restore as new project")).toBeDisabled();
  } finally {
    await fresh.close();
  }
});
test("Dark phone and compact screen with reduced motion, controls and printable values", async ({
  page: p,
}) => {
  await p.addInitScript(() => localStorage.setItem("theme", "Dark"));
  await p.setViewportSize({ width: 390, height: 844 });
  await p.emulateMedia({ reducedMotion: "reduce" });
  await start(p);
  await shot(p, "stage9-phone");
  await fits(p);
  await inspect(p);
  await slider(p, "Solar time").press("Home");
  await expect(p.locator(".sceneTop")).toContainText("09:00");
  await p.setViewportSize({ width: 320, height: 700 });
  await hit(p, "Plan");
  await fits(p);
  await p.locator(".studyReport").scrollIntoViewIfNeeded();
  await fits(p);
  await inspect(p);
});
test("Motion-enabled camera can reverse mid-transition without changing the result", async ({
  page: p,
}) => {
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await start(p);
  const first = p.locator(".shadeScene > g").first(),
    m = await first.getAttribute("transform");
  await hit(p, "Plan");
  await expect(first).not.toHaveAttribute("transform", m);
  await hit(p, "3D");
  await expect(first).toHaveAttribute("transform", m);
  await hit(p, "Baseline");
  await hit(p, "Proposal");
  await expect(output(p)).toHaveText("44.4%");
  await expect(btn(p, "Proposal")).toHaveAttribute("aria-pressed", "true");
});
