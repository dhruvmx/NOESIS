// Optional performance exercise. Start the built service with npm start first.
// Use a fresh, anonymous Chromium context and no account or network providers.
import { chromium, expect } from "@playwright/test";
import { item, project, connect } from "../src/domain.ts";

const size = 10000;
const data = project("Graph benchmark", "What is linked?");
for (let n = 1; n < size; n++)
  data.items.push(item("note", "Item " + n, "Synthetic text."));
for (let j = 0; j < 3 * size; j++) {
  const neighbor = (j + 1 + Math.floor(j / size) * 71) % size;
  data.links.push(connect(data.items[j % size].id, data.items[neighbor].id));
}
const origin = "http://127.0.0.1:5185";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  await page.route("**/*", (route) => {
    const address = new URL(route.request().url());
    if (address.origin !== origin || address.pathname.startsWith("/api/"))
      return route.abort();
    return route.continue();
  });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto(origin + "/");
  await click("Settings");
  await click("Restore project");
  await page.locator(".taskPage input[type=file]").setInputFiles({
    name: "benchmark.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ schema: 1, project: data })),
  });
  await click("Restore as new project");
  await expect(page.locator("button.project")).toContainText(data.title);
  await expect(page.locator(".save")).toHaveText("Saved");
  await page.evaluate(() => {
    window.stalls = [];
    new PerformanceObserver((entries) =>
      entries
        .getEntries()
        .forEach((e) => window.stalls.push(Math.round(e.duration))),
    ).observe({ type: "longtask" });
  });
  const paint = () =>
    page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
  const start = performance.now();
  await click("Graph");
  await expect(page.locator(".networkCount")).toHaveText(
    "10000 items · 30000 links",
  );
  await page.locator(".networkMap[data-ready=true]").waitFor();
  await paint();
  const loaded = performance.now();
  await page.mouse.move(285, 168);
  await page.mouse.down();
  await page.mouse.move(610, 325, { steps: 15 });
  await page.mouse.up();
  const released = performance.now();
  await paint();
  const painted = performance.now();
  const stalls = await page.evaluate(() => window.stalls);
  await page.getByLabel("Find in graph").fill("Item 9987");
  await expect(page.locator(".networkCount")).toHaveText("1 item · 0 links");
  console.log({
    items: size,
    links: data.links.length,
    openMs: Math.round(loaded - start),
    drag15InputsMs: Math.round(released - loaded),
    dragThroughRepaintMs: Math.round(painted - loaded),
    longTasksMs: stalls,
  });
} finally {
  await browser.close();
}
