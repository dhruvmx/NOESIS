import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { blocks, joinBlocks, toDisplay, fromDisplay } from "../src/blocks.ts";
import { compile, restore, evidenceManifest } from "../src/domain.ts";
const archive = JSON.parse(
  fs.readFileSync("tests/fixtures/stage1.json", "utf8"),
);
test("a public metadata export omits source bodies, notes and files and flags missing rights", () => {
  const p = restore(archive);
  const source = p.items.find((i) => i.kind === "reference");
  delete source.rights;
  source.body = "Do not include raw content";
  const report = evidenceManifest(p);
  assert.match(
    report.excluded.find((x) => x.id === source.id).reason,
    /unknown/,
  );
  assert.equal(JSON.stringify(report).includes(source.body), false);
  assert.equal(JSON.stringify(report).includes("data:image"), false);
});
test("a real Stage 1 backup retains links, offsets, placements and compiled citations", () => {
  const original = archive.project,
    p = restore(archive);
  assert.deepEqual(p.items, original.items);
  assert.deepEqual(p.boxes, original.boxes);
  assert.deepEqual(p.links, original.links);
  assert.equal(compile(p).refs.length, 2);
  assert.equal(compile(p).warnings.length, 0);
  assert.equal(compile(p).body, compile(original).body);
});
test("structured formatting round-trips Markdown, mixed line endings, code, Unicode, and repeated citation identities", () => {
  const p = archive.project,
    ids = compile(p).refs.map((r) => r.id);
  const cite = "[[cite:" + ids[0] + "]]";
  for (const s of [
    p.brief,
    "## A\n\n> quote " + cite + "\n> second\n\n- Café\n- 東京 " + cite + "\n\n",
    "### β\r\n\r\n a\n\n\n b  \n",
    "```css\n\n## test\n```",
    "  indented  \n\n[link](https://example.org)",
    "- A\r\n- B",
    "",
  ]) {
    const shown = toDisplay(s, ids);
    assert.equal(fromDisplay(joinBlocks(blocks(shown)), ids), s);
  }
  const parts = blocks(toDisplay(p.brief, ids));
  parts[1].kind = "Quote";
  const updated = fromDisplay(joinBlocks(parts), ids);
  assert.deepEqual(
    compile({ ...p, brief: updated }).refs.map((i) => i.id),
    ids,
  );
  assert.match(updated, /\n> /);
});
test("reject oversized and empty PDF imports before decoding", async () => {
  const { parseFile } = await import("../src/imports.ts");
  for (const size of [0, 25 * 1024 * 1024 + 1]) {
    await assert.rejects(
      parseFile(
        { size, name: "large.pdf" },
        new AbortController().signal,
        () => {},
      ),
      /nonempty PDF/,
    );
  }
});
