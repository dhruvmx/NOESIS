import { mongoCatalog } from "../server/catalog.mjs";
// No snapshot fallback here. Never log connection details or driver errors.
const missing = [
  "NOESIS_MONGODB_URI",
  "NOESIS_MONGODB_DATABASE",
  "NOESIS_MONGODB_COLLECTION",
].filter((k) => !process.env[k]);
if (missing.length) {
  console.error("Missing configuration · " + missing.join(", "));
  process.exitCode = 1;
} else {
  try {
    const rows = JSON.parse(await mongoCatalog());
    console.log(
      "MongoDB catalogue verified · " +
        rows.length +
        " public papers · " +
        new Set(rows.map((r) => r.subject)).size +
        " topics",
    );
  } catch {
    console.error(
      "Unable to verify the MongoDB catalogue. Check connectivity, read access and valid public Crossref records within catalogue limits.",
    );
    process.exitCode = 1;
  }
}
