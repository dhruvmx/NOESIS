import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import fs from "node:fs/promises";
import { project, item } from "../src/domain.ts";
const first = "tests/fixtures/walk-1.pdf",
  revision = "tests/fixtures/walk-2.pdf";
const btn = (p, name) => p.getByRole("button", { name, exact: true });
const click = (p, name) => btn(p, name).click();
const label = (p, name) => p.getByLabel(name, { exact: true });
const fill = (p, name, value) => label(p, name).fill(value);
const file = (p, path) => p.locator('input[type="file"]').setInputFiles(path);
const upload = async (p) => {
  await click(p, "Import image or document");
  await file(p, first);
  await click(p, "Add to project");
  await p.getByTitle("Open walk-1", { exact: true }).click();
};
const shot = async (p, name) => {
  if (process.env.NOESIS_EVIDENCE)
    await p.screenshot({
      path: process.env.NOESIS_EVIDENCE + "/" + name + ".png",
    });
};
const saved = async (p) => expect(p.locator(".save")).toContainText("Saved");
const grab = async (p, pattern) => {
  const result = p.waitForEvent("download");
  await p.getByRole("button", { name: pattern }).click();
  return fs.readFile(await (await result).path());
};
async function axe(p) {
  const r = await new AxeBuilder({ page: p }).analyze();
  console.log(
    "axe",
    r.violations.map((x) => x.id),
  );
  expect
    .soft(
      r.violations.map((x) => [
        x.id,
        x.nodes.slice(0, 3).map((n) => [n.target, n.failureSummary]),
      ]),
    )
    .toEqual([]);
}
const load = async (p, data) => {
  // Downloads can complete before React has dismissed the export dialog.
  await expect(p.locator("dialog[open]")).toHaveCount(0);
  await expect(btn(p, "Brief")).toBeVisible();
  await p.keyboard.press("Control+k");
  await expect(label(p, "Search")).toBeFocused();
  await click(p, "Restore project");
  await file(
    p,
    typeof data === "string"
      ? data
      : {
          name: "test.json",
          mimeType: "application/json",
          buffer: Buffer.from(JSON.stringify(data)),
        },
  );
};
test.beforeEach(async ({ page: p }) => {
  p.on("pageerror", (e) => expect.soft(e.message).toBe(""));
  await p.goto("/", { waitUntil: "networkidle" });
});
test("precise second occurrence survives edition change, metadata edits, export and restore", async ({
  page: p,
}) => {
  await upload(p);
  await expect(p.locator(".glyphs span").first()).toBeVisible();
  await expect(p.locator(".pageStatus")).toHaveCount(0);
  const line = p.getByText("Shade follows the curb.", { exact: true }).last();
  const box = await line.boundingBox();
  await p.mouse.move(box.x + 1, box.y + box.height / 2);
  await p.mouse.down();
  await p.mouse.move(box.x + box.width - 1, box.y + box.height / 2, {
    steps: 8,
  });
  await p.mouse.up();
  await expect(p.locator(".capture mark")).toHaveText(
    "Shade follows the curb.",
  );
  await expect(p.locator(".region")).toHaveCount(1);
  const pos = async () =>
    p.locator(".region").evaluate((e) => {
      const r = e.getBoundingClientRect(),
        p = e.closest(".paper").getBoundingClientRect();
      return [
        (r.x - p.x) / p.width,
        (r.y - p.y) / p.height,
        r.width / p.width,
        r.height / p.height,
      ];
    });
  const [x, y, w] = await pos();
  expect(x).toBeCloseTo(280 / 540, 2);
  expect(y).toBeCloseTo(0.315, 1);
  expect(w).toBeGreaterThan(0.24);
  await fill(
    p,
    "Interpretation",
    "The second observation describes the west side.",
  );
  await shot(p, "reading");
  await axe(p);
  await click(p, "Save highlight");
  await p.getByTitle("Open walk-1", { exact: true }).click();
  await click(p, "Edit item");
  await fill(p, "Author", "Field team");
  await fill(p, "Year", "2026");
  await fill(p, "Citation title", "Street observations");
  await click(p, "Save changes");
  await p.getByTitle("Open walk-1", { exact: true }).click();
  await p.locator(".metadata summary").click();
  await expect(p.locator(".metadata")).toContainText("Field team");
  await click(p, "Add revised PDF");
  await file(p, first);
  await expect(p.getByRole("alert")).toContainText("already");
  await file(p, revision);
  await click(p, "Add edition");
  await saved(p);
  await click(p, "Fit canvas (0)");
  await p.getByTitle("Open walk-1", { exact: true }).click();
  await label(p, "View edition").selectOption({ index: 1 });
  await expect(label(p, "Page text")).toHaveValue(/Shade reaches/);
  await click(p, "Close");
  await click(p, "Brief");
  await fill(p, "Brief in Markdown", "A second bench faces the road. ");
  await click(p, "Cite");
  await p.locator(".picker .row").filter({ hasText: "Shade follows" }).click();
  await click(p, "Preview");
  await expect(p.locator(".cite")).toContainText("Field team");
  await click(p, "[1]");
  await expect(p.locator(".region")).toHaveCount(1);
  expect((await pos())[0]).toBeCloseTo(x, 2);
  await shot(p, "citation");
  expect(await grab(p, /Download original PDF/)).toEqual(
    await fs.readFile(first),
  );
  await click(p, "Close");
  await click(p, "Export");
  const backup = JSON.parse(
    (await grab(p, /Private project backup/)).toString(),
  );
  if (process.env.NOESIS_EVIDENCE)
    await fs.writeFile(
      process.env.NOESIS_EVIDENCE + "/example.noesis.json",
      JSON.stringify(backup),
    );
  expect(backup.assets).toHaveLength(2);
  expect(
    backup.project.items.find((i) => i.file === "walk-1.pdf").audit,
  ).toHaveLength(3);
  const corrupt = structuredClone(backup);
  corrupt.assets[0].data = backup.assets[1].data;
  await load(p, corrupt);
  await expect(p.getByRole("alert")).toContainText("Cannot verify");
  await expect(btn(p, "Restore as new project")).toBeDisabled();
  await click(p, "Cancel");
  await load(p, backup);
  await click(p, "Restore as new project");
  await saved(p);
  await p.reload();
  await click(p, "Brief");
  await p.locator(".cite").click();
  await expect(p.locator(".sourceText mark")).toHaveText(
    "Shade follows the curb.",
  );
  await expect(p.locator(".region")).toHaveCount(1);
  expect((await pos())[0]).toBeCloseTo(x, 2);
  expect(await grab(p, /Download original PDF/)).toEqual(
    await fs.readFile(first),
  );
});
test("rotated page, zoom and Unicode ranges via keyboard, responsive PDF reader", async ({
  page: p,
}) => {
  await upload(p);
  await click(p, "Next page");
  const area = label(p, "Page text");
  const unchanged = await area.inputValue();
  await area.focus();
  await area.press("Control+Home");
  await area.press("X");
  await area.press("Delete");
  await expect(area).toHaveValue(unchanged);
  await area.press("Control+Home");
  for (let j = 0; j < 4; j++) await area.press("Shift+ArrowRight");
  await expect(p.locator(".capture mark")).toHaveText("C I");
  await expect(p.locator(".region")).toHaveCount(1);
  await shot(p, "rotated");
  const mark = p.locator(".region");
  const pos = await mark.boundingBox();
  expect(pos.height).toBeGreaterThan(pos.width);
  await label(p, "PDF zoom").selectOption("2");
  await expect
    .poll(async () => (await mark.boundingBox())?.height || 0)
    .toBeGreaterThan(pos.height * 1.8);
  await label(p, "PDF zoom").selectOption("1");
  await click(p, "Next page");
  await area.focus();
  await area.press("Control+End");
  const raw = await area.inputValue();
  const end = raw.indexOf("Café") + 4;
  expect(end).toBeGreaterThan(4);
  await area.evaluate((el, n) => el.setSelectionRange(n, n), end);
  for (let j = 0; j < 4; j++) await area.press("Shift+ArrowLeft");
  await expect(p.locator(".capture mark")).toHaveText("Café");
  await expect(mark).toHaveCount(1);
  await click(p, "Save highlight");
  await p.getByTitle("Open Café", { exact: true }).click();
  await expect(mark).toHaveCount(1);
  await click(p, "Close");
  await click(p, "Settings");
  await p.getByLabel("Appearance").selectOption("Dark");
  await click(p, "Close");
  await p.getByTitle("Open Café", { exact: true }).click();
  for (const width of [1440, 1024, 768, 640, 390, 360, 320]) {
    await p.setViewportSize({ width, height: 840 });
    await expect
      .poll(() =>
        p.locator(".pagePort").evaluate((el) => {
          const paper = el.querySelector(".paper"),
            hit = el.querySelector(".region");
          if (!paper || !hit || el.querySelector(".pageStatus")) return false;
          return (
            Math.abs(paper.clientWidth - Math.min(el.clientWidth - 36, 900)) < 1
          );
        }),
      )
      .toBe(true);
    await expect(mark).toBeInViewport();
    await expect(mark).toHaveCount(1);
    await expect
      .poll(() =>
        p.locator("dialog").evaluate((d) => d.scrollWidth - d.clientWidth),
      )
      .toBeLessThanOrEqual(1);
    await expect(btn(p, "Download original PDF")).toBeInViewport();
    if ([1440, 390, 320].includes(width)) await shot(p, "reader-" + width);
    if (width === 390) await axe(p);
  }
});
test("failed write can retry and recover the whole tab draft after reload", async ({
  page: p,
}) => {
  const fail = () =>
    p.evaluate(() => {
      const proto = IDBObjectStore.prototype,
        original = proto.put;
      proto.put = function (data, key) {
        if (key === "stage2") {
          proto.put = original;
          this.transaction.abort();
          return;
        }
        return original.apply(this, arguments);
      };
    });
  await click(p, "Brief");
  await fail();
  await fill(p, "Brief in Markdown", "Do not lose this.");
  await expect(p.getByRole("alert")).toContainText("Storage failed");
  await click(p, "Retry save");
  await saved(p);
  await p.reload();
  await click(p, "Brief");
  await expect(label(p, "Brief in Markdown")).toHaveValue("Do not lose this.");
  await fail();
  await fill(p, "Brief in Markdown", "A newer unsaved edit");
  await expect(p.getByRole("alert")).toContainText("Storage failed");
  await expect
    .poll(() => p.evaluate(() => sessionStorage.getItem("noesis:pending")))
    .toContain("newer");
  await p.reload();
  await expect(p.getByRole("alert")).toContainText("Recovered");
  await click(p, "Compare changes");
  await expect(p.locator(".versions")).toContainText("Do not lose this.");
  await expect(p.locator(".versions")).toContainText("A newer unsaved edit");
  await click(p, "Keep both");
  await saved(p);
  await p.reload();
  await click(p, "Brief");
  await expect(label(p, "Brief in Markdown")).toHaveValue(
    "A newer unsaved edit",
  );
});
test("stale tab preserves both versions and detects a second race during review", async ({
  page: p,
  context,
}) => {
  await click(p, "Brief");
  const other = await context.newPage();
  await other.goto("/", { waitUntil: "networkidle" });
  await click(other, "Brief");
  await fill(p, "Brief in Markdown", "Saved by the first tab");
  await saved(p);
  await fill(other, "Brief in Markdown", "My independent conclusion");
  await click(other, "Compare changes");
  await expect(other.locator(".versions")).toContainText(
    "Saved by the first tab",
  );
  await expect(other.locator(".versions")).toContainText(
    "My independent conclusion",
  );
  await shot(other, "compare");
  await axe(other);
  await fill(p, "Brief in Markdown", "Updated during comparison");
  await saved(p);
  await click(other, "Keep both");
  await expect(other.getByRole("alert")).toContainText("another tab");
  await click(other, "Compare changes");
  await expect(other.locator(".versions")).toContainText(
    "Updated during comparison",
  );
  await click(other, "Keep both");
  await saved(other);
  await other.reload();
  await click(other, "Brief");
  await expect(label(other, "Brief in Markdown")).toHaveValue(
    "My independent conclusion",
  );
  await p.reload();
  await click(p, "Urban heat & walking");
  await click(p, "Brief");
  await expect(label(p, "Brief in Markdown")).toHaveValue(
    "Updated during comparison",
  );
});
test("unfinished note resumes after reload and disappears on commit", async ({
  page: p,
}) => {
  await p.keyboard.press("n");
  await fill(p, "Title", "Unfinished finding");
  await fill(p, "Note (Markdown)", "Wait for a field count.");
  await expect(p.getByText("Draft kept in this tab")).toBeVisible();
  await p.reload();
  await saved(p);
  await p.keyboard.press("n");
  await click(p, "Resume draft");
  await expect(p.getByRole("textbox", { name: "Note (Markdown)" })).toHaveValue(
    "Wait for a field count.",
  );
  await click(p, "Save note");
  await saved(p);
  await p.reload();
  await saved(p);
  await p.keyboard.press("n");
  await expect(label(p, "Title")).toHaveValue("");
  await expect(btn(p, "Resume draft")).toHaveCount(0);
  await click(p, "Cancel");
  await click(p, "List");
  await expect(
    p.locator(".listrow").filter({ hasText: "Unfinished finding" }),
  ).toHaveCount(1);
});
test("restore Stage 1, edit structured blocks, reorder and preserve citation identities", async ({
  page: p,
}) => {
  await load(p, "tests/fixtures/stage1.json");
  await click(p, "Restore as new project");
  await click(p, "Brief");
  const before = await label(p, "Brief in Markdown").inputValue();
  await click(p, "Blocks");
  await shot(p, "blocks");
  await axe(p);
  await click(p, "Markdown");
  await expect(label(p, "Brief in Markdown")).toHaveValue(before);
  await click(p, "Blocks");
  await click(p, "Move block 3 up");
  await p.getByRole("combobox", { name: "Block 2 type" }).selectOption("Quote");
  await click(p, "Add block");
  await fill(p, "Block 4 text", "Inspect the evidence. ");
  await click(p, "Cite");
  await p.locator(".picker .passage").first().click();
  await expect(label(p, "Block 4 text")).toHaveValue(
    /Inspect the evidence. \[\^2\]/,
  );
  await click(p, "Markdown");
  await expect(label(p, "Brief in Markdown")).toHaveValue(/\n> In Madison/);
  await saved(p);
  await p.reload();
  await click(p, "Brief");
  await click(p, "Preview");
  await btn(p, "[1]").first().click();
  await expect(p.locator(".sourceText mark")).toContainText("40%");
});
test("10,000 real list records have bounded rendering, keyboard search and filters", async ({
  page: p,
}) => {
  const data = project("Research archive", "Which observations matter?");
  for (let j = 1; j < 10000; j++)
    data.items.push(item("note", "Finding " + j, "Field observation " + j));
  await load(p, { schema: 1, project: data });
  await click(p, "Restore as new project");
  await click(p, "List");
  await expect(p.locator(".listrow")).toHaveCount(50);
  await label(p, "Results page").selectOption("200");
  await expect(p.locator(".pages")).toContainText("9951");
  const samples = [];
  for (const j of [
    9999, 3028, 1634, 4023, 7921, 4451, 6598, 9954, 1123, 1007,
  ]) {
    const start = performance.now();
    await fill(p, "Filter items", "observation " + j);
    await expect(p.locator(".listrow")).toHaveCount(1);
    await expect(p.locator(".listrow")).toContainText("Finding " + j);
    samples.push(performance.now() - start);
  }
  console.log(
    "10k filter fill through DOM assertions in ms",
    samples.map(Math.round),
  );
  expect(Math.max(...samples)).toBeLessThan(1000);
  await p.keyboard.press("Control+k");
  await fill(p, "Search", "observation 9854");
  await p.keyboard.press("Tab");
  await p.keyboard.press("Enter");
  await expect(p.locator(".reader")).toContainText("Finding 9854");
});
test("upgrading the Stage 1 storage key leaves a working rollback snapshot", async ({
  page: p,
}) => {
  const fixture = JSON.parse(
    await fs.readFile("tests/fixtures/stage1.json", "utf8"),
  ).project;
  fixture.title = "Legacy working copy";
  await p.evaluate(async (project) => {
    const db = await new Promise((resolve) => {
      const r = indexedDB.open("visual-research-desk", 1);
      r.onsuccess = () => resolve(r.result);
    });
    const tx = db.transaction("workspace", "readwrite"),
      store = tx.objectStore("workspace");
    // Isolated Playwright context. Replace the generated example with the prior build's snapshot.
    store.delete("stage2");
    store.put(
      { version: 12, data: { current: project.id, projects: [project] } },
      "current",
    );
    await new Promise((resolve) => (tx.oncomplete = resolve));
    db.close();
  }, fixture);
  await p.reload();
  await click(p, "Brief");
  await expect(p.locator("article h1")).toHaveText("Legacy working copy");
  await p.locator(".cite").last().click();
  await expect(p.locator(".sourceText mark")).toContainText("40%");
  await click(p, "Close");
  await fill(p, "Brief in Markdown", "A new draft after migration");
  await saved(p);
  const result = await p.evaluate(async () => {
    const db = await new Promise((resolve) => {
      const r = indexedDB.open("visual-research-desk", 1);
      r.onsuccess = () => resolve(r.result);
    });
    const read = (k) =>
      new Promise((resolve) => {
        const r = db.transaction("workspace").objectStore("workspace").get(k);
        r.onsuccess = () => resolve(r.result);
      });
    const old = await read("current"),
      next = await read("stage2");
    db.close();
    return [
      old.version,
      old.data.projects[0].brief,
      next.data.projects[0].brief,
    ];
  });
  expect(result).toEqual([12, fixture.brief, "A new draft after migration"]);
});
test("failed lookup and cancelled import can be retried without side effects", async ({
  page: p,
}) => {
  let calls = 0;
  await p.route("https://api.crossref.org/**", (r) => {
    calls++;
    return r.fulfill(
      calls === 1
        ? {
            status: 429,
            headers: {
              "Retry-After": "1",
              "Access-Control-Expose-Headers": "Retry-After",
            },
            body: "busy",
          }
        : {
            json: {
              message: {
                DOI: "10.1000/testing",
                type: "journal-article",
                title: ["Example metadata"],
              },
            },
          },
    );
  });
  await p.keyboard.press("Control+k");
  await click(p.getByRole("dialog"), "Add link or DOI");
  await fill(p, "URL or DOI", "10.1000/testing");
  expect(calls).toBe(0);
  await click(p, "Look up in Crossref");
  await expect(p.getByRole("alert")).toContainText("busy");
  await click(p, "Look up in Crossref");
  await expect(p.getByRole("alert")).toContainText("wait");
  expect(calls).toBe(1);
  await expect
    .poll(async () => {
      if (calls === 1) await click(p, "Look up in Crossref");
      return calls;
    })
    .toBe(2);
  await expect(label(p, "Title")).toHaveValue("Example metadata");
  await click(p, "Cancel");
  await click(p, "Import image or document");
  await file(p, first);
  await click(p, "Cancel");
  await expect(p.getByTitle("Open walk-1")).toHaveCount(0);
  await upload(p);
  await click(p, "Close");
  await expect(p.getByTitle("Open walk-1")).toHaveCount(1);
});
test("source on edition two produces a distinct reference and accessible missing-anchor state", async ({
  page: p,
}) => {
  await click(p, "New project");
  await fill(p, "Project name", "Field notes");
  await fill(p, "Research question", "Where is the shade?");
  await click(p, "Create project");
  await upload(p);
  await click(p, "Add revised PDF");
  await file(p, revision);
  await click(p, "Add edition");
  await p.getByTitle("Open walk-2 · Ed. 2").click();
  await click(p, "Select whole passage");
  await click(p, "Save highlight");
  await click(p, "Brief");
  await click(p, "Cite");
  await p.locator(".picker .passage").click();
  await expect(p.locator(".cite")).toContainText("ed. 2");
  await click(p, "Export");
  const csl = JSON.parse((await grab(p, /Source library/)).toString());
  expect(csl.map((x) => x.edition)).toEqual(["1", "2"]);
  await click(p, "Export");
  const backup = JSON.parse(
    (await grab(p, /Private project backup/)).toString(),
  );
  const anchor = backup.project.items.find((i) => i.anchor).anchor;
  expect(anchor.revision).toBe(2);
  expect(anchor.quote).toContain("Shade reaches");
  anchor.revision = 1;
  await load(p, backup);
  await click(p, "Restore as new project");
  await click(p, "Brief");
  await expect(p.getByRole("alert")).toContainText("lost its source");
  await click(p, "Preview");
  await expect(p.locator("article")).toContainText("Unresolved citation");
});
test("review example has three navigable claims, two immutable PDFs and a portable backup", async ({
  page: p,
}) => {
  await p.goto("/?example=pdf");
  await click(p, "Open PDF example");
  await expect(p.locator(".inlinecite")).toHaveCount(3);
  await shot(p, "review-brief");
  await axe(p);
  for (const [n, quote, edition] of [
    [1, "Shade follows the curb.", 1],
    [2, "An awning shelters the café.", 1],
    [3, "Shade reaches the street.", 2],
  ]) {
    await btn(p, "[" + n + "]").press("Enter");
    await expect(p.locator(".sourceText mark")).toHaveText(quote);
    await expect(p.locator(".fileStamp")).toContainText("Edition " + edition);
    await expect(p.locator(".region").first()).toBeVisible();
    if (n === 1) {
      await shot(p, "review-reader");
      await axe(p);
    }
    await p.keyboard.press("Escape");
    await expect(btn(p, "[" + n + "]")).toBeFocused();
  }
  await click(p, "Export");
  const manifest = JSON.parse((await grab(p, /Evidence manifest/)).toString());
  expect(manifest.citations.map((x) => x.edition)).toEqual([1, 1, 2]);
  expect(manifest.excluded.length).toBe(2);
  expect(JSON.stringify(manifest)).not.toContain("Shade follows");
  await click(p, "Export");
  const copy = JSON.parse((await grab(p, /Private project backup/)).toString());
  expect(copy.assets.length).toBe(2);
  await load(p, copy);
  await click(p, "Restore as new project");
  await click(p, "Brief");
  await click(p, "Preview");
  await click(p, "[2]");
  await expect(p.locator(".sourceText mark")).toHaveText(
    "An awning shelters the café.",
  );
  await expect(p.locator(".region").first()).toBeVisible();
});
test("lightweight routes stay local and new source controls reflow at phone widths", async ({
  page: p,
}) => {
  const resources = await p.evaluate(() =>
    performance.getEntriesByType("resource").map((x) => x.name),
  );
  expect(
    resources.some(
      (x) => x.includes("assets/pdf") || x.includes("field-study"),
    ),
  ).toBeFalsy();
  expect(
    resources.every((x) => x.startsWith(new URL(p.url()).origin + "/")),
  ).toBeTruthy();
  await upload(p);
  for (const width of [768, 390, 320]) {
    await p.setViewportSize({ width, height: 720 });
    await expect(btn(p, "Download original PDF")).toBeInViewport();
    await expect(label(p, "Page text")).toHaveValue(/Shade follows/);
    await expect
      .poll(() =>
        p.locator("dialog").evaluate((el) => el.scrollWidth - el.clientWidth),
      )
      .toBeLessThanOrEqual(1);
  }
  await click(p, "Select whole passage");
  await expect(btn(p, "Save highlight")).toBeEnabled();
  await click(p, "Close");
  await click(p, "Brief");
  await click(p, "Blocks");
  await expect
    .poll(() =>
      p
        .locator(".document, .block, article")
        .evaluateAll((els) =>
          Math.max(...els.map((el) => el.scrollWidth - el.clientWidth)),
        ),
    )
    .toBeLessThanOrEqual(1);
  await axe(p);
});
