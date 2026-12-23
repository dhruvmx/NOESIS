import { address, type Dataset } from "./tableModel.ts";
import { parseCsv, blank, numeric, type Value } from "./csv.ts";

type Quantity = { n: number | null; unit: string; literal?: boolean };
type Read = (row: number, col: number) => Quantity;
const fail = (s: string): never => {
  throw Error(s);
};
function same(a: Quantity, b: Quantity) {
  if (!a.literal && !b.literal && a.unit !== b.unit)
    fail("Mixed units. Use the same unit or a scalar.");
  return a.literal ? b.unit : a.unit;
}
function calc(a: Quantity, op: string, b: Quantity): Quantity {
  const x = a.n,
    y = b.n;
  let unit: string;
  if (op === "*") {
    if (a.unit && b.unit) fail("Multiply by a unitless number only.");
    unit = a.unit || b.unit;
  } else if (op === "/") {
    if (b.unit && b.unit !== a.unit) fail("Mixed units in division.");
    if (y === 0) fail("Division by zero.");
    unit = b.unit ? "" : a.unit;
  } else unit = same(a, b);
  const compare = !["+", "-", "*", "/"].includes(op);
  const n =
    x === null || y === null
      ? null
      : op === "+"
        ? x + y
        : op === "-"
          ? x - y
          : op === "*"
            ? x * y
            : op === "/"
              ? x / y
              : Number(
                  op === "="
                    ? x === y
                    : op === "<>"
                      ? x !== y
                      : op === "<"
                        ? x < y
                        : op === ">"
                          ? x > y
                          : op === "<="
                            ? x <= y
                            : x >= y,
                );
  if (n !== null && !Number.isFinite(n)) fail("Number out of range.");
  return {
    n,
    unit: compare ? "" : unit,
    literal: !compare && a.literal && b.literal,
  };
}
function location(token: string) {
  if (!/^[A-T][1-9]\d{0,3}$/.test(token)) fail("Expected a cell such as B1.");
  return [Number(token.slice(1)) - 1, token.charCodeAt(0) - 65];
}
// A bounded grammar over tokens. No property access, dynamic code or external functions.
function formula(input: string, read: Read) {
  const tokens =
    input
      .slice(1)
      .toUpperCase()
      .match(/(?:\d+\.?\d*|\.\d+)|[A-Z]+\d*|<=|>=|<>|\S/g) || [];
  if (tokens.length > 80) fail("Use at most 80 formula tokens.");
  let pos = 0;
  function take(t: string) {
    if (tokens[pos] === t) {
      pos++;
      return true;
    }
    return false;
  }
  function need(t: string) {
    if (!take(t)) fail("Expected " + t + ".");
  }
  function atom(): Quantity {
    const t = tokens[pos++] || "";
    if (t === "(") {
      const a = expression();
      need(")");
      return a;
    }
    if (t === "-" || t === "+") {
      const q = atom();
      return t === "-" ? { ...q, n: q.n === null ? null : -q.n } : q;
    }
    if (/^[0-9.]/.test(t) && Number.isFinite(Number(t)))
      return { n: Number(t), unit: "", literal: true };
    if (t === "IF") {
      need("(");
      const condition = expression();
      need(",");
      const yes = expression();
      need(",");
      const no = expression();
      need(")");
      const unit = same(yes, no);
      return {
        unit,
        n: condition.n === null ? null : condition.n ? yes.n : no.n,
        literal: yes.literal && no.literal,
      };
    }
    if (["SUM", "AVERAGE", "MIN", "MAX"].includes(t)) {
      need("(");
      const [row, col] = location(tokens[pos++] || "");
      const [end, last] = take(":")
        ? location(tokens[pos++] || "")
        : [row, col];
      need(")");
      if (row > end || col > last) fail("Start the range at its top left.");
      const first = read(row, col),
        values: number[] = [];
      for (let i = row; i <= end; i++)
        for (let j = col; j <= last; j++) {
          const q = read(i, j);
          same(first, q);
          if (q.n !== null) values.push(q.n);
        }
      const n = !values.length
        ? null
        : t === "MIN"
          ? Math.min(...values)
          : t === "MAX"
            ? Math.max(...values)
            : values.reduce((sum, v) => sum + v, 0) /
              (t === "AVERAGE" ? values.length : 1);
      return { unit: first.unit, n };
    }
    if (!/^[A-T]\d+$/.test(t))
      fail("Use cell references, arithmetic, SUM, AVERAGE, MIN, MAX or IF.");
    const [row, col] = location(t);
    return read(row, col);
  }
  function product() {
    let a = atom();
    while (["*", "/"].includes(tokens[pos])) a = calc(a, tokens[pos++], atom());
    return a;
  }
  function term() {
    let a = product();
    while (["+", "-"].includes(tokens[pos]))
      a = calc(a, tokens[pos++], product());
    return a;
  }
  function expression() {
    const a = term();
    return ["=", "<>", ">", "<", ">=", "<="].includes(tokens[pos])
      ? calc(a, tokens[pos++], term())
      : a;
  }
  const q = expression();
  if (pos !== tokens.length) fail("Check the operators and parentheses.");
  return q;
}
export function calculate(d: Dataset, budget = { left: 250000 }) {
  const { headers, records } = parseCsv(d.raw, d.format.separator);
  const fields = d.fields;
  if (
    fields.length < headers.length ||
    new Set(fields.map((f) => f.name.toLowerCase())).size !== fields.length ||
    fields.some((f) => !f.name.trim() || (f.type === "Text" && f.unit))
  )
    throw Error("Use distinct field names. Units belong to numeric columns.");
  for (const key of Object.keys(d.edits)) {
    const [r, c] = location(key);
    if (r >= records.length || c >= fields.length)
      fail("Edit outside the table.");
  }
  const values: Value[][] = records.map(() => []),
    pending = new Set<string>();
  function read(row: number, col: number): Quantity {
    if (--budget.left < 0)
      fail("Calculation limit reached. Shorten the ranges.");
    const f = fields[col];
    if (!f || !records[row]) fail("Reference outside the table.");
    const key = address(row, col),
      unit = f.unit;
    if (f.type !== "Number") fail("Use a numeric column for " + key + ".");
    if (pending.has(key)) fail("Circular reference to " + key + ".");
    if (pending.size >= 40) fail("Use at most 40 nested cell references.");
    const cached = values[row][col];
    if (cached !== undefined) return { n: cached as number | null, unit };
    pending.add(key);
    const edit = d.edits[key],
      raw = edit ?? records[row][col] ?? "";
    let n: number | null;
    if (edit?.startsWith("=")) {
      const q = formula(edit, read);
      if (!q.literal && unit !== q.unit)
        fail(
          "Expected " +
            (unit || "a unitless result") +
            ", found " +
            (q.unit || "no unit") +
            ".",
        );
      n = q.n;
    } else if (blank(raw, d.format)) n = null;
    else
      n =
        numeric(raw, d.format.decimal) ??
        fail(
          "Expected a number using " +
            d.format.decimal +
            " as the decimal mark.",
        );
    if (n !== null && (!Number.isFinite(n) || Math.abs(n) > 1e12))
      fail("Use a finite number within ±10¹².");
    pending.delete(key);
    values[row][col] = n;
    return { n, unit };
  }
  records.forEach((record, r) =>
    fields.forEach((field, c) => {
      const key = address(r, c);
      if (field.type === "Text") {
        const text = d.edits[key] ?? record[c] ?? "";
        values[r][c] = blank(text, d.format) ? null : text;
      } else
        try {
          read(r, c);
        } catch (e) {
          fail(key + " · " + (e as Error).message);
        }
    }),
  );
  return { values, records };
}
