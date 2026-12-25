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
test.beforeEach(async ({ page: p }) =>
  p.on("pageerror", (e) => expect.soft(e.message).toBe("")),
);
test("Published map and table stay in sync across dates, units, keyboard selection and zoom", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1440, height: 900 });
  const req = p.waitForResponse("**/bay.json");
  await p.goto("/?atlas");
  expect((await req).headers()["cache-control"]).toContain("no-store");
  const county = p.locator('[data-code="06075"]');
  await expect(county).toHaveAccessibleName("San Francisco · 74.6 °F");
  await expect(p.locator(".countyTable tr").nth(1)).toContainText("Solano96.7");
  await shot(p, "stage8-atlas");
  await inspect(p);
  await p.locator('[data-code="06095"]').click();
  await expect(p.locator(".geoReadout")).toContainText("Solano");
  await county.focus();
  await p.keyboard.press("Space");
  await expect(btn(p, "San Francisco")).toHaveAttribute("aria-pressed", "true");
  await hit(p, "°C");
  await expect(county).toHaveAccessibleName("San Francisco · 23.7 °C");
  await expect(p.locator(".geoReadout")).toContainText("23.7 °C");
  await hit(p, "Zoom to county");
  await hit(p, "Show all counties");
  await hit(p, "°F");
  await p.getByLabel("Observation year").selectOption("2023");
  await hit(p, "Feb");
  await expect(county).toHaveAccessibleName("San Francisco · 56.4 °F");
  await expect(p.locator("tr[data-picked=true] td")).toHaveText("56.4");
  await p.getByLabel("Minimum temperature").selectOption("950");
  await expect(btn(p, "Cite in brief")).toHaveCount(0);
  await hit(p, "Clear filter");
  await hit(p, "Alameda");
  await expect(p.locator('[data-code="06001"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
test("A citation reopens the selected observation, method and version across profiles", async ({
  page: p,
  browser,
}) => {
  await p.goto("/?atlas");
  await hit(p, "San Francisco");
  await hit(p, "°C");
  await hit(p, "Cite in brief");
  await expect(p.locator("article")).toContainText("23.7 °C");
  await reopen(p, "Open in Atlas");
  await expect(p.locator(".geoMethod p").first()).toBeVisible();
  await expect(p.locator(".geoReadout")).toContainText("06075");
  await hit(p, "Save to canvas");
  const data = await backup(p);
  expect(data.schema).toBe(5);
  expect(data.project.items.filter((i) => i.site)).toHaveLength(1);
  const fresh = await browser.newPage();
  try {
    await restore(fresh, data);
    await hit(fresh, "Restore as new project");
    await expect(fresh.locator(".save")).toHaveText("Saved");
    await hit(fresh, "Brief");
    await reopen(fresh, "Open in Atlas");
    await expect(fresh.locator(".geoReadout")).toContainText("23.7 °C");
    await expect(fresh.locator(".geoMethod")).toContainText("20261207");
    await restore(fresh, { ...data, schema: 4 });
    await expect(btn(fresh, "Restore as new project")).toBeDisabled();
  } finally {
    await fresh.close();
  }
});
test("Offline, altered and throttled boundaries keep the ranked table usable with manual retries", async ({
  page: p,
}) => {
  let calls = 0;
  await p.route("**/bay.json", (r) => {
    calls++;
    return calls === 1
      ? r.abort()
      : calls === 2
        ? r.fulfill({ json: { shapes: [] } })
        : calls === 3
          ? r.fulfill({ status: 429, headers: { "Retry-After": "2" } })
          : r.continue();
  });
  await p.goto("/?atlas");
  await expect(p.locator(".mapMissing")).toContainText("unavailable");
  await hit(p, "Napa");
  await expect(p.locator(".geoReadout")).toContainText("95.2 °F");
  await hit(p, "Retry map");
  await expect(p.locator(".mapMissing")).toContainText("unavailable");
  await hit(p, "Retry map");
  await expect(p.locator(".mapMissing button")).toBeDisabled();
  await expect(btn(p, "Retry map")).toBeEnabled();
  expect(calls).toBe(3);
  await hit(p, "Retry map");
  await expect(p.locator('[data-code="06055"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
test("Phone atlas reflows to 320px with reduced motion and keyboard support", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.goto("/?atlas");
  await expect(p.locator(".countyMap")).toBeVisible();
  await shot(p, "stage8-phone");
  await fits(p);
  await inspect(p);
  await p.setViewportSize({ width: 320, height: 720 });
  await hit(p, "Jan");
  await hit(p, "Marin");
  await fits(p);
  await expect(p.locator(".geoReadout")).toContainText("Marin");
});

test("Atlas selection round-trips through Data lab, Notebook and backup", async ({
  page: p,
  browser,
}) => {
  await p.goto("/?atlas");
  await hit(p, "°C");
  await hit(p, "San Francisco");
  await hit(p, "County ↕");
  await expect(p.locator(".countyTable tbody tr").first()).toContainText(
    "Alameda",
  );
  await p.setViewportSize({ width: 360, height: 820 });
  const transfer = p.locator(".atlasTransfer summary");
  await transfer.click();
  await fits(p);
  await shot(p, "audit-transfer");
  await inspect(p);
  await hit(p, "July 2024 · 9 counties");
  const options = p.getByLabel("Dataset revision").locator("option");
  await expect(options).toHaveCount(1);
  await hit(p, "Original in Atlas");
  await expect(btn(p, "San Francisco")).toHaveAttribute("aria-pressed", "true");
  await transfer.click();
  await hit(p, "July 2024 · 9 counties");
  await expect(options).toHaveCount(1);
  await hit(p, "Original in Atlas");
  await transfer.click();
  await hit(p, "San Francisco · 2021–2025");
  await expect(options).toHaveCount(2);
  await p.setViewportSize({ width: 1360, height: 900 });
  await hit(p, "New notebook");
  await hit(p, "Run all");
  await expect(p.locator(".nbMeter")).toContainText("Run complete", {
    timeout: 8000,
  });
  await hit(p, "Save run");
  const obj = await backup(p);
  const trend = obj.project.items.find((i) => i.sheet?.atlas?.mode === "trend");
  expect(trend.sheet.raw).toContain("2024-07,23.7,06075,San Francisco");
  const q = await browser.newPage();
  try {
    await restore(q, obj);
    await hit(q, "Restore as new project");
    await expect(q.locator(".save")).toHaveText("Saved");
  } finally {
    await q.close();
  }
});

test("Terrain follows county selection and exposes the same cross section as a table", async ({
  page: p,
}) => {
  await p.goto("/?atlas");
  await p.locator(".relief > summary").click();
  await p.getByRole("slider", { name: /Cross section/ }).press("Home");
  await expect(p.locator(".terrainBody")).toContainText("north");
  await p.locator(".terrainBody summary").click();
  await expect(p.locator(".terrainBody tbody tr")).toHaveCount(33);
  await hit(p, "San Francisco");
  await expect(p.locator(".relief > summary")).toContainText("San Francisco");
  await p.setViewportSize({ width: 320, height: 840 });
  await fits(p);
  await inspect(p);
});
