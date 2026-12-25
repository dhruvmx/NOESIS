import { monthCount } from "./atlasModel.ts";
import { z } from "zod";
const line = (n: number) =>
  z
    .string()
    .max(n)
    .regex(/^[^\x00-\x1f\x7f]*$/);
const name = line(90).trim().min(1);
const key = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const idx = z.int().min(0).max(19);
export const fieldSchema = z.object({
  name,
  type: z.enum(["Number", "Text"]),
  unit: line(18).trim(),
});
export const formatSchema = z.object({
  separator: z.enum([",", ";", "\t"]),
  decimal: z.enum([".", ","]),
  missing: line(24).trim(),
});
const atlasSlice = z
  .object({
    code: z.string().regex(/^06\d{3}$/),
    index: z
      .int()
      .min(0)
      .max(monthCount - 1),
    unit: z.enum(["C", "F"]),
    minimum: z.union([
      z.literal(-500),
      z.literal(700),
      z.literal(800),
      z.literal(900),
      z.literal(950),
    ]),
    mode: z.enum(["month", "trend"]),
  })
  .strict();
export type AtlasSlice = z.infer<typeof atlasSlice>;
export const tableSchema = z.object({
  atlas: atlasSlice.optional(),
  root: key,
  rev: z.int().min(1).max(100),
  raw: z.string().max(524288),
  file: line(255).trim().min(1),
  credit: line(320).trim().min(1),
  license: line(240).trim().min(1),
  format: formatSchema,
  fields: z.array(fieldSchema).min(1).max(20),
  edits: z.record(z.string().regex(/^[A-T][1-9]\d{0,3}$/), z.string().max(256)),
});
export const querySchema = z.object({
  group: idx,
  measure: idx,
  metric: z.enum(["Mean", "Sum", "Minimum", "Maximum", "Count"]),
  filter: z.int().min(-1).max(19),
  op: z.enum(["=", "≠", ">", "<", "≥", "≤"]),
  target: line(256),
  order: z.enum(["Highest first", "Lowest first", "As recorded"]),
  limit: z.int().min(1).max(30),
  blanks: z.enum(["Exclude", "Use zero"]),
});
export const resultSchema = z.object({
  source: key,
  rev: z.int().min(1).max(100),
  query: querySchema,
  rows: z
    .array(
      z.object({
        label: z.string().max(512),
        value: z.number().finite(),
        count: z.int().positive(),
      }),
    )
    .min(1)
    .max(30),
  dropped: z.int().nonnegative(),
  matched: z.int().positive(),
  groups: z.int().positive(),
  missing: z.int().nonnegative(),
});
export type Field = z.infer<typeof fieldSchema>;
export type Format = z.infer<typeof formatSchema>;
export type Dataset = z.infer<typeof tableSchema>;
export type Query = z.infer<typeof querySchema>;
export type Result = z.infer<typeof resultSchema>;
export const address = (row: number, col: number) =>
  String.fromCharCode(65 + col) + (row + 1);
export const fieldName = (f: Field) =>
  f.name + (f.unit ? " (" + f.unit + ")" : "");
export function titleOf(d: Dataset, q: Query) {
  return (
    (d.atlas && q.measure === 1 && q.metric === "Mean"
      ? "Mean daily high"
      : q.metric + " " + d.fields[q.measure].name) +
    " by " +
    d.fields[q.group].name
  );
}
export const measureUnit = (d: Dataset, q: Query) =>
  q.metric === "Count" ? "rows" : d.fields[q.measure].unit;
export function method(d: Dataset, q: Query) {
  const { filter, op, target, group, measure, metric, order, limit, blanks } =
    q;
  const steps = Object.keys(d.edits).length;
  return [
    steps
      ? steps + " cell change" + (steps === 1 ? "" : "s")
      : "Imported values",
    filter < 0
      ? "All rows"
      : fieldName(d.fields[filter]) + " " + op + " " + target,
    metric +
      " of " +
      fieldName(d.fields[measure]) +
      " by " +
      fieldName(d.fields[group]),
    blanks === "Exclude"
      ? "Skip missing values"
      : "Missing measures count as zero",
    order + ", limit " + limit,
  ].join(" · ");
}
export function latest(items: { id: string; sheet?: Dataset }[], d: Dataset) {
  return items.reduce(
    (best, i) =>
      i.sheet?.root === d.root && i.sheet.rev > best ? i.sheet.rev : best,
    d.rev,
  );
}
export const display = (n: number) => String(Number(n.toPrecision(12)));
export const markdownText = (s: string) =>
  s.replace(/[\r\n\t]+/g, " ").replace(/[\\\[\]*_`<>~|#!]/g, "\\$&");
