import { verifyTables } from "../src/analysis.ts";
import { createHash } from "node:crypto";
import { bundle, origin } from "../src/domain.ts";
import { z } from "zod";
export const MiB = 1024 * 1024;
export class Problem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export function check(
  condition,
  status = 422,
  message = "Check the project data, files and limits.",
) {
  if (!condition) throw new Problem(status, message);
}
export const digest = (bytes) =>
  createHash("sha256").update(bytes).digest("hex");
const sha = z.string().regex(/^[0-9a-f]{64}$/);
export const version = z.number().int().positive();
export const changeSet = z
  .object({
    version,
    projects: z.array(bundle.shape.project).min(1).max(100),
    assets: z
      .array(
        z.object({ digest: sha, data: z.string().max(35_000_000) }).strict(),
      )
      .max(500),
  })
  .strict();

function validImage(i) {
  const [prefix, body] = i.image.split(",");
  const raw = Buffer.from(body, "base64");
  check(
    i.kind === "image" &&
      raw.length > 0 &&
      raw.length <= 5 * MiB &&
      digest(raw) === i.digest &&
      raw.toString("base64") === body,
  );
  const type = prefix.slice(11, -7);
  const signature = raw.subarray(0, 12).toString("hex");
  check(
    type === "png"
      ? signature.startsWith("89504e470d0a1a0a")
      : type === "jpeg"
        ? signature.startsWith("ffd8ff")
        : type === "webp" &&
          signature.startsWith("52494646") &&
          signature.endsWith("57454250"),
  );
}

export function validate({ projects, assets }) {
  check(new Set(projects.map((p) => p.id)).size === projects.length);
  check(
    Buffer.byteLength(JSON.stringify(projects)) <= 24 * MiB,
    413,
    "Workspace text and images exceed 24 MiB.",
  );
  const required = new Set();
  const budget = { left: 4000000 };
  for (const p of projects) {
    try {
      const projectBudget = { left: Math.min(1000000, budget.left) };
      const start = projectBudget.left;
      verifyTables(p.items, projectBudget);
      budget.left -= start - projectBudget.left;
    } catch {
      throw new Problem(
        422,
        "Check dataset revisions, calculation limits and chart values.",
      );
    }
    const ids = new Map(p.items.map((i) => [i.id, i]));
    const editions = new Set();
    for (const i of p.items) {
      check(
        !i.pdf &&
          (!i.family || i.edition) &&
          (!i.anchor || i.kind === "passage"),
      );
      if (i.anchor)
        check(
          origin(i, p) && i.anchor.quote.length <= 10000,
          422,
          "Repair unresolved highlights before saving.",
        );
      if (i.book?.run) {
        const d = ids.get(i.book.source)?.sheet;
        const r = i.book.run;
        check(
          d &&
            r.input === digest(JSON.stringify(d)) &&
            r.code === digest(JSON.stringify([i.book.seed, i.book.cells])),
          422,
          "Notebook code or input changed.",
        );
      }
      if (i.image) validImage(i);
      if (i.pages)
        check(i.pages.join("").length <= 2500000 && i.kind === "reference");
      if (i.edition) {
        const parent = ids.get(i.family || i.id);
        const key = (i.family || i.id) + ":" + i.edition;
        check(
          i.kind === "reference" &&
            parent?.kind === "reference" &&
            !parent.family &&
            !editions.has(key),
        );
        check(i.family ? i.edition > 1 : i.edition === 1);
        check(
          i.file?.toLowerCase().endsWith(".pdf") &&
            sha.safeParse(i.digest).success &&
            i.pages?.some((s) => s.trim()),
        );
        editions.add(key);
        required.add(i.digest);
      }
    }
  }
  const uploads = new Map();
  for (const a of assets) {
    check(required.has(a.digest) && !uploads.has(a.digest));
    const bytes = Buffer.from(a.data, "base64");
    check(
      bytes.length <= 25 * MiB &&
        bytes.toString("base64") === a.data &&
        bytes.subarray(0, 5).toString() === "%PDF-" &&
        bytes.subarray(-2048).includes("%%EOF") &&
        digest(bytes) === a.digest,
      422,
      "Check PDF size, format and digest.",
    );
    uploads.set(a.digest, bytes);
  }
  return uploads;
}

export function locked(i) {
  if (i.site) return JSON.stringify([i.kind, i.site, i.study, i.title, i.body]);
  if (i.book) return JSON.stringify([i.kind, i.book, i.title]);
  if (i.sheet || i.figure)
    return JSON.stringify([i.kind, i.sheet, i.figure, i.title]);
  if (i.kind === "reference")
    return JSON.stringify([
      i.kind,
      i.digest,
      i.file,
      i.edition,
      i.family,
      i.pages || i.body,
    ]);
  if (i.kind === "passage") return JSON.stringify([i.kind, i.anchor]);
  return i.kind;
}
