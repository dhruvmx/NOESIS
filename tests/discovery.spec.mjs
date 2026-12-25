import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
const catalog = JSON.parse(readFileSync("data/catalog.json", "utf8"));
const [original] = JSON.parse(
  readFileSync("tests/fixtures/zotero-canopy.json"),
);
const button = (p, name) => p.getByRole("button", { name, exact: true });
const hit = (p, name) => button(p, name).click();
const fill = (p, label, value) =>
  p.getByLabel(label, { exact: true }).fill(value);
const shot = async (p, name) => {
  if (process.env.NOESIS_EVIDENCE)
    await p.screenshot({
      path: process.env.NOESIS_EVIDENCE + "/" + name + ".png",
    });
};
const saved = async (p) => expect(p.locator(".save")).toContainText("Saved");
async function axe(page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect
    .soft(
      violations.map((v) => [
        v.id,
        v.nodes.slice(0, 2).map((n) => [n.target, n.failureSummary]),
      ]),
    )
    .toEqual([]);
}
async function download(p, name) {
  await hit(p, "Export");
  const waiting = p.waitForEvent("download");
  await p.getByRole("button", { name }).click();
  const copy = JSON.parse(readFileSync(await (await waiting).path()));
  await expect(p.locator(".taskPage")).toHaveCount(0);
  return copy;
}
async function newProject(p) {
  await hit(p, "New project");
  await fill(p, "Project name", "Botany");
  await fill(p, "Research question", "How much shade?");
  await hit(p, "Create project");
  await saved(p);
  await hit(p, "Discover");
}
const fixture = (i = 1) => ({
  title: ["Tree study " + i],
  type: "journal-article",
  author: [{ given: "Research", family: "Team" }],
  published: { "date-parts": [[2018, 3, i]] },
  DOI: "10.9999/example-" + i,
  "container-title": ["Test journal"],
});
const upload = async (p, rows) =>
  p.locator(".referenceDrop input").setInputFiles({
    name: "collection.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(rows)),
  });
