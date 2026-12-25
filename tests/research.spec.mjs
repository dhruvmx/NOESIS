import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import fs from "node:fs/promises";
import { pdf } from "./pdf.mjs";
const button = (p, name) =>
  name.startsWith("Open ")
    ? p.getByTitle(name, { exact: true })
    : p.getByRole("button", { name, exact: true });
const click = (p, name) => button(p, name).click();
const input = (p, label, value) =>
  p.getByLabel(label, { exact: true }).fill(value);
async function open(p) {
  await p.goto("/", { waitUntil: "networkidle" });
  await expect(button(p, "Canvas")).toBeVisible();
}
async function save(p, name) {
  const pending = p.waitForEvent("download");
  await p.locator(".taskPage").getByRole("button", { name }).click();
  return fs.readFile(await (await pending).path(), "utf8");
}
async function check(p) {
  const result = await new AxeBuilder({ page: p }).analyze();
  const issues = result.violations
    .filter((v) => ["critical", "serious"].includes(v.impact))
    .map((v) => [
      v.id,
      v.nodes.map((n) => [n.target, n.failureSummary]).slice(0, 4),
    ]);
  console.log(
    "axe",
    result.violations.map((v) => v.id),
  );
  expect.soft(issues).toEqual([]);
}
async function file(p, name, buffer, mimeType) {
  await click(p, "Import image or document");
  await p.locator("input[type=file]").setInputFiles({ name, buffer, mimeType });
}
test("new inquiry through highlighted PDF, connected note, export and restored exact source", async ({
  page: p,
}) => {
  await open(p);
  await click(p, "New project");
  await input(p, "Project name", "Study routes");
  await input(p, "Research question", "Which route?");
  await click(p, "Create project");
  await file(p, "walk.pdf", pdf(), "application/pdf");
  await expect(button(p, "Add to project")).toBeEnabled();
  await click(p, "Add to project");
  await click(p, "Open walk");
  await click(p, "Next page");
  await expect(p.locator(".sourceText")).toHaveText("Evidence on page 2.");
  await click(p, "Select whole passage");
  await input(p, "Interpretation", "Check the route");
  await click(p, "Save highlight");
  await p.keyboard.press("n");
  await input(p, "Title", "Short route");
  await input(p, "Note (Markdown)", "**Plan** a visit");
  await click(p, "Save note");
  await click(p, "Open Short route");
  await click(p, "Connect");
  await p
    .getByRole("combobox", { name: "To", exact: true })
    .selectOption({ label: "Evidence on page 2." });
  await p.getByLabel("Relationship").selectOption({ label: "Supports" });
  await click(p, "Connect");
  await click(p, "Brief");
  await input(
    p,
    "Brief in Markdown",
    "The shortest route needs a field visit. ",
  );
  await click(p, "Cite");
  await p.locator(".picker .passage").click();
  await expect(p.locator("article textarea")).toHaveValue(/\[\^1\]/);
  await click(p, "Preview");
  await expect(p.locator("article")).toContainText("p. 2");
  await click(p, "[1]");
  await expect(p.locator(".sourceText mark")).toHaveText("Evidence on page 2.");
  await click(p, "Back");
  await click(p, "Export");
  const text = await save(p, /Brief with references/);
  expect(text).toContain("p. 2");
  expect(text).toContain("visit. [1]");
  await click(p, "Export");
  const json = await save(p, /Private project backup/);
  const data = JSON.parse(json);
  expect(data.project.links.map((l) => l.kind)).toContain("Supports");
  await p.keyboard.press("Control+k");
  await click(p, "Restore project");
  await p.locator("input[type=file]").setInputFiles({
    name: "restore.json",
    mimeType: "application/json",
    buffer: Buffer.from(json),
  });
  await click(p, "Restore as new project");
  await expect(p.locator(".save")).toContainText("Saved");
  await p.reload();
  await click(p, "Brief");
  await expect(p.locator("article h1")).toContainText("(restored)");
  await p.locator(".cite").click();
  await expect(p.locator(".sourceText mark")).toHaveText("Evidence on page 2.");
  await expect(p.locator(".taskPage")).toContainText("Check the route");
});
test("drag, undo, keyboard resize, duplicate placement, single underlying item, remove and restore", async ({
  page: p,
}) => {
  await open(p);
  const q = button(p, "Open How does urban heat affect walkability?");
  const rect = await q.boundingBox();
  await p.mouse.move(rect.x + 100, rect.y + 40);
  await p.mouse.down();
  await p.mouse.move(rect.x + 155, rect.y + 70, { steps: 10 });
  await p.mouse.up();
  expect((await q.boundingBox()).x).toBeCloseTo(rect.x + 55, 0);
  await click(p, "Undo");
  expect((await q.boundingBox()).x).toBeCloseTo(rect.x, 0);
  await q.press("Alt+ArrowRight");
  expect((await q.boundingBox()).width).toBeGreaterThan(rect.width);
  await q.press("Enter");
  await click(p, "Place another copy");
  await expect(q).toHaveCount(2);
  await q.last().click();
  await click(p, "Edit item");
  await input(p, "Question", "New question");
  await click(p, "Save changes");
  const both = button(p, "Open New question");
  await expect(both).toHaveCount(2);
  await both.last().click();
  await click(p, "Remove this placement");
  await expect(both).toHaveCount(1);
  await p.keyboard.press("Control+z");
  await expect(both).toHaveCount(2);
  await expect(p.locator(".save")).toHaveText("Saved");
  await p.reload();
  await expect(both).toHaveCount(2);
});
test("failed imports give recovery, duplicate warnings, search, cold storage conflicts", async ({
  page: p,
  context,
}) => {
  await open(p);
  await file(p, "scan.pdf", pdf(false), "application/pdf");
  await expect(p.getByRole("alert")).toContainText("OCR");
  await click(p, "Cancel");
  await file(p, "broken.pdf", Buffer.from("no"), "application/pdf");
  await expect(p.getByRole("alert")).toContainText("Invalid PDF");
  await click(p, "Cancel");
  const md = Buffer.from("# Trail\n\nShaded pedestrian walkway.");
  await file(p, "path.md", md, "text/markdown");
  await click(p, "Add to project");
  await file(p, "copy.md", md, "text/markdown");
  await click(p, "Add to project");
  await expect(p.getByRole("alert")).toContainText("Already saved");
  await click(p, "Cancel");
  await p.keyboard.press("Control+k");
  await input(p, "Search", "pedestrian walkway");
  await p.locator(".taskPage .row").click();
  await expect(p.locator(".sourceText")).toContainText("Shaded");
  await p.keyboard.press("Escape");
  await click(p, "Brief");
  const other = await context.newPage();
  await open(other);
  await click(other, "Brief");
  await input(p, "Brief in Markdown", "first edit");
  await expect(p.locator(".save")).toHaveText("Saved");
  await input(other, "Brief in Markdown", "second edit");
  await other.getByLabel("Brief in Markdown").pressSequentially(" preserved");
  await expect(other.getByRole("alert")).toContainText("another tab");
  await expect(other.locator("article textarea")).toHaveValue(
    "second edit preserved",
  );
  await p.reload();
  await click(p, "Brief");
  await expect(p.locator("article textarea")).toHaveValue("first edit");
});
test("accessible core views at desktop and mobile widths", async ({
  page: p,
}) => {
  await open(p);
  await check(p);
  await click(p, "Open Cooling and tree cover");
  await check(p);
  await p.keyboard.press("Escape");
  await click(p, "Settings");
  await click(p, "Dark");
  await click(p, "Back");
  await check(p);
  await p.setViewportSize({ width: 390, height: 844 });
  await open(p);
  await check(p);
  await click(p, "Add");
  await click(p, "Add link or DOI");
  await check(p);
  await input(p, "URL or DOI", "javascript:alert(1)");
  await input(p, "Title", "unsafe");
  await click(p, "Add to project");
  await expect(p.getByRole("alert")).toContainText("http");
});
test("fixed widths, legible sample and mobile controls", async ({
  page: p,
}) => {
  for (const width of [320, 360, 390, 768, 1024, 1280, 1440]) {
    await p.setViewportSize({ width, height: width === 1280 ? 660 : 850 });
    await open(p);
    const over = await p
      .locator("main,header,.switch,.library,.listrow,.filters")
      .evaluateAll((els) =>
        els
          .filter((e) => e.scrollWidth - e.clientWidth > 1)
          .map((e) => e.className),
      );
    expect.soft(over, "overflow at " + width).toEqual([]);
    await click(p, "Canvas");
    const cut = await p
      .locator(".quote,.snippet,.tile strong")
      .evaluateAll((els) =>
        els
          .filter((e) => e.scrollHeight > e.clientHeight + 1)
          .map((e) => e.innerText),
      );
    expect.soft(cut).toEqual([]);
    const bb = await p.locator(".tools").boundingBox();
    expect.soft(bb.x).toBeGreaterThanOrEqual(0);
  }
});

