import { z } from "zod";

const label = z.string().trim().min(1).max(400);
const scalar = z.union([z.string().max(2048), z.number().finite()]);
const component = z.union([
  z.number().int().min(-9999).max(9999),
  z.string().regex(/^-?\d{1,4}$/),
]);
const date = z
  .object({
    "date-parts": z
      .array(z.array(component).min(1).max(3))
      .min(1)
      .max(2)
      .optional(),
    literal: label.optional(),
    raw: label.optional(),
    circa: z.union([z.boolean(), z.number(), z.string().max(20)]).optional(),
    season: scalar.optional(),
  })
  .refine((d) => !!(d["date-parts"] || d.literal || d.raw));
const name = z
  .object({
    family: label.optional(),
    given: z.string().max(400).optional(),
    literal: label.optional(),
    suffix: label.optional(),
    "non-dropping-particle": label.optional(),
    "dropping-particle": label.optional(),
    "comma-suffix": z.boolean().optional(),
    "static-ordering": z.boolean().optional(),
    "parse-names": z.boolean().optional(),
    ORCID: z.string().max(120).optional(),
  })
  .refine((n) => !!(n.family || n.literal || n.given));
const people = z.array(name).max(500).optional();
const field = scalar.optional();
export const recordSchema = z.object({
  id: z.union([z.string().trim().min(1).max(1024), z.number().int()]),
  type: z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/),
  title: label,
  author: people,
  editor: people,
  translator: people,
  "container-author": people,
  "collection-editor": people,
  contributor: people,
  composer: people,
  director: people,
  illustrator: people,
  recipient: people,
  interviewer: people,
  "original-author": people,
  issued: date.optional(),
  accessed: date.optional(),
  submitted: date.optional(),
  "original-date": date.optional(),
  "event-date": date.optional(),
  DOI: z
    .string()
    .max(300)
    .regex(/^10\.\d{4,9}\/\S+$/i)
    .optional(),
  URL: z
    .string()
    .max(2048)
    .refine((s) => {
      try {
        const u = new URL(s);
        return /^https?:$/.test(u.protocol) && !u.username && !u.password;
      } catch {
        return false;
      }
    })
    .optional(),
  "container-title": field,
  "container-title-short": field,
  "collection-title": field,
  "collection-number": field,
  "title-short": field,
  volume: field,
  issue: field,
  page: field,
  edition: field,
  publisher: field,
  "publisher-place": field,
  ISBN: field,
  ISSN: field,
  language: field,
  genre: field,
  number: field,
  "number-of-pages": field,
  "number-of-volumes": field,
  "page-first": field,
  medium: field,
  event: field,
  "event-title": field,
  "event-place": field,
  source: field,
  archive: field,
  archive_location: field,
  "archive-place": field,
  "citation-key": field,
  "original-title": field,
  section: field,
  version: field,
  jurisdiction: field,
  authority: field,
  status: field,
});
export const key = z.string().regex(/^[A-Z0-9]{8}$/);
export const connectionSchema = z.object({
  library: z.string().regex(/^(users|groups)\/[1-9]\d{0,12}$/),
  key,
  version: z.number().int().nonnegative(),
  collections: z.array(key).max(100),
});
export const sourceRecord = z
  .object({
    entry: recordSchema,
    provider: z.enum(["CSL-JSON", "Crossref", "Zotero"]),
    fetched: z.iso.datetime(),
    zotero: connectionSchema.optional(),
    notice: z.string().max(500).optional(),
  })
  .refine((r) => (r.provider === "Zotero") === !!r.zotero);
export type Entry = z.infer<typeof recordSchema>;
export type RecordInfo = z.infer<typeof sourceRecord>;
export function names(group: Entry["author"]) {
  return (group || [])
    .map(
      (n) =>
        n.literal ||
        [
          n.given,
          n["dropping-particle"],
          n["non-dropping-particle"],
          n.family,
          n.suffix,
        ]
          .filter(Boolean)
          .join(" "),
    )
    .join(", ");
}
export function yearOf(entry: Entry) {
  const d = entry.issued;
  return String(
    d?.["date-parts"]?.[0]?.[0] ?? d?.literal ?? d?.raw ?? "",
  ).slice(0, 30);
}
export function fields(entry: Entry) {
  const author = names(entry.author?.length ? entry.author : entry.editor);
  return {
    title: entry.title,
    author: author.length > 800 ? author.slice(0, 795) + "…" : author,
    year: yearOf(entry),
    doi: entry.DOI,
    url: entry.URL || (entry.DOI ? "https://doi.org/" + entry.DOI : undefined),
  };
}
export function exported(item: {
  title: string;
  author?: string;
  year?: string;
  citationTitle?: string;
  url?: string;
  doi?: string;
  record?: RecordInfo;
}) {
  const base = item.record!.entry,
    shown = fields(base);
  return {
    ...base,
    title: item.citationTitle || item.title,
    ...(!base.DOI && item.doi ? { DOI: item.doi } : {}),
    ...(item.url !== shown.url ? { URL: item.url } : {}),
    ...(item.author !== shown.author
      ? { author: item.author ? [{ literal: item.author }] : undefined }
      : {}),
    ...(item.year !== shown.year
      ? {
          issued: item.year
            ? /^\d{4}$/.test(item.year)
              ? { "date-parts": [[Number(item.year)]] }
              : { literal: item.year }
            : undefined,
        }
      : {}),
  };
}
