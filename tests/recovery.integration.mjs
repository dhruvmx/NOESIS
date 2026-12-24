import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  copyFileSync,
  mkdirSync,
} from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { fixture } from "./accountFixture.mjs";

// With an explicit path to a trusted prior NOESIS release, also exercise
// the real old writer, forward migration and separate rollback copy.
test("Timed workspace recovery preserves files, anchors, roles and activity without restoring sessions or reader access", async (t) => {
  const previous = process.argv[2];
  const prior = previous
    ? (
        await import(
          pathToFileURL(resolve(previous, "server-build/api.mjs")).href
        )
      ).createApi
    : undefined;
  const root = mkdtempSync(join(tmpdir(), "noesis-recovery-"));
  const db = (folder) => join(folder, "workspace.sqlite");
  const snapshot = () =>
    execFileSync(process.execPath, ["server/snapshot.mjs"], {
      encoding: "utf8",
      env: { ...process.env, NOESIS_DATA: root },
    }).trim();
  const version = () => {
    const handle = new DatabaseSync(db(root), {
      readOnly: true,
      allowExtension: false,
    });
    try {
      return handle.prepare("PRAGMA user_version").get().user_version;
    } finally {
      handle.close();
    }
  };
  const { client, origin, restart } = await fixture(t, root, prior);
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const user = { name: "linden", password: randomUUID() };
  const owner = client();
  const team = "spaces/" + (await owner("register", "POST", user)).spaces[0].id;
  const { project: p, assets } = JSON.parse(
    readFileSync("src/field-study.json"),
  );
  for (const a of assets) delete a.id;
  p.brief = "Reviewed field observation.\n\n" + p.brief;
  await owner(team, "PUT", { version: 1, projects: [p], assets });
  const original = (await owner(team)).projects;
  const before = version();
  const baseline = snapshot();
  restart(root);
  assert.equal(version(), 3);
  const login = async () => {
    const actor = client();
    await actor("login", "POST", user);
    return actor;
  };
  async function verify(actor) {
    assert.deepEqual((await actor(team)).projects, original);
    for (const asset of assets) {
      const bytes = await actor(team + "/assets/" + asset.digest);
      assert.equal(
        createHash("sha256").update(bytes).digest("hex"),
        asset.digest,
      );
      assert.deepEqual(bytes, Buffer.from(asset.data, "base64"));
    }
  }
  const a = await login();
  await verify(a);
  await client()("register", "POST", { name: "oak", password: randomUUID() });
  await a(team + "/grants/" + p.id, "POST", {
    name: "oak",
    role: "viewer",
    version: 2,
  });
  const release = team + "/release/" + p.id;
  const preview = {
    version: 3,
    title: "A field report",
    include: [0],
    action: "preview",
  };
  const { fingerprint } = await a(release, "POST", preview);
  const { slug } = await a(release, "POST", {
    ...preview,
    action: "release",
    confirmed: true,
    fingerprint,
  });
  const route = origin + "/preview/report/" + slug;
  const log = team + "/activity/" + p.id;
  const history = await a(log);
  assert.equal(history.guests[0].role, "viewer");
  assert.match(history.history[0].summary, /Released/);
  const start = performance.now();
  const copy = snapshot();
  const saved = performance.now();
  assert.equal((await fetch(route)).status, 200);
  const fresh = join(root, "restored");
  mkdirSync(fresh);
  const recover = performance.now();
  copyFileSync(db(copy), db(fresh));
  restart(fresh);
  await a(team, "GET", undefined, 401);
  const recovered = await login();
  await verify(recovered);
  assert.deepEqual(await recovered(log), history);
  assert.equal((await fetch(route)).status, 404);
  assert.ok(
    !(await (await fetch(origin + "/sitemap.xml")).text()).includes(slug),
  );
  t.diagnostic(
    "Schema " +
      before +
      " → 3. Snapshot " +
      Math.round(saved - start) +
      " ms. Restore through login and verification " +
      Math.round(performance.now() - recover) +
      " ms. " +
      assets.length +
      " PDFs.",
  );
  restart(baseline, prior);
  await verify(await login());
});
