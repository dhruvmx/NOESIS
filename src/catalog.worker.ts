import { names, sourceRecord, type RecordInfo } from "./bibliography";
type Row = { info: RecordInfo; topic: string; year: number; search: string };
const normalize = (v: string) =>
  v.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
export type CatalogQuery = {
  text: string;
  topic: string;
  order: string;
  page: number;
  limit: number;
  id: number;
};
export type CatalogPage = {
  id: number;
  source: string;
  topics: string[];
  total: number;
  count: number;
  papers: RecordInfo[];
};
let source = "",
  topics: string[] = [],
  rows: Row[] = [];
function index(raw: unknown) {
  if (!Array.isArray(raw) || !raw.length) throw Error();
  const seen = new Set<string>();
  for (const item of raw) {
    const info = sourceRecord.parse(item);
    const topic = String(item.subject || "Uncategorized");
    const e = info.entry;
    const key = e.DOI?.toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const year = Number(e.issued?.["date-parts"]?.[0]?.[0]) || 0;
    rows.push({
      info,
      topic,
      year,
      search: normalize(
        [
          e.title,
          names(e.author),
          e.DOI,
          e["container-title"],
          topic,
          year || "",
        ].join(" "),
      ),
    });
  }
  if (!rows.length) throw Error();
  topics = [...new Set(rows.map((r) => r.topic))].sort();
}
let last = "",
  matches: Row[] = [];
function query({
  id,
  text,
  topic,
  order,
  page,
  limit,
}: CatalogQuery): CatalogPage {
  const key = JSON.stringify([text, topic, order]);
  if (key !== last) {
    const terms = normalize(text.trim()).split(/\s+/);
    matches = rows.filter(
      (r) =>
        (!topic || r.topic === topic) &&
        terms.every((t) => r.search.includes(t)),
    );
    if (order === "Topic")
      matches.sort((a, b) => a.topic.localeCompare(b.topic));
    if (order === "Newest") matches.sort((a, b) => b.year - a.year);
    if (order === "Title")
      matches.sort((a, b) =>
        a.info.entry.title.localeCompare(b.info.entry.title),
      );
    last = key;
  }
  return {
    id,
    source,
    topics,
    total: rows.length,
    count: matches.length,
    papers: matches.slice(page * limit, (page + 1) * limit).map((r) => r.info),
  };
}
let ready: Promise<void>;
self.onmessage = async ({
  data,
}: {
  data: CatalogQuery & { url?: string };
}) => {
  try {
    if (data.url)
      ready = fetch(data.url, { signal: AbortSignal.timeout(25000) }).then(
        async (response) => {
          if (!response.ok) throw Error();
          source = response.headers.get("X-Catalog") || "Crossref snapshot";
          index(await response.json());
        },
      );
    await ready;
    self.postMessage(query(data));
  } catch {
    self.postMessage({ id: data.id, error: true });
  }
};
