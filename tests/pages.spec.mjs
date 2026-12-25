import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
const button = (p, name) => p.getByRole("button", { name, exact: true });
const hit = (p, name) => button(p, name).click();
const input = (p, label, value) =>
  p.getByLabel(label, { exact: true }).fill(value);
const shot = async (p, file) => {
  if (process.env.NOESIS_EVIDENCE)
    await p.screenshot({
      path: process.env.NOESIS_EVIDENCE + "/" + file + ".png",
    });
};
async function axe(page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect
    .soft(
      violations.map((v) => [
        v.id,
        v.nodes.slice(0, 3).map((x) => [x.target, x.failureSummary]),
      ]),
    )
    .toEqual([]);
}
async function register(p, name, password = randomUUID()) {
  p.on("pageerror", (err) => expect.soft(err.message).toBe(""));
  await p.goto("/?account");
  await hit(p, "Create a local account");
  await input(p, "Username", name);
  await input(p, "Password", password);
  await hit(p, "Create account");
  await expect(button(p, "New project")).toBeEnabled();
}
async function create(p, title) {
  await hit(p, "New project");
  await input(p, "Project name", title);
  await input(p, "Research question", "Which evidence supports this claim?");
  await hit(p, "Create project");
  await expect(button(p, title)).toBeVisible();
}
const saved = (p) => expect(p.locator(".save")).toHaveText("Saved");
const lobby = (p) => p.getByRole("button", { name: /^Workspaces/ }).click();
const launch = async (p, title) => {
  await hit(p, title);
  await expect(button(p, "Brief")).toBeVisible();
};

test("Approve a selection in place, open it without a session and withdraw it", async ({
  page: p,
  browser,
}) => {
  const title = "Draft feasibility analysis";
  await register(p, "r" + randomUUID().slice(0, 6));
  await create(p, title);
  await launch(p, title);
  await hit(p, "Brief");
  await input(
    p,
    "Brief in Markdown",
    "Research with a public audience.\n\nPrivate observation.\n\nme@example.com",
  );
  await saved(p);
  await lobby(p);
  await hit(p, "Share and history for " + title);
  await hit(p, "Reader page");
  await input(p, "Reader page title", "Public findings");
  const checks = p.locator(".reviewLine input");
  await expect(checks).toHaveCount(3);
  await expect(checks.last()).toBeDisabled();
  await checks.first().check();
  await hit(p, "Preview as reader");
  const proof = p.frameLocator(".proof iframe");
  await expect(proof.locator("article")).toContainText(
    "Research with a public audience.",
  );
  await expect(proof.locator("body")).not.toContainText("Private observation");
  await expect(button(p, "Release locally")).toBeDisabled();
  await p.locator(".proof input").check();
  await checks.nth(1).check();
  await expect(p.locator("iframe")).toHaveCount(0);
  await checks.nth(1).uncheck();
  await hit(p, "Preview as reader");
  await expect(button(p, "Release locally")).toBeDisabled();
  await p.locator(".proof").scrollIntoViewIfNeeded();
  await shot(p, "stage11-review");
  await axe(p);
  await p.setViewportSize({ width: 375, height: 812 });
  await expect
    .poll(() => p.evaluate(() => document.documentElement.scrollWidth))
    .toBe(375);
  await p.locator(".proof input").check();
  await hit(p, "Release locally");
  const route = await p
    .getByRole("link", { name: "Open reader page" })
    .getAttribute("href");
  const guest = await browser.newPage({ javaScriptEnabled: false });
  try {
    await guest.goto(route);
    await expect(guest.locator("h1")).toHaveText("Public findings");
    await expect(guest.locator("body")).not.toContainText(
      "Private observation",
    );
    await hit(p, "Withdraw page");
    await expect(button(p, "Preview as reader")).toBeVisible();
    expect((await guest.reload()).status()).toBe(404);
  } finally {
    await guest.close();
  }
});

test("Read the example without scripts and navigate from Alameda to the exact source", async ({
  browser,
}) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  try {
    await page.goto("/preview/");
    await page.locator(".sample").click();
    await expect(page).toHaveURL(/bay-area-heat#source-3$/);
    await expect(page.locator(":target")).toContainText("Alameda");
    await expect(page.locator("table tbody tr")).toHaveCount(9);
    await page.getByRole("link", { name: "Overview" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Write a brief",
    );
  } finally {
    await page.close();
  }
});

test("Reader accessibility, phone layout, keyboard and load measurements", async ({
  page: p,
}) => {
  test.setTimeout(60000);
  for (const route of ["/preview/", "/preview/bay-area-heat"]) {
    const home = route.endsWith("/");
    for (const width of [360, 320, 390, 768, 1024, 1440]) {
      await p.setViewportSize({ width, height: 850 });
      if (width === 360) await p.goto(route);
      await p.evaluate(() => document.fonts.ready);
      expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
        width,
      );
      if (width === 360 || width === 1440) {
        await shot(
          p,
          "stage11-" + (home ? "overview" : "example") + "-" + width,
        );
        await axe(p);
      }
      if (width === 360)
        console.log(
          route,
          await p.evaluate(() => {
            const nav = performance.getEntriesByType("navigation")[0];
            const bytes = performance
              .getEntriesByType("resource")
              .reduce((n, r) => n + r.transferSize, nav.transferSize);
            return {
              bytes,
              loadMs: Math.round(nav.loadEventEnd),
              paintMs: Math.round(
                performance.getEntriesByName("first-contentful-paint")[0]
                  ?.startTime,
              ),
            };
          }),
        );
    }
    await p.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    await axe(p);
    await p.emulateMedia({ colorScheme: "light" });
    await p.keyboard.press("Tab");
    await expect(p.getByText("Skip to content")).toBeFocused();
    await p.keyboard.press("Enter");
    await expect(p).toHaveURL(/#content$/);
  }
});

test("Landing demo shows the cited data and brief without scripts at phone width", async ({
  browser,
}) => {
  const p = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 320, height: 820 },
  });
  try {
    await p.goto("/preview/");
    await p.locator('label[for="numbers"]').click();
    await expect(p.locator(".chart tbody tr")).toHaveCount(9);
    await expect(p.locator(".chart")).toBeVisible();
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
      320,
    );
    await p.locator('label[for="brief"]').click();
    await p.locator(".excerpt .cite").first().click();
    await expect(p.locator(":target")).toContainText("Solano");
  } finally {
    await p.close();
  }
});

test("Landing brand returns home and workspace action stays separate", async ({
  page: p,
}) => {
  await p.goto("/preview/#demo");
  await p.locator("header .brand img").click();
  await expect(p).toHaveURL(/\/preview\/$/);
  await p.goto("/preview/#faq");
  await p.locator("footer .brand").press("Enter");
  await expect(p).toHaveURL(/\/preview\/$/);
  await p.getByRole("link", { name: "Open workspace" }).click();
  await expect(button(p, "Canvas")).toBeVisible();
});
