import { randomUUID } from "node:crypto";
import { z } from "zod";
import { check, digest, version } from "./validation.mjs";
import { origin as source, citePattern } from "../src/domain.ts";
import { siteCitation } from "../src/atlasModel.ts";
import { renderReport, renderHome, example, asMarkdown } from "./pages.mjs";

export const publicationSchema = `
CREATE TABLE publications(
 space TEXT NOT NULL,project TEXT NOT NULL, slug TEXT NOT NULL UNIQUE,
 snapshot TEXT NOT NULL, PRIMARY KEY(space,project),
 FOREIGN KEY(space,project) REFERENCES projects(space,id) ON DELETE CASCADE
) STRICT;
CREATE TRIGGER remove_publication AFTER UPDATE ON projects
 WHEN NEW.removed IS NOT NULL OR json_extract(NEW.payload,'$.archived')=1
 BEGIN DELETE FROM publications WHERE space=NEW.space AND project=NEW.id; END;
PRAGMA user_version=3;`;

const clean = (text) =>
  !/(?:[<>@]|\[\[|\]\(|https?:|www\.|\b[0-9a-f]{8}-[\w-]{27}\b|\b\d[\d(). -]{8,}\d\b|[\x00-\x08\x0b-\x1f])/i.test(
    text.replace(/\b20\d\d-\d\d-\d\d\b/g, "date"),
  );
const selection = z
  .object({
    version,
    title: z.string().trim().min(5).max(110).refine(clean),
    include: z.array(z.int().min(0).max(199)).min(1).max(25),
  })
  .strict();
const operation = z.discriminatedUnion("action", [
  selection.extend({ action: z.literal("preview") }),
  selection.extend({
    action: z.literal("release"),
    fingerprint: z.string().length(64),
    confirmed: z.literal(true),
  }),
  z.object({ action: z.literal("withdraw"), slug: z.string().uuid() }).strict(),
]);

// Build the release from a server-side allowlist. Never serialize the project,
// private bibliography, raw markup, account, file names, IDs or comments.
function candidates(p) {
  const parts = p.brief
    .trim()
    .split(/\n\s*\n/)
    .map((x) => x.trim())
    .filter(Boolean);
  const items = new Map(p.items.map((i) => [i.id, i]));
  const choices = parts.slice(0, 200).map((part, index) => {
    const refs = [];
    let reason = "";
    if (part.length > 2400)
      return {
        index,
        text: part.slice(0, 140) + "…",
        reason: "Split this paragraph into shorter sections.",
        refs,
      };
    const text = part
      .replace(citePattern, (_, id, row) => {
        const item = items.get(id),
          original = item && source(item, p);
        if (!row && item?.site) {
          refs.push({
            label: siteCitation(item.site, item.study),
            kind: "Atlas",
          });
        } else if (
          !row &&
          item?.anchor &&
          original &&
          /^(CC0|CC0 1\.0|Public domain)$/i.test(
            original.rights?.trim() || "",
          ) &&
          clean(item.anchor.quote) &&
          item.anchor.quote.length <= 500 &&
          original.citationTitle &&
          clean(original.citationTitle)
        ) {
          refs.push({
            kind: "Excerpt",
            label:
              original.citationTitle +
              " · p. " +
              item.anchor.page +
              " · edition " +
              item.anchor.revision +
              " · characters " +
              (item.anchor.start + 1) +
              "–" +
              (item.anchor.start + item.anchor.quote.length) +
              " · " +
              original.rights.trim(),
            quote: item.anchor.quote,
          });
        } else {
          reason = item?.figure
            ? "Charts and their data stay private. Use an Atlas observation or original prose."
            : "Unverified citation. Excerpts require a public citation title and CC0 or Public domain rights.";
          return "[private]";
        }
        return "[source " + refs.length + "]";
      })
      .replace(/^#{1,6}\s+/, "");
    if (!clean(text) || /!\[|\[source \d+\]/.test(part))
      reason =
        "Remove links, embedded material, identifiers or private contact details.";
    if (refs.length > 10) reason = "Use ten or fewer sources per paragraph.";
    return { index, text, refs: reason ? [] : refs, reason };
  });
  return {
    choices,
    remaining: Math.max(0, parts.length - choices.length),
    excluded: p.items.filter(
      (i) =>
        i.image ||
        i.edition ||
        i.illustration ||
        i.figure ||
        i.sheet ||
        i.book ||
        i.chart ||
        i.kind === "image",
    ).length,
  };
}

export function publications({ sql, transaction }, repo, shared, origin) {
  const current = sql(
    "SELECT slug FROM publications WHERE space=? AND project=?",
  );
  function review(space, project, version) {
    return {
      version,
      ...candidates(repo.one(space, project)),
      slug: current.get(space, project)?.slug,
    };
  }
  function apply(space, project, user, input) {
    const parsed = operation.safeParse(input);
    check(
      parsed.success,
      422,
      "Use a short public title without links or contact details. Choose 1–25 paragraphs and confirm rights.",
    );
    const op = parsed.data;
    return transaction(() => {
      if (op.action === "withdraw") {
        check(
          sql(
            "DELETE FROM publications WHERE space=? AND project=? AND slug=?",
          ).run(space, project, op.slug).changes,
          409,
          "This preview has changed. Reload its status.",
        );
        shared.log(space, project, user.name, "Withdrew local reader page");
        return { withdrawn: true };
      }
      const p = repo.one(space, project);
      check(!p.archived, 409, "Restore this project before previewing.");
      check(
        sql("SELECT version FROM spaces WHERE id=?").get(space).version ===
          op.version,
        409,
        "Your project changed. Reload the review and check the new text.",
      );
      check(
        !current.get(space, project),
        409,
        "Withdraw the existing page before making a new one.",
      );
      const { choices } = candidates(p);
      const paragraphs = choices.filter((c) => op.include.includes(c.index));
      check(
        paragraphs.length === op.include.length &&
          paragraphs.every((x) => !x.reason),
        422,
        "Choose only cleared paragraphs.",
      );
      const snapshot = {
        title: op.title,
        paragraphs: paragraphs.map(({ text, refs }) => ({ text, refs })),
      };
      const data = JSON.stringify(snapshot);
      check(
        Buffer.byteLength(data) <= 64000,
        422,
        "Shorten this release to 64 kB.",
      );
      const fingerprint = digest(data);
      if (op.action === "preview")
        return { html: renderReport(origin, snapshot, "review"), fingerprint };
      check(
        fingerprint === op.fingerprint,
        409,
        "The preview has changed. Review the text again.",
      );
      const slug = randomUUID();
      sql("INSERT INTO publications VALUES(?,?,?,?)").run(
        space,
        project,
        slug,
        data,
      );
      shared.log(
        space,
        project,
        user.name,
        "Released a reviewed local reader page",
      );
      return { slug };
    });
  }
  function reader(req, res) {
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    );
    res.setHeader("Referrer-Policy", "no-referrer");
    const send = (body, type = "text/html", status = 200) => {
      res.writeHead(status, { "Content-Type": type + "; charset=utf-8" });
      res.end(req.method === "HEAD" ? undefined : body);
    };
    const missing = () => send("Page unavailable.", "text/plain", 404);
    if (
      req.headers.host !== new URL(origin).host ||
      !["GET", "HEAD"].includes(req.method)
    )
      return missing();
    const path = req.url.split("?")[0];
    if (path === "/sitemap.xml") {
      const urls = [
        "/preview/",
        "/preview/bay-area-heat",
        ...sql("SELECT slug FROM publications ORDER BY slug")
          .all()
          .map((x) => "/preview/report/" + x.slug),
      ];
      return send(
        '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
          urls.map((p) => "<url><loc>" + origin + p + "</loc></url>").join("") +
          "</urlset>",
        "application/xml",
      );
    }
    if (path === "/preview/" || path === "/preview")
      return send(renderHome(origin));
    const match =
      /^\/preview\/(bay-area-heat|report\/([a-f0-9-]{36}))(\.md)?$/.exec(path);
    if (!match) return missing();
    const row = match[2]
      ? sql("SELECT snapshot FROM publications WHERE slug=?").get(match[2])
      : null;
    if (match[2] && !row) return missing();
    const item = row ? JSON.parse(row.snapshot) : example;
    if (match[3]) {
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="noesis-brief.md"',
      );
      return send(asMarkdown(item), "text/markdown");
    }
    return send(renderReport(origin, item, match[1]));
  }
  return { review, apply, reader };
}
