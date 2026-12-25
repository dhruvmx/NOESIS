import { parquetMetadata, parquetReadObjects } from "hyparquet";
function encode(v: unknown): string {
  if (v == null) return "";
  if (v instanceof Date) v = v.toISOString();
  if (!["string", "number", "boolean", "bigint"].includes(typeof v))
    throw Error("Unsupported column");
  return '"' + String(v).replaceAll('"', '""') + '"';
}
self.onmessage = async ({ data: file }: { data: ArrayBuffer }) => {
  try {
    const meta = parquetMetadata(file);
    const cols = meta.schema.slice(1);
    if (
      meta.num_rows < 1n ||
      meta.num_rows > 2000n ||
      cols.length > 20 ||
      meta.row_groups.reduce((a, r) => a + r.total_byte_size, 0n) > 4000000n ||
      cols.some(
        (c) =>
          c.num_children ||
          c.repetition_type === "REPEATED" ||
          ["__proto__", "constructor", "prototype"].includes(c.name),
      )
    )
      throw Error();
    const keys = cols.map((c) => c.name);
    const rows = await parquetReadObjects({ file });
    const lines = [keys.map(encode).join(",")];
    let size = 0;
    for (const row of rows) {
      const line = keys.map((k) => encode(row[k])).join(",");
      size += line.length;
      if (size > 524288) throw Error();
      lines.push(line);
    }
    self.postMessage({ result: lines.join("\n") });
  } catch {
    self.postMessage({
      error:
        "Cannot read this Parquet file. Use flat, supported columns within the size limits.",
    });
  }
};