test("Inline note formatting preserves selections and previews safe Markdown", async ({
  page: p,
}) => {
  await open(p);
  await p.keyboard.press("n");
  await input(p, "Title", "Route plan");
  const note = p.getByRole("textbox", { name: "Note (Markdown)", exact: true });
  await note.fill("Survey");
  await note.selectText();
  await p.keyboard.press("Control+b");
  await expect(note).toHaveValue("**Survey**");
  await click(p, "Bold");
  await expect(note).toHaveValue("Survey");
  await click(p, "Italic");
  await expect(note).toHaveValue("_Survey_");
  await note.press("End");
  await p.keyboard.insertText(" <img src=x onerror=alert(1)>");
  await p.locator(".noteEditor summary").click();
  await expect(p.locator(".noteEditor em")).toHaveText("Survey");
  await expect(p.locator(".noteEditor img")).toHaveCount(0);
  await click(p, "Save note");
  await expect(p.locator(".save")).toHaveText("Saved");
  await p.reload();
  await click(p, "Open Route plan");
  await expect(p.locator(".prose em")).toHaveText("Survey");
});

test("Local OCR produces an editable transcript without contacting a third party", async ({
  page: p,
}) => {
  await open(p);
  const requests = [];
  p.on("request", (r) => {
    if (r.url().startsWith("https:")) requests.push(r.url());
  });
  const pixels = await p.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 900;
    canvas.height = 300;
    const g = canvas.getContext("2d");
    g.fillStyle = "white";
    g.fillRect(0, 0, 900, 300);
    g.fillStyle = "black";
    g.font = "64px sans-serif";
    g.fillText("Evidence on paper", 80, 165);
    const bytes = g.getImageData(0, 0, 900, 300).data;
    let hex = "";
    for (let i = 0; i < bytes.length; i += 4)
      hex += bytes[i].toString(16).padStart(2, "0");
    return hex;
  });
  await file(p, "survey.pdf", pdf(false, pixels), "application/pdf");
  await expect(p.getByRole("alert")).toContainText("No selectable text");
  await click(p, "Recognize scanned PDF");
  const text = p.getByRole("textbox", { name: "Transcript page 1" });
  await expect(text).toHaveValue(/Evidence/i, { timeout: 20000 });
  await text.fill("Reviewed evidence");
  await click(p, "Add to project");
  await expect(p.locator(".save")).toHaveText("Saved");
  await click(p, "Open survey · OCR transcript");
  await expect(p.locator(".sourceText")).toHaveText("Reviewed evidence");
  await p.getByRole("combobox", { name: "Transcript page" }).selectOption("2");
  await expect(p.locator(".sourceText")).toContainText("Evidence");
  await click(p, "Select whole passage");
  await click(p, "Save highlight");
  await expect(p.locator(".save")).toHaveText("Saved");
  const restored = JSON.parse(await saveProject(p));
  expect(
    restored.project.items.some(
      (i) => i.anchor?.page === 2 && i.anchor.quote.includes("Evidence"),
    ),
  ).toBe(true);
  expect(requests).toEqual([]);
});
async function saveProject(p) {
  await click(p, "Export");
  return save(p, /Private project backup/);
}
test("Local batch survives reload, skips duplicates and imports both sources together", async ({
  page: p,
}) => {
  await open(p);
  await click(p, "Import image or document");
  await p.locator("input[type=file]").setInputFiles(
    ["first", "second", "first"].map((v, i) => ({
      name: "field" + i + ".txt",
      mimeType: "text/plain",
      buffer: Buffer.from(v),
    })),
  );
  await click(p, "Save queue locally");
  await expect(button(p, "Clear saved queue")).toBeVisible();
  await p.reload();
  await click(p, "Import image or document");
  await click(p, "Resume queue");
  await expect(p.locator(".fileQueue")).toContainText("Already included");
  await click(p, "Clear saved queue");
  await click(p, "Import 2 files");
  await expect(p.locator(".save")).toHaveText("Saved");
  await expect(button(p, "Open field0")).toHaveCount(1);
  await expect(button(p, "Open field1")).toHaveCount(1);
});
