import { z } from "zod";
import { recordSchema, key, type RecordInfo } from "./bibliography.ts";
import { stamp, type Item } from "./domain.ts";
import type { Batch } from "./library.ts";

type Provider = "Crossref" | "Zotero";
export class AccessEnded extends Error {}
export class Backoff extends Error {}
const until = { Zotero: 0, Crossref: 0 };
const max = 6 * 1024 * 1024;
export function waitFor(provider: Provider) {
  return Math.max(0, Math.ceil((until[provider] - Date.now()) / 1000));
}
function pause(provider: Provider, header: string | null, fallback = 0) {
  const duration = header
    ? /^\d+$/.test(header)
      ? Number(header) * 1000
      : Date.parse(header) - Date.now()
    : 0;
  until[provider] = Math.max(
    until[provider],
    Date.now() + (duration > 0 ? duration : fallback * 1000),
  );
}
async function get(
  provider: Provider,
  route: string,
  signal: AbortSignal,
  token = "",
) {
  if (waitFor(provider))
    throw new Backoff(
      provider +
        " has asked us to wait. Try again in " +
        waitFor(provider) +
        " seconds.",
    );
  const isZ = provider === "Zotero";
  const path = isZ ? "https://api.zotero.org/" : "https://api.crossref.org/";
  const headers: Record<string, string> = { Accept: "application/json" };
  if (isZ) {
    headers["Zotero-API-Version"] = "3";
    if (token) headers["Zotero-API-Key"] = token;
  }
  const timeout = AbortSignal.timeout(20000);
  let response: Response;
  try {
    response = await fetch(path + route, {
      headers,
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      redirect: "error",
      signal: AbortSignal.any([signal, timeout]),
    });
  } catch {
    signal.throwIfAborted();
    throw Error(
      timeout.aborted
        ? provider + " took too long. Try again."
        : provider + " is unreachable. Check your connection and try again.",
    );
  }
  if (isZ) pause(provider, response.headers.get("Backoff"));
  if (
    response.status === 429 ||
    (response.status === 503 && response.headers.has("Retry-After"))
  ) {
    pause(provider, response.headers.get("Retry-After"), 60);
    throw new Backoff(
      provider + " is busy. Try again in " + waitFor(provider) + " seconds.",
    );
  }
  if (isZ && [401, 403, 404].includes(response.status))
    throw new AccessEnded(
      "Zotero access ended or the library is unavailable. The key was cleared. Saved sources remain in your project.",
    );
  if (!response.ok)
    throw Error(
      provider +
        " returned " +
        response.status +
        ". Check the request and try again.",
    );
  const reader = response.body?.getReader();
  if (!reader) throw Error("Missing provider response. Try again.");
  let text = "",
    size = 0;
  const decoder = new TextDecoder();
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > max) {
        await reader.cancel();
        throw Error("size");
      }
      text += decoder.decode(value, { stream: true });
    }
    signal.throwIfAborted();
    return {
      data: JSON.parse(text + decoder.decode()) as unknown,
      headers: response.headers,
    };
  } catch {
    signal.throwIfAborted();
    throw Error(
      size > max
        ? "Response too large. Narrow your selection."
        : "The response was interrupted or invalid. Try again.",
    );
  }
}

const contributor = z.object({
  given: z.string().optional(),
  family: z.string().optional(),
  name: z.string().optional(),
  ORCID: z.string().optional(),
  suffix: z.string().optional(),
});
const list = z.array(z.string()).optional();
const publication = z.object({
  title: list,
  DOI: z.string(),
  type: z.string(),
  author: z.array(contributor).optional(),
  editor: z.array(contributor).optional(),
  "container-title": list,
  published: z
    .object({ "date-parts": z.array(z.array(z.number())) })
    .optional(),
  volume: z.string().optional(),
  issue: z.string().optional(),
  page: z.string().optional(),
  "update-to": z
    .array(z.object({ type: z.string(), DOI: z.string().optional() }))
    .optional(),
});
const catalog = z.object({
  message: z.object({
    items: z.array(z.unknown()),
    "total-results": z.number().int().nonnegative(),
  }),
});
const forms: Record<string, string> = {
  "journal-article": "article-journal",
  "proceedings-article": "paper-conference",
  "book-chapter": "chapter",
  "book-section": "chapter",
  "posted-content": "article",
  dissertation: "thesis",
  monograph: "book",
  "edited-book": "book",
  reference: "book",
  "peer-review": "review",
};
const plain = (s: string) =>
  s
    .replace(/<[^>]*>/g, "")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .trim();
const people = (a?: z.infer<typeof contributor>[]) =>
  a?.map(({ name, ...other }) => (name ? { literal: name } : other));
