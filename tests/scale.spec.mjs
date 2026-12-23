import { test, expect } from "@playwright/test";
import { item, project, place, connect } from "../src/domain.ts";
test("inspect a 500-placement 1000-edge project", async ({ page }) => {
  const p = project("Large board", "Where is the evidence?");
  for (let j = 1; j < 500; j++) {
    const i = item(
      "note",
      "Finding " + j,
      "Sample observation for the board benchmark.",
    );
    p.items.push(i);
    p.boxes.push(place(i, (j % 25) * 365, Math.floor(j / 25) * 275));
  }
  for (let j = 0; j < 500; j++)
    for (const offset of [1, 25])
      p.links.push(connect(p.items[j].id, p.items[(j + offset) % 500].id));
  await page.goto("/", { waitUntil: "networkidle" });
  await page.keyboard.press("Control+k");
  await page.getByRole("button", { name: "Restore project" }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "benchmark.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ schema: 1, project: p })),
  });
  await page.getByText("Restore as new project").click();
  await expect(page.locator(".tile")).toHaveCount(500);
  await expect(page.locator(".edges g")).toHaveCount(1000);
  await page.getByTitle("Reset to 100%").click();
  await page.getByRole("button", { name: "Pan (H)" }).click();
  await page.mouse.move(400, 400);
  await page.mouse.down();
  const sample = async () =>
    page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame((t) => resolve(t))),
    );
  await page.evaluate(() => {
    window.panTrace = [];
    let last = "";
    const plane = document.querySelector(".plane");
    function record(t) {
      if (!window.panTrace) return;
      const transform = plane.style.transform;
      if (transform !== last) {
        window.panTrace.push(t);
        last = transform;
      }
      requestAnimationFrame(record);
    }
    requestAnimationFrame(record);
  });
  const times = [await sample()];
  for (let j = 0; j < 24; j++) {
    await page.mouse.move(400 + j * 12, 400 - j * 5);
    times.push(await sample());
  }
  await page.mouse.up();
  const trace = await page.evaluate(() => {
    const r = window.panTrace;
    window.panTrace = null;
    return r;
  });
  expect(trace.length).toBeGreaterThan(10);
  console.log("Distinct pan updates", trace.length);
  const start = await page.evaluate(() => performance.now());
  await page.mouse.move(400, 400);
  await page.mouse.down();
  await page.mouse.move(720, 520, { steps: 40 });
  await page.mouse.up();
  const end = await page.evaluate(() => performance.now());
  console.log("Continuous drag inputs/sec", (40000 / (end - start)).toFixed(1));
  console.log(
    "Pan samples/sec (includes browser automation overhead)",
    (24000 / (times.at(-1) - times[0])).toFixed(1),
    "max gap (ms)",
    Math.max(...times.slice(1).map((t, j) => t - times[j])).toFixed(1),
  );
  await page.keyboard.press("v");
  const tile = page.getByTitle("Open Finding 262", { exact: true });
  await tile.focus();
  const rect = await tile.boundingBox();
  await tile.press("ArrowRight");
  await expect
    .poll(async () => Math.round((await tile.boundingBox()).x - rect.x))
    .toBe(10);
  await tile.press("Enter");
  await expect(page.locator(".reader h3")).toHaveText("Finding 262");
  await page.keyboard.press("Escape");
  await expect(tile).toBeFocused();
  await page.getByRole("button", { name: "List", exact: true }).click();
  await page.getByLabel("Filter items").fill("Finding 358");
  await expect(page.locator(".listrow")).toHaveCount(1);
});
