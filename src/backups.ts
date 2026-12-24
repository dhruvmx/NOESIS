import { execute } from "./tableJobs";
import { z } from "zod";
import { restore, download, type Project } from "./domain";
import { parseFile } from "./imports";

const MiB = 1024 * 1024;
export const portableLimit = 128 * MiB;
export const pdfLimit = 60 * MiB;
export const pdfBytes = (p: Project) =>
  p.items.reduce((sum, i) => sum + (i.pdf?.size || 0), 0);
export function estimatedBytes(p: Project) {
  return (
    new Blob([JSON.stringify(p)]).size +
    Math.ceil((pdfBytes(p) * 4) / 3) +
    p.items.length * 150 +
    256
  );
}
export async function exportBackup(p: Project, suffix = "") {
  const assets = [];
  for (const i of p.items) {
    if (!i.pdf) continue;
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(i.pdf!);
    });
    assets.push({ id: i.id, digest: i.digest, data });
  }
  const items = p.items.map(({ pdf, ...item }) => item);
  download(
    p.title + suffix + ".noesis.json",
    JSON.stringify({
      schema: p.items.some((i) => i.study)
        ? 6
        : p.items.some((i) => i.site)
          ? 5
          : p.items.some((i) => i.book)
            ? 4
            : p.items.some((i) => i.sheet)
              ? 3
              : 2,
      project: { ...p, items },
      assets,
    }),
  );
}
const manifest = z.object({
  schema: z.union([
    z.literal(2),
    z.literal(3),
    z.literal(4),
    z.literal(5),
    z.literal(6),
  ]),
  project: z.unknown(),
  assets: z
    .array(
      z.object({
        id: z.string(),
        digest: z.string().length(64),
        data: z.string().max(35_000_000),
      }),
    )
    .max(10000),
});
export async function readBackup(
  file: File,
  signal: AbortSignal,
  progress: (s: string) => void,
) {
  if (file.size > portableLimit) throw Error("Maximum backup size is 128 MiB.");
  const data: unknown = JSON.parse(await file.text());
  signal.throwIfAborted();
  if ((data as { schema?: number })?.schema === 1) {
    const p = restore(data);
    if (
      p.items.some(
        (i) => i.edition || i.family || i.sheet || i.figure || i.book || i.site,
      )
    )
      throw Error("Missing PDF manifest.");
    return p;
  }
  const { schema, project, assets } = manifest.parse(data);
  const p = restore({ project, schema: 1 });
  if (schema < 6 && p.items.some((i) => i.study))
    throw Error("Missing scenario manifest.");
  if (schema < 5 && p.items.some((i) => i.site))
    throw Error("Missing map manifest.");
  const tables = p.items
    .filter((i) => i.sheet || i.figure)
    .map(({ id, sheet, figure }) => ({ id, sheet, figure }));
  if (tables.length) {
    if (schema < 3) throw Error("Check the dataset format.");
    progress("Recalculating tables and checking charts…");
    await execute({ kind: "check", items: tables }, signal);
  }
  const books = p.items.filter((i) => i.book);
  if (books.length) {
    if (schema < 4) throw Error("Missing notebook manifest.");
    const { fingerprint } = await import("./notebookRunner");
    const tablesById = new Map(tables.map((s) => [s.id, s.sheet]));
    const seen = new Map<string, string>();
    progress("Checking notebook inputs without running code…");
    for (const i of books) {
      signal.throwIfAborted();
      const b = i.book!;
      if (!b.run) continue;
      const input =
        seen.get(b.source) ??
        (await fingerprint(JSON.stringify(tablesById.get(b.source))));
      seen.set(b.source, input);
      if (
        b.run.input !== input ||
        b.run.code !== (await fingerprint(JSON.stringify([b.seed, b.cells])))
      )
        throw Error("Notebook inputs or code changed.");
    }
  }
  const pending = new Map(
    p.items.filter((i) => i.edition).map((i) => [i.id, i]),
  );
  const editions = new Set<string>();
  let size = 0;
  for (const a of assets) {
    signal.throwIfAborted();
    const i = pending.get(a.id);
    if (
      !i ||
      i.kind !== "reference" ||
      i.digest !== a.digest ||
      !i.file?.toLowerCase().endsWith(".pdf")
    )
      throw Error("Unexpected PDF.");
    const family = i.family || i.id;
    const key = family + ":" + i.edition;
    if (
      editions.has(key) ||
      !p.items.some(
        (j) => j.id === family && j.kind === "reference" && !j.family,
      )
    )
      throw Error("Invalid edition.");
    editions.add(key);
    const raw = atob(a.data);
    size += raw.length;
    if (size > pdfLimit) throw Error("Project PDF limit exceeded.");
    const bytes = new Uint8Array(raw.length);
    for (let n = 0; n < raw.length; n++) bytes[n] = raw.charCodeAt(n);
    const verified = await parseFile(
      new File([bytes], i.file),
      signal,
      progress,
    );
    if (
      !verified.pdf ||
      verified.digest !== i.digest ||
      JSON.stringify(verified.pages) !== JSON.stringify(i.pages)
    )
      throw Error("PDF and text disagree.");
    i.pdf = verified.pdf;
    pending.delete(i.id);
  }
  if (pending.size) throw Error("Missing PDF.");
  return p;
}
