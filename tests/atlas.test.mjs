import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  area,
  counties,
  shapeDigest,
  observation,
  siteSchema,
  siteClaim,
  siteTitle,
  siteCitation,
  when,
  joinLayer,
  formatTemp,
  retryDelay,
  historic,
  band,
} from "../src/atlasModel.ts";
import { bundle, item, project, evidenceManifest } from "../src/domain.ts";
test("County pack hash, complete FIPS joins, fixed cutoffs and known NOAA rows", () => {
  const raw = readFileSync("public/bay.json");
  assert.equal(createHash("sha256").update(raw).digest("hex"), shapeDigest);
  const { shapes, version } = JSON.parse(raw);
  assert.equal(counties.length, 9);
  assert.equal(version, observation("06001", 42, "F").map);
  for (let i = 0; i < 60; i++)
    assert.deepEqual(joinLayer(shapes, counties, i, "tenths °F"), {
      unmatched: [],
      missing: [],
    });
  assert.deepEqual(
    area("06001").tenths.slice(48),
    [604, 609, 623, 691, 764, 802, 808, 856, 813, 722, 646, 584],
  );
  assert.equal(area("06095").tenths[42], 967);
  assert.equal(area("06075").tenths[42], 746);
  assert.equal(formatTemp(902, "C"), "32.3 °C");
  assert.equal(when(59), "December 2025");
  assert.deepEqual(
    [599, 600, 700, 800, 900, 949, 950].map(band),
    [0, 1, 2, 3, 4, 4, 5],
  );
});
test("Missing observations or geography never become zeros. Ambiguous joins and units fail closed", () => {
  const shapes = [["06001", "M0 0"]];
  const county = area("06001");
  assert.throws(() => joinLayer([], counties, 0, "tenths °F"), /No county/);
  assert.throws(
    () => joinLayer([...shapes, ...shapes], counties, 0, "tenths °F"),
    /Duplicate/,
  );
  assert.throws(
    () => joinLayer(shapes, [county, county], 0, "tenths °F"),
    /Duplicate/,
  );
  assert.throws(() => joinLayer(shapes, counties, 0, "°C"), /units/);
  assert.deepEqual(
    joinLayer(
      shapes,
      [{ ...county, tenths: [null] }, area("06075")],
      0,
      "tenths °F",
    ),
    { missing: ["Alameda"], unmatched: ["San Francisco"] },
  );
  assert.throws(() => observation("06999", 0, "F"));
});
test("The export keeps version, method and raw value. A changed observation or claim is rejected", () => {
  const site = observation("06075", 42, "C");
  const r = item("data", siteTitle(site), siteClaim(site), { site });
  const p = project("Atlas", "Heat");
  p.items.push(r);
  p.brief = "[[cite:" + r.id + "]]";
  const c = evidenceManifest(p).citations[0];
  assert.deepEqual(c.observation, site);
  assert.match(c.method, /nominal 5 km/);
  assert.match(siteCitation(site), /23.7 °C/);
  bundle.parse({ project: p, schema: 1 });
  for (const bad of [
    { unit: "K" },
    { climate: "new" },
    { map: "new" },
    { pack: "new" },
    { tenths: 0 },
    { index: 60 },
    { code: "06001" },
    { other: "track" },
  ])
    assert.equal(siteSchema.safeParse({ ...site, ...bad }).success, false);
  r.body = "Changed";
  assert.equal(bundle.safeParse({ project: p, schema: 1 }).success, false);
});
test("Historical dates and retry timing support delta seconds and UTC headers", () => {
  assert.equal(historic(42, new Date("2024-07-16")), false);
  assert.equal(historic(42, new Date("2024-09-16")), true);
  assert.equal(retryDelay("120"), 120);
  assert.equal(retryDelay(null), 60);
  assert.equal(retryDelay("Thu, 01 Jan 1970 00:00:30 GMT", 1020), 29);
});

import { atlasTable } from "../src/atlasTable.ts";
import { verifyTables } from "../src/analysis.ts";
test("Atlas imports preserve FIPS, units, filters and original observations", () => {
  const a = {
    code: "06075",
    index: 42,
    minimum: -500,
    mode: "month",
    unit: "C",
  };
  const sheet = atlasTable(a, "root");
  const check = () => verifyTables([{ id: "root", sheet }]);
  check();
  const edited = {
    ...sheet,
    rev: 2,
    fields: [...sheet.fields, { name: "Double", unit: "°C", type: "Number" }],
    edits: { E1: "=B1*2" },
  };
  const revisions = [
    { id: "root", sheet },
    { id: "new", sheet: edited },
  ];
  verifyTables(revisions);
  edited.atlas = { ...a, code: "06095" };
  assert.throws(() => verifyTables(revisions), /mapping changed/);
  assert.match(sheet.raw, /San Francisco,23.7,06075,2024-07/);
  assert.equal(sheet.raw.trim().split("\n").length, 10);
  const trend = atlasTable({ ...a, mode: "trend" }, "root");
  assert.equal(trend.raw.trim().split("\n").length, 61);
  assert.match(trend.raw, /2024-07,23.7,06075,San Francisco/);
  const hot = atlasTable(
    { ...a, unit: "F", code: "06095", minimum: 900 },
    "root",
  );
  assert.match(hot.raw, /Solano,96.7/);
  assert.doesNotMatch(hot.raw, /San Francisco/);
  assert.throws(() => atlasTable({ ...a, minimum: 900 }, "root"), /filtered/);
  sheet.raw = sheet.raw.replace("23.7", "23.8");
  assert.throws(check, /Atlas source changed/);
});

test("Every terrain grid joins exactly one county and contains finite elevation samples", () => {
  const tiles = JSON.parse(readFileSync("data/terrain.json", "utf8"));
  assert.deepEqual(
    tiles.map((t) => t.code),
    counties.map((c) => c.code),
  );
  for (const t of tiles) {
    assert.ok(Math.abs(t.lat - area(t.code).latitude) < 0.01);
    assert.equal(t.values.length, 33);
    assert.ok(
      t.values.every((row) => row.length === 33 && row.every(Number.isFinite)),
    );
  }
});
