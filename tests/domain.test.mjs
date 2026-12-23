import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bundle,
  project,
  item,
  place,
  connect,
  compile,
  csl,
  origin,
  matches,
  restore,
} from "../src/domain.ts";
import { duplicate, doiValue, reference } from "../src/imports.ts";
import { sample } from "../src/sample.ts";
test("three citations retain edition, Unicode offsets, notes, relationships, repeated placements and bibliography", () => {
  const p = project("Evidence", "What changed?");
  const items = ["📘 Observation", "Café", "Δ estimate"].map((title, j) => {
    const source = item("reference", title, "", {
      pages: ["first", "📘 ✨ " + title + "!"],
      year: "2024",
    });
    const mark = item("passage", title, "my note", {
      anchor: {
        quote: title,
        source: source.id,
        start: "📘 ✨ ".length,
        revision: 1,
        page: 2,
      },
    });
    p.items.push(source, mark);
    p.links.push(connect(mark.id, source.id, "Derived from"));
    p.boxes.push(place(mark, j * 400, 400), place(mark, j * 400, 800));
    return mark;
  });
  p.brief = items
    .concat(items[0])
    .map((i) => "[[cite:" + i.id + "]]")
    .join(" ");
  const copy = restore(JSON.parse(JSON.stringify({ schema: 1, project: p })));
  assert.notEqual(copy.id, p.id);
  assert.deepEqual(copy.links, p.links);
  assert.deepEqual(copy.boxes, p.boxes);
  assert.equal(compile(copy).body, "[1] [2] [3] [1]");
  assert.equal(csl(copy).length, 3);
  assert.ok(compile(copy).markdown.includes("p. 2, chars 6"));
  copy.items[1].pages[1] = "new edition";
  assert.equal(origin(items[0], copy), undefined);
  assert.match(compile(copy).body, /Unresolved/);
});
test("sample data and restorable backup reject invalid URLs, versions and dangling placements", () => {
  const p = sample().projects[0];
  const b = { schema: 1, project: p };
  assert.ok(bundle.safeParse(b).success);
  assert.equal(compile(p).refs.length, 2);
  assert.throws(() => restore({ ...b, schema: 2 }));
  p.items[1].url = "javascript:alert(1)";
  assert.throws(() => restore(b));
  delete p.items[1].url;
  p.boxes[0].item = "absent";
  assert.throws(() => restore(b));
});
test("reference input never fetches URLs and detects equivalent DOI references", () => {
  const make = (s) => reference(s, "Source", "", "", "");
  for (const v of [
    "data:text/html,example",
    "https://u:p@example.com",
    "file:///tmp",
    "ftp://example.org",
  ])
    assert.throws(() => make(v));
  const x = make("https://doi.org/10.8888/Title");
  assert.equal(doiValue("doi:10.8888/title"), "10.8888/title");
  assert.equal(duplicate(make("10.8888/title"), [x]), x);
});
test("10,000 item local search includes full text, skips unrelated records", () => {
  const rows = Array.from({ length: 10000 }, (_, j) =>
    item("reference", "Source " + j, "", { pages: ["p1", "keyword " + j] }),
  );
  const t = performance.now();
  assert.equal(rows.filter((i) => matches(i, "KEYWORD 999")).length, 11);
  console.log("Local scan, ms", (performance.now() - t).toFixed(1));
});
