import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { pdf } from "./pdf.mjs";

test("Keyboard only from a new project to a checked PDF citation and downloaded brief", async ({
  page,
}) => {
  test.setTimeout(65000);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const key = (k) => page.keyboard.press(k);
  async function reach(target) {
    await expect(target).toBeVisible();
    for (let n = 0; n < 80; n++) {
      if (await target.evaluate((el) => el === document.activeElement)) break;
      await key("Tab");
    }
    await expect(target).toBeFocused();
    await expect(target).toBeInViewport();
  }
  async function activate(target) {
    await reach(typeof target === "string" ? button(target) : target);
    await key("Enter");
  }
  async function write(label, content) {
    await reach(page.getByLabel(label, { exact: true }));
    await page.keyboard.type(content);
  }
  page.on("popup", () => expect.soft(false, "Unexpected new tab").toBe(true));
  page.on("dialog", (d) => {
    expect.soft(d.type()).toBe("beforeunload");
    void d.dismiss();
  });
  // Enable native chooser interception before the file control receives focus.
  page.on("filechooser", () => {});
  await page.goto("/");
  await activate("New project");
  await write("Project name", "Route study");
  await write("Research question", "Where should we walk?");
  await activate("Create project");
  await key("Control+k");
  await activate(
    page
      .locator(".taskPage")
      .getByRole("button", { name: "Import a file", exact: true }),
  );
  const upload = page.locator(".taskPage input[type=file]");
  await reach(upload);
  const [picker] = await Promise.all([
    page.waitForEvent("filechooser"),
    key("Space"),
  ]);
  await picker.setFiles({
    name: "walk.pdf",
    mimeType: "application/pdf",
    buffer: pdf(),
  });
  await expect(button("Add to project")).toBeEnabled();
  await activate("Add to project");
  await activate(page.getByTitle("Open walk", { exact: true }));
  await activate("Next page");
  await expect(page.locator(".sourceText")).toHaveText("Evidence on page 2.");
  await activate("Select whole passage");
  await write("Interpretation", "Check on site.");
  await activate("Save highlight");
  await activate(page.locator(".tile.passage"));
  await activate("Cite in brief");
  await activate("Brief");
  await activate("Preview");
  await activate("[1]");
  await expect(page.locator(".sourceText mark")).toHaveText(
    "Evidence on page 2.",
  );
  await key("Escape");
  await expect(button("[1]")).toBeFocused();
  await activate("Export");
  const md = page.getByRole("button", { name: /Brief with references/ });
  await reach(md);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    key("Enter"),
  ]);
  expect(await readFile(await download.path(), "utf8")).toContain("p. 2");
  await expect(
    page.locator("dialog,[aria-modal=true],[role=dialog]"),
  ).toHaveCount(0);
});
