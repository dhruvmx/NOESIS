import { test } from "node:test";
import assert from "node:assert/strict";
import {
  evaluateStudy,
  initialScenario,
  midmonth,
  pct,
  scenarioSchema,
  shade,
  solarVector,
} from "../src/shadowModel.ts";
import {
  area,
  counties,
  observation,
  siteClaim,
  siteTitle,
  siteCitation,
} from "../src/atlasModel.ts";
import { bundle, item, project, evidenceManifest } from "../src/domain.ts";
const approx = (actual, ref, tol = 1e-8) =>
  assert.ok(Math.abs(actual - ref) < tol, actual + " vs " + ref);
test("At 45° equinox noon the shadow of a 6 m wall extends 6 m, shading 24 of 72 m² across a 5 m gap", () => {
  const sun = solarVector(45, 0, 720);
  approx(sun.elevation, 45);
  const result = shade(6, 5, sun);
  approx(result.dx, 0);
  approx(result.dy, 6);
  approx(result.area, 24);
  approx(shade(5, 5, sun).area, 0);
  approx(shade(9, 5, sun).area, 72);
  approx(shade(6, 5, solarVector(0, 10, 720)).area, 0);
  assert.throws(() => solarVector(45, 0, 0), /horizon/);
});
test("Solstice, leap year, and manual tangent calculation at Alameda's approximate latitude", () => {
  assert.equal(midmonth(37).date, "2024-02-15");
  approx(midmonth(41).declination, 23.3, 0.2);
  approx(midmonth(47).declination, -23.3, 0.2);
  const r = evaluateStudy(42, area("06001").latitude, initialScenario);
  approx(r.sun.elevation, 73.94217, 0.0001);
  approx(r.proposal.reach, 22 / Math.tan((r.sun.elevation * Math.PI) / 180));
  approx(r.proposal.area, 31.97849, 0.0001);
  assert.equal(pct(r.proposal.area), "44.4%");
  assert.equal(pct(r.lower.area), "34.8%");
  assert.equal(pct(r.upper.area), "54.0%");
  assert.equal(pct(r.base.area), "0.0%");
});
// Independent sampling: cast a ray toward the sun from each ground cell and
// intersect with the front wall. No projected polygon or area formula is reused.
function sampled(sun, height, gap) {
  const nx = 480,
    ny = 240;
  let shaded = 0;
  for (let i = 0; i < ny; i++) {
    const y = gap + ((i + 0.5) * 3) / ny;
    const t = -y / sun.north;
    if (t <= 0 || sun.up * t > height) continue;
    for (let j = 0; j < nx; j++) {
      const x = ((j + 0.5) * 24) / nx - 12;
      if (Math.abs(x + sun.east * t) <= 12) shaded++;
    }
  }
  return (shaded * 72) / (nx * ny);
}
test("Finite morning and afternoon shadows match an independent 115,200-ray grid within 0.17 m²", () => {
  for (const index of [36, 39, 42, 45])
    for (const minutes of [540, 615, 675, 720, 765, 825, 900]) {
      const r = evaluateStudy(index, 37.65, { ...initialScenario, minutes });
      for (const v of [r.base, r.proposal])
        approx(v.area, sampled(r.sun, v.height, 5), 0.17);
    }
  const calc = (minutes) =>
    evaluateStudy(42, 37.65, { ...initialScenario, minutes }).proposal;
  approx(calc(615).area, calc(825).area);
  approx(calc(615).dx, -calc(825).dx);
});
test("All counties, months and time slots yield bounded, monotone shade at both setback limits", () => {
  for (const c of counties)
    for (let index = 0; index < 60; index++)
      for (let minutes = 540; minutes <= 900; minutes += 15)
        for (const gap of [1, 12]) {
          const r = evaluateStudy(index, c.latitude, {
            ...initialScenario,
            minutes,
            gap,
          });
          const { area } = r.proposal;
          assert.ok(
            r.base.area >= 0 &&
              r.base.area <= r.lower.area &&
              r.lower.area <= area &&
              area <= r.upper.area &&
              r.upper.area <= 72,
          );
        }
});
test("Reproduction across JSON, versioned context and model guard against edits or downgrades", () => {
  const site = observation("06001", 42, "F"),
    study = initialScenario;
  const i = item("data", siteTitle(site, study), siteClaim(site, study), {
    site,
    study,
  });
  const p = project("Shade", "Shade?");
  p.items.push(i);
  p.brief = "[[cite:" + i.id + "]]";
  const replay = JSON.parse(JSON.stringify({ schema: 1, project: p }));
  const e = evidenceManifest(bundle.parse(replay).project);
  assert.deepEqual(e, evidenceManifest(p));
  const c = e.citations[0];
  assert.equal(c.results.latitude, 37.65);
  assert.equal(c.units.area, "m²");
  assert.equal(c.scenario.model, "noesis-shade-1");
  assert.match(siteCitation(site, study), /NOAA GML/);
  for (const bad of [
    { height: 1 },
    { height: 7.1 },
    { gap: 3.9 },
    { minutes: 980 },
    { minutes: 613 },
    { model: "new" },
    { private: "x" },
  ])
    assert.equal(scenarioSchema.safeParse({ ...study, ...bad }).success, false);
  for (const bad of [
    { study: { ...study, gap: 4 } },
    { site: undefined },
    { study: undefined },
    { site: { ...site, code: "06999" } },
  ]) {
    const copy = structuredClone(replay);
    Object.assign(copy.project.items[1], bad);
    assert.equal(bundle.safeParse(copy).success, false);
  }
});
