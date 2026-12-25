import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
const button = (p, name) => p.getByRole("button", { name, exact: true });
const hit = (p, name) => button(p, name).click();
async function settle(p) {
  await p.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    await Promise.allSettled(
      document
        .getAnimations()
        .filter((x) => x.effect?.getTiming().iterations !== Infinity)
        .map((x) => x.finished),
    );
  });
}
async function shot(p, name) {
  if (process.env.NOESIS_EVIDENCE)
    await p.screenshot({
      path: process.env.NOESIS_EVIDENCE + "/" + name + ".png",
    });
}
test.beforeEach(({ page: p }) => {
  p.on("dialog", (d) => {
    expect.soft(d.type()).toBe("beforeunload");
    void d.dismiss();
  });
  p.on("pageerror", (e) => expect.soft(e.message).toBe(""));
});
test.describe("motion enabled", () => {
  test.use({ reducedMotion: "no-preference" });
  test("navigation settles on the selected view, keyboard opens a full settings page and returns focus", async ({
    page: p,
  }) => {
    await p.goto("/");
    await hit(p, "List");
    await hit(p, "Graph");
    await hit(p, "Brief");
    await hit(p, "Canvas");
    const active = button(p, "Canvas");
    await expect(active).toHaveAttribute("aria-pressed", "true");
    const highlight = p.locator("header .segmentSurface");
    await expect(highlight).toHaveCount(1);
    await expect
      .poll(async () =>
        Math.abs(
          (await highlight.boundingBox()).x - (await active.boundingBox()).x,
        ),
      )
      .toBeLessThan(1);
    await button(p, "Add").focus();
    await p.keyboard.press("Enter");
    await expect(button(p, "Add")).toHaveAttribute("aria-expanded", "true");
    await expect(button(p, "New note")).toBeVisible();
    await p.keyboard.press("Tab");
    await expect(button(p, "New note")).toBeFocused();
    await p.keyboard.press("ArrowRight");
    await expect(
      button(p.locator(".actionList"), "Add link or DOI"),
    ).toBeFocused();
    await p.keyboard.press("End");
    await expect(p.locator(".actionList button").last()).toBeFocused();
    await p.keyboard.press("Escape");
    await expect(button(p, "Add")).toBeFocused();
    await hit(p, "Settings");
    const task = p.locator(".taskPage");
    await expect(task.locator(".taskBody")).toHaveCSS(
      "animation-name",
      "content-in",
    );
    await settle(p);
    const box = await task.boundingBox();
    expect(box.x + box.width).toBeCloseTo(p.viewportSize().width, 0);
    expect(box.height).toEqual(p.viewportSize().height);
    expect(box.x).toBe(0);
    await expect(task).toHaveCSS("position", "static");
    await expect(
      p.locator("dialog,[role=dialog],[aria-modal=true],.scrim"),
    ).toHaveCount(0);
    await expect(p.locator(".board")).toBeHidden();
    await shot(p, "stage12-settings");
    await p.keyboard.press("Escape");
    await expect(task).toHaveCount(0);
    await expect(button(p, "Settings")).toBeFocused();
  });
  test("in-flow choices preserve edits and privacy on Escape, cancel and discard", async ({
    page: p,
  }) => {
    await p.goto("/?notebook");
    await hit(p, "Run all");
    await expect(p.locator(".nbMeter")).toContainText("Run complete");
    await expect
      .poll(() => p.locator(".nbPage").evaluate((el) => el.scrollTop))
      .toBe(0);
    await hit(p, "Graph");
    await expect(button(p, "Keep editing")).toBeFocused();
    await settle(p);
    await shot(p, "stage7-inline");
    await expect(p.locator(".nbName")).toBeInViewport({ ratio: 0.99 });
    await p.keyboard.press("Escape");
    await expect(button(p, "Graph")).toBeFocused();
    await expect(p.locator(".nbOutput").first()).toContainText("10.58823529");
    await hit(p, "Save run & data");
    await expect(button(p, "Export snapshot")).toBeVisible();
    const downloads = [];
    p.on("download", (d) => downloads.push(d));
    await hit(p, "Export snapshot");
    await expect(button(p, "Cancel")).toBeFocused();
    await hit(p, "Cancel");
    expect(downloads).toEqual([]);
    await p.getByLabel("Cell 1 code", { exact: true }).fill("print(99)");
    await hit(p, "Reset example");
    await expect(p.locator(".decision")).toContainText("Reset the cells");
    await hit(p, "Replace cells");
    await expect(p.getByLabel("Cell 1 code", { exact: true })).toHaveValue(
      /const observed/,
    );
    await p.getByLabel("Random seed").fill("12");
    await hit(p, "List");
    await hit(p, "Discard changes");
    await expect(p.locator(".listitem").first()).toBeVisible();
  });
  test("the action tray stays in flow at phone and desktop widths", async ({
    page: p,
  }) => {
    await p.goto("/");
    await hit(p, "Add");
    await settle(p);
    for (const width of [1440, 1180, 1050, 900, 768, 767, 390, 320]) {
      await p.setViewportSize({ width, height: 820 });
      await settle(p);
      const tray = p.locator(".actionList");
      await expect(tray).toBeVisible();
      expect(
        await tray.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(1);
      const b = await tray.boundingBox();
      expect(
        (await p.locator(".board").boundingBox()).y,
      ).toBeGreaterThanOrEqual(b.y + b.height - 1);
      if (width === 390) await shot(p, "stage7-actions");
    }
    await hit(p, "New note");
    await expect(p.locator(".taskPage")).toBeVisible();
    await settle(p);
    expect(
      await p
        .locator(".taskPage")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
    await hit(p, "Back");
    await expect(button(p, "Add")).toBeFocused();
  });
});
test("reduced motion, dark mode and keyboard focus keep decisions accessible", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.addInitScript(() => {
    if (window === window.top) localStorage.setItem("theme", "Dark");
  });
  await p.goto("/?notebook");
  await hit(p, "Run all");
  await expect(p.locator(".nbMeter")).toContainText("Run complete");
  await hit(p, "List");
  await expect(button(p, "Keep editing")).toBeFocused();
  await expect(p.locator(".decision")).toHaveCSS("animation-name", "none");
  await expect(button(p, "Discard changes")).toHaveCSS(
    "transition-duration",
    "0s",
  );
  const violations = (await new AxeBuilder({ page: p }).analyze()).violations;
  expect(violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual(
    [],
  );
  await hit(p, "Keep editing");
  await hit(p, "Add");
  await expect(button(p, "New note")).toBeVisible();
  await hit(p, "New note");
  await expect(p.locator(".taskBody")).toHaveCSS("animation-name", "none");
  await p.keyboard.press("Escape");
  await expect(p.locator(".taskPage")).toHaveCount(0);
});
test("Task pages preserve canvas framing and mobile navigation occupies the whole page", async ({
  page: p,
}) => {
  await p.goto("/");
  await hit(p, "Zoom in");
  const transform = () =>
    p.locator(".plane").evaluate((el) => el.style.transform);
  const original = await transform();
  await hit(p, "Settings");
  await expect(p.getByRole("main")).toHaveCount(1);
  await expect(button(p, "Back")).toBeFocused();
  const check = async () => {
    const { violations } = await new AxeBuilder({ page: p }).analyze();
    expect
      .soft(violations.map((v) => [v.id, v.nodes.map((n) => n.target)]))
      .toEqual([]);
  };
  await check();
  await hit(p, "Dark");
  await expect(button(p, "Dark")).toHaveAttribute("aria-pressed", "true");
  await shot(p, "stage12-dark");
  await check();
  await hit(p, "Light");
  await hit(p, "Export current project");
  await expect(p.locator(".taskPage h1")).toHaveText("Export project");
  await hit(p, "Back");
  await settle(p);
  await expect(button(p, "Settings")).toBeFocused();
  expect(await transform()).toBe(original);
  await p.setViewportSize({ width: 360, height: 800 });
  await hit(p, "Open sidebar");
  const nav = p.locator("aside");
  await expect(nav).toHaveCSS("position", "static");
  await expect(p.locator(".board")).toBeHidden();
  await expect(button(p, "Collapse sidebar")).toBeFocused();
  expect((await nav.boundingBox()).width).toBe(360);
  await shot(p, "stage12-navigation");
  await p.keyboard.press("Escape");
  await expect(button(p, "Open sidebar")).toBeFocused();
  await hit(p, "Open sidebar");
  await hit(p, "Settings");
  await expect(nav).toHaveCount(0);
  await shot(p, "stage12-settings-phone");
  await hit(p, "Back");
  await expect(button(p, "Open sidebar")).toBeFocused();
  await hit(p, "Add");
  await hit(p, "New note");
  await shot(p, "stage12-note");
  await check();
  await expect(
    p.locator("dialog,[role=dialog],[aria-modal=true],.scrim"),
  ).toHaveCount(0);
});

test("The connection guide takes a row and focus mode returns to the same workspace", async ({
  page: p,
}) => {
  await p.goto("/");
  await hit(p, "Focus mode");
  await expect(p.locator("main > header")).toBeHidden();
  await hit(p, "Exit focus mode");
  await hit(p, "Connect items");
  const guide = p.locator(".connectGuide");
  await expect(guide).toBeVisible();
  const bounds = await guide.boundingBox();
  expect((await p.locator(".surface").boundingBox()).y).toBeGreaterThanOrEqual(
    bounds.y + bounds.height - 1,
  );
  await hit(p, "Cancel");
  await expect(guide).toHaveCount(0);
  await expect(p.locator("main > header")).toBeVisible();
});

test("The mark and name return to the active project home, including unsaved notebook protection", async ({
  page: p,
}) => {
  await p.goto("/?notebook");
  const home = button(p, "NOESIS workspace home");
  const project = await p.locator(".project").innerText();
  await hit(p, "Run all");
  await expect(p.locator(".nbMeter")).toContainText("Run complete");
  await home.locator("img").click();
  await hit(p, "Keep editing");
  await expect(p.locator(".nbMeter")).toContainText("Run complete");
  await home.click();
  await hit(p, "Discard changes");
  await expect(button(p, "Canvas")).toHaveAttribute("aria-pressed", "true");
  await hit(p, "Graph");
  await home.press("Enter");
  await expect(button(p, "Canvas")).toHaveAttribute("aria-pressed", "true");
  await hit(p, "Settings");
  await home.click();
  await expect(p.locator(".taskPage")).toHaveCount(0);
  await p.setViewportSize({ width: 390, height: 800 });
  await hit(p, "Graph");
  await hit(p, "Open sidebar");
  await home.click();
  await expect(button(p, "List")).toHaveAttribute("aria-pressed", "true");
  await expect(p.locator(".project")).toHaveText(project);
});
