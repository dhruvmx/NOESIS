import { observation, siteTitle, siteClaim } from "../src/atlasModel.ts";
import { initialScenario } from "../src/shadowModel.ts";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID, createHash } from "node:crypto";
import { createApi } from "../server/api.mjs";
import { item, project, connect } from "../src/domain.ts";

test("isolated accounts, immutable files, transactions, recovery, expiry and persisted restart", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "noesis-test-"));
  let api,
    clock = Date.now();
  const server = createServer((req, res) => api.handle(req, res));
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const origin = "http://127.0.0.1:" + server.address().port;
  function restart(folder = directory) {
    api?.close();
    api = createApi({ directory: folder, origin, now: () => clock });
  }
  restart();
  t.after(() => {
    server.close();
    api.close();
    rmSync(directory, { recursive: true, force: true });
  });
  function client() {
    let cookie = "",
      binding = "";
    return async (
      path,
      method = "GET",
      data,
      expected = 200,
      overrides = {},
    ) => {
      const r = await fetch(origin + "/api/" + path, {
        method,
        headers: {
          "x-noesis": "1",
          "content-type": "application/json",
          "x-noesis-session": binding,
          cookie,
          origin,
          ...overrides,
        },
        body: data === undefined ? undefined : JSON.stringify(data),
      });
      const value =
        r.headers.get("content-type") === "application/octet-stream"
          ? Buffer.from(await r.arrayBuffer())
          : await r.json();
      assert.equal(
        r.status,
        expected,
        method + " " + path + " " + (value?.message || r.status),
      );
      assert.equal(r.headers.get("cache-control"), "no-store");
      if (r.headers.has("set-cookie")) {
        const field = r.headers.get("set-cookie");
        assert.match(field, /HttpOnly; SameSite=Strict/);
        cookie = field.split(";")[0];
        binding = value.binding || "";
      }
      return value;
    };
  }
  const a = client(),
    b = client(),
    reader = client(),
    guest = client();
  const account = { name: "orchard", password: randomUUID() };
  const {
    spaces: [{ id }],
  } = await a("register", "POST", account);
  const own = "spaces/" + id;
  const other =
    "spaces/" +
    (await b("register", "POST", { name: "valley", password: randomUUID() }))
      .spaces[0].id;
  await reader("register", "POST", { name: "garden", password: randomUUID() });
  await guest(own, "GET", undefined, 401);
  await guest("login", "POST", { ...account, password: randomUUID() }, 401);
  await a(own + "/overview", "GET", undefined, 403, { "x-noesis": "" });
  await a("spaces", "POST", { name: "unexpected" }, 403, {
    origin: "https://example.org",
  });
  await a(own, "GET", undefined, 401, { "x-noesis-session": "old" });
  const { project: p, assets } = JSON.parse(
    readFileSync("src/field-study.json"),
  );
  for (const a of assets) delete a.id;
  const key = p.items.find((i) => i.edition === 1).digest;
  const file = "/assets/" + key;
  const copy = { projects: [p], assets, version: 1 };
  await a(own, "PUT", copy);
  assert.deepEqual(
    await a(own + file),
    Buffer.from(assets.find((x) => x.digest === key).data, "base64"),
  );
  await t.test(
    "reject direct file links, weak registration, unsupported data and excessive batches",
    async () => {
      await guest(own + file, "GET", undefined, 401);
      await a(own + file, "GET", undefined, 403, { "x-noesis": "" });
      await guest("register", "POST", { name: "guest", password: "x" }, 422);
      await a("spaces", "POST", { name: "test" }, 415, {
        "content-type": "text/plain",
      });
      await a("spaces", "POST", { name: "a".repeat(4096) }, 413);
      await a(
        own,
        "PUT",
        {
          version: 2,
          projects: Array.from({ length: 101 }, () =>
            project("Limit", "Too many?"),
          ),
          assets: [],
        },
        422,
      );
      const malformed = structuredClone(p);
      malformed.items.push(
        item("image", "Incorrect bytes", "", {
          image: "data:image/png;base64,eA==",
          digest: createHash("sha256").update("x").digest("hex"),
        }),
      );
      await a(
        own,
        "PUT",
        { version: 2, projects: [malformed], assets: [] },
        422,
      );
      assert.equal((await a(own)).version, 2);
    },
  );
  const privateProject = project("Private", "Where?");
  await b(other, "PUT", { version: 1, projects: [privateProject], assets: [] });
  await t.test(
    "unrelated workspace IDs, direct file requests and scoped search",
    async () => {
      for (const path of [
        "",
        "/overview",
        file,
        "/projects/" + p.id,
        "/status",
      ])
        await b(own + path, "GET", undefined, 404);
      await b(own, "PUT", copy, 404);
      await a(other, "GET", undefined, 404);
      await b(other + file, "GET", undefined, 404);
      await b(other + "/projects/" + p.id, "GET", undefined, 404);
      await b(own + "/search", "POST", { q: "shade" }, 404);
      assert.deepEqual(await b(other + "/search", "POST", { q: "shade" }), []);
      assert.ok((await a(own + "/search", "POST", { q: "shade" })).length > 0);
      await b(other, "PUT", { ...copy, version: 2, assets: [] }, 422);
    },
  );
  await t.test(
    "Accounts keep observations and model inputs immutable across reloads",
    async () => {
      const site = observation("06001", 42, "F");
      const record = (site, study) =>
        item("data", siteTitle(site, study), siteClaim(site, study), {
          site,
          study,
        });
      privateProject.items.push(record(site), record(site, initialScenario));
      await b(other, "PUT", {
        version: 2,
        projects: [privateProject],
        assets: [],
      });
      for (const [n, changed] of [
        [1, record(observation("06075", 42, "F"))],
        [2, record(site, { ...initialScenario, height: 25 })],
      ]) {
        const altered = structuredClone(privateProject);
        altered.items[n] = { ...changed, id: altered.items[n].id };
        await b(
          other,
          "PUT",
          { version: 3, projects: [altered], assets: [] },
          422,
        );
      }
      const restored = await b(other + "/projects/" + privateProject.id);
      assert.match(JSON.stringify(restored), /noesis-shade-1/);
      assert.match(JSON.stringify(restored), /44.4%/);
      assert.equal((await b(other)).version, 3);
    },
  );
  await t.test(
    "a failed second project rolls back changes, file writes and revision",
    async () => {
      const different = Buffer.concat([
        Buffer.from(assets.find((x) => x.digest === key).data, "base64"),
        Buffer.from("\n"),
      ]);
      const hash = createHash("sha256").update(different).digest("hex");
      const candidate = structuredClone(p);
      candidate.id = randomUUID();
      candidate.items.find((i) => i.digest === key).digest = hash;
      const invalid = structuredClone(p);
      invalid.id = randomUUID();
      invalid.items.find((i) => i.digest === key).digest = "0".repeat(64);
      await a(
        own,
        "PUT",
        {
          version: 2,
          projects: [{ ...p, title: "Do not commit" }, candidate, invalid],
          assets: [{ digest: hash, data: different.toString("base64") }],
        },
        422,
      );
      await a(own + "/assets/" + hash, "GET", undefined, 404);
      await a(
        own,
        "PUT",
        { version: 2, projects: [candidate], assets: [] },
        422,
      );
      await a(
        own,
        "PUT",
        { ...copy, version: 2, assets: [{ ...assets[0], data: "eA==" }] },
        422,
      );
      await a(
        own,
        "PUT",
        {
          ...copy,
          version: 2,
          projects: [{ ...p, links: [connect("unknown", p.items[0].id)] }],
        },
        422,
      );
      await a(
        own,
        "PUT",
        {
          ...copy,
          version: 2,
          projects: [
            {
              ...p,
              items: [
                ...p.items,
                item("reference", "Bad", "", { url: "javascript:bad" }),
              ],
            },
          ],
        },
        422,
      );
      const changed = structuredClone(p);
      changed.items.find((i) => i.digest === key).pages[0] += " altered";
      await a(own, "PUT", { ...copy, version: 2, projects: [changed] }, 422);
      await a(own, "PUT", copy, 409);
      restart();
      const read = await a(own);
      assert.equal(read.version, 2);
      assert.equal(read.projects.length, 1);
      assert.equal(read.projects[0].title, p.title);
      assert.deepEqual(read.projects[0].links, p.links);
      await a(own + file);
    },
  );
  await t.test(
    "database snapshot restores bytes without sessions and leaves live storage untouched",
    async () => {
      const folder = execFileSync(process.execPath, ["server/snapshot.mjs"], {
        encoding: "utf8",
        env: { ...process.env, NOESIS_DATA: directory },
      }).trim();
      const restored = client();
      restart(folder);
      await a(own, "GET", undefined, 401);
      await restored("login", "POST", account);
      assert.deepEqual(
        await restored(own + file),
        Buffer.from(assets.find((x) => x.digest === key).data, "base64"),
      );
      assert.deepEqual((await restored(own)).projects[0].links, p.links);
      await restored(own + "/projects/" + p.id, "POST", {
        action: "trash",
        version: 2,
      });
      restart();
      assert.equal((await a(own)).version, 2);
      await a(own + file);
      await restored(own, "GET", undefined, 401);
    },
  );
  const members = own + "/members";
  await a(members, "POST", { name: "garden", role: "viewer", version: 2 });
  await a(members, "POST", { name: "valley", role: "editor", version: 3 });
  await t.test("permission matrix, stale revision and revocation", async () => {
    await reader(own);
    await reader(own + file);
    await reader(own, "PUT", { ...copy, version: 4 }, 403);
    await reader(
      members,
      "POST",
      { name: "garden", role: "editor", version: 4 },
      403,
    );
    await b(
      members,
      "POST",
      { name: "garden", role: "editor", version: 4 },
      403,
    );
    await b(
      own + "/projects/" + p.id,
      "POST",
      { action: "trash", version: 4 },
      403,
    );
    const change = {
      projects: [{ ...p, title: "Editor update" }],
      assets: [],
      version: 4,
    };
    await b(own, "PUT", change);
    await a(own, "PUT", change, 409);
    assert.equal((await reader(own)).projects[0].title, "Editor update");
    await a(members, "POST", { name: "valley", role: "remove", version: 5 });
    await b(own + file, "GET", undefined, 404);
    await b(own, "PUT", change, 404);
    await b(other);
  });
  await t.test(
    "trash is private, restore returns exact bytes, purge removes files",
    async () => {
      const life = (action, version) =>
        a(own + "/projects/" + p.id, "POST", { action, version });
      await life("trash", 6);
      await a(own + file, "GET", undefined, 404);
      assert.equal((await reader(own + "/overview")).projects.length, 0);
      await life("restore", 7);
      await reader(own + file);
      await life("trash", 8);
      await life("purge", 9);
      assert.equal((await a(own + "/overview")).bytes, 0);
      await a(own + file, "GET", undefined, 404);
    },
  );
  await t.test(
    "revoked sessions and expired credentials require authentication",
    async () => {
      const another = client();
      await another("login", "POST", account);
      await a("logout-all", "POST", {});
      await another(own, "GET", undefined, 401);
      await a(own, "GET", undefined, 401);
      await b(other);
      clock += 28800001;
      await b(other, "GET", undefined, 401);
    },
  );
});
