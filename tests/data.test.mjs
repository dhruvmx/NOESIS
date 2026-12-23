import { DatabaseSync } from "node:sqlite";
import { chartQuery } from "../src/chartQuery.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calculate } from "../src/formulas.ts";
import {
  standard,
  inspect,
  parseCsv,
  safeCsv,
  safeText,
  copied,
} from "../src/csv.ts";
import { summarize, verifyTables, initialQuery } from "../src/analysis.ts";
import {
  origin,
  compile,
  evidenceManifest,
  bundle,
  item,
  project,
  claim,
} from "../src/domain.ts";
import { changeSet, validate, locked } from "../server/validation.mjs";
const sample = readFileSync("src/shade.csv", "utf8");
function table(raw = sample, format = standard) {
  const { columns } = inspect(raw, format);
  return {
    root: "test",
    rev: 1,
    file: "field.csv",
    credit: "Field study",
    license: "CC0",
    format,
    edits: {},
    raw,
    fields: columns.map((c) => c.field),
  };
}
const group = (d, x = {}) =>
  summarize(d, calculate(d).values, { ...initialQuery(d), ...x });
test("CSV preserves UTF-8, leading zeros, quoted newlines, escaped quotes, blanks and decimal comma", () => {
  const d = table(
    '\ufeffID;Café [°C];Place\r\n001;-1,5;"a;""B"""\r\n002;0;"rue\r\nEst"\r\n003;NA;岬',
    { ...standard, separator: ";", decimal: "," },
  );
  assert.deepEqual(calculate(d).values, [
    ["001", -1.5, 'a;"B"'],
    ["002", 0, "rue\r\nEst"],
    ["003", null, "岬"],
  ]);
  assert.equal(d.fields[1].unit, "°C");
  assert.equal(d.raw.charCodeAt(0), 65279);
  for (const csv of [
    "",
    "A",
    "a,b\none",
    "a,a\n1,2",
    'a,b\n1,"bad',
    'a\n"x"y',
    "x\n1\0",
    "a\n" + "z".repeat(513),
    "a\n" + "1\n".repeat(2001),
    "a".repeat(524289),
  ])
    assert.throws(() => parseCsv(csv, ","));
});
test("published example has hand-computed averages and explicit inclusion rules", () => {
  const d = table();
  const a = group(d);
  assert.deepEqual(
    a.rows.map((x) => x.value),
    [17, 14, 12, 8, 6, 4.5],
  );
  assert.equal(a.dropped, 1);
  assert.equal(a.rows[5].count, 2);
  assert.equal(a.matched, 18);
  assert.equal(group(d, { blanks: "Use zero" }).rows[5].value, 3);
  assert.deepEqual(
    group(d, { filter: 3, target: "Noon", limit: 2 }).rows.map((x) => x.value),
    [17, 12],
  );
  assert.deepEqual(
    group(d, { filter: 1, op: "≥", target: "12", metric: "Sum" }).rows.map(
      (x) => x.value,
    ),
    [51, 42, 26],
  );
  for (const x of [
    { limit: 31 },
    { filter: 3, target: "Other" },
    { filter: 1, target: "5 OR 1" },
    { measure: 3 },
    { filter: 0, target: "" },
    { group: 9 },
  ])
    assert.throws(() => group(d, x));
});
test("hand checked negative, zero, missing, group filters and ties", () => {
  const d = table("Location,Change [K]\nα,-3\nβ,0\nβ,-3\nα,NA\n,10");
  assert.deepEqual(group(d).rows, [
    { label: "β", value: -1.5, count: 2 },
    { label: "α", value: -3, count: 1 },
  ]);
  assert.equal(group(d, { metric: "Count" }).rows[0].value, 2);
  assert.equal(group(d, { metric: "Maximum" }).rows[0].value, 0);
  assert.equal(group(d, { metric: "Minimum" }).rows[0].label, "α");
  assert.equal(group(d, { blanks: "Use zero" }).dropped, 1);
});
test("bounded typed expressions recalculate dependencies, preserve raw input and handle missing arithmetic", () => {
  const d = table("A [m],B [m],Ratio\n2,4,1\n-2,0,2\nNA,4,3");
  d.edits = {
    A1: "=B1+2*3",
    C1: "=A1/B1",
    C2: "=IF(B2=0,1,0)",
    A2: "=SUM(B1:B3)",
    C3: "=(A1-2)/B3",
  };
  assert.deepEqual(calculate(d).values, [
    [10, 4, 2.5],
    [8, 0, 1],
    [null, 4, 2],
  ]);
  for (const [fn, value] of [
    ["MAX", 4],
    ["MIN", 0],
    ["AVERAGE", 8 / 3],
    ["SUM", 8],
  ]) {
    d.edits = { A1: "=" + fn + "(B1:B3)" };
    assert.equal(calculate(d).values[0][0], value);
  }
  d.edits = { A1: "=A3+B2" };
  assert.equal(calculate(d).values[0][0], null);
  assert.equal(calculate(d).records[0][0], "2");
});
test("reject cycles, mixed units, malformed formulas, unsupported code, invalid numbers and excessive work", () => {
  const d = table("A [m],B [s],C\n1,2,0\n0,1,0");
  for (const [edits, message] of [
    [{ A1: "=A2", A2: "=A1" }, /Circular/],
    [{ A1: "=SUM(A1:A2)" }, /Circular/],
    [{ A1: "=B2+A2" }, /Mixed/],
    [{ A1: "=B1" }, /Expected m/],
    [{ A1: "=A2/C1" }, /zero/],
    [{ A1: "=AVERAGE(A2:B2)" }, /Mixed/],
    [{ A1: "=D3" }, /outside/],
    [{ A1: "=2+3 garbage" }, /operators/],
    [{ A1: "=fetch(1)" }, /references/],
    [{ A1: "1e300" }, /number/],
    [{ C1: "=1+" + "1+".repeat(60) + "1" }, /80/],
  ])
    assert.throws(() => calculate({ ...d, edits }), message);
  assert.throws(() => calculate(d, { left: 3 }), /limit/);
});
test("raw spreadsheet formulas are inert, safe CSV and grid copy neutralize active prefixes", () => {
  const d = table('Site,X\n"=SUM(1,2)",-2\n"@entry",3\n"  +test",0\n"1,2",4');
  const a = calculate(d).values;
  assert.equal(a[0][0], "=SUM(1,2)");
  assert.deepEqual(parseCsv(safeCsv(d, a), ",").records, [
    ["'=SUM(1,2)", "-2"],
    ["'@entry", "3"],
    ["'  +test", "0"],
    ["1,2", "4"],
  ]);
  for (const t of ["-1+2", "＝cmd", "\rtext", "\t+1", "  @a", "\ufeff=2"])
    assert.ok(safeText(t).startsWith("'"));
  assert.equal(copied("\t=2"), "' =2");
  assert.equal(copied("a\n=b"), "a =b");
});
test("a chart is pinned to a checked dataset, stale citations retain their original numbers", () => {
  const p = project("Heat", "Where?"),
    d = table(),
    q = initialQuery(d);
  const src = item("data", "Study", "", { id: d.root, sheet: d }),
    f = item("data", "Mean", "", {
      figure: { source: src.id, rev: 1, query: q, ...group(d) },
    });
  p.items.push(src, f);
  p.brief = claim(f, p) + " [[cite:" + f.id + "]]";
  assert.equal(origin(f, p), src);
  assert.equal(compile(p).warnings.length, 0);
  const next = item("data", "Study", "", {
    sheet: { ...d, rev: 2, edits: { B5: "0" } },
  });
  p.items.push(next);
  assert.match(compile(p).markdown, /17 min.*revision 1/);
  assert.equal(compile(p).warnings.length, 1);
  assert.equal(evidenceManifest(p).citations[0].stale, true);
  const restored = bundle.parse({ schema: 1, project: p }).project;
  verifyTables(restored.items);
  const check = () =>
    validate(changeSet.parse({ projects: [p], assets: [], version: 1 }));
  check();
  assert.notEqual(locked(src), locked(next));
  f.figure.rows[0].value = 19;
  assert.throws(check, /chart/);
  f.figure.rows[0].value = 17;
  next.sheet.rev = 3;
  assert.throws(check, /revision/);
  p.items = p.items.filter((i) => i !== src);
  assert.throws(check);
});
test("independent SQLite replay of 60 grouped queries uses bound values and stable ties", () => {
  const d = table(),
    db = new DatabaseSync(":memory:");
  try {
    db.exec(
      "CREATE TABLE cells(row_no INTEGER, A TEXT, B REAL, C REAL, D TEXT)",
    );
    const add = db.prepare("INSERT INTO cells VALUES(?,?,?,?,?)");
    calculate(d).values.forEach((row, i) => add.run(i + 1, ...row));
    for (const metric of ["Mean", "Count", "Sum", "Minimum", "Maximum"])
      for (const order of ["Highest first", "Lowest first", "As recorded"])
        for (const blanks of ["Exclude", "Use zero"])
          for (const filter of [-1, 3]) {
            const q = {
              ...initialQuery(d),
              metric,
              order,
              blanks,
              filter,
              target: filter < 0 ? "" : "Noon",
              limit: 5,
            };
            const { sql, args } = chartQuery(d, q);
            assert.deepEqual(
              db
                .prepare(sql)
                .all(...args)
                .map(({ label, value, n }) => ({ label, value, count: n })),
              group(d, q).rows,
            );
          }
    const target = "x' OR 1=1 --";
    const { sql, args } = chartQuery(d, {
      ...initialQuery(d),
      filter: 0,
      target,
    });
    assert.equal(sql.includes(target), false);
    assert.deepEqual(db.prepare(sql).all(...args), []);
  } finally {
    db.close();
  }
});
test("a new revision cannot silently substitute file contents or units", () => {
  const root = table();
  for (const patch of [
    { raw: root.raw.replace(",9,", ",3,") },
    { fields: root.fields.map((f) => ({ ...f, unit: "in" })) },
    { license: "Other terms" },
  ]) {
    assert.throws(
      () =>
        verifyTables([
          { id: root.root, sheet: root },
          { id: "two", sheet: { ...root, rev: 2, ...patch } },
        ]),
      /Original dataset/,
    );
  }
});
