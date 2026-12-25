// Start the built service on port 5185. The browser uses fresh profiles.
// All account writes below use a separate in-memory test service.
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { fixture } from "./accountFixture.mjs";
import { randomUUID } from "node:crypto";
import { item, project } from "../src/domain.ts";
import { gzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const percentile = (list, q) =>
  list.toSorted((a, b) => a - b)[Math.ceil(q * list.length) - 1];
test("10k isolated search and authorized directory", async (t) => {
  const { client } = await fixture(t);
  const actor = client();
  const space =
    "spaces/" +
    (
      await actor("register", "POST", {
        name: "synthetic",
        password: randomUUID(),
      })
    ).spaces[0].id;
  const p = project("Synthetic study", "Which evidence?");
  for (let j = 1; j < 10000; j++)
    p.items.push(item("note", "Finding " + j, "Field observation " + j));
  await actor(space, "PUT", { projects: [p], version: 1, assets: [] });
  assert.equal(
    (await actor(space + "/search", "POST", { q: "Finding" })).length,
    50,
  );
  for (const route of ["search", "overview"]) {
    const times = [];
    for (let n = 0; n < 30; n++) {
      const start = performance.now();
      const result =
        route === "search"
          ? await actor(space + "/search", "POST", {
              q: "Finding " + (9999 - n),
            })
          : await actor(space + "/overview");
      times.push(performance.now() - start);
      assert.equal((result.projects ?? result).length, 1);
    }
    t.diagnostic(
      route +
        " p95 across 30 requests " +
        Math.round(percentile(times, 0.95)) +
        " ms",
    );
  }
});

test("Chromium loopback load samples with fresh browser contexts", async (t) => {
  const assets = [
    ...readFileSync("dist/index.html", "utf8").matchAll(
      /(\/assets\/[^"]+\.js)"/g,
    ),
  ].map((x) => x[1]);
  t.diagnostic(
    "Initial scripts gzip " +
      assets.reduce(
        (size, f) => size + gzipSync(readFileSync("dist" + f)).length,
        0,
      ) +
      " bytes",
  );
  const browser = await chromium.launch();
  t.after(() => browser.close());
  t.diagnostic("Chromium " + browser.version());
  for (const route of ["/preview/", "/preview/bay-area-heat", "/"]) {
    const runs = [];
    for (let n = 0; n < 5; n++) {
      const p = await browser.newPage({
        viewport: { width: 390, height: 844 },
      });
      try {
        await p.addInitScript(() => {
          window.sample = { lcp: 0, shift: 0 };
          new PerformanceObserver((entries) => {
            window.sample.lcp = entries.getEntries().at(-1).startTime;
          }).observe({ type: "largest-contentful-paint", buffered: true });
          new PerformanceObserver((entries) => {
            for (const e of entries.getEntries())
              if (!e.hadRecentInput) window.sample.shift += e.value;
          }).observe({ type: "layout-shift", buffered: true });
        });
        await p.goto("http://127.0.0.1:5185" + route);
        await p
          .locator(route === "/" ? ".listrow" : "h1")
          .first()
          .waitFor();
        await p.evaluate(() => document.fonts.ready);
        const ready = await p.evaluate(() => Math.round(performance.now()));
        await p.evaluate(() => new Promise((r) => setTimeout(r, 500)));
        const sample = await p.evaluate(() => ({
          lcp: Math.round(window.sample.lcp),
          shift: Number(window.sample.shift.toFixed(4)),
        }));
        assert.ok(sample.lcp > 0);
        runs.push({ ready, ...sample });
      } finally {
        await p.close();
      }
    }
    t.diagnostic(
      route +
        " p75 of 5 samples " +
        JSON.stringify(
          Object.fromEntries(
            ["ready", "lcp", "shift"].map((k) => [
              k,
              percentile(
                runs.map((x) => x[k]),
                0.75,
              ),
            ]),
          ),
        ),
    );
  }
});
