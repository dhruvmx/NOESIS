import {
  scenarioSchema,
  assumptions,
  solarMethod,
  solarReference,
} from "./shadowModel.ts";
import {
  siteSchema,
  resultsFor,
  siteClaim,
  siteTitle,
  siteCitation,
  atlasSource,
  when,
} from "./atlasModel.ts";
import { notebook, staleNotebook } from "./notebookModel.ts";
import {
  tableSchema,
  resultSchema,
  latest,
  method,
  markdownText,
  display,
  measureUnit,
} from "./tableModel.ts";
import { sourceRecord, exported } from "./bibliography.ts";
import { z } from "zod";
export const brand = "NOESIS";
export const uid = () => crypto.randomUUID();
export const stamp = () => new Date().toISOString();
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const label = z.string().trim().min(1).max(400);
const text = z.string().max(2_500_000);
export function web(value: string) {
  try {
    const u = new URL(value);
    return /^https?:$/.test(u.protocol) && !u.username && !u.password;
  } catch {
    return false;
  }
}
export const kinds = [
  "question",
  "reference",
  "image",
  "passage",
  "note",
  "data",
] as const;
export const relations = [
  "Related to",
  "Supports",
  "Contradicts",
  "Informs",
  "Derived from",
  "Illustrates",
] as const;
const itemSchema = z
  .object({
    id,
    title: label,
    kind: z.enum(kinds),
    updated: z.string(),
    body: text,
    starred: z.boolean().optional(),
    group: id.optional(),
    tags: z.string().max(500).optional(),
    url: z
      .string()
      .max(2048)
      .refine((v) => !v || web(v))
      .optional(),
    author: z.string().max(800).optional(),
    year: z.string().max(30).optional(),
    citationTitle: label.optional(),
    doi: z.string().max(300).optional(),
    file: z.string().max(255).optional(),
    pdf: z.instanceof(Blob).optional(),
    edition: z.int().positive().optional(),
    family: id.optional(),
    audit: z
      .array(
        z.object({
          at: z.string(),
          field: z.string(),
          before: z.string(),
          after: z.string(),
        }),
      )
      .optional(),
    record: sourceRecord.optional(),
    comment: z.string().max(10000).optional(),
    digest: z.string().max(64).optional(),
    pages: z.array(text).max(200).optional(),
    rights: z.string().max(500).optional(),
    illustration: z.enum(["blocks", "promenade"]).optional(),
    image: z
      .string()
      .max(7_100_000)
      .regex(/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/)
      .optional(),
    anchor: z
      .object({
        source: id,
        page: z.int().positive(),
        start: z.int().nonnegative(),
        revision: z.int().positive(),
        quote: text.min(1),
      })
      .optional(),
    book: notebook.optional(),
    site: siteSchema.optional(),
    study: scenarioSchema.optional(),
    sheet: tableSchema.optional(),
    figure: resultSchema.optional(),
    chart: z
      .object({
        labels: z.array(z.string().max(20)).min(1).max(10),
        values: z.array(z.number().positive().max(1e9)).min(1).max(10),
        unit: z.string().max(20),
      })
      .optional(),
  })
  .refine((v) =>
    !v.site
      ? !v.study
      : siteSchema.safeParse(v.site).success &&
        v.title === siteTitle(v.site, v.study) &&
        v.body === siteClaim(v.site, v.study),
  )
  .refine((v) => v.kind === "reference" || (!v.record && !v.comment))
  .refine((v) => v.kind !== "passage" || !!v.anchor)
  .refine((v) =>
    v.kind !== "data"
      ? !v.figure && !v.sheet && !v.book && !v.site
      : [v.figure, v.sheet, v.chart, v.book, v.site].filter(Boolean).length ===
          1 &&
        (!v.chart || v.chart.values.length === v.chart.labels.length) &&
        !v.anchor &&
        !v.pages &&
        !v.pdf &&
        !v.image &&
        !v.edition &&
        !v.family,
  );
