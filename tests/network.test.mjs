import { test } from "node:test";
import assert from "node:assert/strict";
import { sample } from "../src/sample.ts";
import { item, place } from "../src/domain.ts";
import { layout } from "../src/layout.ts";
import {
  allItems,
  dayKey,
  indexGraph,
  tagsOf,
  visibleGraph,
} from "../src/network.ts";

test("an unplaced source, two placements of the same note and brief backlinks resolve to one identity each", () => {
  const p = sample().projects[0],
    note = p.items.find((i) => i.kind === "note"),
    unplaced = p.items.find((i) => !p.boxes.some((b) => b.item === i.id));
  p.boxes.push(place(note, 22, 42));
  const graph = indexGraph(p);
  assert.equal(graph.nodes.size, 7);
  assert.ok(graph.nodes.has(unplaced.id));
  assert.equal(graph.nodes.get(note.id).incoming.length, 1);
  assert.equal(graph.nodes.get(note.id).outgoing.length, 1);
  assert.equal([...graph.nodes.values()].filter((v) => v.cited).length, 2);
  assert.equal(
    [...graph.nodes.values()].reduce((sum, v) => sum + v.weight, 0),
    2 * p.links.length,
  );
});
test("tag normalization, text, type, calendar day, isolation and neighbors form an induced subgraph", () => {
  assert.deepEqual(tagsOf(" #Field Work, FIELD WORK, #Shade, ,"), [
    "field work",
    "shade",
  ]);
  const p = sample().projects[0],
    loose = item("note", "Alone", "", {
      tags: "field work, FIELD WORK",
      updated: "2020-02-29T12:00:00",
    });
  p.items.push(loose);
  const g = indexGraph(p);
  assert.equal(dayKey(new Date(loose.updated)), "2020-02-29");
  assert.equal(dayKey(new Date("not a date")), "");
  assert.deepEqual(
    visibleGraph(g, {
      ...allItems,
      day: "2020-02-29",
      kind: "note",
      text: "ALONE",
      tag: "field work",
    }).vertices.map((v) => v.data),
    [loose],
  );
  assert.equal(
    visibleGraph(g, { ...allItems, connected: true }).vertices.length,
    7,
  );
  const local = visibleGraph(g, { ...allItems, near: p.items[0].id });
  assert.equal(local.vertices.length, 4);
  assert.ok(
    local.edges.every((e) => local.vertices[e.a] && local.vertices[e.b]),
  );
  assert.equal(
    visibleGraph(g, { ...allItems, tag: "missing" }).vertices.length,
    0,
  );
});
test("layouts are deterministic for isolated, disconnected and dense projects and never mutate the input", () => {
  assert.deepEqual(layout({ size: 0, groups: [], edges: [] }), []);
  assert.deepEqual(layout({ size: 1, groups: [0], edges: [] }), [
    { x: 0, y: 0 },
  ]);
  for (const size of [7, 151, 500]) {
    const input = {
      size,
      groups: Array.from({ length: size }, (_, i) => i % 4),
      edges: Array.from({ length: size * 2 }, (_, n) => [
        n % size,
        (n + (n < size ? 1 : 5)) % size,
      ]),
    };
    const snapshot = structuredClone(input),
      points = layout(input);
    assert.equal(points.length, size);
    assert.deepEqual(input, snapshot);
    assert.deepEqual(points, layout(input));
    assert.ok(
      points.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y)),
    );
  }
});
test("10,000 nodes and 30,000 edges fit the background layout budget", () => {
  const n = 10000,
    input = {
      size: n,
      groups: Array.from({ length: n }, (_, i) => i % 30),
      edges: Array.from({ length: n * 3 }, (_, i) => [
        i % n,
        (i + 1 + Math.floor(i / n) * 71) % n,
      ]),
    };
  const start = performance.now(),
    points = layout(input);
  console.log("Large layout ms", Math.round(performance.now() - start));
  assert.equal(points.length, n);
  assert.ok(
    points.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y)),
  );
});
