import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { apply, parseFile, review, defaultChoice } from "../src/library.ts";
import {
  project,
  csl,
  compile,
  item,
  restore,
  connect,
  matches,
} from "../src/domain.ts";
import {
  crossrefRecord,
  sync,
  collections,
  AccessEnded,
  search,
  Backoff,
} from "../src/providers.ts";
const file = readFileSync("tests/fixtures/zotero-canopy.json", "utf8");
const [original] = JSON.parse(file),
  [source] = parseFile(file).rows;
const fresh = () => project("Library", "What is known?");
const lib = "groups/392292",
  ab = "AAAAAAAA",
  cd = "BBBBBBBB";
const link = (e = source, version = 1, collections = [ab]) => ({
  ...e,
  provider: "Zotero",
  zotero: { library: lib, key: "TTTTTTTT", version, collections },
});
const put = (p, r, choice = "keep") => apply(p, review([r], p.items), [choice]);
const signal = () => AbortSignal.timeout(5000);
test("official Zotero translator CSL-JSON fixture is lossless across storage and re-export", () => {
  const p = put(fresh(), source);
  const next = restore(JSON.parse(JSON.stringify({ schema: 1, project: p })));
  assert.deepEqual(csl(next), JSON.parse(file));
  assert.equal(next.items[1].record.entry.author.length, 4);
  assert.ok(matches(next.items[1], "National Academy"));
  assert.ok(matches(next.items[1], "VR9PVIL8"));
  assert.equal(review([source], next.items)[0].kind, "Unchanged");
});
test("multi-role authors, date ranges, original IDs and types survive. Private notes and attachments are excluded", () => {
  const entry = {
    id: 42,
    type: "chapter",
    title: "Fieldwork",
    author: [
      { literal: "Field Lab" },
      { family: "Peña", given: "李", "non-dropping-particle": "de" },
    ],
    editor: [{ family: "Reed" }],
    translator: [{ literal: "Archive" }],
    issued: {
      "date-parts": [
        [1987, 4],
        [1991, 9],
      ],
    },
    accessed: { "date-parts": [[2026, 1, 8]] },
    "container-title": "Tree cover",
    volume: 2,
  };
  const parsed = parseFile(
    JSON.stringify([
      {
        ...entry,
        note: "Local only",
        abstract: "Rights unknown",
        attachments: [{ url: "file:///private" }],
      },
    ]),
  );
  assert.match(parsed.message, /attachments/);
  assert.deepEqual(csl(put(fresh(), parsed.rows[0])), [entry]);
  assert.doesNotMatch(
    JSON.stringify(parsed.rows),
    /Local only|file:|Rights unknown/,
  );
});
test("unsafe URLs, missing titles, excessive batches and invalid files are rejected before mutation", () => {
  for (const data of [
    "",
    "[]",
    "{}",
    JSON.stringify([{ ...original, URL: "file:///x" }]),
    JSON.stringify([{ ...original, URL: "javascript:bad" }]),
    JSON.stringify([{ ...original, title: "" }]),
    JSON.stringify(Array(501).fill(original)),
    " ".repeat(5242881),
  ])
    assert.throws(() => parseFile(data));
});
test("duplicate DOI links to the same object. Local comments and overrides survive remote edits and removal", () => {
  const p = fresh();
  const old = item("reference", "My local title", "Original source", {
    doi: original.DOI,
    comment: "Local annotation",
  });
  const note = item("note", "Notes", "My analysis");
  p.items.push(old, note);
  p.links.push(connect(note.id, old.id));
  p.brief = "[[cite:" + old.id + "]]";
  const r = review([link(), link()], p.items);
  assert.deepEqual(
    r.map((x) => x.kind),
    ["Duplicate", "Repeated"],
  );
  assert.deepEqual(r.map(defaultChoice), ["skip", "skip"]);
  const next = apply(p, r, ["keep", "keep"]);
  assert.equal(next.items.length, 3);
  const update = link(
    {
      ...source,
      entry: {
        ...original,
        title: "Revision",
        issued: { "date-parts": [[2021, 1, 15]] },
      },
    },
    2,
  );
  const diff = review([update], next.items);
  assert.equal(diff[0].kind, "Changed");
  assert.ok(diff[0].overrides.includes("title"));
  const kept = put(next, update);
  assert.equal(kept.items[1].title, old.title);
  assert.equal(kept.items[1].year, "2021");
  const replaced = put(next, update, "replace");
  assert.equal(replaced.items[1].title, "Revision");
  const missing = link(update, 2, []);
  assert.equal(review([missing], kept.items)[0].kind, "Removed");
  const after = put(kept, missing);
  assert.equal(after.items[1].comment, old.comment);
  assert.equal(after.items[1].body, old.body);
  assert.deepEqual(after.links, p.links);
  assert.equal(compile(after).refs[0].id, old.id);
  assert.ok(!JSON.stringify(csl(after)).includes(old.comment));
});
test("a withdrawal notice is visible and excluded from default selection", () => {
  const notice = crossrefRecord({
    type: "journal-article",
    DOI: "10.1000/test",
    title: ["Notice"],
    "update-to": [{ type: "retraction", DOI: original.DOI }],
  });
  assert.match(notice.notice, /retraction/);
  assert.equal(defaultChoice(review([notice], [])[0]), "skip");
});
const response = (data, status = 200, headers = {}) =>
  Response.json(data, {
    status,
    headers: { "Last-Modified-Version": "4", ...headers },
  });