const boxSchema = z.object({
  id,
  item: id,
  x: z.number().min(-1e6).max(1e6),
  y: z.number().min(-1e6).max(1e6),
  w: z.number().min(215).max(700),
  h: z.number().min(140).max(800),
});
const linkSchema = z.object({
  id,
  from: id,
  to: id,
  kind: z.enum(relations),
  why: z.string().max(3000),
});
const projectSchema = z
  .object({
    id,
    title: label,
    archived: z.boolean(),
    example: z.boolean().optional(),
    brief: text,
    groups: z.array(z.object({ id, title: label })),
    items: z.array(itemSchema).max(10000),
    boxes: z.array(boxSchema).max(10000),
    links: z.array(linkSchema).max(30000),
  })
  .refine((p) => {
    const ids = new Set(p.items.map((i) => i.id));
    const sheets = new Map(
      p.items.filter((i) => i.sheet).map((i) => [i.id, i.sheet!]),
    );
    return (
      p.items.every(
        (i) =>
          (!i.figure || sheets.get(i.figure.source)?.rev === i.figure.rev) &&
          (!i.book || sheets.get(i.book.source)?.rev === i.book.rev),
      ) &&
      [p.items, p.boxes, p.groups, p.links].every(
        (a) => new Set(a.map((i) => i.id)).size === a.length,
      ) &&
      p.items.filter((i) => i.kind === "question").length === 1 &&
      p.boxes.every((b) => ids.has(b.item)) &&
      p.links.every(
        (l) => l.from !== l.to && ids.has(l.to) && ids.has(l.from),
      ) &&
      p.items.every((i) => !i.group || p.groups.some((g) => g.id === i.group))
    );
  }, "Check your project for duplicate IDs or broken connections.");
