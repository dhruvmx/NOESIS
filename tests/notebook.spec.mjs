import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { randomUUID, createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
const btn = (p, name) => p.getByRole("button", { name, exact: true });
const click = (p, name) => btn(p, name).click();
const cell = (p, n = 1) => p.getByLabel("Cell " + n + " code", { exact: true });
const save = (p) => expect(p.locator(".save")).toHaveText("Saved");
const start = async (p) => {
  await p.goto("/?notebook");
  await expect(cell(p)).toBeVisible();
};
const run = async (p) => {
  await click(p, "Run all");
  await expect(p.locator(".nbMeter")).toContainText(/Run complete|Reproduced/, {
    timeout: 7500,
  });
};
async function single(p, text) {
  await cell(p).fill(text);
  if (await btn(p, "Remove cell 2").count()) await click(p, "Remove cell 2");
}
async function shot(p, name) {
  if (process.env.NOESIS_EVIDENCE) {
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({
      path: process.env.NOESIS_EVIDENCE + "/" + name + ".png",
      style: ".statusLine{visibility:hidden}",
    });
  }
}
async function inspect(p) {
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
async function saveSample(p) {
  await start(p);
  await run(p);
  await click(p, "Save run & data");
  await expect(btn(p, "Export snapshot")).toBeVisible();
  await save(p);
}
async function download(p) {
  const get = p.waitForEvent("download");
  await click(p, "Export snapshot");
  await click(p, "Download snapshot");
  return JSON.parse(await readFile(await (await get).path(), "utf8"));
}
async function restore(p, obj) {
  await p.goto("/");
  await click(p, "Settings");
  await click(p, "Restore project");
  await p.locator(".taskPage input[type=file]").setInputFiles({
    name: "replay.noesis.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(obj)),
  });
}
test.beforeEach(async ({ page: p }) =>
  p.on("pageerror", (e) => expect.soft(e.message).toBe("")),
);
test("two isolated profiles reproduce a saved analysis from the minimal portable project", async ({
  page: p,
  browser,
}) => {
  await saveSample(p);
  await expect(p.locator(".nbOutput").first()).toContainText("10.58823529");
  await expect(p.locator(".nbOutput").last()).toContainText("Canal path");
  await expect(p.locator(".nbLogs")).toContainText("17 of 18 rows used");
  await expect(p.locator(".nbNotice")).toHaveCount(0);
  await shot(p, "stage7-results");
  await inspect(p);
  const pkg = await download(p);
  expect(pkg.schema).toBe(4);
  expect(pkg.project.items).toHaveLength(3);
  expect(JSON.stringify(pkg)).not.toContain("urban heat");
  const book = pkg.project.items.find((i) => i.book).book;
  expect(book.run.outputs[1].values.map((x) => x.value)).toEqual([
    8, 12, 6, 14, 17, 4.5,
  ]);
  const clean = await browser.newPage();
  let launched = 0;
  clean.on("request", (r) => {
    if (r.url().endsWith("notebook-frame.html")) launched++;
  });
  try {
    await restore(clean, pkg);
    await click(clean, "Restore as new project");
    await save(clean);
    await click(clean, "Notebook");
    await expect(clean.locator(".nbMeter")).toContainText("Not rerun");
    expect(launched).toBe(0);
    await run(clean);
    await expect(clean.locator(".nbMeter")).toContainText("Reproduced");
    expect(launched).toBe(1);
    await click(clean, "Save run");
    await expect(clean.locator(".nbSaved")).toHaveCount(2);
    await save(clean);
    const replay = await download(clean);
    expect(replay.project.items.find((i) => i.book).book.run.outputs).toEqual(
      book.run.outputs,
    );
    book.cells[0] = "print('changed')";
    await restore(clean, pkg);
    await expect(clean.getByRole("alert")).toContainText("Cannot verify");
    await expect(btn(clean, "Restore as new project")).toBeDisabled();
  } finally {
    await clean.close();
  }
});
test("navigation protects unsaved code and drafts never include a stale run", async ({
  page: p,
}) => {
  await start(p);
  await run(p);
  await single(p, 'emit("Own result",42)');
  await expect(p.locator(".save")).toHaveText("Unsaved");
  await click(p, "Graph");
  await expect(p.locator(".decision")).toContainText("unsaved code");
  await click(p, "Keep editing");
  await expect(cell(p)).toHaveValue('emit("Own result",42)');
  await click(p, "Save draft & data");
  await save(p);
  const draft = (await download(p)).project.items.find((i) => i.book).book;
  expect(draft.run).toBeUndefined();
  expect(draft.cells).toEqual(['emit("Own result",42)']);
  await click(p, "Graph");
  await expect(cell(p)).toHaveCount(0);
  await click(p, "Notebook");
  await run(p);
  await expect(p.locator(".nbOutput")).toContainText("42");
  await click(p, "Save run");
  await save(p);
  await expect(p.locator(".nbSaved")).toHaveCount(2);
  await p.reload();
  await expect(cell(p)).toHaveAttribute("readonly", "");
  await expect(p.locator(".nbOutput")).toContainText("Own result");
});
test("an imported output is checked on replay and engine changes mark it stale", async ({
  page: p,
}) => {
  await saveSample(p);
  const pkg = await download(p);
  const prior = pkg.project.items.find((i) => i.book).book.run;
  prior.outputs[0].values[0].value = 99;
  await restore(p, pkg);
  await click(p, "Restore as new project");
  await save(p);
  await click(p, "Notebook");
  await expect(p.locator(".nbMeter")).toContainText("Not rerun");
  await click(p, "Run all");
  await expect(p.locator(".nbMeter")).toContainText("Results differ");
  await expect(p.locator(".nbOutput").first()).toContainText("10.58823529");
  prior.worker = "0".repeat(64);
  await restore(p, pkg);
  await click(p, "Restore as new project");
  await save(p);
  await click(p, "Notebook");
  await expect(p.locator(".nbCaution")).toContainText("runtime changed");
});
test("guest has no DOM, parent, account, browser storage or network access", async ({
  page: p,
}) => {
  const calls = [];
  p.on("request", (r) => {
    if (/^(https:)|\/api\//.test(r.url())) calls.push(r.url());
  });
  await start(p);
  await p.evaluate(() => localStorage.setItem("private-test", "private-value"));
  await single(
    p,
    'print([typeof window,typeof parent,typeof document,typeof localStorage,typeof indexedDB,typeof process,typeof Date,typeof WebSocket,typeof fetch,typeof postMessage].join(","))',
  );
  await run(p);
  await expect(p.locator(".nbLogs pre")).toHaveText(
    Array(10).fill("undefined").join(","),
  );
  await single(p, 'fetch("https://example.invalid/noesis-test")');
  await click(p, "Run all");
  await expect(p.getByRole("alert")).toContainText("fetch");
  expect(calls).toEqual([]);
  await expect(p.locator("iframe")).toHaveCount(0);
  await single(p, 'emit("Rows", rows.length, "rows")');
  await run(p);
  await expect(p.locator(".nbOutput")).toContainText("18");
});
test("stop a live loop, enforce time and heap limits, then retry with a new runtime", async ({
  page: p,
}) => {
  await start(p);
  await single(p, "while (true) {}");
  await click(p, "Run all");
  await expect(p.locator(".nbMeter")).toContainText("Running cell");
  await expect(p.locator("iframe")).toHaveAttribute("sandbox", "allow-scripts");
  const frame = p
    .frames()
    .find((f) => f.url().endsWith("/notebook-frame.html"));
  expect(
    await frame.evaluate(() => {
      const status = [self.origin];
      for (const access of [
        () => parent.document,
        () => document.cookie,
        () => localStorage.length,
      ]) {
        try {
          access();
          status.push("exposed");
        } catch (e) {
          status.push(e.name);
        }
      }
      return status;
    }),
  ).toEqual(["null", "SecurityError", "SecurityError", "SecurityError"]);
  const now = Date.now();
  await click(p, "Stop");
  await expect(p.getByRole("alert")).toContainText("Run stopped");
  console.log("Loop stop, ms", Date.now() - now);
  await expect(p.locator("iframe")).toHaveCount(0);
  await click(p, "Run all");
  await expect(p.getByRole("alert")).toContainText("Time limit", {
    timeout: 7000,
  });
  await single(p, "const a = new ArrayBuffer(16 * 1024 * 1024)");
  await click(p, "Run all");
  await expect(p.getByRole("alert")).toContainText(/memory limit/i);
  await shot(p, "stage7-error");
  await single(p, 'emit("Restored",1)');
  await run(p);
  await expect(p.locator(".nbOutput")).toContainText("Restored");
});
test("custom imports remain inert even with valid hashes, no trust bits in packages", async ({
  page: p,
  browser,
}) => {
  await start(p);
  await single(p, 'print("Local code")');
  await run(p);
  await click(p, "Save run & data");
  await save(p);
  const pkg = await download(p);
  const record = pkg.project.items.find((i) => i.book);
  record.book.cells = ["while(true){}"];
  record.book.run.code = createHash("sha256")
    .update(JSON.stringify([42, record.book.cells]))
    .digest("hex");
  const fresh = await browser.newPage();
  const launched = [];
  fresh.on("request", (r) => {
    if (r.url().includes("notebook-frame.html")) launched.push(r.url());
  });
  try {
    await restore(fresh, pkg);
    await click(fresh, "Restore as new project");
    await click(fresh, "Notebook");
    await expect(fresh.locator(".nbCaution")).toContainText("locked");
    await expect(cell(fresh)).toHaveAttribute("readonly", "");
    await expect(btn(fresh, "Run all")).toHaveCount(0);
    await cell(fresh).press("Control+Enter");
    await expect(fresh.locator(".nbOutput")).toContainText("Local code");
    expect(launched).toEqual([]);
    await click(fresh, "New notebook");
    await expect(cell(fresh)).not.toHaveValue("while(true){}");
  } finally {
    await fresh.close();
  }
});
test("seed, output caps, editable cells, stale state and failed-cell recovery", async ({
  page: p,
}) => {
  await start(p);
  await single(
    p,
    'for(let i=0;i<60;i++){ print("log"); emit("Sample",Math.random()) }',
  );
  await run(p);
  await expect(p.locator(".nbOutput tr")).toHaveCount(24);
  await expect(p.locator(".nbOutput")).toContainText("Output truncated");
  await expect(p.locator(".nbLogs")).toContainText("12");
  const first = await p.locator(".nbOutput td").first().textContent();
  await run(p);
  await expect(p.locator(".nbMeter")).toContainText("Reproduced");
  await p.getByLabel("Random seed").fill("100");
  await expect(p.locator(".nbCaution")).toContainText("Stale output");
  await run(p);
  expect(await p.locator(".nbOutput td").first().textContent()).not.toBe(first);
  await click(p, "Add cell");
  await cell(p, 2).fill("badCall()");
  await click(p, "Run all");
  await expect(p.getByRole("alert")).toContainText("Cell 2");
  await expect(p.locator(".nbCell").first().locator("tr")).toHaveCount(24);
  await cell(p, 2).fill('print("ok")');
  await click(p, "Move cell 2 up");
  await expect(cell(p)).toHaveValue('print("ok")');
  await cell(p).press("Control+Enter");
  await expect(p.locator(".nbMeter")).toContainText("Run complete");
});
test("dataset revisions keep the old run, new selection marks stale and reruns", async ({
  page: p,
}) => {
  await saveSample(p);
  await click(p, "Open Data lab");
  await click(p, "Table");
  await p.getByRole("gridcell", { name: "B1 · 9", exact: true }).click();
  await p.getByLabel("Cell value or formula").fill("0");
  await click(p, "Apply");
  await click(p, "Save revision 2");
  await expect(p.locator(".labTools")).toContainText("Revision 2");
  await save(p);
  await click(p, "Notebook");
  await expect(p.getByText(/Stale input/)).toContainText("Revision 2");
  await p
    .getByRole("combobox", { name: "Input dataset" })
    .selectOption({ index: 0 });
  await expect(p.locator(".nbCaution")).toContainText("Stale output");
  await expect(p.locator(".nbMeter")).toContainText("Stale output");
  await run(p);
  await expect(
    p.locator(".nbOutput").last().locator("tr").first(),
  ).toContainText("5 min");
  await click(p, "Save run");
  await expect(p.locator(".nbSaved")).toHaveCount(2);
  await save(p);
  await click(p, "Graph");
  await expect(p.locator("main")).toContainText("items");
});
test("local account checks permissions and preserves a notebook on reopen", async ({
  page: p,
}) => {
  await p.goto("/?account");
  await click(p, "Create a local account");
  await p.getByLabel("Username", { exact: true }).fill("nbowner");
  await p.getByLabel("Password", { exact: true }).fill(randomUUID());
  await click(p, "Create account");
  await click(p, "New project");
  await p.getByLabel("Project name").fill("Sampling");
  await p.getByLabel("Research question").fill("Which walk?");
  await click(p, "Create project");
  await click(p, "Sampling");
  await click(p, "Notebook");
  await p.route("**/status", (r) =>
    r.fulfill({ status: 403, json: { message: "Access denied" } }),
  );
  await click(p, "Run all");
  await expect(p.getByRole("alert")).toContainText("confirm access");
  await p.unroute("**/status");
  await run(p);
  await click(p, "Save run & data");
  await expect(btn(p, "Export snapshot")).toBeVisible();
  await save(p);
  await p.reload();
  await click(p, "Sampling");
  await click(p, "Notebook");
  await expect(p.locator(".nbMeter")).toContainText("Not rerun");
  await run(p);
  await expect(p.locator(".nbMeter")).toContainText("Reproduced");
});
test.describe("phone notebook", () => {
  test.use({ hasTouch: true });
  test("dark mode, keyboard, touch and 320px reflow", async ({ page: p }) => {
    await start(p);
    await shot(p, "stage7-editor");
    await inspect(p);
    await p.evaluate(() => localStorage.setItem("theme", "Dark"));
    await p.reload();
    await p.setViewportSize({ width: 390, height: 844 });
    await btn(p, "Run all").tap();
    await expect(p.locator(".nbMeter")).toContainText("Run complete");
    await shot(p, "stage7-phone");
    for (const width of [1280, 1024, 810, 767, 390, 360, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await expect
        .poll(() =>
          p
            .locator(".nbPage")
            .evaluate((el) => el.scrollWidth - el.clientWidth),
        )
        .toBeLessThanOrEqual(1);
      await expect(p.locator(".nbAside")).toHaveCSS("position", "static");
    }
    await inspect(p);
    await p.emulateMedia({ forcedColors: "active" });
    await expect(cell(p)).toBeVisible();
    expect((await cell(p).boundingBox())?.height).toBeGreaterThan(40);
  });
});
