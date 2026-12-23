import { numeric } from "./csv.ts";
import { querySchema, type Dataset, type Query } from "./tableModel.ts";
// One read-only equivalent for independently checking a chart against typed cells.
// Columns are positional. Data, headers and filter values never become SQL syntax.
export function chartQuery(d: Dataset, query: Query) {
  const q = querySchema.parse(query);
  const column = (index: number) => '"' + String.fromCharCode(index + 65) + '"';
  const group = column(q.group),
    measure = column(q.measure);
  const checks = [group + " IS NOT NULL"];
  if (q.blanks === "Exclude") checks.push(measure + " IS NOT NULL");
  const args: (string | number)[] = [];
  if (q.filter !== -1) {
    const op = {
      "=": "=",
      "≠": "<>",
      "<": "<",
      ">": ">",
      "≤": "<=",
      "≥": ">=",
    }[q.op];
    checks.push(column(q.filter) + " " + op + " ?");
    const value =
      d.fields[q.filter].type === "Number"
        ? numeric(q.target, d.format.decimal)
        : q.target;
    if (value === undefined) throw Error("Check the filter value.");
    args.push(value);
  }
  args.push(q.limit);
  const fn = {
    Sum: "SUM",
    Mean: "AVG",
    Minimum: "MIN",
    Maximum: "MAX",
    Count: "COUNT",
  }[q.metric];
  const term =
    q.blanks === "Use zero" ? "COALESCE(" + measure + ", 0)" : measure;
  const order =
    q.order === "As recorded"
      ? ""
      : "value " + (q.order === "Highest first" ? "DESC" : "ASC") + ", ";
  return {
    sql: [
      "SELECT " + group + " AS label,",
      "       " + fn + "(" + term + ") AS value,",
      "       COUNT(*) AS n",
      "FROM cells",
      "WHERE " + checks.join("\n  AND "),
      "GROUP BY " + group,
      "ORDER BY " + order + "MIN(row_no)",
      "LIMIT ?",
    ].join("\n"),
    args,
  };
}
