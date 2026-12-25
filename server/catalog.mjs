// Only public Crossref metadata explicitly marked for the catalogue may leave MongoDB.
import { sourceRecord } from "../src/bibliography.ts";
const allowedFields = [
  "id",
  "type",
  "title",
  "author",
  "editor",
  "DOI",
  "issued",
  "container-title",
  "volume",
  "issue",
  "page",
];
const entryFields = Object.fromEntries(
  allowedFields.map((key) => ["entry." + key, 1]),
);
export function publicCatalog(documents) {
  const ids = new Set();
  const records = [];
  for (const doc of documents) {
    if (
      doc.public !== true ||
      doc.provider !== "Crossref" ||
      typeof doc.subject !== "string" ||
      !doc.subject.trim() ||
      doc.subject.length > 120
    )
      continue;
    const record = sourceRecord.safeParse({
      provider: doc.provider,
      entry: Object.fromEntries(
        allowedFields
          .filter((k) => doc.entry?.[k] !== undefined)
          .map((k) => [k, doc.entry[k]]),
      ),
      fetched: doc.fetched,
      ...(doc.notice ? { notice: doc.notice } : {}),
    });
    if (!record.success || !record.data.entry.DOI) continue;
    const key = record.data.entry.DOI.toLowerCase();
    if (ids.has(key)) continue;
    ids.add(key);
    records.push({ ...record.data, subject: doc.subject });
  }
  if (!records.length) throw Error("Empty public catalogue");
  return records;
}
export function catalogueCache(load, now = Date.now) {
  let active,
    expires = 0;
  return function read() {
    if (active && now() < expires) return active;
    expires = Infinity;
    active = Promise.resolve()
      .then(load)
      .then(
        (body) => {
          expires = now() + 300000;
          return body;
        },
        () => {
          expires = now() + 15000;
          return null;
        },
      );
    return active;
  };
}
export async function mongoCatalog() {
  const {
    NOESIS_MONGODB_URI: uri,
    NOESIS_MONGODB_DATABASE: database,
    NOESIS_MONGODB_COLLECTION: collection,
  } = process.env;
  if (!uri || !database || !collection)
    throw Error("Missing catalogue configuration");
  const { MongoClient } = await import("mongodb");
  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 12000,
  });
  try {
    const cursor = client
      .db(database)
      .collection(collection)
      .find(
        { public: true, provider: "Crossref" },
        {
          signal: AbortSignal.timeout(12000),
          maxTimeMS: 10000,
          projection: {
            _id: 0,
            public: 1,
            provider: 1,
            subject: 1,
            ...entryFields,
            notice: 1,
            fetched: 1,
          },
        },
      )
      .sort({ _id: 1 })
      .limit(10001);
    const rows = [];
    let bytes = 0;
    for await (const doc of cursor) {
      if (rows.length >= 10000) throw Error("Catalogue row limit");
      bytes += Buffer.byteLength(JSON.stringify(doc));
      if (bytes > 16000000) throw Error("Catalogue size limit");
      rows.push(doc);
    }
    return JSON.stringify(publicCatalog(rows));
  } finally {
    await client.close();
  }
}