test.beforeEach(async ({ page: p }) => {
  p.on("pageerror", (err) => expect.soft(err.message).toBe(""));
});
test("offline discovery uses local selection, one durable identity, citation and keyboard access", async ({
  page: p,
}) => {
  const outgoing = [];
  p.on("request", (r) => {
    if (r.url().startsWith("https:")) outgoing.push(r.url());
  });
  await p.goto("/?discover");
  await expect(p.locator(".citationResult")).toHaveCount(12);
  expect(catalog.length).toBeGreaterThan(2000);
  await hit(p, "Next papers");
  await expect(p.getByLabel("Catalogue page")).toHaveValue("1");
  await p
    .getByRole("combobox", { name: "Topic", exact: true })
    .selectOption({ label: catalog.at(-1).subject });
  await fill(p, "Filter papers", "no-matching-title-999999");
  await expect(p.locator(".citationResult")).toHaveCount(0);
  await hit(p, "Reset catalogue");
  await fill(p, "Filter papers", catalog[0].entry.DOI);
  await expect(p.locator(".citationResult")).toHaveCount(1);
  await p.evaluate(() => document.fonts.ready);
  await shot(p, "stage4-discover");
  await axe(p);
  const first = p.locator(".citationResult").first();
  await first.locator("summary").press("Enter");
  await expect(first.locator("dl")).toContainText(catalog[0].entry.DOI);
  await button(first, "Save").press("Enter");
  await saved(p);
  await p.reload();
  await hit(p.locator(".citationResult").first(), "Saved");
  await expect(p.locator(".sourceRecord")).toContainText("Reference only");
  await hit(p, "Cite in brief");
  await saved(p);
  await expect(p.locator(".cite").last()).toContainText(
    String(catalog[0].entry.issued["date-parts"][0][0]),
  );
  const list = await download(p, /Source library/);
  expect(list.filter((e) => e.DOI === catalog[0].entry.DOI)).toHaveLength(1);
  expect(outgoing).toEqual([]);
});
test("Zotero export preview preserves fields and rejects unsupported records, duplicate DOI, full restore", async ({
  page: p,
}) => {
  await p.goto("/");
  await newProject(p);
  await hit(p, "Import file");
  await upload(p, [{ title: "Invalid" }]);
  await expect(p.getByRole("alert")).toContainText("Record 1");
  await p
    .locator(".referenceDrop input")
    .setInputFiles("tests/fixtures/zotero-canopy.json");
  await expect(p.locator(".reviewBlock")).toContainText("1 new");
  await shot(p, "stage4-import");
  await axe(p);
  await hit(p, "Apply changes");
  await saved(p);
  const records = await download(p, /Source library/);
  expect(records).toEqual([original]);
  await upload(p, [
    original,
    { ...original, id: "other", note: "do not include" },
  ]);
  await expect(p.locator(".reviewBlock")).toContainText("1 duplicate");
  await expect(button(p, "Apply changes")).toBeDisabled();
  await hit(p, "Cancel preview");
  const copy = await download(p, /Private project backup/);
  await hit(p, "Settings");
  await hit(p, "Restore project");
  await p.locator('.taskPage input[type="file"]').setInputFiles({
    name: "portable.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(copy)),
  });
  await hit(p, "Restore as new project");
  await expect(p.locator(".project")).toContainText("(restored)");
  expect(await download(p, /Source library/)).toEqual([original]);
});
test("Crossref explicit query and filter scope, pagination, empty page and offline retry", async ({
  page: p,
}) => {
  const requests = [];
  let offline = true;
  await p.route("https://api.crossref.org/**", async (r) => {
    const req = r.request(),
      params = new URL(req.url()).searchParams;
    requests.push(params);
    expect(req.method()).toBe("GET");
    expect(req.headers().referer).toBeUndefined();
    expect(req.headers().cookie).toBeUndefined();
    if (offline) return r.abort();
    const offset = +params.get("offset");
    const rows = Array.from({ length: offset ? 1 : 6 }, (_, n) =>
      fixture(n + offset + 1),
    );
    await r.fulfill({
      json: {
        message: {
          "total-results": params.get("query.bibliographic") === "none" ? 0 : 7,
          items: params.get("query.bibliographic") === "none" ? [] : rows,
        },
      },
    });
  });
  await p.goto("/?discover");
  await fill(p, "Search Crossref", "city trees");
  await hit(p, "Filters");
  await p
    .getByRole("combobox", { name: "Publication type" })
    .selectOption("journal-article");
  await fill(p, "From year", "2010");
  await fill(p, "To year", "2020");
  expect(requests).toHaveLength(0);
  await hit(p, "Search Crossref");
  await expect(p.getByRole("alert")).toContainText("unreachable");
  offline = false;
  await hit(p, "Retry search");
  await expect(p.locator(".citationResult")).toHaveCount(6);
  expect(requests[1].get("filter")).toBe(
    "type:journal-article,from-pub-date:2010,until-pub-date:2020",
  );
  await hit(p, "Next");
  await expect(p.locator(".citationResult")).toHaveCount(1);
  await expect(p.locator(".citationResult")).toContainText("Tree study 7");
  await hit(p, "Save");
  await saved(p);
  await hit(p, "Previous");
  await expect(p.locator(".citationResult")).toHaveCount(6);
  await fill(p, "Search Crossref", "none");
  await hit(p, "Search Crossref");
  await expect(p.getByText("No readable matches")).toBeVisible();
  await hit(p, "Clear results");
  await expect(p.locator(".shelf")).toContainText("Tree study 7");
});
test("a Crossref correction needs explicit review and keeps the existing reference", async ({
  page: p,
}) => {
  let corrected = false;
  await p.route("https://api.crossref.org/**", async (r) => {
    const entry = corrected
      ? {
          ...fixture(),
          title: ["Revised analysis"],
          "update-to": [{ type: "correction", DOI: "10.9999/previous" }],
        }
      : fixture();
    await r.fulfill({
      json: { message: { "total-results": 1, items: [entry] } },
    });
  });
  await p.goto("/");
  await newProject(p);
  await fill(p, "Search Crossref", "trees");
  await hit(p, "Search Crossref");
  await hit(p.locator(".citationResult").first(), "Save");
  await saved(p);
  corrected = true;
  await hit(p, "Search Crossref");
  await hit(p, "Review update");
  await expect(p.locator(".changes")).toContainText("Tree study 1");
  await expect(p.locator(".reviewBlock")).toContainText(
    "correction of 10.9999/previous",
  );
  await expect(button(p, "Apply changes")).toBeDisabled();
  await hit(p, "Cancel preview");
  await expect(button(p, "Review update")).toBeFocused();
  await expect(p.locator(".shelf")).toContainText("Tree study 1");
  await hit(p, "Review update");
  await p
    .getByRole("combobox", { name: "Action for record 1" })
    .selectOption("replace");
  await axe(p);
  await hit(p, "Apply changes");
  await saved(p);
  await expect(p.locator(".shelf")).toContainText("Revised analysis");
  expect(await download(p, /Source library/)).toMatchObject([
    { DOI: fixture().DOI, title: "Revised analysis" },
  ]);
});
test("cancel a delayed provider request, reject wrong date range and honor 429 cooldown", async ({
  page: p,
}) => {
  let resolve;
  const wait = new Promise((ok) => (resolve = ok));
  let requests = 0;
  await p.route("https://api.crossref.org/**", async (r) => {
    requests++;
    if (requests === 1) {
      await wait;
      return r.fulfill({
        json: { message: { "total-results": 1, items: [fixture()] } },
      });
    }
    await r.fulfill({
      status: 429,
      headers: {
        "Retry-After": "60",
        "Access-Control-Expose-Headers": "Retry-After",
      },
      json: {},
    });
  });
  await p.goto("/?discover");
  await fill(p, "Search Crossref", "test");
  await hit(p, "Filters");
  await fill(p, "From year", "2023");
  await fill(p, "To year", "2010");
  await hit(p, "Search Crossref");
  await expect(p.getByRole("alert")).toContainText("year");
  expect(requests).toBe(0);
  await hit(p, "Clear filters");
  await hit(p, "Search Crossref");
  await expect.poll(() => requests).toBe(1);
  await hit(p, "Cancel request");
  resolve();
  await hit(p, "Search Crossref");
  await expect(p.getByRole("alert")).toContainText("busy");
  await expect(button(p, "Retry search")).toBeDisabled();
  await expect(p.getByText("Tree study 1")).toHaveCount(0);
  expect(requests).toBe(2);
});
test("private read-only Zotero contract, incremental refresh, comparison, removal, revoked key and comments", async ({
  page: p,
}) => {
  const sample = randomUUID(),
    calls = [];
  let version = 1,
    removed = false,
    revoked = false;
  await p.route("https://api.zotero.org/**", async (r) => {
    const req = r.request(),
      u = new URL(req.url());
    calls.push(u.pathname);
    expect(req.method()).toBe("GET");
    expect(req.headers()["zotero-api-key"]).toBe(sample);
    expect(req.url()).not.toContain(sample);
    expect(u.pathname).not.toMatch(/file|children|fulltext/i);
    const send = (json) =>
      r.fulfill({
        json,
        headers: {
          "Last-Modified-Version": String(version),
          "Access-Control-Expose-Headers": "Last-Modified-Version",
        },
      });
    if (revoked) return r.fulfill({ status: 403, json: {} });
    if (u.pathname === "/keys/current")
      return send({
        userID: 123,
        access: { user: { library: true, write: false } },
      });
    if (u.pathname.endsWith("/collections"))
      return send([
        { key: "AAAAAAAA", data: { name: "Trees" } },
        { key: "BBBBBBBB", data: { name: "Private" } },
      ]);
    if (u.pathname.includes("collections/AAAAAAAA"))
      return send(removed ? {} : { CCCCCCCC: version });
    expect(u.pathname).toBe("/users/123/items/top");
    expect(u.searchParams.get("include")).toBe("csljson");
    return send([
      {
        key: "CCCCCCCC",
        version,
        csljson: {
          ...original,
          title: version === 1 ? "Trees" : "Revised tree study",
          abstract: "Excluded abstract",
        },
      },
    ]);
  });
  await p.goto("/");
  await newProject(p);
  await hit(p, "Zotero");
  const connect = async () => {
    await fill(p, "Zotero user ID", "123");
    await fill(p, "Read-only API key", sample);
    await hit(p, "List collections");
    const selected = p.getByRole("checkbox", { name: /Trees/ });
    await selected.check();
    await fill(p, "Filter collections", "BBBBBBBB");
    await expect(selected).toHaveCount(0);
    await expect(p.getByText("Selected for review · Trees")).toBeVisible();
    await hit(p, "Show all collections");
    await expect(selected).toBeChecked();
    await hit(p, "Check collections");
  };
  await connect();
  await expect(p.locator(".reviewBlock")).toContainText("1 new");
  await axe(p);
  await hit(p, "Apply changes");
  await saved(p);
  await hit(p, "Check collections");
  await expect(p.locator(".reviewBlock")).toContainText("1 unchanged");
  expect(calls.filter((k) => k === "/users/123/items/top")).toHaveLength(1);
  await hit(p, "Disconnect");
  await expect(p.getByText(/Disconnected/)).toBeVisible();
  await hit(p, "List");
  await p.locator(".listitem").filter({ hasText: "Trees" }).click();
  await hit(p, "Edit item");
  await fill(p, "Title", "Local title");
  await p.getByLabel(/Local comment/).fill("Field notes");
  await hit(p, "Save changes");
  await saved(p);
  await hit(p, "Discover");
  await hit(p, "Zotero");
  version = 2;
  await connect();
  await expect(p.locator(".changes")).toContainText("Local title");
  await expect(p.locator(".changes")).toContainText("Revised tree study");
  await p
    .getByRole("combobox", { name: "Action for record 1" })
    .selectOption("keep");
  await p.locator(".reviewBlock").scrollIntoViewIfNeeded();
  await expect(p.locator(".statusLine.visible")).toHaveCount(0);
  if (process.env.NOESIS_EVIDENCE) {
    await p.locator(".reviewBlock").screenshot({
      path: process.env.NOESIS_EVIDENCE + "/stage4-changes.png",
    });
  }
  await hit(p, "Apply changes");
  await saved(p);
  removed = true;
  version = 3;
  await hit(p, "Check collections");
  await expect(p.locator(".reviewBlock")).toContainText("1 removed");
  await expect(button(p, "Apply changes")).toBeDisabled();
  await p
    .getByRole("combobox", { name: "Action for record 1" })
    .selectOption("keep");
  await hit(p, "Apply changes");
  await saved(p);
  revoked = true;
  await hit(p, "Check collections");
  await expect(p.getByRole("alert")).toContainText("key was cleared");
  await expect(p.locator(".collectionList")).toHaveCount(0);
  const backup = await download(p, /Private project backup/);
  expect(JSON.stringify(backup)).not.toContain(sample);
  expect(JSON.stringify(backup)).not.toContain("Excluded abstract");
  expect(backup.project.items[1].record.zotero.collections).toEqual([]);
  expect(backup.project.items[1].title).toBe("Local title");
  expect(backup.project.items[1].comment).toBe("Field notes");
  expect(calls.some((path) => path.includes("BBBBBBBB"))).toBeFalsy();
  const out = await download(p, /Source library/);
  expect(JSON.stringify(out)).not.toContain("Field notes");
  expect(out[0].title).toBe("Local title");
});
test("account service stores complete records and restores them after reload", async ({
  page: p,
}) => {
  await p.goto("/?account");
  await hit(p, "Create a local account");
  await fill(p, "Username", "researchdesk");
  await fill(p, "Password", randomUUID());
  await hit(p, "Create account");
  await hit(p, "New project");
  await fill(p, "Project name", "Bibliography");
  await fill(p, "Research question", "What changed?");
  await hit(p, "Create project");
  await hit(p, "Bibliography");
  await hit(p, "Discover");
  await hit(p, "Import file");
  await p
    .locator(".referenceDrop input")
    .setInputFiles("tests/fixtures/zotero-canopy.json");
  await hit(p, "Apply changes");
  await saved(p);
  await p.reload();
  await hit(p, "Bibliography");
  expect(await download(p, /Source library/)).toEqual([original]);
});
test("accessible phone and desktop discovery with dark theme, 320 CSS pixel reflow and no lost controls", async ({
  page: p,
}) => {
  await p.goto("/?discover");
  await p.locator(".citationResult").first().waitFor();
  await hit(p, "Filters");
  for (const width of [1440, 1024, 768, 640, 390, 360, 320]) {
    await p.setViewportSize({ width, height: 844 });
    await expect
      .poll(() =>
        p
          .locator(".discover,.discoverInner,.queryForm")
          .evaluateAll((els) =>
            Math.max(...els.map((el) => el.scrollWidth - el.clientWidth)),
          ),
      )
      .toBeLessThanOrEqual(1);
  }
  await hit(p, "Zotero");
  await axe(p);
  await hit(p, "Import file");
  await upload(p, [original]);
  await expect(button(p, "Apply changes")).toBeVisible();
  await expect
    .poll(() =>
      p.locator(".discover").evaluate((el) => el.scrollWidth - el.clientWidth),
    )
    .toBeLessThanOrEqual(1);
  await p.evaluate(() => localStorage.setItem("theme", "Dark"));
  await p.reload();
  await p.locator(".citationResult").first().waitFor();
  await axe(p);
  await p.setViewportSize({ width: 390, height: 844 });
  await shot(p, "stage4-phone");
});

test("Discover recovers from unavailable MongoDB data and filters the replacement catalogue", async ({
  page: p,
}) => {
  let calls = 0;
  await p.route(/\/assets\/catalog-[\w-]+\.json$/, (r) =>
    r.fulfill({
      headers: {
        "X-Catalog":
          ++calls === 1
            ? "Crossref snapshot (database unavailable)"
            : "MongoDB",
      },
      json: calls === 1 ? catalog.slice(0, 30) : catalog.slice(-3),
    }),
  );
  await p.goto("/?discover");
  await hit(p, "Next papers");
  await hit(p, "Retry database");
  await expect(p.getByText("MongoDB · 3 papers")).toBeVisible();
  await expect(p.locator(".citationResult")).toHaveCount(3);
  await fill(p, "Filter papers", catalog.at(-1).entry.DOI);
  await expect(p.locator(".citationResult")).toHaveCount(1);
  await expect(p.locator(".citationResult")).toContainText(
    catalog.at(-1).entry.title,
  );
  await expect(button(p, "Retry database")).toHaveCount(0);
});
