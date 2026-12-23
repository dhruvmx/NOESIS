import {
  fieldName,
  type Dataset,
  type Field,
  type Format,
} from "./tableModel.ts";
export const maxBytes = 512 * 1024;
export const standard: Format = { separator: ",", decimal: ".", missing: "NA" };
export function parseCsv(raw: string, separator: string) {
  if (
    !raw ||
    raw.includes("\0") ||
    raw.length > maxBytes ||
    new TextEncoder().encode(raw).length > maxBytes
  )
    throw Error(
      "Use a nonempty UTF-8 file up to 512 KiB, without null characters.",
    );
  const records: string[][] = [];
  let row: string[] = [],
    text = "",
    quoted = false,
    closed = false;
  function push() {
    if (row.length >= 20) throw Error("Use at most 20 columns.");
    if (text.length > 512) throw Error("Use at most 512 characters per cell.");
    row.push(text);
    text = "";
    closed = false;
  }
  function finish() {
    if (!text && !row.length && !closed) return;
    push();
    if (records.length && row.length !== records[0].length)
      throw Error(
        "Check the separator and field count at record " +
          (records.length + 1) +
          ".",
      );
    if (records.length > 2000) throw Error("Use at most 2,000 data rows.");
    records.push(row);
    row = [];
  }
  for (let i = raw.startsWith("\ufeff") ? 1 : 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quoted) {
      if (ch === '"') {
        if (raw[i + 1] === '"') {
          text += ch;
          i++;
        } else {
          closed = true;
          quoted = false;
        }
      } else text += ch;
    } else if (ch === separator) push();
    else if (ch === "\n" || ch === "\r") {
      finish();
      if (ch === "\r" && raw[i + 1] === "\n") i++;
    } else if (closed) throw Error("Unexpected text after a closing quote.");
    else if (ch === '"') {
      if (text)
        throw Error("Quote the entire field. Double quotes inside a field.");
      quoted = true;
    } else text += ch;
  }
  if (quoted) throw Error("Close the quoted field at the end of the file.");
  finish();
  const headers = records.shift()?.map((h) => h.trim());
  if (!headers || !records.length)
    throw Error("Include column names and at least one data row.");
  if (
    headers.some((h) => !h || h.length > 90 || /[\x00-\x1f\x7f]/.test(h)) ||
    new Set(headers.map((h) => h.toLowerCase())).size !== headers.length
  )
    throw Error("Use unique column names of 1–90 characters on a single line.");
  return { headers, records };
}
export function numeric(text: string, decimal: string) {
  const v = text.trim();
  if (!v || v.includes(decimal === "," ? "." : ",")) return;
  const s = v.replace(",", ".");
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)) return;
  const n = Number(s);
  if (
    !Number.isFinite(n) ||
    Math.abs(n) > 1e12 ||
    (n === 0 && /[1-9]/.test(s.split(/[eE]/)[0]))
  )
    return;
  return n;
}
export const blank = (s: string, format: Format) =>
  s.trim() === "" || s.trim() === format.missing;
export function inspect(raw: string, format: Format) {
  const { headers, records } = parseCsv(raw, format.separator);
  const columns = headers.map((header, j) => {
    const observed = records
      .map((row) => row[j])
      .filter((t) => !blank(t, format));
    const bad = observed.filter(
      (t) => numeric(t, format.decimal) === undefined,
    );
    const parts = header.match(/^(.+?)\s*\[([^\[\]]{1,18})\]$/);
    const field: Field = {
      name: parts ? parts[1].trim() : header,
      unit: parts ? parts[2].trim() : "",
      type:
        observed.length > 0 &&
        !bad.length &&
        !observed.some((t) => /^0\d/.test(t.trim()))
          ? "Number"
          : "Text",
    };
    return {
      field,
      missing: records.length - observed.length,
      invalid: bad.length,
      example: bad[0] ?? observed[0] ?? "",
    };
  });
  return { columns, size: records.length, preview: records.slice(0, 5) };
}
// Quote every field. Text that could be interpreted as an active cell stays literal.
export function safeText(s: string) {
  return /^[\t\r\n]|^[\s\u0000-\u001f\ufeff]*[=+\-@＝＋－＠]/u.test(s)
    ? "'" + s
    : s;
}
export function csvCell(v: string | number | null) {
  const s = typeof v === "string" ? safeText(v) : String(v ?? "");
  return '"' + s.replaceAll('"', '""') + '"';
}
export type Value = string | number | null;
export function safeCsv(sheet: Dataset, rows: Value[][]) {
  return (
    [sheet.fields.map(fieldName), ...rows]
      .map((r) => r.map(csvCell).join(","))
      .join("\r\n") + "\r\n"
  );
}
export const copied = (v: Value) =>
  typeof v === "string"
    ? safeText(v.replace(/[\t\r\n]/g, " "))
    : String(v ?? "");
