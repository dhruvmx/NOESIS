// Optional compatibility exercise using an independently preserved previous release.
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { resolve, extname } from "node:path";
import { readFile, access } from "node:fs/promises";
import { createApi } from "../server-build/api.mjs";

if (!process.argv[2])
  throw Error("Provide the extracted previous build’s dist directory.");
const previous = resolve(process.argv[2]);
await access(resolve(previous, "index.html"));

const browser = await chromium.launch();
const server = createServer((req, res) => api.handle(req, res));
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const origin = "http://127.0.0.1:" + server.address().port;
const api = createApi({ origin, directory: ":memory:" });
async function application(root, entry) {
  const context = await browser.newContext();
  const p = await context.newPage();
  p.setDefaultTimeout(8000);
  await p.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname.startsWith("/api/")) return route.continue();
    const path = url.pathname === "/" ? "/index.html" : url.pathname;
    if (!/^\/(assets\/)?[A-Za-z0-9_.-]+$/.test(path)) return route.abort();
    await route.fulfill({
      path: resolve(root, path.slice(1)),
      contentType: extname(path) === ".mjs" ? "text/javascript" : undefined,
    });
  });
  await p.goto(origin + entry);
  return p;
}
const click = (p, name) => p.getByRole("button", { name, exact: true }).click();
try {
  const current = await application("dist", "/?account");
  await click(current, "Create a local account");
  await current.getByLabel("Username", { exact: true }).fill("crossversion");
  await current.getByLabel("Password", { exact: true }).fill(randomUUID());
  await click(current, "Create account");
  await click(current, "Copy from browser");
  await current
    .locator('input[type="file"]')
    .setInputFiles("src/field-study.json");
  await click(current, "Copy to workspace");
  await click(current, "Shade along the west curb");
  await click(current, "Discover");
  await click(current, "Import file");
  await current
    .locator(".referenceDrop input")
    .setInputFiles("tests/fixtures/zotero-canopy.json");
  await click(current, "Apply changes");
  await expect(current.locator(".save")).toHaveText("Saved");
  await click(current, "Brief");
  const edit = current.locator("article textarea");
  await edit.fill((await edit.inputValue()) + "\n\nStage 4 field observation.");
  await expect(current.locator(".save")).toHaveText("Saved");
  await click(current, "Ask sources");
  await current.getByLabel("Your question").fill("Where does the queue form?");
  await click(current, "Find passages");
  await click(current, "Draft answer");
  await click(current, "Add to brief");
  await expect(current.locator(".save")).toHaveText("Saved");
  await click(current, "Export");
  const wait = current.waitForEvent("download");
  await current.getByRole("button", { name: /Private project backup/ }).click();
  const data = await readFile(await (await wait).path());
  await current.context().close();
  const old = await application(previous, "/");
  await expect(
    old.getByRole("button", { name: "Brief", exact: true }),
  ).toBeVisible();
  await click(old, "Settings");
  await click(old, "Restore project");
  await old.locator('input[type="file"]').setInputFiles({
    name: "compatibility.json",
    mimeType: "application/json",
    buffer: data,
  });
  await click(old, "Restore as new project");
  await expect(old.locator("button.project")).toContainText("(restored)");
  await click(old, "List");
  await expect(
    old
      .locator(".listitem")
      .filter({ hasText: "Scale-dependent interactions" }),
  ).toHaveCount(1);
  await click(old, "Brief");
  await click(old, "Preview");
  await expect(old.locator("article")).toContainText(
    "Stage 4 field observation.",
  );
  await expect(old.locator("article")).toContainText(
    "Where does the queue form?",
  );
  await click(old, "[4]");
  await expect(old.locator(".sourceText mark")).toContainText("first bench");
  await expect(old.locator(".region").first()).toBeVisible();
  await old.keyboard.press("Escape");
  for (const n of [1, 2, 3]) {
    await click(old, "[" + n + "]");
    await expect(old.locator(".region").first()).toBeVisible();
    await expect(old.locator(".fileStamp")).toContainText(
      "Edition " + (n === 3 ? 2 : 1),
    );
    await old.keyboard.press("Escape");
  }
  console.log(
    "Previous build restored the new reference title and account edit, both PDFs, all three original citation locations and a Stage 5 answer link.",
  );
} finally {
  await browser.close();
  server.close();
  api.close();
}
