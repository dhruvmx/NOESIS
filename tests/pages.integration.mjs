import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { project, item } from "../src/domain.ts";
import { observation, siteTitle, siteClaim } from "../src/atlasModel.ts";
import { fixture } from "./accountFixture.mjs";

test("Release only selected text and cleared citations, withdraw both formats and the sitemap entry", async (t) => {
  const { client, origin } = await fixture(t);
  const owner = client(),
    guest = client();
  const team =
    "spaces/" +
    (
      await owner("register", "POST", {
        name: "privateowner",
        password: randomUUID(),
      })
    ).spaces[0].id;
  await guest("register", "POST", {
    name: "otheruser",
    password: randomUUID(),
  });
  const p = project("Hidden study", "Private question");
  const site = observation("06095", 42, "F");
  const obs = item("data", siteTitle(site), siteClaim(site), { site });
  const doc = item(
    "reference",
    "Secret internal title",
    "This is public. More private research.",
    {
      citationTitle: "Public report",
      rights: "CC0",
      comment: "Private comment",
    },
  );
  const quote = item("passage", "Hidden note", "", {
    anchor: {
      source: doc.id,
      page: 1,
      revision: 1,
      start: 0,
      quote: "This is public.",
    },
  });
  const chart = item("data", "Unlicensed chart", "", {
    chart: { labels: ["Income"], values: [9], unit: "$" },
  });
  p.items.push(obs, doc, quote, chart);
  p.brief = [
    "Secret draft",
    "Mean high [[cite:" + obs.id + "]]",
    "Read [[cite:" + quote.id + "]]",
    "No rights [[cite:" + chart.id + "]]",
    "Contact me@example.com",
    "[[cite:missing]]",
  ].join("\n\n");
  const put = (version, projects = [p]) =>
    owner(team, "PUT", { version, projects, assets: [] });
  await put(1);
  const path = team + "/release/" + p.id;
  await client()(path, "GET", undefined, 401);
  await owner(team + "/members", "POST", {
    version: 2,
    name: "otheruser",
    role: "editor",
  });
  await guest(path, "GET", undefined, 403);
  const review = await owner(path);
  assert.equal(review.version, 3);
  assert.equal(review.excluded, 1);
  assert.deepEqual(
    review.choices.map((c) => Boolean(c.reason)),
    [false, false, false, true, true, true],
  );
  const preview = {
    version: 3,
    include: [1, 2],
    title: "Summer high temperatures",
    action: "preview",
  };
  const post = (op, status = 200) => owner(path, "POST", op, status);
  await guest(path, "POST", preview, 403);
  for (const include of [[3], [4], [5], [6], [2, 2], []])
    await post({ ...preview, include }, 422);
  await post({ ...preview, title: "me@example.com" }, 422);
  const { html, fingerprint } = await post(preview);
  const release = {
    ...preview,
    action: "release",
    fingerprint,
    confirmed: true,
  };
  await post({ ...release, confirmed: false }, 422);
  await post({ ...release, version: 2 }, 409);
  await post({ ...release, include: [0] }, 409);
  const { slug } = await post(release);
  await post(release, 409);
  const report = "/preview/report/" + slug;
  async function read(route, status = 200) {
    const res = await fetch(origin + route);
    assert.equal(res.status, status);
    assert.match(res.headers.get("cache-control"), /no-store/);
    assert.match(res.headers.get("x-robots-tag"), /noindex/);
    assert.equal(res.headers.has("set-cookie"), false);
    return res.text();
  }
  assert.ok((await read("/sitemap.xml")).includes(report));
  const initial = await read(report);
  for (const body of [html, initial, await read(report + ".md")]) {
    assert.match(body, /Mean high/);
    assert.match(body, /Solano/);
    assert.match(body, /This is public/);
    assert.match(body, /Public report/);
    assert.doesNotMatch(
      body,
      /Secret|private|otheruser|Hidden (study|note)|Income|Unlicensed|example\.com|<script/i,
    );
    for (const id of [p.id, obs.id, doc.id, quote.id])
      assert.ok(!body.includes(id));
  }
  p.brief += "\n\nNew private draft";
  doc.rights = "Unknown";
  await put(3);
  assert.equal(await read(report), initial);
  await post({ action: "withdraw", slug: randomUUID() }, 409);
  await post({ action: "withdraw", slug });
  await read(report, 404);
  await read(report + ".md", 404);
  assert.ok(!(await read("/sitemap.xml")).includes(slug));
  await post({ ...preview, version: 4 }, 422);
  const newer = { ...preview, version: 4, include: [1] };
  const again = await post({
    ...newer,
    action: "release",
    fingerprint: (await post(newer)).fingerprint,
    confirmed: true,
  });
  assert.notEqual(again.slug, slug);
  await owner(team + "/projects/" + p.id, "POST", {
    action: "trash",
    version: 4,
  });
  await read("/preview/report/" + again.slug, 404);
  assert.ok(!(await read("/sitemap.xml")).includes(again.slug));
});

test("Anonymous discovery returns scriptless, canonical, self-contained HTML", async (t) => {
  const { origin } = await fixture(t);
  const sitemap = await (await fetch(origin + "/sitemap.xml")).text();
  const titles = new Set();
  for (const path of ["/preview/", "/preview/bay-area-heat"]) {
    const body = await (await fetch(origin + path)).text();
    assert.ok(body.includes('rel="canonical" href="' + origin + path + '"'));
    assert.ok(sitemap.includes("<loc>" + origin + path + "</loc>"));
    assert.match(body, /<meta name="description" content=".{30,}"/);
    assert.match(body, /property="og:image"/);
    assert.doesNotMatch(body, /<script|\/api\//);
    assert.equal(body.match(/<h1>/g).length, 1);
    titles.add(body.match(/<title>(.*?)<\/title>/)[1]);
  }
  assert.equal(titles.size, 2);
  assert.equal(sitemap.match(/<loc>/g).length, 2);
  assert.equal(
    (await fetch(origin + "/preview/report/" + randomUUID())).status,
    404,
  );
});

import { exportSite } from "../scripts/site.mjs";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
test("Static export allowlists the landing page and example with configured origins", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "noesis-site-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const dir = join(root, "export");
  await assert.rejects(
    exportSite(dir, "http://test.example", "https://app.example"),
  );
  await exportSite(dir, "https://site.example", "https://app.example");
  assert.deepEqual((await readdir(dir)).sort(), [
    "example",
    "index.html",
    "mark.svg",
    "promenade.jpg",
    "reader.woff2",
    "robots.txt",
    "sitemap.xml",
  ]);
  const body = await readFile(join(dir, "index.html"), "utf8");
  assert.equal(body.match(/href="\/" aria-label="NOESIS home"/g)?.length, 2);
  assert.ok(body.includes('href="https://app.example/?discover"'));
  assert.ok(body.includes('href="/example/#source-3"'));
  assert.ok(body.includes('rel="canonical" href="https://site.example/"'));
  assert.doesNotMatch(body, /127\.0\.0\.1|\/api\/|noindex|<script|\/preview\//);
});
