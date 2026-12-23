// Run against the production build served on loopback. No persisted accounts.
import { chromium, expect } from "@playwright/test";
const csv = [
  Array.from({ length: 20 }, (_, i) => (i === 0 ? "Group" : "Value " + i)).join(
    ",",
  ),
  ...Array.from({ length: 2000 }, (_, r) =>
    Array.from({ length: 20 }, (_, c) =>
      c === 0 ? "Site " + (r % 10) : String((r + 1) * c),
    ).join(","),
  ),
].join("\r\n");
const browser = await chromium.launch({
  args: ["--enable-precise-memory-info"],
});
try {
  const p = await browser.newPage({ reducedMotion: "reduce" });
  const hit = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto("http://127.0.0.1:5185/?data", { waitUntil: "networkidle" });
  await p.evaluate(() => {
    window.gaps = [];
    new PerformanceObserver((list) =>
      window.gaps.push(...list.getEntries().map((e) => e.duration)),
    ).observe({ type: "longtask" });
    window.started = performance.now();
    window.before = performance.memory.usedJSHeapSize;
  });
  await p.locator(".dataLab input[type=file]").setInputFiles({
    name: "wide.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });
  await expect(p.locator(".fileHeading")).toContainText("2000 rows");
  await hit("Import dataset");
  await expect(p.locator(".resultBar")).toHaveCount(10);
  await hit("Table");
  await expect(p.getByRole("gridcell")).toHaveCount(800);
  await p
    .locator("td")
    .filter({ hasText: "Site 0" })
    .first()
    .press("Control+End");
  await expect(p.locator(".sheetGrid td").last()).toBeFocused();
  await expect(p.locator(".sheetGrid td").last()).toHaveText("38000");
  await p.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  console.log(
    "40,000 cells,",
    Buffer.byteLength(csv),
    "bytes",
    await p.evaluate(() => ({
      durationMs: Math.round(performance.now() - window.started),
      longTasksMs: window.gaps,
      beforeMiB: window.before / 1048576,
      afterMiB: performance.memory.usedJSHeapSize / 1048576,
    })),
  );
  const cancel = await p.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const button = (text) =>
          [...document.querySelectorAll(".dataLab button")].find(
            (b) => b.textContent.trim() === text,
          );
        const limit = setTimeout(
          () => reject(Error("Cancel unavailable")),
          3000,
        );
        const observe = new MutationObserver(() => {
          const stop = button("Cancel");
          if (!stop) return;
          observe.disconnect();
          const start = performance.now();
          stop.click();
          requestAnimationFrame(() => {
            clearTimeout(limit);
            resolve(performance.now() - start);
          });
        });
        observe.observe(document.querySelector(".dataLab"), {
          subtree: true,
          childList: true,
        });
        button("Chart").click();
      }),
  );
  await expect(p.getByRole("alert")).toContainText("Cancelled");
  console.log("Cancel to next frame, ms", cancel);
  await hit("Retry calculation");
  await expect(p.locator(".resultBar")).toHaveCount(10);
} finally {
  await browser.close();
}
