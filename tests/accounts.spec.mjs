import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
const button = (p, name) => p.getByRole("button", { name, exact: true });
const hit = (p, name) => button(p, name).click();
const input = (p, label, value) =>
  p.getByLabel(label, { exact: true }).fill(value);
const shot = async (p, file) => {
  if (process.env.NOESIS_EVIDENCE)
    await p.screenshot({
      path: process.env.NOESIS_EVIDENCE + "/" + file + ".png",
    });
};
async function axe(page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect
    .soft(
      violations.map((v) => [
        v.id,
        v.nodes.slice(0, 3).map((x) => [x.target, x.failureSummary]),
      ]),
    )
    .toEqual([]);
}
async function register(p, name, password = randomUUID()) {
  p.on("pageerror", (err) => expect.soft(err.message).toBe(""));
  await p.goto("/?account");
  await hit(p, "Create a local account");
  await input(p, "Username", name);
  await input(p, "Password", password);
  await hit(p, "Create account");
  await expect(button(p, "New project")).toBeEnabled();
}
async function create(p, title) {
  await hit(p, "New project");
  await input(p, "Project name", title);
  await input(p, "Research question", "Which evidence supports this claim?");
  await hit(p, "Create project");
  await expect(button(p, title)).toBeVisible();
}
const saved = (p) => expect(p.locator(".save")).toHaveText("Saved");
const lobby = (p) => p.getByRole("button", { name: /^Workspaces/ }).click();
const launch = async (p, title) => {
  await hit(p, title);
  await expect(button(p, "Brief")).toBeVisible();
};
async function logout(p) {
  await hit(p, "Sign out");
  await hit(p, "Sign out here");
  await expect(button(p, "Sign in")).toBeVisible();
}
test("account form, local copies and durable notes, owner trash and separate browser storage", async ({
  page: p,
}) => {
  const password = randomUUID();
  await p.goto("/");
  await hit(p, "Local workspace Private accounts");
  await expect(button(p, "Sign in")).toBeVisible();
  await shot(p, "account-entry");
  await axe(p);
  await register(p, "fieldwork", password);
  await hit(p, "Copy from browser");
  await p
    .getByRole("combobox", { name: "Browser project" })
    .selectOption({ index: 1 });
  await expect(p.locator(".copySheet")).toContainText("Urban heat");
  await hit(p, "Close");
  await expect(p.locator(".projectLine")).toHaveCount(0);
  await hit(p, "Copy from browser");
  await p
    .getByRole("combobox", { name: "Browser project" })
    .selectOption({ index: 1 });
  await hit(p, "Copy to workspace");
  await launch(p, "Urban heat & walking");
  await p.keyboard.press("n");
  await input(p, "Title", "Private finding");
  await input(p, "Note (Markdown)", "Only in the account");
  expect(await p.evaluate(() => JSON.stringify(sessionStorage))).not.toContain(
    "Private finding",
  );
  await hit(p, "Save note");
  await saved(p);
  await lobby(p);
  await logout(p);
  await p.getByRole("link", { name: "Browser workspace" }).click();
  await hit(p, "List");
  await expect(p.getByText("Private finding")).toHaveCount(0);
  await hit(p, "Local workspace Private accounts");
  await input(p, "Username", "fieldwork");
  await input(p, "Password", password);
  await hit(p, "Sign in");
  await launch(p, "Urban heat & walking");
  await hit(p, "List");
  await expect(p.getByText("Private finding")).toBeVisible();
  await lobby(p);
  await hit(p, "Move to trash Urban heat & walking");
  await hit(p, "Move to trash");
  await expect(p.locator(".projectLine")).toHaveCount(0);
  await hit(p, "Trash");
  await hit(p, "Restore");
  await hit(p, "Projects");
  await launch(p, "Urban heat & walking");
  await hit(p, "List");
  await expect(p.getByText("Private finding")).toBeVisible();
});
test("two accounts, editor and viewer, revocation, scoped switching and search", async ({
  browser,
  page: p,
}) => {
  const peerContext = await browser.newContext();
  const peer = await peerContext.newPage();
  try {
    await register(p, "marin");
    await create(p, "Private garden");
    await hit(p, "New workspace");
    await input(p, "Workspace name", "Urban fieldwork");
    await hit(p, "Create workspace");
    await expect(
      p.getByRole("heading", { name: "Urban fieldwork" }),
    ).toBeVisible();
    await create(p, "Street trees");
    await register(peer, "river");
    await create(peer, "My other notes");
    await hit(p, "Manage access");
    await input(p, "Existing username", "river");
    await hit(p, "Grant access");
    await expect(button(p, "Revoke access for river")).toBeVisible();
    await shot(p, "account-access");
    await axe(p);
    await hit(peer, "Refresh workspaces");
    await peer.getByRole("button", { name: /Urban fieldwork/ }).click();
    await launch(peer, "Street trees");
    await expect(button(peer, "Add")).toHaveCount(0);
    await expect(button(peer, "Add note (N)")).toHaveCount(0);
    await hit(peer, "Atlas");
    await expect(button(peer, "Save to canvas")).toHaveCount(0);
    await hit(peer, "Study shadows");
    await expect(peer.locator(".shadeReadout strong")).toHaveText("44.4%");
    await expect(button(peer, "Cite in brief")).toHaveCount(0);
    await peer.keyboard.press("Control+k");
    await input(peer, "Search", "Private garden");
    await expect(peer.getByText("No items match this search.")).toBeVisible();
    await peer.keyboard.press("Escape");
    await hit(peer, "Brief");
    await expect(peer.locator("article textarea")).toHaveCount(0);
    await expect(button(peer, "Edit")).toHaveCount(0);
    await axe(peer);
    await lobby(peer);
    await p
      .getByRole("combobox", { name: "Role for river" })
      .selectOption("editor");
    await expect(
      p.getByRole("combobox", { name: "Role for river" }),
    ).toHaveValue("editor");
    await hit(peer, "Refresh workspaces");
    await expect(peer.getByText("Editor · marin")).toBeVisible();
    await launch(peer, "Street trees");
    await hit(peer, "Brief");
    await input(peer, "Brief in Markdown", "Shared editor draft");
    await saved(peer);
    await hit(p, "Revoke access for river");
    await expect(button(p, "Revoke access for river")).toHaveCount(0);
    await expect(peer.getByText("Access to that workspace ended.")).toBeVisible(
      { timeout: 8500 },
    );
    await expect(peer.getByText("Street trees")).toHaveCount(0);
    await hit(p, "Close");
    await launch(p, "Street trees");
    await hit(p, "Brief");
    await expect(p.locator("article textarea")).toHaveValue(
      "Shared editor draft",
    );
  } finally {
    await peerContext.close();
  }
});
test("A slow access check cannot save outdated study inputs and a failed check can be retried", async ({
  page: p,
}) => {
  await register(p, "park" + randomUUID().slice(0, 8));
  await create(p, "Oak Road");
  await launch(p, "Oak Road");
  await hit(p, "Atlas");
  await hit(p, "Study shadows");
  const status = "**/api/spaces/*/status";
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const loaded = p.waitForRequest(status);
  await p.route(status, async (r) => {
    await gate;
    await r.continue();
  });
  await hit(p, "Cite in brief");
  await loaded;
  await p.getByRole("slider", { name: "Proposed height" }).press("ArrowRight");
  const verified = p.waitForResponse(status);
  release();
  await verified;
  await p.unrouteAll({ behavior: "wait" });
  await expect(p.locator(".shadeReadout strong")).toHaveText("54.0%");
  await p.route(status, (r) => r.abort());
  await hit(p, "Cite in brief");
  await expect(p.locator(".geoButtons [role=alert]")).toContainText(
    "confirm edit access",
  );
  await p.unroute(status);
  await hit(p, "Cite in brief");
  await saved(p);
  await expect(p.locator("article")).toContainText("54.0%");
  await expect(p.locator("article")).not.toContainText("44.4%");
  await lobby(p);
  await launch(p, "Oak Road");
  await hit(p, "Brief");
  await hit(p, "Preview");
  await p.locator(".inlinecite").last().click();
  await hit(p, "Open shadow study");
  await expect(p.locator(".shadeReadout strong")).toHaveText("54.0%");
});
test("explicit Stage 2 backup preview, three exact locations and restored download", async ({
  page: p,
}) => {
  await register(p, "researcher");
  await hit(p, "Copy from browser");
  await p.locator("input[type=file]").setInputFiles("src/field-study.json");
  await expect(p.locator(".copySheet")).toContainText("2 PDFs");
  await shot(p, "account-import");
  await axe(p);
  await hit(p, "Copy to workspace");
  await expect(
    p.getByText("Shade along the west curb", { exact: true }),
  ).toBeVisible();
  await create(p, "Canopy measurements");
  await shot(p, "account-directory");
  await axe(p);
  await launch(p, "Shade along the west curb");
  await hit(p, "Brief");
  await hit(p, "Preview");
  for (const n of [1, 2, 3]) {
    await hit(p, "[" + n + "]");
    await expect(p.locator(".region").first()).toBeVisible();
    await expect(p.locator(".fileStamp")).toContainText(
      "Edition " + (n === 3 ? 2 : 1),
    );
    await p.keyboard.press("Escape");
  }
  await hit(p, "Export");
  const waiting = p.waitForEvent("download");
  await p.getByRole("button", { name: /Private project backup/ }).click();
  const backup = await (await waiting).path();
  await lobby(p);
  await hit(p, "Copy from browser");
  await p.locator("input[type=file]").setInputFiles(backup);
  await expect(p.locator(".copySheet")).toContainText("2 PDFs");
  await hit(p, "Copy to workspace");
  await expect(button(p, "Shade along the west curb")).toHaveCount(2);
});
test("account conflicts compare and fork in SQLite, no IndexedDB mirror", async ({
  page: p,
  context,
}) => {
  await register(p, "orchards");
  await create(p, "Tree census");
  const other = await context.newPage();
  await other.goto("/?account");
  await launch(other, "Tree census");
  await launch(p, "Tree census");
  await hit(p, "Brief");
  await hit(other, "Brief");
  await input(p, "Brief in Markdown", "First observation");
  await saved(p);
  await input(other, "Brief in Markdown", "Second observation");
  await hit(other, "Compare changes");
  await expect(other.locator(".versions")).toContainText("First observation");
  await hit(other, "Keep both");
  await saved(other);
  await lobby(other);
  await expect(button(other, "Tree census (draft)")).toBeVisible();
  expect(await p.evaluate(async () => await indexedDB.databases())).toEqual([]);
  await logout(other);
  await expect(button(p, "Sign in")).toBeVisible({ timeout: 8500 });
});
test("keyboard account entry and reflow through 320 CSS pixels", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await register(p, "northbank");
  await create(p, "Morning counts");
  for (const w of [1440, 1024, 768, 390, 360, 320]) {
    await p.setViewportSize({ width: w, height: 844 });
    await expect
      .poll(() =>
        p
          .locator(".directory,.directoryBody,.spaceMain,.access")
          .evaluateAll((els) =>
            Math.max(...els.map((e) => e.scrollWidth - e.clientWidth)),
          ),
      )
      .toBeLessThanOrEqual(1);
    if (w === 390) {
      await shot(p, "account-phone");
      await axe(p);
    }
  }
  await button(p, "Morning counts").press("Enter");
  await hit(p, "Open sidebar");
  await lobby(p);
  await logout(p);
  await expect(button(p, "Sign in")).toBeVisible();
  await expect
    .poll(() =>
      p.locator(".access").evaluate((e) => e.scrollWidth - e.clientWidth),
    )
    .toBeLessThanOrEqual(1);
  await shot(p, "account-narrow");
});
test("archive, restore, private import validation and deliberate permanent deletion", async ({
  page: p,
}) => {
  await register(p, "library");
  await create(p, "Keep active");
  await hit(p, "Copy from browser");
  const picker = p.locator("input[type=file]");
  await picker.setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(p.getByRole("alert")).toContainText("Cannot verify");
  await expect(button(p, "Copy to workspace")).toBeDisabled();
  await picker.setInputFiles("tests/fixtures/stage1.json");
  await expect(p.locator(".copySheet")).toContainText("Urban heat");
  await hit(p, "Copy to workspace");
  await launch(p, "Urban heat & walking");
  await p.locator("button.project").click();
  await hit(p, "Archive project");
  await hit(p, "Archive project");
  await saved(p);
  await lobby(p);
  await expect(p.getByText("Urban heat & walking · Archived")).toBeVisible();
  await hit(p, "Restore");
  await launch(p, "Urban heat & walking");
  await hit(p, "Settings");
  await hit(p, "Restore project");
  await picker.setInputFiles("src/field-study.json");
  await expect(p.locator(".copySheet")).toContainText("owned by library");
  await hit(p, "Cancel");
  await lobby(p);
  await hit(p, "Move to trash Urban heat & walking");
  await hit(p, "Move to trash");
  await hit(p, "Trash");
  await hit(p, "Permanently delete Urban heat & walking");
  await input(p, "Confirmation", "delete");
  await expect(button(p, "Permanently delete")).toBeDisabled();
  await input(p, "Confirmation", "DELETE");
  await hit(p, "Permanently delete");
  await expect(p.getByText("Trash is empty")).toBeVisible();
  await p.reload();
  await expect(p.locator(".projectLine")).toHaveCount(1);
  await expect(button(p, "Keep active")).toBeVisible();
});
test("concurrent access changes require new consent, while a preview sends no project data", async ({
  page: p,
  context,
  browser,
}) => {
  const peerContext = await browser.newContext();
  const peer = await peerContext.newPage();
  try {
    await register(peer, "seedling");
    await register(p, "gardenowner");
    const other = await context.newPage();
    await other.goto("/?account");
    await hit(other, "Manage access");
    const writes = [];
    p.on("request", (r) => {
      if (r.method() === "PUT") writes.push(r.url());
    });
    await hit(p, "Copy from browser");
    await p.locator("input[type=file]").setInputFiles("src/field-study.json");
    await expect(p.locator(".copySheet")).toContainText("Only you");
    await input(other, "Existing username", "seedling");
    await hit(other, "Grant access");
    await expect(button(other, "Revoke access for seedling")).toBeVisible();
    expect(writes).toEqual([]);
    await hit(p, "Copy to workspace");
    await expect(p.getByRole("alert")).toContainText(/changed/);
    expect(writes).toEqual([]);
    await hit(p, "Close");
    await hit(p, "Refresh workspaces");
    await expect(p.getByText("No active projects")).toBeVisible();
    await hit(p, "Copy from browser");
    await p.locator("input[type=file]").setInputFiles("src/field-study.json");
    await expect(p.locator(".copySheet")).toContainText("seedling (viewer)");
    await hit(p, "Copy to workspace");
    await expect(button(p, "Shade along the west curb")).toBeVisible();
    await hit(peer, "Refresh workspaces");
    await peer.getByRole("button", { name: /gardenowner/ }).click();
    await launch(peer, "Shade along the west curb");
    await hit(peer, "Brief");
    await hit(peer, "[1]");
    await expect(peer.locator(".region").first()).toBeVisible();
    for (const name of [
      "Save highlight",
      "Edit",
      "Cite in brief",
      "Connect",
      "Add to canvas",
    ])
      await expect(button(peer, name)).toHaveCount(0);
    await peer.keyboard.press("Escape");
    await hit(p, "Manage access");
    await other
      .getByRole("combobox", { name: "Role for seedling" })
      .selectOption("editor");
    await expect(
      other.getByRole("combobox", { name: "Role for seedling" }),
    ).toHaveValue("editor");
    await hit(p, "Revoke access for seedling");
    await expect(p.getByRole("alert")).toContainText(
      "Review the current members",
    );
    await expect(
      p.getByRole("combobox", { name: "Role for seedling" }),
    ).toHaveValue("editor");
  } finally {
    await peerContext.close();
  }
});
test("keyboard sign in, dark mode, untrusted text and interrupted account save", async ({
  page: p,
}) => {
  await p.goto("/?account");
  await p.evaluate(() => localStorage.setItem("theme", "Dark"));
  await p.reload();
  await expect(p.locator("html")).toHaveAttribute("data-theme", "Dark");
  await button(p, "Create a local account").press("Enter");
  await axe(p);
  await p.getByLabel("Username", { exact: true }).focus();
  await p.keyboard.type("nightshift");
  await p.keyboard.press("Tab");
  await p.keyboard.type(randomUUID());
  await p.keyboard.press("Enter");
  await expect(button(p, "New project")).toBeVisible();
  await button(p, "New project").press("Enter");
  await expect(p.getByLabel("Project name")).toBeFocused();
  await p.keyboard.press("Escape");
  await expect(button(p, "New project")).toBeFocused();
  await create(p, "Evening walks");
  await axe(p);
  await shot(p, "account-dark");
  await launch(p, "Evening walks");
  const external = [];
  p.on("request", (r) => {
    if (r.url().startsWith("https://")) external.push(r.url());
  });
  let block = true;
  await p.route("**/api/spaces/*", (r) =>
    r.request().method() === "PUT" && block ? r.abort() : r.continue(),
  );
  await hit(p, "Brief");
  await input(
    p,
    "Brief in Markdown",
    "![private](https://example.org/tracking.png)\n\n<script>bad()</script>\n\nSafe text",
  );
  await expect(p.getByRole("alert")).toContainText("unavailable");
  block = false;
  await p.getByRole("button", { name: /Retry/ }).click();
  await saved(p);
  await hit(p, "Preview");
  await expect(p.locator(".prose")).toContainText("Safe text");
  await expect(p.locator(".prose img,.prose script")).toHaveCount(0);
  expect(external).toEqual([]);
  await lobby(p);
  await launch(p, "Evening walks");
  await hit(p, "Brief");
  await expect(p.locator("article textarea")).toHaveValue(/Safe text/);
});
test("built server only serves public resources and prompts before private copying on a small screen", async ({
  page: p,
  request,
}) => {
  for (const file of [
    "/.noesis/workspace.sqlite",
    "/workspace.sqlite",
    "/server-build/api.mjs",
    "/server/snapshot.mjs",
    "/src/field-study.json",
    "/docs/01-direction.md",
    "/private-reference/ACCEPTANCE_CRITERIA.md",
  ]) {
    const denied = await request.get(file);
    expect(denied.status()).toBe(404);
  }
  expect((await request.get("/api/session")).status()).toBe(403);
  await p.setViewportSize({ width: 320, height: 640 });
  await register(p, "crossings");
  await hit(p, "Copy from browser");
  await p.locator("input[type=file]").setInputFiles("src/field-study.json");
  await expect(button(p, "Copy to workspace")).toBeEnabled();
  await expect(button(p, "Copy to workspace")).toBeInViewport({ ratio: 1 });
  await expect
    .poll(() =>
      p.locator("dialog").evaluate((d) => d.scrollWidth - d.clientWidth),
    )
    .toBeLessThanOrEqual(1);
  await p.getByText("Review included material").click();
  await expect(button(p, "Copy to workspace")).toBeInViewport({ ratio: 1 });
  await p.keyboard.press("Escape");
  await expect(button(p, "Copy from browser")).toBeFocused();
  await expect(p.locator(".projectLine")).toHaveCount(0);
});