test("Zotero list pagination, 50-record delta batches, overlap, unchanged and selected removals", async (t) => {
  const keys = Array.from({ length: 54 }, (_, i) => String(i).padStart(8, "0"));
  const requests = [];
  let refresh = false;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const u = new URL(url),
      path = u.pathname;
    assert.equal(u.origin, "https://api.zotero.org");
    assert.equal(options.credentials, "omit");
    assert.ok(!options.body);
    assert.ok(!/children|files|fulltext|attachments/.test(path));
    const q = u.searchParams;
    if (path.endsWith("/collections")) {
      const start = +q.get("start");
      return response(
        Array.from({ length: start ? 1 : 100 }, (_, n) => ({
          key: String(start + n).padStart(8, "0"),
          data: { name: "Collection " + (start + n) },
        })),
        200,
        { "Total-Results": "101" },
      );
    }
    assert.equal(q.get("itemType"), "-attachment || note || annotation");
    if (q.get("format") === "versions")
      return response(
        Object.fromEntries(
          (path.includes(ab)
            ? keys.slice(refresh ? 2 : 0)
            : keys.slice(0, 1)
          ).map((k) => [k, refresh && k === keys[2] ? 3 : 1]),
        ),
      );
    assert.equal(q.get("include"), "csljson");
    const batch = q.get("itemKey").split(",");
    requests.push(batch.length);
    return response(
      batch.map((k) => ({
        key: k,
        version: refresh ? 3 : 1,
        csljson: { ...original, DOI: "10.1000/" + k, title: "Item " + k },
      })),
    );
  });
  assert.equal((await collections(lib, "", signal())).length, 101);
  const { rows } = await sync(lib, "", [ab, cd], [], signal());
  assert.deepEqual(requests, [50, 4]);
  const p = apply(
    fresh(),
    review(rows, []),
    rows.map(() => "keep"),
  );
  const again = await sync(lib, "", [ab, cd], p.items, signal());
  assert.ok(review(again.rows, p.items).every((r) => r.kind === "Unchanged"));
  assert.deepEqual(requests, [50, 4]);
  refresh = true;
  const delta = await sync(lib, "", [ab], p.items, signal());
  assert.deepEqual(requests, [50, 4, 1]);
  assert.deepEqual(
    delta.rows.find((i) => i.zotero.key === keys[0]).zotero.collections,
    [cd],
  );
  assert.equal(
    review(delta.rows, p.items).filter((x) => x.kind === "Removed").length,
    1,
  );
});
test("reject write grants and mismatched grants, revoked access, incomplete or shifting inventories", async (t) => {
  const fake = t.mock.method(globalThis, "fetch", async () =>
    response({ userID: 2, access: { user: { library: true, write: true } } }),
  );
  await assert.rejects(
    collections("users/2", "fixture", signal()),
    AccessEnded,
  );
  fake.mock.mockImplementation(async () =>
    response({ userID: 8, access: { user: { library: true } } }),
  );
  await assert.rejects(
    collections("users/2", "fixture", signal()),
    AccessEnded,
  );
  fake.mock.mockImplementation(async () => response({}, 403));
  await assert.rejects(sync(lib, "fixture", [ab], [], signal()), AccessEnded);
  fake.mock.mockImplementation(async () =>
    response({}, 200, { "Total-Results": "2" }),
  );
  await assert.rejects(sync(lib, "", [ab], [], signal()), /incomplete/);
  fake.mock.mockImplementation(async (url) =>
    String(url).includes("versions")
      ? response({ [ab]: 4 })
      : response([], 200, { "Last-Modified-Version": "5" }),
  );
  await assert.rejects(sync(lib, "", [ab], [], signal()), /changed/);
});
test("Crossref sends only requested filters, handles empty pages and validates years", async (t) => {
  const query = {
    text: "trees",
    from: "2019",
    to: "2024",
    kind: "journal-article",
  };
  const calls = t.mock.method(globalThis, "fetch", async (url, options) => {
    const u = new URL(url);
    assert.equal(u.origin, "https://api.crossref.org");
    assert.equal(u.searchParams.get("offset"), "6");
    assert.equal(
      u.searchParams.get("filter"),
      "type:journal-article,from-pub-date:2019,until-pub-date:2024",
    );
    assert.ok(!u.searchParams.get("select").includes("abstract"));
    assert.equal(options.referrerPolicy, "no-referrer");
    return response({ message: { "total-results": 0, items: [] } });
  });
  await assert.rejects(search({ ...query, to: "2015" }, 1, signal()), /years/);
  assert.equal((await search(query, 1, signal())).rows.length, 0);
  assert.equal(calls.mock.callCount(), 1);
});
test("provider cooldowns stop subsequent requests including successful Zotero Backoff responses", async (t) => {
  const calls = t.mock.method(globalThis, "fetch", async (url) =>
    url.includes("zotero")
      ? response([], 200, { Backoff: "2" })
      : response({}, 429, { "Retry-After": "60" }),
  );
  await collections(lib, "", signal());
  await assert.rejects(collections(lib, "", signal()), Backoff);
  for (let i = 0; i < 2; i++)
    await assert.rejects(search({ text: "trees" }, 0, signal()), Backoff);
  assert.equal(calls.mock.callCount(), 2);
});

import { publicCatalog, catalogueCache } from "../server/catalog.mjs";
import { readFileSync as readCatalog } from "node:fs";
test("MongoDB catalogue allows only public metadata and deduplicates DOI", () => {
  const [a, b] = JSON.parse(readCatalog("data/catalog.json", "utf8"));
  const row = {
    ...a,
    entry: { ...a.entry, archive: "internal", archive_location: "shelf" },
    public: true,
    secret: "private",
  };
  assert.deepEqual(publicCatalog([b, row, row]), [a]);
  assert.throws(() => publicCatalog([b, { ...row, public: false }]));
});

test("Concurrent catalogue loads share the request, retry failures and refresh good data", async () => {
  let clock = 0,
    calls = 0;
  const read = catalogueCache(
    async () => {
      calls++;
      if (calls === 1) throw Error("private reason");
      return String(calls);
    },
    () => clock,
  );
  assert.deepEqual(await Promise.all([read(), read()]), [null, null]);
  clock = 14999;
  assert.equal(await read(), null);
  assert.equal(calls, 1);
  clock++;
  assert.equal(await read(), "2");
  clock += 299999;
  assert.equal(await read(), "2");
  clock++;
  assert.equal(await read(), "3");
});
