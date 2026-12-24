import { expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
export const btn = (p, name) => p.getByRole("button", { name, exact: true });
export const hit = (p, name) => btn(p, name).click();
export async function shot(p, name) {
  if (process.env.NOESIS_EVIDENCE) {
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({
      path: process.env.NOESIS_EVIDENCE + "/" + name + ".png",
      animations: "disabled",
    });
  }
}
export async function inspect(p) {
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
export async function backup(p) {
  await expect(p.locator(".save")).toHaveText("Saved");
  await hit(p, "Export");
  const get = p.waitForEvent("download");
  await p.getByRole("button", { name: /Private project backup/ }).click();
  return JSON.parse(await readFile(await (await get).path(), "utf8"));
}
export async function restore(p, obj) {
  await p.goto("/");
  await hit(p, "Settings");
  await hit(p, "Restore project");
  await p.locator(".taskPage input[type=file]").setInputFiles({
    name: "replay.noesis.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(obj)),
  });
}
export async function reopen(p, name) {
  await expect(p.locator("article")).toBeVisible();
  if (await btn(p, "Preview").count()) await hit(p, "Preview");
  await p.locator("article .inlinecite").last().click();
  await hit(p, name);
}
export async function fits(p) {
  expect(
    await p
      .locator(".geoPage")
      .evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
}
