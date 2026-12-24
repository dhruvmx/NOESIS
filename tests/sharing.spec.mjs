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

const change = (p, title) => hit(p, "Share and history for " + title);
const user = () => "user" + randomUUID().slice(0, 6);
test("Share one project, change roles, move a card, refresh, compare and revoke a live tab", async ({
  page: p,
  browser,
}) => {
  test.setTimeout(65000);
  const peer = await browser.newPage(),
    other = user(),
    owner = user();
  const title = "Transit shade";
  try {
    await register(p, owner);
    await create(p, title);
    await create(p, "Private notebook");
    await register(peer, other);
    await change(p, title);
    await input(p, "Local username", other);
    await hit(p, "Share project");
    await expect(button(p, "Revoke project access for " + other)).toBeVisible();
    await axe(p);
    await shot(p, "stage10-share");
    await hit(peer, "Refresh workspaces");
    await peer.locator(".spaceList button").filter({ hasText: title }).click();
    await expect(peer.getByText("Private notebook")).toHaveCount(0);
    await launch(peer, title);
    await expect(button(peer, "Add")).toHaveCount(0);
    await p.getByLabel("Project role for " + other).selectOption("editor");
    await expect(peer.getByText("Workspace access changed.")).toBeVisible({
      timeout: 9000,
    });
    await launch(peer, title);
    await expect(button(peer, "Add")).toBeVisible();
    await expect(button(peer, "New project")).toHaveCount(0);
    await launch(p, title);
    await hit(p, "Brief");
    const q = peer.getByRole("button", {
      name: /Open Research question Which evidence/,
    });
    const box = await q.boundingBox();
    await peer.mouse.move(box.x + 42, box.y + 40);
    await peer.mouse.down();
    await peer.mouse.move(box.x + 66, box.y + 60, { steps: 5 });
    await peer.mouse.up();
    await saved(peer);
    await hit(peer, "Brief");
    await input(peer, "Brief in Markdown", "Shared notes");
    await saved(peer);
    await expect(button(p, "Review changes")).toBeVisible({ timeout: 9000 });
    await hit(p, "Review changes");
    await expect(p.locator(".compare")).toContainText("Shared notes");
    await hit(p, "Load saved workspace");
    await hit(p, "Brief");
    await expect(p.locator("article textarea")).toHaveValue("Shared notes");
    await p.keyboard.press("Control+z");
    await expect(p.locator("article textarea")).toHaveValue("Shared notes");
    await input(p, "Brief in Markdown", "Owner update");
    await saved(p);
    await input(peer, "Brief in Markdown", "Guest alternative");
    await expect(peer.locator(".save")).toHaveText("Unsaved");
    await hit(peer, "Compare changes");
    await expect(peer.locator(".compare")).toContainText("Owner update");
    await expect(button(peer, "Keep both")).toHaveCount(0);
    await shot(peer, "stage10-conflict");
    await hit(peer, "Load saved workspace");
    await hit(peer, "Brief");
    await expect(peer.locator("article textarea")).toHaveValue("Owner update");
    await lobby(p);
    await change(p, title);
    await expect(p.locator(".projectAccess")).toContainText("Changed canvas");
    await expect(p.locator(".projectAccess")).toContainText("Edited brief");
    await shot(p, "stage10-history");
    await p.setViewportSize({ width: 390, height: 844 });
    await shot(p, "stage10-phone");
    await axe(p);
    await hit(p, "Revoke project access for " + other);
    await expect(peer.getByText("Access to that workspace ended.")).toBeVisible(
      { timeout: 9500 },
    );
    await expect(peer.getByText(title, { exact: true })).toHaveCount(0);
  } finally {
    await peer.close();
  }
});
test("A disconnected editor can retry the same draft without losing input", async ({
  page: p,
}) => {
  await register(p, user());
  await create(p, "Wind study");
  await launch(p, "Wind study");
  await hit(p, "Brief");
  await p.context().setOffline(true);
  await input(p, "Brief in Markdown", "Offline note");
  await expect(p.locator(".save")).toHaveText("Unsaved");
  await p.context().setOffline(false);
  await hit(p, "Retry save");
  await saved(p);
  await lobby(p);
  await launch(p, "Wind study");
  await hit(p, "Brief");
  await expect(p.locator("article textarea")).toHaveValue("Offline note");
});
