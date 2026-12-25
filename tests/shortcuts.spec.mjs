import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
const button = (p, name) => p.getByRole("button", { name, exact: true });
const open = async (p) => {
  await button(p, "Shortcuts").click();
  await expect(
    p.getByRole("heading", { name: "Keyboard shortcuts" }),
  ).toBeVisible();
};

test("Custom commands persist, avoid conflicts and work outside text fields", async ({
  page: p,
}) => {
  await p.goto("/");
  await open(p);
  const choose = p.getByRole("combobox", { name: "Shortcut for Open graph" });
  await choose.selectOption("g");
  await expect(
    p
      .getByRole("combobox", { name: "Shortcut for Open brief" })
      .locator('option[value="g"]'),
  ).toBeDisabled();
  await p.getByLabel("Find a command").fill("graph");
  await expect(button(p, "Run Open graph")).toBeVisible();
  await expect(button(p, "Run Open canvas")).toHaveCount(0);
  await button(p, "Run Open graph").click();
  await expect(button(p, "Graph")).toHaveAttribute("aria-pressed", "true");
  await p.reload();
  await button(p, "Canvas").click();
  await p.keyboard.press("Alt+Shift+G");
  await expect(button(p, "Graph")).toHaveAttribute("aria-pressed", "true");
  await open(p);
  await expect(choose).toHaveValue("g");
  await button(p, "Clear custom shortcuts").click();
  await expect(choose).toHaveValue("");
  await button(p, "Back").click();
  await button(p, "Canvas").click();
  await p.keyboard.press("Alt+Shift+G");
  await expect(button(p, "Canvas")).toHaveAttribute("aria-pressed", "true");
});

test("New note shortcut respects editable fields and mobile layout is accessible", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 360, height: 800 });
  await p.goto("/");
  await p.getByRole("button", { name: "Open sidebar" }).click();
  await open(p);
  await p
    .getByRole("combobox", { name: "Shortcut for New note" })
    .selectOption("j");
  const { violations } = await new AxeBuilder({ page: p }).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  expect(
    await p
      .locator(".taskPage")
      .evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
  await button(p, "Run New note").click();
  await p.getByLabel("Title", { exact: true }).fill("Working");
  await p.getByLabel("Note (Markdown)", { exact: true }).focus();
  await p.keyboard.press("Alt+Shift+J");
  await expect(p.getByLabel("Title", { exact: true })).toHaveValue("Working");
});

test("Invalid saved bindings are ignored and duplicate keys cannot execute two commands", async ({
  page: p,
}) => {
  await p.addInitScript(() =>
    localStorage.setItem(
      "noesis:shortcuts:v1",
      JSON.stringify({
        canvas: "g",
        graph: "g",
        brief: "Control+Q",
        note: 42,
        unknown: "x",
      }),
    ),
  );
  await p.goto("/");
  await open(p);
  await expect(
    p.getByRole("combobox", { name: "Shortcut for Open canvas" }),
  ).toHaveValue("g");
  await expect(
    p.getByRole("combobox", { name: "Shortcut for Open graph" }),
  ).toHaveValue("");
  await expect(
    p.getByRole("combobox", { name: "Shortcut for Open brief" }),
  ).toHaveValue("");
  await button(p, "Back").click();
  await p.keyboard.press("Alt+Shift+G");
  await expect(button(p, "Canvas")).toHaveAttribute("aria-pressed", "true");
});
