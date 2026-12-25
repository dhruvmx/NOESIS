import studySettings from "../data/study.json" with { type: "json" };
import { z } from "zod";

// Local East, North, Up coordinates, in metres. Version all constants with the model.
export const model = "noesis-shade-1";
export const street = {
  length: 24,
  width: 3,
  depth: 10,
  baseline: 12,
} as const;
export const scenarioSchema = z
  .object({
    model: z.literal(model),
    height: z.int().min(4).max(36),
    gap: z.number().min(1).max(12).multipleOf(0.5),
    minutes: z.int().min(540).max(900).multipleOf(15),
  })
  .strict();
export type Scenario = z.infer<typeof scenarioSchema>;
export const initialScenario: Scenario = {
  model,
  height: 22,
  gap: 5,
  minutes: 720,
};
export const timeLabel = (minutes: number) =>
  String(Math.floor(minutes / 60)).padStart(2, "0") +
  ":" +
  String(minutes % 60).padStart(2, "0");
export const pct = (area: number) =>
  ((100 * area) / (street.length * street.width)).toFixed(1) + "%";
export const solarReference = "https://gml.noaa.gov/grad/solcalc/solareqns.PDF";
export const assumptions =
  "Hypothetical 24 × 10 m building south of a 24 × 3 m east–west path on level ground. Clear direct sun. No trees or other obstructions.";
export const solarMethod =
  "NOAA GML fractional-year declination at noon on day 15, held constant for the day. Local apparent solar time. Projected shadow clipped to the path.";
const rad = Math.PI / 180;
export function midmonth(index: number) {
  const jan = Date.UTC(studySettings.firstYear + Math.floor(index / 12), 0, 1);
  const days =
    (Date.UTC(studySettings.firstYear + 1 + Math.floor(index / 12), 0, 1) -
      jan) /
    86400000;
  const day = Date.UTC(studySettings.firstYear, index, 15);
  const g = (Math.PI * 2 * ((day - jan) / 86400000)) / days;
  const declination =
    (0.006918 -
      0.399912 * Math.cos(g) +
      0.070257 * Math.sin(g) -
      0.006758 * Math.cos(2 * g) +
      0.000907 * Math.sin(2 * g) -
      0.002697 * Math.cos(3 * g) +
      0.00148 * Math.sin(3 * g)) /
    rad;
  return { date: new Date(day).toISOString().slice(0, 10), declination };
}
export function solarVector(
  latitude: number,
  declination: number,
  minutes: number,
) {
  const phi = latitude * rad,
    d = declination * rad,
    ha = ((minutes - 720) * rad) / 4;
  const east = -Math.cos(d) * Math.sin(ha);
  const north =
    Math.cos(phi) * Math.sin(d) - Math.sin(phi) * Math.cos(d) * Math.cos(ha);
  const up =
    Math.sin(phi) * Math.sin(d) + Math.cos(phi) * Math.cos(d) * Math.cos(ha);
  if (!(up > 0)) throw Error("Sun below the horizon.");
  return { east, north, up, elevation: Math.asin(Math.min(1, up)) / rad };
}
export function shade(
  height: number,
  gap: number,
  sun: ReturnType<typeof solarVector>,
) {
  const dx = (-height * sun.east) / sun.up,
    dy = (-height * sun.north) / sun.up;
  const { length, width } = street;
  // For each northing y along the path, the fraction in shadow is determined by
  // the finite front edge. Beyond either end, a ray cannot re-enter the footprint.
  const slope = dy > 0 ? Math.abs(sun.east / sun.north) : 0;
  const end = Math.max(
    gap,
    Math.min(gap + width, dy, slope > 0 ? length / slope : Infinity),
  );
  const area = (end - gap) * (length - (slope * (gap + end)) / 2);
  return { height, dx, dy, reach: Math.max(0, dy), area };
}
export function evaluateStudy(index: number, latitude: number, s: Scenario) {
  const { date, declination } = midmonth(index);
  const sun = solarVector(latitude, declination, s.minutes);
  const evaluate = (height: number) => shade(height, s.gap, sun);
  return {
    date,
    latitude,
    sun,
    base: evaluate(street.baseline),
    proposal: evaluate(s.height),
    lower: evaluate(s.height - 1),
    upper: evaluate(s.height + 1),
  };
}
export type Results = ReturnType<typeof evaluateStudy>;
export function studySummary(r: Results, s: Scenario) {
  return (
    "On " +
    r.date +
    " at " +
    timeLabel(s.minutes) +
    " solar time, the model estimates " +
    pct(r.proposal.area) +
    " path shade for a " +
    s.height +
    " m building versus " +
    pct(r.base.area) +
    " for 12 m, with a " +
    s.gap +
    " m setback."
  );
}
