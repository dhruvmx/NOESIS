import {
  area,
  firstYear,
  periodLabel,
  atlasSource,
  counties,
  toUnit,
  when,
  formatTemp,
} from "./atlasModel.ts";
import type { AtlasSlice, Dataset, Field } from "./tableModel.ts";

export function atlasTable(slice: AtlasSlice, root: string): Dataset {
  const { code, index, unit, minimum, mode } = slice;
  const county = area(code);
  if (
    !county ||
    county.tenths[index] == null ||
    county.tenths[index]! < minimum
  )
    throw Error("Choose a county in the filtered results.");
  const trend = mode === "trend";
  const fields: Field[] = [
    { name: trend ? "Month" : "County", unit: "", type: "Text" },
    { name: "Mean daily high", unit: "°" + unit, type: "Number" },
    { name: "FIPS", unit: "", type: "Text" },
    { name: trend ? "County" : "Month", unit: "", type: "Text" },
  ];
  const date = (n: number) =>
    String(firstYear + Math.floor(n / 12)) +
    "-" +
    String((n % 12) + 1).padStart(2, "0");
  const value = (v: number | null) =>
    v === null ? "" : toUnit(v, unit).toFixed(1);
  const rows = trend
    ? county.tenths.map((v, n) => [date(n), value(v), code, county.name])
    : counties
        .filter((c) => c.tenths[index] != null && c.tenths[index]! >= minimum)
        .sort((a, b) => b.tenths[index]! - a.tenths[index]!)
        .map((c) => [c.name, value(c.tenths[index]), c.code, date(index)]);
  const scope = trend
    ? county.name + " · " + periodLabel
    : when(index) +
      (minimum === -500 ? "" : " · ≥ " + formatTemp(minimum, unit));
  return {
    root,
    rev: 1,
    atlas: slice,
    fields,
    edits: {},
    file:
      "bay-highs-" +
      (trend ? code + "-" + periodLabel.replace("–", "-") : date(index)) +
      "-" +
      unit +
      ".csv",
    credit: [
      scope,
      atlasSource.credit,
      atlasSource.climate,
      atlasSource.map,
      "GEV " + atlasSource.pack.slice(0, 10),
      "Rounded to 0.1 °" + unit,
    ].join(" · "),
    license: atlasSource.rights,
    format: { separator: ",", decimal: ".", missing: "" },
    raw:
      [fields.map((f) => f.name), ...rows]
        .map((row) => row.join(","))
        .join("\n") + "\n",
  };
}

// Rebuild the imported values from the bundled releases. Later edits remain
// separate and can never change the original observations or attribution.
export function verifyAtlasTable(d: Dataset) {
  if (!d.atlas) return;
  const expected = atlasTable(d.atlas, d.root);
  if (
    expected.raw !== d.raw ||
    expected.credit !== d.credit ||
    expected.file !== d.file ||
    expected.license !== d.license ||
    (d.rev === 1 && expected.fields.length !== d.fields.length) ||
    expected.fields.some(
      (f, j) =>
        f.name !== d.fields[j]?.name ||
        f.unit !== d.fields[j].unit ||
        f.type !== d.fields[j].type,
    ) ||
    d.format.decimal !== "." ||
    d.format.separator !== "," ||
    d.format.missing !== "" ||
    (d.rev === 1 && Object.keys(d.edits).length)
  )
    throw Error("Atlas source changed. Reopen the original observations.");
}
