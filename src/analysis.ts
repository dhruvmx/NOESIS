import { verifyAtlasTable } from "./atlasTable.ts";
import { calculate } from "./formulas.ts";
import { numeric, inspect, type Value } from "./csv.ts";
import {
  querySchema,
  tableSchema,
  type Dataset,
  type Query,
  type Result,
  type Format,
} from "./tableModel.ts";
export function initialQuery(d: Dataset): Query {
  const measure = d.fields.findIndex((f) => f.type === "Number");
  const group = d.fields.findIndex((f) => f.type === "Text");
  return {
    measure: Math.max(0, measure),
    group: Math.max(0, group),
    filter: -1,
    op: "=",
    target: "",
    metric: measure < 0 ? "Count" : "Mean",
    order: "Highest first",
    limit: 10,
    blanks: "Exclude",
  };
}
function compare(v: Value, op: string, t: string | number) {
  if (v === null) return false;
  return op === "="
    ? v === t
    : op === "≠"
      ? v !== t
      : op === ">"
        ? v > t
        : op === "<"
          ? v < t
          : op === "≥"
            ? v >= t
            : v <= t;
}
// The only query plan is one typed predicate, group, aggregate, stable sort and limit.
export function summarize(d: Dataset, values: Value[][], q: Query) {
  const { group, measure, metric, filter, op, target, order, limit, blanks } =
    q;
  const field = d.fields[measure],
    test = d.fields[filter];
  if (
    !querySchema.safeParse(q).success ||
    !field ||
    !d.fields[group] ||
    (filter >= 0 && !test)
  )
    throw Error("Choose valid fields and a limit from 1 to 30.");
  if (field.type !== "Number" && metric !== "Count")
    throw Error("Choose a numeric measure, or count text values.");
  const threshold =
    test?.type === "Number" ? numeric(target, d.format.decimal) : target;
  if (
    test &&
    (threshold === undefined ||
      target.trim() === "" ||
      (test.type === "Text" && !["=", "≠"].includes(op)))
  )
    throw Error("Enter a valid filter value for " + test.name + ".");
  const groups = new Map<
    string,
    { label: string; sum: number; count: number; min: number; max: number }
  >();
  let matched = 0,
    dropped = 0,
    missing = 0;
  for (const row of values) {
    if (test && !compare(row[filter], op, threshold!)) continue;
    matched++;
    const key = row[group],
      value = row[measure];
    if (value === null) missing++;
    if (key === null || (value === null && blanks === "Exclude")) {
      dropped++;
      continue;
    }
    const label = String(key);
    const g = groups.get(label) ?? {
      label,
      sum: 0,
      count: 0,
      min: Infinity,
      max: -Infinity,
    };
    const n = typeof value === "number" ? value : 0;
    g.count++;
    g.min = Math.min(g.min, n);
    g.max = Math.max(g.max, n);
    g.sum += n;
    groups.set(label, g);
  }
  const all = Array.from(groups.values(), (g) => ({
    label: g.label,
    count: g.count,
    value:
      metric === "Mean"
        ? g.sum / g.count
        : metric === "Minimum"
          ? g.min
          : metric === "Maximum"
            ? g.max
            : metric === "Sum"
              ? g.sum
              : g.count,
  }));
  if (!all.length)
    throw Error(
      "No values to chart. Check the filter, group and missing values.",
    );
  if (order !== "As recorded")
    all.sort(
      (a, b) => (a.value - b.value) * (order === "Highest first" ? -1 : 1),
    );
  return {
    rows: all.slice(0, limit),
    groups: groups.size,
    matched,
    dropped,
    missing,
  };
}
export type TableItem = { id: string; sheet?: Dataset; figure?: Result };
export function verifyTables(items: TableItem[], budget = { left: 1000000 }) {
  const tables = new Map<string, { d: Dataset; values: Value[][] }>(),
    families = new Map<string, Set<number>>();
  const roots = new Map(
    items.filter((i) => i.sheet?.rev === 1).map((i) => [i.id, i.sheet!]),
  );
  for (const { id, sheet: d } of items) {
    if (!d) continue;
    if ((d.rev === 1) !== (d.root === id)) throw Error("Invalid dataset root.");
    const root = roots.get(d.root);
    if (d.atlas) verifyAtlasTable(d);
    if (
      !root ||
      JSON.stringify(root.atlas) !== JSON.stringify(d.atlas) ||
      root.raw !== d.raw ||
      root.file !== d.file ||
      root.credit !== d.credit ||
      root.license !== d.license ||
      root.format.separator !== d.format.separator ||
      root.format.decimal !== d.format.decimal ||
      root.format.missing !== d.format.missing ||
      root.fields.some(
        (f, j) =>
          f.name !== d.fields[j]?.name ||
          f.type !== d.fields[j]?.type ||
          f.unit !== d.fields[j]?.unit,
      )
    )
      throw Error(
        "Original dataset or mapping changed. Import a separate file.",
      );
    const revisions = families.get(d.root) ?? new Set<number>();
    if (revisions.has(d.rev)) throw Error("Duplicate dataset revision.");
    revisions.add(d.rev);
    families.set(d.root, revisions);
    const { values } = calculate(d, budget);
    budget.left -= values.length * d.fields.length;
    if (budget.left < 0) throw Error("Project calculation limit reached.");
    tables.set(id, { d, values });
  }
  for (const revs of families.values())
    if (Math.max(...revs) !== revs.size)
      throw Error("Missing dataset revision.");
  for (const { figure: f } of items) {
    if (!f) continue;
    const t = tables.get(f.source);
    if (!t || t.d.rev !== f.rev)
      throw Error("Missing chart source or incorrect revision.");
    budget.left -= t.values.length;
    if (budget.left < 0) throw Error("Project calculation limit reached.");
    const rebuilt = summarize(t.d, t.values, f.query);
    if (
      rebuilt.groups !== f.groups ||
      rebuilt.matched !== f.matched ||
      rebuilt.dropped !== f.dropped ||
      rebuilt.missing !== f.missing ||
      rebuilt.rows.length !== f.rows.length ||
      rebuilt.rows.some(
        (row, k) =>
          row.value !== f.rows[k].value ||
          row.label !== f.rows[k].label ||
          row.count !== f.rows[k].count,
      )
    )
      throw Error("Chart values disagree with the recorded steps.");
  }
  if (budget.left < 0) throw Error("Project calculation limit reached.");
}
export type Task =
  | { kind: "inspect"; raw: string; format: Format }
  | { kind: "run"; sheet: Dataset; query?: Query }
  | { kind: "check"; items: TableItem[] };
export function runTask(task: Task) {
  if (task.kind === "inspect") return inspect(task.raw, task.format);
  if (task.kind === "check") {
    verifyTables(task.items);
    return true;
  }
  if (!tableSchema.safeParse(task.sheet).success)
    throw Error("Check the dataset fields, units and source.");
  const { values, records } = calculate(task.sheet);
  const summary = task.query && summarize(task.sheet, values, task.query);
  return { values, records, summary };
}
export type GridData = Exclude<
  ReturnType<typeof runTask>,
  boolean | ReturnType<typeof inspect>
>;