export function crossrefRecord(data: unknown, fetched = stamp()): RecordInfo {
  const m = publication.parse(data);
  const notice = m["update-to"]
    ?.filter((x) => /withdraw|retract|concern|correct/i.test(x.type))
    .map((x) => x.type + " of " + (x.DOI || "another work"))
    .join(", ")
    .slice(0, 500);
  const entry = recordSchema.parse({
    id: "https://doi.org/" + m.DOI,
    DOI: m.DOI,
    type: forms[m.type] || m.type,
    title: plain(m.title?.[0] || ""),
    "container-title": plain(m["container-title"]?.[0] || "") || undefined,
    issued: m.published,
    volume: m.volume,
    issue: m.issue,
    page: m.page,
    author: people(m.author),
    editor: people(m.editor),
  });
  return { entry, provider: "Crossref", fetched, notice: notice || undefined };
}
export async function lookup(doi: string, signal: AbortSignal) {
  if (!/^10\.\d{4,9}\/\S+$/.test(doi)) throw Error("Check the DOI.");
  const response = await get(
    "Crossref",
    "works/" + encodeURIComponent(doi),
    signal,
  );
  const result = z.object({ message: publication }).safeParse(response.data);
  if (
    !result.success ||
    result.data.message.DOI.toLowerCase() !== doi.toLowerCase()
  )
    throw Error("Check the DOI and enter the title manually.");
  try {
    return crossrefRecord(result.data.message);
  } catch {
    throw Error("Cannot read this record. Enter the title manually.");
  }
}
export type Query = { text: string; kind: string; from: string; to: string };
export const pageSize = 6;
export async function search(q: Query, page: number, signal: AbortSignal) {
  const { from, to, kind } = q;
  if (!q.text.trim() || q.text.length > 240)
    throw Error("Enter up to 240 characters to search.");
  if (
    [from, to].some((x) => x && !/^[1-2]\d{3}$/.test(x)) ||
    (from && to && +from > +to)
  )
    throw Error("Check the four-digit publication years and their order.");
  const filter = [
    kind && "type:" + kind,
    from && "from-pub-date:" + from,
    to && "until-pub-date:" + to,
  ]
    .filter(Boolean)
    .join(",");
  const params = new URLSearchParams({
    "query.bibliographic": q.text.trim(),
    rows: String(pageSize),
    offset: String(page * pageSize),
    select:
      "DOI,title,author,editor,published,container-title,type,volume,issue,page,update-to",
  });
  if (filter) params.set("filter", filter);
  const raw = await get("Crossref", "works?" + params, signal);
  const parsed = catalog.safeParse(raw.data);
  if (!parsed.success)
    throw Error("Crossref returned an unreadable response. Try again.");
  const { items, "total-results": total } = parsed.data.message,
    fetched = stamp();
  const rows = items.flatMap((m) => {
    try {
      return [crossrefRecord(m, fetched)];
    } catch {
      return [];
    }
  });
  return {
    total,
    rows,
    fetched,
    more:
      items.length === pageSize &&
      (page + 1) * pageSize < Math.min(9996, total),
    skipped: items.length - rows.length,
  };
}
const lib = /^(users|groups)\/[1-9]\d{0,12}$/;
const membership = z.object({
  library: z.boolean().optional(),
  write: z.boolean().optional(),
});
const credentials = z.object({
  userID: z.number().int().positive(),
  access: z.object({
    user: membership.optional(),
    groups: z.record(z.string(), membership).optional(),
  }),
});
export async function authorize(
  library: string,
  token: string,
  signal: AbortSignal,
) {
  if (!lib.test(library))
    throw Error("Enter the numeric Zotero user or group ID.");
  if (!token) return;
  const details = credentials.safeParse(
    (await get("Zotero", "keys/current", signal, token)).data,
  );
  if (!details.success)
    throw new AccessEnded("Cannot verify this key. The key was cleared.");
  const { userID, access } = details.data,
    groups = access.groups || {};
  const granted =
    library === "users/" + userID
      ? access.user
      : library.startsWith("groups/")
        ? groups[library.slice(7)] || groups.all
        : undefined;
  if (
    access.user?.write ||
    Object.values(groups).some((x) => x.write) ||
    !granted?.library
  )
    throw new AccessEnded(
      "Use a read-only key for the chosen library. The key was cleared.",
    );
}
const collection = z.object({
  key,
  data: z.object({
    name: z.string().trim().min(1).max(500),
    parentCollection: z.union([key, z.literal(false)]).optional(),
  }),
});
export type Collection = { key: string; name: string };
function changed() {
  return Error(
    "Zotero changed during this request. Refresh again for a consistent selection.",
  );
}
function checkVersion(response: Headers, expected?: string) {
  const version = response.get("Last-Modified-Version");
  if (!version || !/^\d+$/.test(version) || (expected && expected !== version))
    throw changed();
  return version;
}
export async function collections(
  library: string,
  token: string,
  signal: AbortSignal,
) {
  await authorize(library, token, signal);
  const rows: Collection[] = [];
  let version: string | undefined;
  for (let start = 0; start < 1000; start += 100) {
    const { data, headers } = await get(
      "Zotero",
      library + "/collections?limit=100&start=" + start + "&sort=title",
      signal,
      token,
    );
    version = checkVersion(headers, version);
    const page = z.array(collection).max(100).safeParse(data);
    if (!page.success)
      throw Error("Cannot read these collections. Try a new connection.");
    rows.push(...page.data.map((c) => ({ key: c.key, name: c.data.name })));
    const count = headers.get("Total-Results");
    if (count !== null && rows.length < Number(count) && page.data.length < 100)
      throw changed();
    if (page.data.length < 100 || (count !== null && +count === rows.length))
      return rows;
  }
  throw Error(
    "More than 1,000 collections. Use a CSL-JSON export for a smaller selection.",
  );
}
const manifest = z.record(key, z.number().int().nonnegative());
const payload = z.object({
  key,
  version: z.number().int(),
  csljson: z.record(z.string(), z.unknown()),
});
export async function sync(
  library: string,
  token: string,
  selected: string[],
  items: Item[],
  signal: AbortSignal,
): Promise<Batch> {
  if (
    !lib.test(library) ||
    !selected.length ||
    selected.length > 10 ||
    !selected.every((k) => key.safeParse(k).success)
  )
    throw Error("Choose 1 to 10 collections.");
  let version: string | undefined;
  const index = new Map<string, { version: number; collections: string[] }>();
  const known = new Map<string, RecordInfo>();
  for (const i of items)
    if (i.record?.zotero?.library === library)
      known.set(i.record.zotero.key, i.record);
  for (const c of selected) {
    const params = new URLSearchParams({
      format: "versions",
      itemType: "-attachment || note || annotation",
    });
    const { data, headers } = await get(
      "Zotero",
      library + "/collections/" + c + "/items/top?" + params,
      signal,
      token,
    );
    version = checkVersion(headers, version);
    const parsed = manifest.safeParse(data);
    if (
      !parsed.success ||
      (headers.has("Total-Results") &&
        Number(headers.get("Total-Results")) !==
          Object.keys(parsed.data).length) ||
      headers.get("Link")?.includes('rel="next"')
    )
      throw Error("Collection inventory incomplete. Nothing was applied.");
    for (const [k, v] of Object.entries(parsed.data)) {
      const seen = index.get(k);
      if (seen && seen.version !== v) throw changed();
      if (!seen) index.set(k, { version: v, collections: [c] });
      else seen.collections.push(c);
    }
    if (index.size > 500)
      throw Error(
        "Choose up to 500 records per refresh. Try a smaller collection.",
      );
  }
  const pending = [...index.keys()].filter(
    (k) => index.get(k)!.version !== known.get(k)?.zotero?.version,
  );
  const fetched = stamp(),
    updates = new Map<string, RecordInfo["entry"]>();
  for (let n = 0; n < pending.length; n += 50) {
    const batch = pending.slice(n, n + 50);
    const params = new URLSearchParams({
      itemKey: batch.join(","),
      include: "csljson",
      limit: "50",
      itemType: "-attachment || note || annotation",
    });
    const { data, headers } = await get(
      "Zotero",
      library + "/items/top?" + params,
      signal,
      token,
    );
    checkVersion(headers, version);
    const parsed = z.array(payload).safeParse(data);
    if (!parsed.success || parsed.data.length !== batch.length) throw changed();
    for (const row of parsed.data) {
      if (
        !batch.includes(row.key) ||
        row.version !== index.get(row.key)?.version ||
        updates.has(row.key)
      )
        throw changed();
      const record = recordSchema.safeParse({
        id: "https://www.zotero.org/" + library + "/items/" + row.key,
        ...(row.csljson as object),
      });
      if (!record.success)
        throw Error(
          "Unsupported metadata for " +
            row.key +
            ". Try a smaller collection or export CSL JSON.",
        );
      updates.set(row.key, record.data);
    }
  }
  const rows: RecordInfo[] = [];
  for (const [k, info] of index) {
    const old = known.get(k)?.zotero;
    if (old && old.version > info.version) throw changed();
    const all = [
      ...new Set([
        ...(old?.collections || []).filter((c) => !selected.includes(c)),
        ...info.collections,
      ]),
    ].sort();
    rows.push({
      entry: updates.get(k) ?? known.get(k)!.entry,
      provider: "Zotero",
      fetched,
      zotero: { library, key: k, version: info.version, collections: all },
    });
  }
  for (const [k, r] of known) {
    if (index.has(k)) continue;
    const old = r.zotero!,
      remaining = old.collections.filter((c) => !selected.includes(c));
    if (old.collections.length !== remaining.length)
      rows.push({ ...r, fetched, zotero: { ...old, collections: remaining } });
  }
  return {
    rows,
    message:
      "Library revision " +
      version +
      " · " +
      updates.size +
      " metadata records fetched. Missing items can leave a collection without being deleted from Zotero.",
  };
}
