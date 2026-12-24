import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { project } from "../src/domain.ts";
import { fixture } from "./accountFixture.mjs";
test("Single-project guests, history, consent, asset boundaries, revision race and revoke", async (t) => {
  const { client } = await fixture(t);
  const a = client(),
    b = client(),
    c = client();
  const create = (call, name) =>
    call("register", "POST", { name, password: randomUUID() });
  const team = "spaces/" + (await create(a, "anya")).spaces[0].id;
  await create(b, "belle");
  await create(c, "casey");
  const { project: p, assets } = JSON.parse(
    readFileSync("src/field-study.json"),
  );
  for (const file of assets) delete file.id;
  const secret = project("Other project", "Only in Sequoia");
  const file = "/assets/" + assets[0].digest;
  const payload = (version, ...projects) => ({ version, projects, assets: [] });
  await a(team, "PUT", { ...payload(1, p, secret), assets });
  const access = team + "/grants/" + p.id;
  await a(access, "POST", { version: 2, name: "belle", role: "viewer" });
  await a(access, "POST", { version: 3, name: "casey", role: "editor" });
  const find = async (call) =>
    "spaces/" +
    (await call("session")).spaces.find((x) => x.project === p.id).id;
  const s = await find(b),
    other = await find(c);
  assert.equal((await b(s)).projects.length, 1);
  assert.equal(
    JSON.stringify(await b(s + "/overview")).includes("Other project"),
    false,
  );
  await b(team, "GET", undefined, 404);
  await b(s + "/projects/" + secret.id, "GET", undefined, 404);
  await b(s + "/activity/" + secret.id, "GET", undefined, 404);
  assert.deepEqual(await b(s + "/search", "POST", { q: "Sequoia" }), []);
  assert.equal(
    (await b(s + file)).length,
    Buffer.from(assets[0].data, "base64").length,
  );
  await b(s, "PUT", payload(1, p), 403);
  await a(
    team + "/members",
    "POST",
    { version: 4, name: "belle", role: "editor" },
    422,
  );
  await a(access, "POST", {
    version: 4,
    name: "belle",
    role: "editor",
    change: true,
  });
  await b(s, "PUT", payload(2, secret), 403);
  await b(s, "PUT", payload(2, { ...p, archived: true }), 403);
  await a(team, "PUT", payload(5, { ...secret, brief: "Other update" }));
  assert.equal((await b(s + "/status")).version, 2);
  const saved = {
    ...p,
    brief: "Review it",
    boxes: p.boxes.map((box) => ({ ...box, x: box.x + 10 })),
  };
  await b(s, "PUT", payload(2, saved));
  await c(other, "PUT", payload(1, { ...p, brief: "Conflict" }), 409);
  assert.equal((await c(other)).projects[0].brief, saved.brief);
  const activity = await a(team + "/activity/" + p.id);
  assert.equal(activity.history[0].actor, "belle");
  assert.match(activity.history[0].summary, /Edited brief.*Changed canvas/);
  await a(
    team + "/projects/" + p.id,
    "POST",
    { version: 6, action: "trash" },
    409,
  );
  await a(access, "POST", { version: 7, name: "belle", role: "remove" });
  for (const path of [
    "",
    "/status",
    "/overview",
    file,
    "/activity/" + p.id,
    "/projects/" + p.id,
  ])
    await b(s + path, "GET", undefined, 404);
  await b(s + "/search", "POST", { q: "Review" }, 404);
  await b(s, "PUT", payload(3, saved), 404);
  await a(team + "/projects/" + p.id, "POST", { version: 8, action: "trash" });
  await c(other, "GET", undefined, 404);
  await a(team + "/projects/" + p.id, "POST", {
    version: 9,
    action: "restore",
  });
  await c(other + file, "GET", undefined, 404);
  assert.equal((await a(team + "/projects/" + p.id)).brief, saved.brief);
  assert.deepEqual((await a(team + "/activity/" + p.id)).guests, []);
  await a(team + "/projects/" + p.id, "POST", { version: 10, action: "trash" });
  await a(team + "/projects/" + p.id, "POST", { version: 11, action: "purge" });
  await a(team + "/activity/" + p.id, "GET", undefined, 404);
  await a(team + file, "GET", undefined, 404);
});
