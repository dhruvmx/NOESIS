import {
  assumptions,
  evaluateStudy,
  solarMethod,
  studySummary,
  timeLabel,
  type Scenario,
} from "./shadowModel.ts";
import { z } from "zod";
import studySettings from "../data/study.json" with { type: "json" };
import bay from "../data/bay.json" with { type: "json" };

export const atlasSource = {
  climate: "climdiv-tmaxcy-v1.0.0-20261207",
  map: "cb_2025_us_county_5m",
  pack: "0aabd433da6e157d7a03b3877767c32d4594dda0",
  rights: "Public domain · US government data",
  method:
    "Area-weighted county average of gridded daily maximum temperatures, interpolated from station data on a nominal 5 km grid.",
  credit: "NOAA NCEI nClimDiv · US Census Bureau via GodsEyeView",
  url: "https://www.ncei.noaa.gov/monitoring-content/data/us/climdiv/monthly/current/",
} as const;
export const counties: readonly County[] = bay;
export type County = {
  code: string;
  name: string;
  latitude: number;
  x: number;
  y: number;
  tenths: (number | null)[];
};
export const firstYear = studySettings.firstYear;
export const monthCount = counties[0].tenths.length;
export const years = Array.from(
  { length: Math.ceil(monthCount / 12) },
  (_, i) => firstYear + i,
);
export const periodLabel = firstYear + "–" + years.at(-1);
const stamp = atlasSource.climate.slice(-8);
export const releaseDate = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeZone: "UTC",
}).format(
  Date.UTC(+stamp.slice(0, 4), +stamp.slice(4, 6) - 1, +stamp.slice(6)),
);
export const initialCounty = studySettings.county;
export const initialMonth =
  (studySettings.year - firstYear) * 12 + studySettings.month - 1;
if (
  !counties.some((c) => c.code === initialCounty) ||
  !Number.isInteger(initialMonth) ||
  studySettings.month < 1 ||
  studySettings.month > 12 ||
  monthCount % 12 !== 0 ||
  initialMonth < 0 ||
  initialMonth >= monthCount ||
  counties.some((c) => c.tenths.length !== monthCount)
)
  throw Error("Check the Atlas date range.");
export const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
export const when = (index: number) =>
  months[index % 12] + " " + (firstYear + Math.floor(index / 12));
export const area = (code: string) => counties.find((c) => c.code === code);
export const toUnit = (tenths: number, unit: "F" | "C") =>
  unit === "F" ? tenths / 10 : (tenths - 320) / 18;
export const formatTemp = (tenths: number, unit: "F" | "C") =>
  toUnit(tenths, unit).toFixed(1) + " °" + unit;
export const siteSchema = z
  .object({
    code: z.string().regex(/^06\d{3}$/),
    index: z
      .int()
      .min(0)
      .max(monthCount - 1),
    unit: z.enum(["F", "C"]),
    tenths: z.int(),
    climate: z.literal(atlasSource.climate),
    map: z.literal(atlasSource.map),
    pack: z.literal(atlasSource.pack),
  })
  .strict()
  .refine(
    (v) => area(v.code)?.tenths[v.index] === v.tenths,
    "County observation changed",
  );
export type Site = z.infer<typeof siteSchema>;
export function observation(
  code: string,
  index: number,
  unit: Site["unit"],
): Site {
  const { map, climate, pack } = atlasSource;
  return siteSchema.parse({
    code,
    index,
    unit,
    tenths: area(code)?.tenths[index],
    map,
    climate,
    pack,
  });
}
export const resultsFor = (s: Site, study: Scenario) =>
  evaluateStudy(s.index, area(s.code)!.latitude, study);
export const siteTitle = (s: Site, study?: Scenario) =>
  (study
    ? "Shade · " +
      study.height +
      " m · " +
      study.gap +
      " m setback · " +
      timeLabel(study.minutes) +
      " · "
    : "") +
  area(s.code)!.name +
  " · " +
  when(s.index);
export const siteClaim = (s: Site, study?: Scenario) =>
  (study
    ? studySummary(resultsFor(s, study), study) + " County context · "
    : "") +
  "The mean daily high in " +
  area(s.code)!.name +
  " County was " +
  formatTemp(s.tenths, s.unit) +
  " in " +
  when(s.index) +
  ".";
export const siteCitation = (s: Site, study?: Scenario) =>
  [
    siteTitle(s, study),
    ...(study
      ? [
          study.model,
          area(s.code)!.latitude + "° N",
          studySummary(resultsFor(s, study), study),
          assumptions,
          solarMethod,
        ]
      : []),
    "FIPS " + s.code,
    formatTemp(s.tenths, s.unit),
    "Mean daily high",
    atlasSource.method,
    atlasSource.credit,
    s.climate,
    s.map,
    "GEV " + s.pack.slice(0, 10),
    atlasSource.rights,
  ].join(" · ");
export function historic(index: number, now = new Date()) {
  return now.getTime() >= Date.UTC(firstYear, index + 2, 1);
}
export type Shapes = [string, string][];
export function joinLayer(
  shapes: Shapes,
  rows: readonly County[],
  index: number,
  rawUnit: string,
) {
  if (rawUnit !== "tenths °F")
    throw Error("Incompatible temperature units. Expected tenths of °F.");
  const ids = new Set(shapes.map(([code]) => code));
  if (!ids.size) throw Error("No county boundaries available.");
  if (
    ids.size !== shapes.length ||
    new Set(rows.map((r) => r.code)).size !== rows.length
  )
    throw Error("Duplicate geographic code.");
  const unmatched = rows.filter((r) => !ids.has(r.code)).map((r) => r.name);
  const missing = rows
    .filter((r) => r.tenths[index] == null)
    .map((r) => r.name);
  return { unmatched, missing };
}
export const stops = [600, 700, 800, 900, 950];
export function band(t: number) {
  return stops.filter((s) => t >= s).length;
}
export const shapeDigest =
  "d5ca995194887439aace5f951bad379900691435c82dfc3f8899d5af8be9c34e";
export function retryDelay(raw: string | null, now = Date.now()) {
  const n = raw?.trim() || "";
  const sec = /^\d+$/.test(n) ? Number(n) : (Date.parse(n) - now) / 1000;
  return Math.max(1, Math.ceil(Number.isFinite(sec) ? sec : 60));
}
