// Explicit, public metadata requests only. This script is never run by CI.
import assert from "node:assert/strict";
import { collections, sync, search } from "../src/providers.ts";
import { apply, review, defaultChoice } from "../src/library.ts";
import { project } from "../src/domain.ts";

if (process.argv[2] !== "--public")
  throw Error(
    "Review the public queries in this file, then run with --public.",
  );
const signal = AbortSignal.timeout(60000);
const crossref = await search(
  {
    text: "urban heat street trees cooling",
    kind: "journal-article",
    from: "",
    to: "",
  },
  0,
  signal,
);
assert.ok(crossref.rows.length);
assert.ok(
  crossref.rows.every((r) => r.entry.type === "article-journal" && r.entry.DOI),
);
console.log(
  "Crossref returned %d readable records on page one.",
  crossref.rows.length,
);
const lib = "groups/392292";
const collection = "MX9FK9GQ";
const index = await collections(lib, "", signal);
assert.ok(
  index.some((c) => c.key === collection),
  "The public example collection changed.",
);
const batch = await sync(lib, "", [collection], [], signal);
assert.ok(batch.rows.length);
const p = project("Public metadata fixture", "What is indexed?");
const proposed = review(batch.rows, p.items);
const saved = apply(p, proposed, proposed.map(defaultChoice));
const next = await sync(lib, "", [collection], saved.items, signal);
const changes = review(next.rows, saved.items);
assert.ok(
  changes.every((r) => r.kind === "Unchanged" || r.kind === "Repeated"),
);
console.log(
  "Zotero returned %d collections and %d references from one selected collection.",
  index.length,
  batch.rows.length,
);
console.log(next.message);
