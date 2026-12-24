// Opt-in Chromium probe. CPU throttling approximates a slower device.
// Timing is descriptive and should be compared on the same machine.
import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { once } from "node:events";
const server = spawn(process.execPath, ["serve.mjs"], {
  windowsHide: true,
  env: { ...process.env, NOESIS_DATA: ":memory:", NOESIS_PORT: "5197" },
});
const ready = Promise.race([
  once(server.stdout, "data"),
  once(server, "exit").then(() => {
    throw Error("Server unavailable");
  }),
]);
let browser;
try {
  await ready;
  browser = await chromium.launch({ args: ["--disable-gpu"] });
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const cdp = await p.context().newCDPSession(p);
  const outside = [];
  p.on("request", (req) => {
    if (
      /^https?:/.test(req.url()) &&
      !req.url().startsWith("http://127.0.0.1:5197/")
    )
      outside.push(req.url());
  });
  for (const rate of [1, 4]) {
    await cdp.send("Emulation.setCPUThrottlingRate", { rate });
    await p.goto("http://127.0.0.1:5197/?shadows");
    await p.locator(".shadeScene").waitFor();
    for (const view of ["3D", "Plan", "Atlas"]) {
      if (view !== "3D")
        await p
          .getByRole("button", {
            name: view === "Atlas" ? "Back to Atlas" : view,
            exact: true,
          })
          .click();
      if (view === "Atlas") await p.locator(".countyMap").waitFor();
      else await p.locator(".studyControl").first().scrollIntoViewIfNeeded();
      const metric = await p.evaluate(async (view) => {
        const input = document.querySelector(
          'input[aria-label="Proposed height"]',
        );
        const setter = Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value",
        ).set;
        const months = document.querySelectorAll(".geoMonths button");
        const frame = () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => resolve(performance.now())),
          );
        const times = [];
        await frame();
        for (let n = 0; n < 72; n++) {
          const start = performance.now(),
            height = 12 + Math.abs(14 - (n % 28));
          if (input) {
            setter.call(input, String(height));
            input.dispatchEvent(new Event("input", { bubbles: true }));
          } else months[n % 12].click();
          const end = await frame();
          if (
            input
              ? !document
                  .querySelector(".sceneTop strong")
                  .textContent.includes(height + " m")
              : months[n % 12].getAttribute("aria-pressed") !== "true"
          )
            throw Error(view + " did not commit input");
          if (n >= 12) times.push(end - start);
        }
        times.sort((a, b) => a - b);
        return {
          samples: times.length,
          p50: times[29].toFixed(1),
          p95: times[56].toFixed(1),
          max: times.at(-1).toFixed(1),
        };
      }, view);
      console.log(
        view,
        rate + "x CPU · input to next animation frame in ms",
        metric,
      );
    }
  }
  expect(outside).toEqual([]);
} finally {
  await browser?.close();
  server.kill();
}
