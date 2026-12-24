import { tableSchema } from "../src/tableModel.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { item, project, bundle, stale } from "../src/domain.ts";
import { inspect, standard } from "../src/csv.ts";
import {
  notebook,
  exampleCode,
  exactExample,
  environment,
  limits,
  output,
  sameOutputs,
} from "../src/notebookModel.ts";
import { insertSnapshot, replayProject } from "../src/notebookProject.ts";
import { changeSet, validate, locked } from "../server/validation.mjs";
const hash = (s) => createHash("sha256").update(s).digest("hex");
const raw = readFileSync("src/shade.csv", "utf8");
function setup() {
  const p = project("Personal notes", "Private question");
  const sheet = {
    root: "records",
    rev: 1,
    raw,
    file: "shade.csv",
    credit: "Example",
    license: "CC0",
    format: standard,
    fields: inspect(raw, standard).columns.map((c) => c.field),
    edits: {},
  };
  const src = item("data", "Walks", "", {
    id: sheet.root,
    sheet,
    tags: "personal",
  });
  const cells = exampleCode(sheet);
  const book = notebook.parse({
    source: src.id,
    rev: 1,
    cells,
    seed: 42,
    run: {
      engine: environment,
      worker: "0".repeat(64),
      input: hash(JSON.stringify(tableSchema.parse(sheet))),
      code: hash(JSON.stringify([42, cells])),
      started: "2026-01-01T12:00:00.000Z",
      ended: "2026-01-01T12:00:01.000Z",
      elapsed: 1000,
      outputs: cells.map(() => ({ values: [], logs: [], clipped: false })),
    },
  });
  return { p, book, src, ...insertSnapshot(p, src, book, "Field analysis") };
}
test("replay includes only the pinned revision chain and notebook with no unrelated workspace material", () => {
  const { next, src, snapshot } = setup();
  next.items.push(
    item("note", "Personal finding"),
    item("data", "Later edition", "", {
      sheet: { ...src.sheet, rev: 2, edits: { B1: "0" } },
    }),
  );
  assert.match(stale(snapshot, next), /Stale/);
  const pkg = replayProject(next, snapshot);
  assert.equal(pkg.items.length, 3);
  assert.equal(pkg.links[0].to, src.id);
  assert.doesNotMatch(JSON.stringify(pkg), /private|personal|later edition/i);
  const checked = bundle.parse({ schema: 1, project: pkg }).project;
  assert.deepEqual(checked.items.at(-1).book, snapshot.book);
  assert.equal(stale(snapshot, checked), "");
});
test("server checks input and code fingerprints and link integrity without executing saved code", () => {
  const { next, src, book, snapshot } = setup();
  const check = () =>
    validate(changeSet.parse({ projects: [next], assets: [], version: 2 }));
  check();
  const lock = locked(snapshot);
  book.cells[0] = "throw new Error('must not run')";
  assert.throws(check, /changed/);
  assert.notEqual(locked(snapshot), lock);
  book.run.code = hash(JSON.stringify([book.seed, book.cells]));
  check();
  src.sheet.edits.B1 = "2";
  assert.throws(check, /changed/);
  src.sheet.edits = {};
  book.seed++;
  assert.throws(check, /changed/);
  book.seed--;
  book.rev = 2;
  assert.throws(check);
});
test("only exact built-in code is replayable by default and input labels cannot become code", () => {
  const { src, book, next, snapshot } = setup();
  src.sheet.fields[1].name = '");print(123);//';
  assert.equal(exactExample(src.sheet, book.cells), true);
  assert.doesNotMatch(book.cells.join(""), /123/);
  assert.equal(exactExample(src.sheet, [...book.cells, "print(1)"]), false);
  book.run.engine = "old";
  assert.match(stale(snapshot, next), /environment/);
  assert.equal(
    sameOutputs(book.run.outputs, structuredClone(book.run.outputs)),
    true,
  );
  assert.equal(sameOutputs(book.run.outputs, []), false);
});
test("execution records enforce cell, log, output, seed and size limits", () => {
  const { book } = setup();
  for (const change of [
    { cells: [] },
    { cells: Array(7).fill("print(1)") },
    { cells: ["1".repeat(4097)] },
    { seed: -1 },
    { seed: 4294967296 },
    { run: { ...book.run, outputs: [] } },
  ])
    assert.throws(() => notebook.parse({ ...book, ...change }));
  for (const fields of [
    { logs: Array(limits.logs + 1).fill("x") },
    { values: [{ label: "A", value: Infinity, unit: "m" }] },
    { logs: ["x".repeat(201)] },
  ])
    assert.throws(() => output.parse({ ...book.run.outputs[0], ...fields }));
});
test("the isolated frame authorizes only its exact bootstrap with network disabled", () => {
  const html = readFileSync("public/notebook-frame.html", "utf8").replaceAll(
    "\r\n",
    "\n",
  );
  const js = html.match(/<script>([\s\S]+)<\/script>/)[1];
  const digest = createHash("sha256").update(js).digest("base64");
  assert.ok(html.includes("'sha256-" + digest + "'"));
  assert.match(html, /connect-src 'none'/);
  assert.doesNotMatch(html, /unsafe-inline|'unsafe-eval'|allow-same-origin/);
});
