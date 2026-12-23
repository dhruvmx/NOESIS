import {
  fields,
  recordSchema,
  type RecordInfo,
  type Entry,
} from "./bibliography.ts";
import { auditEdit, item, stamp, type Item, type Project } from "./domain.ts";

export type Choice = "skip" | "keep" | "replace";
export type Review = {
  info: RecordInfo;
  current?: Item;
  kind:
    | "New"
    | "Duplicate"
    | "Changed"
    | "Removed"
    | "Unchanged"
    | "Repeated"
    | "Already linked";
  overrides: string[];
};
export type Batch = { rows: RecordInfo[]; message?: string };
export function parseFile(text: string): Batch {
  if (new TextEncoder().encode(text).byteLength > 5 * 1024 * 1024)
    throw Error("Choose a CSL-JSON file up to 5 MiB.");
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw Error(
      "This file is not valid JSON. Export the collection as CSL JSON in Zotero.",
    );
  }
  if (!Array.isArray(data) || data.length < 1 || data.length > 500)
    throw Error("Choose a CSL-JSON list with 1 to 500 references.");
  const fetched = stamp();
  const omitted = new Set<string>();
  const rows = data.map((value, n) => {
    const parsed = recordSchema.safeParse(value);
    if (!parsed.success)
      throw Error(
        "Record " +
          (n + 1) +
          " has an invalid or missing " +
          String(parsed.error.issues[0]?.path[0] || "field") +
          ". Check the CSL-JSON export.",
      );
    for (const k of Object.keys(value))
      if (!(k in recordSchema.shape)) omitted.add(k);
    return { entry: parsed.data, provider: "CSL-JSON" as const, fetched };
  });
  return {
    rows,
    message: omitted.size
      ? "Excluded fields: " +
        [...omitted]
          .slice(0, 10)
          .map((s) => s.slice(0, 48))
          .join(", ") +
        ". Only supported bibliographic metadata will be copied."
      : undefined,
  };
}
const editable = ["title", "author", "year", "url"] as const;
const clean = (s?: string) => s?.trim().toLowerCase() || "";
const keyOf = (data: RecordInfo) =>
  data.zotero ? data.zotero.library + "/" + data.zotero.key : "";
const idOf = (e: Entry) => String(e.id);
export function review(incoming: RecordInfo[], items: Item[]): Review[] {
  const lookup = new Map<string, Item>();
  for (const i of items) {
    if (i.kind !== "reference") continue;
    const r = i.record;
    if (r?.zotero) lookup.set("z:" + keyOf(r), i);
    if (r) lookup.set("id:" + idOf(r.entry), i);
    if (i.doi) lookup.set("doi:" + clean(i.doi), i);
    if (i.url) lookup.set("url:" + i.url, i);
    if (i.year) lookup.set("name:" + clean(i.title) + ":" + i.year, i);
  }
  const seen = new Set<string>();
  return incoming.map((info) => {
    const e = info.entry,
      incomingFields = fields(e),
      zkey = keyOf(info);
    const keys = [
      e.DOI && "doi:" + clean(e.DOI),
      e.URL && "url:" + e.URL,
      "id:" + idOf(e),
      incomingFields.year &&
        "name:" + clean(e.title) + ":" + incomingFields.year,
    ].filter(Boolean) as string[];
    const identities = e.DOI ? keys.slice(0, 1) : keys;
    const linked = zkey ? lookup.get("z:" + zkey) : undefined;
    const current =
      linked ||
      keys
        .map((k) => lookup.get(k))
        .find((i) => i && !(i.doi && e.DOI && clean(i.doi) !== clean(e.DOI)));
    const sameID = !!(
      current?.record &&
      current.record.provider === info.provider &&
      idOf(current.record.entry) === idOf(e)
    );
    const baseline = current?.record ? fields(current.record.entry) : undefined;
    const overrides = current
      ? editable.filter(
          (k) =>
            !!(current[k] || baseline?.[k]) &&
            (current[k] || "") !== (baseline?.[k] || "") &&
            (current[k] || "") !== (incomingFields[k] || ""),
        )
      : [];
    const blocked = current?.record?.zotero && !linked;
    const repeated =
      identities.some((k) => seen.has(k)) ||
      (current && seen.has("item:" + current.id));
    if (current) seen.add("item:" + current.id);
    identities.forEach((k) => seen.add(k));
    const kind: Review["kind"] = repeated
      ? "Repeated"
      : !current
        ? "New"
        : blocked
          ? "Already linked"
          : linked && !info.zotero!.collections.length
            ? "Removed"
            : !linked && !sameID
              ? "Duplicate"
              : JSON.stringify(current.record?.entry) === JSON.stringify(e) &&
                  JSON.stringify(current.record?.zotero) ===
                    JSON.stringify(info.zotero) &&
                  current.record?.notice === info.notice
                ? "Unchanged"
                : "Changed";
    return { info, current, kind, overrides };
  });
}
export const defaultChoice = (r: Review): Choice =>
  r.kind === "New" && !r.info.notice ? "keep" : "skip";
export function apply(
  p: Project,
  rows: Review[],
  choices: Choice[],
  group?: string,
) {
  const edits = new Map<string, Item>(),
    added: Item[] = [];
  rows.forEach(({ current, info, kind }, n) => {
    const option = choices[n];
    if (
      !option ||
      option === "skip" ||
      ["Unchanged", "Repeated", "Already linked"].includes(kind)
    )
      return;
    const next = fields(info.entry);
    if (!current) {
      added.push(
        item("reference", next.title, "", {
          ...next,
          record: info,
          group,
          rights:
            "Bibliographic metadata only. Check the publisher’s terms before using full text.",
        }),
      );
      return;
    }
    if (!p.items.includes(current) || edits.has(current.id))
      throw Error("This project changed. Review the sources again.");
    const previous = current.record ? fields(current.record.entry) : undefined;
    const changed = { ...current, record: info, updated: stamp() };
    if (kind !== "Removed") {
      const keep = (k: (typeof editable)[number]) =>
        option === "keep" && (current[k] || "") !== (previous?.[k] || "");
      changed.title = keep("title") ? current.title : next.title;
      changed.author = keep("author") ? current.author : next.author;
      changed.year = keep("year") ? current.year : next.year;
      changed.url = keep("url") ? current.url : next.url;
      changed.doi = next.doi || current.doi;
    }
    edits.set(current.id, auditEdit(current, changed));
  });
  if (p.items.length + added.length > 10000)
    throw Error("This project can hold 10,000 items. Choose fewer references.");
  const result = {
    ...p,
    items: [...p.items.map((i) => edits.get(i.id) || i), ...added],
  };
  if (new Blob([JSON.stringify(result)]).size > 24 * 1024 * 1024)
    throw Error(
      "This project would exceed 24 MiB of text and images. Choose fewer records.",
    );
  return result;
}