export const bundle = z.object({
  schema: z.literal(1),
  project: projectSchema,
});
export type Item = z.infer<typeof itemSchema>;
export type Box = z.infer<typeof boxSchema>;
export type Link = z.infer<typeof linkSchema>;
export type Project = z.infer<typeof projectSchema>;
export type Store = { current: string; projects: Project[] };
export function item(
  kind: Item["kind"],
  title: string,
  body = "",
  extra: Partial<Item> = {},
): Item {
  return { id: uid(), kind, title, body, updated: stamp(), ...extra };
}
export function place(i: Item, x: number, y: number, w = 286, h = 204): Box {
  return { id: uid(), item: i.id, x, y, w, h };
}
export function project(title: string, q: string): Project {
  const question = item("question", q);
  return {
    id: uid(),
    title,
    archived: false,
    brief: "",
    groups: [],
    items: [question],
    links: [],
    boxes: [place(question, 0, 0, 324, 182)],
  };
}
export function connect(
  from: string,
  to: string,
  kind: Link["kind"] = "Related to",
  why = "",
): Link {
  return { id: uid(), from, to, kind, why };
}
export function matches(i: Item, q: string) {
  const term = q.trim().toLowerCase();
  return (
    !term ||
    [
      i.title,
      i.kind,
      i.tags,
      i.body,
      i.anchor?.quote,
      i.author,
      i.doi,
      i.url,
      i.citationTitle,
      i.comment,
      i.sheet?.credit,
      i.sheet?.file,
      i.sheet?.fields.map((f) => f.name).join(" "),
      i.record && String(i.record.entry["container-title"] || ""),
      i.record && String(i.record.entry.id),
      i.record?.zotero?.key,
      i.record?.entry.type,
      ...(i.pages || []),
    ].some((t) => t?.toLowerCase().includes(term))
  );
}
export function pageText(i: Item, page: number) {
  return i.pages?.[page - 1] ?? (page === 1 && !i.pages ? i.body : "");
}
export function origin(i: Item, p: Project) {
  if (i.site) return i;
  if (i.figure)
    return p.items.find(
      (x) => x.id === i.figure!.source && x.sheet?.rev === i.figure!.rev,
    );
  const a = i.anchor;
  if (!a) return i.kind === "reference" ? i : undefined;
  const source = p.items.find(
    (x) => x.id === a.source && x.kind === "reference",
  );
  return source &&
    (source.edition ?? 1) === a.revision &&
    pageText(source, a.page).slice(a.start, a.start + a.quote.length) ===
      a.quote
    ? source
    : undefined;
}
export function stale(i: Item, p: Project) {
  if (i.book) {
    const d = p.items.find((s) => s.id === i.book!.source)?.sheet;
    if (!d) return "Missing input";
    const status = staleNotebook(i.book, d, latest(p.items, d));
    return status.startsWith("Stale") ? status : "";
  }
  const sheet = i.sheet ?? (i.figure ? origin(i, p)?.sheet : undefined);
  return sheet && latest(p.items, sheet) > sheet.rev
    ? "Stale · revision " + sheet.rev
    : "";
}
export function locator(i: Item) {
  if (i.site) return "FIPS " + i.site.code + " · " + when(i.site.index);
  if (i.figure) return "Dataset revision " + i.figure.rev;
  const a = i.anchor;
  return a
    ? "p. " +
        a.page +
        ", chars " +
        (a.start + 1) +
        "–" +
        (a.start + a.quote.length)
    : "";
}
export function citation(i: Item, p: Project, position?: number) {
  const s = origin(i, p);
  if (!s) return "Unresolved source";
  if (i.site) return siteCitation(i.site, i.study);
  if (s.sheet && i.figure)
    return [
      s.sheet.credit,
      s.sheet.file,
      locator(i),
      position === undefined
        ? ""
        : "Chart row " + (position + 1) + " · " + i.figure.rows[position].label,
      s.sheet.license,
      method(s.sheet, i.figure.query),
      stale(i, p),
    ]
      .filter(Boolean)
      .join(" · ");
  return [
    s.author,
    s.year,
    s.citationTitle || s.title,
    s.edition && "ed. " + s.edition,
    locator(i),
    s.url,
  ]
    .filter(Boolean)
    .join(" · ");
}
export function claim(i: Item, p: Project, n = 0) {
  if (i.site) return markdownText(siteClaim(i.site, i.study));
  const d = origin(i, p)?.sheet,
    f = i.figure;
  if (!d || !f) return "";
  const row = f.rows[n];
  return markdownText(
    row.label +
      " — " +
      f.query.metric.toLowerCase() +
      " " +
      d.fields[f.query.measure].name +
      " = " +
      display(row.value) +
      (measureUnit(d, f.query) ? " " + measureUnit(d, f.query) : "") +
      " (n = " +
      row.count +
      ", revision " +
      f.rev +
      ").",
  );
}
export const citePattern = /\[\[cite:([\w-]+)(?::([1-9]\d?))?\]\]/g;
export function compile(p: Project, interactive = false) {
  const refs: Item[] = [],
    keys: string[] = [],
    positions: (number | undefined)[] = [],
    warnings: string[] = [];
  const body = p.brief.replace(citePattern, (_, id, row) => {
    const key = row ? id + ":" + row : id;
    const pos = row ? +row - 1 : undefined;
    const i = p.items.find((x) => x.id === id);
    if (!i || !origin(i, p) || (pos !== undefined && !i.figure?.rows[pos])) {
      warnings.push("A citation has lost its source or exact passage.");
      return "[Unresolved citation]";
    }
    if (!keys.includes(key)) {
      refs.push(i);
      keys.push(key);
      positions.push(pos);
      if (stale(i, p))
        warnings.push(
          "A chart uses an older dataset revision. Check the result before sharing.",
        );
    }
    const n = keys.indexOf(key) + 1;
    return interactive
      ? "[\\[" + n + "\\]](#citation-" + n + ")"
      : "[" + n + "]";
  });
  const bibliography = refs
    .map(
      (r, i) =>
        i +
        1 +
        ". " +
        (r.figure
          ? markdownText(citation(r, p, positions[i]))
          : citation(r, p)),
    )
    .join("\n");
  const markdown =
    "# " +
    p.title +
    "\n\n" +
    body +
    (refs.length ? "\n\n## References\n\n" + bibliography : "") +
    "\n";
  return { markdown, body, refs, keys, positions, warnings };
}
export function citationRights(i: Item, p: Project) {
  const s = origin(i, p);
  return i.site
    ? atlasSource.rights
    : s?.sheet?.license.trim() || s?.rights?.trim() || "No rights recorded";
}
export function evidenceManifest(p: Project) {
  const { refs, positions, warnings } = compile(p);
  const citations = refs.map((i, n) => {
    const s = origin(i, p)!;
    return {
      number: n + 1,
      source: s.id,
      title: s.citationTitle || s.title,
      author: s.author,
      year: s.year,
      ...(i.site
        ? {
            observation: i.site,
            ...(i.study
              ? {
                  scenario: i.study,
                  assumptions,
                  solarMethod,
                  solarReference,
                  results: resultsFor(i.site, i.study),
                  units: {
                    height: "m",
                    gap: "m",
                    area: "m²",
                    latitude: "° N",
                    elevation: "°",
                    minutes: "minutes after solar midnight",
                  },
                }
              : {}),
            month: when(i.site.index),
            method: atlasSource.method,
            credit: atlasSource.credit,
          }
        : {}),
      ...(i.figure && s.sheet
        ? {
            ...(s.sheet.atlas
              ? {
                  atlas: s.sheet.atlas,
                  climate: atlasSource.climate,
                  boundaries: atlasSource.map,
                  pack: atlasSource.pack,
                }
              : {}),
            chart: i.id,
            row: positions[n] === undefined ? undefined : positions[n] + 1,
            revision: i.figure.rev,
            method: method(s.sheet, i.figure.query),
            unit: measureUnit(s.sheet, i.figure.query),
            stale: !!stale(i, p),
            credit: s.sheet.credit,
            filename: s.sheet.file,
          }
        : {}),
      edition: s.edition,
      sha256: s.digest,
      locator: locator(i),
      rights: citationRights(i, p),
    };
  });
  return {
    schema: "noesis-evidence-v1",
    citations,
    warnings,
    excluded: p.items
      .filter((i) => i.kind === "image" || i.kind === "reference")
      .map((i) => ({
        id: i.id,
        reason: i.rights?.trim()
          ? "Metadata only. Source content omitted."
          : "Rights unknown. Source content omitted.",
      })),
  };
}
export function csl(p: Project) {
  return p.items
    .filter((i) => i.kind === "reference")
    .map((s) =>
      s.record
        ? exported(s)
        : {
            id: s.id,
            type: s.doi ? "article-journal" : s.url ? "webpage" : "document",
            title: s.citationTitle || s.title,
            edition: s.edition?.toString(),
            URL: s.url || undefined,
            DOI: s.doi || undefined,
            author: s.author ? [{ literal: s.author }] : undefined,
            issued:
              s.year && /^\d{4}$/.test(s.year)
                ? { "date-parts": [[Number(s.year)]] }
                : undefined,
          },
    );
}
export function auditEdit(previous: Item, next: Item) {
  if (previous.kind !== "reference") return next;
  const changes = (
    ["title", "author", "year", "url", "citationTitle", "rights"] as const
  ).flatMap((field) => {
    const before = previous[field] || "",
      after = next[field] || "";
    return before === after ? [] : [{ field, before, after, at: next.updated }];
  });
  return { ...next, audit: [...(previous.audit || []), ...changes] };
}
export function restore(input: unknown) {
  const p = bundle.parse(input).project;
  p.id = uid();
  p.archived = false;
  p.title = p.title.slice(0, 387) + " (restored)";
  return p;
}
export function download(
  name: string,
  content: unknown,
  mime = "application/json",
) {
  const url = URL.createObjectURL(
    content instanceof Blob
      ? content
      : new Blob(
          [
            typeof content === "string"
              ? content
              : JSON.stringify(content, null, 2),
          ],
          { type: mime },
        ),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name.replace(/[\\/:*?"<>|]/g, "-");
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export function newBox(i: Item, boxes: Box[]) {
  const start = boxes[0] || { x: 0, y: 0 };
  for (let k = 0; k < 10000; k++) {
    const x = start.x + [1, 0, 1, -1, -1, 2, 2][k % 7] * 365,
      y =
        start.y + (Math.floor(k / 7) * 2 + [0, 1, 1, 0, 1, 0, 1][k % 7]) * 264;
    if (
      !boxes.some(
        (b) =>
          x < b.x + b.w + 20 &&
          x + 305 > b.x &&
          y < b.y + b.h + 20 &&
          y + 224 > b.y,
      )
    )
      return place(i, x, y);
  }
  return place(i, 0, 0);
}
