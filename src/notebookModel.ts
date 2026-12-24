import { z } from "zod";
import type { Dataset } from "./tableModel.ts";
export const environment = "QuickJS WASM · 0.32.0 · NOESIS 1";
import { limits } from "./runnerLimits.ts";
export { limits };
const hash = z.string().regex(/^[a-f0-9]{64}$/);
export const program = z
  .array(z.string().max(limits.code))
  .min(1)
  .max(limits.cells);
export const output = z
  .object({
    logs: z.array(z.string().max(200)).max(limits.logs),
    values: z
      .array(
        z
          .object({
            label: z.string().min(1).max(100),
            value: z.number().finite(),
            unit: z.string().max(24),
          })
          .strict(),
      )
      .max(limits.results),
    clipped: z.boolean(),
  })
  .strict();
export type Output = z.infer<typeof output>;
export const execution = z
  .object({
    engine: z.string().max(120),
    worker: hash,
    input: hash,
    code: hash,
    started: z.iso.datetime(),
    ended: z.iso.datetime(),
    elapsed: z.number().nonnegative().finite(),
    outputs: z.array(output).min(1).max(limits.cells),
  })
  .strict();
export const notebook = z
  .object({
    source: z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/),
    rev: z.int().positive().max(100),
    cells: program,
    seed: z.int().min(0).max(4294967295),
    run: execution.optional(),
  })
  .strict()
  .refine((b) => !b.run || b.run.outputs.length === b.cells.length);
export type Notebook = z.infer<typeof notebook>;
export type Execution = z.infer<typeof execution>;
export type Payload = { cells: string[]; seed: number; input: string };
export function measureIndex(d: Dataset) {
  return d.fields.findIndex((f) => f.type === "Number");
}
export function exampleCode(d: Dataset) {
  const index = measureIndex(d);
  if (index < 0) return ['emit("Rows", rows.length, "rows")'];
  const key = String.fromCharCode(index + 65);
  const group = d.fields.findIndex((f) => f.type === "Text");
  const a = String.fromCharCode(group + 65);
  return [
    [
      'const observed = numbers("' + key + '")',
      'const scale = unit("' + key + '")',
      'print(observed.length + " of " + rows.length + " rows used")',
      'emit("Mean", mean(observed), scale)',
      'emit("Missing", rows.length - observed.length, "rows")',
    ].join("\n"),
    (group >= 0
      ? [
          "// Compare groups using the same measure",
          'for (const [name, values] of groups("' + a + '", "' + key + '")) {',
          "  emit(name, mean(values), scale)",
          "}",
        ]
      : [
          "// Check the observed range",
          'emit("Minimum", Math.min(...observed), scale)',
          'emit("Maximum", Math.max(...observed), scale)',
        ]
    ).join("\n"),
  ];
}
export const exactExample = (d: Dataset, cells: string[]) =>
  JSON.stringify(exampleCode(d)) === JSON.stringify(cells);
export function sameOutputs(a: Output[], b: Output[]) {
  return (
    JSON.stringify(a.map((x) => output.parse(x))) ===
    JSON.stringify(b.map((x) => output.parse(x)))
  );
}
export function summary(book: Notebook) {
  const v = book.run?.outputs.flatMap((o) => o.values)[0];
  return v
    ? v.label + " · " + Number(v.value.toPrecision(9)) + " " + v.unit
    : book.run
      ? "Run complete"
      : "Code only";
}
export function staleNotebook(book: Notebook, d: Dataset, newest: number) {
  if (!book.run) return "Unrun";
  if (book.run.engine !== environment) return "Stale · environment changed";
  return newest > d.rev ? "Stale · revision " + d.rev : "Saved run";
}
