export { mongoCatalog, catalogueCache } from "./catalog.mjs";
import { publications } from "./publications.mjs";
import { sharing } from "./sharing.mjs";
import { randomUUID, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import { openStore } from "./db.mjs";
import { repository } from "./projects.mjs";
import {
  changeSet,
  check,
  digest,
  MiB,
  Problem,
  version,
} from "./validation.mjs";
import { matches } from "../src/domain.ts";

const derive = promisify(scrypt);
const hash = (password, salt) =>
  derive(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 256 * MiB });
const login = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9_-]{2,31}$/);
const credentials = z
  .object({ name: login, password: z.string().min(15).max(256) })
  .strict();
const nameSchema = z
  .object({ name: z.string().trim().min(1).max(64) })
  .strict();
const memberSchema = z
  .object({
    name: login,
    role: z.enum(["viewer", "editor", "remove"]),
    version,
  })
  .strict();
const lifecycleSchema = z
  .object({ version, action: z.enum(["trash", "restore", "purge"]) })
  .strict();
const methods = new Set(["POST", "GET", "PUT"]);
const limited = "Too many attempts. Wait a minute and try again.";
const unavailable = "Workspace unavailable.";
const denied = "Your current role does not allow this change.";
const signIn = "Sign in again to continue.";
const token = () => randomBytes(32).toString("hex");
const sessionLength = 28800;

async function body(req, max) {
  check(
    req.headers["content-type"]?.split(";")[0] === "application/json",
    415,
    "Use JSON.",
  );
  const length = Number(req.headers["content-length"]);
  check(
    Number.isSafeInteger(length) && length > 0 && length <= max,
    413,
    "Request size exceeds the limit.",
  );
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    check(size <= max, 413, "Request size exceeds the limit.");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new Problem(400, "Invalid JSON.");
  }
}
function send(res, value) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(value));
}
function safe(schema, input) {
  const data = schema.safeParse(input);
  check(data.success, 422, "Check the submitted values and try again.");
  return data.data;
}

export function createApi({ directory, origin, now = Date.now }) {
  const store = openStore(directory),
    { sql, transaction } = store,
    shared = sharing(store),
    repo = repository(store, shared),
    pages = publications(store, repo, shared, origin);
  const cookieName = "noesis_" + new URL(origin).port;
  const cookie = (res, secret = "", ttl = 0) =>
    res.setHeader(
      "Set-Cookie",
      cookieName +
        "=" +
        secret +
        "; Path=/api; Max-Age=" +
        ttl +
        "; HttpOnly; SameSite=Strict",
    );
  const attempts = [];
  let ongoing = 0,
    uploading = 0;
  function session(req) {
    const key = req.headers.cookie
      ?.split(/;\s*/)
      .find((c) => c.startsWith(cookieName + "="))
      ?.slice(cookieName.length + 1);
    if (!key) return;
    return sql(
      "SELECT s.key,s.binding,s.expires,a.id,a.name FROM sessions s JOIN accounts a ON s.account=a.id WHERE s.key=? AND s.expires>?",
    ).get(digest(key), now());
  }
  function authorize(req) {
    const user = session(req);
    check(
      user && user.binding === req.headers["x-noesis-session"],
      401,
      signIn,
    );
    return user;
  }
  function directoryFor(user) {
    const spaces = sql(
      "SELECT s.id,s.name,a.name AS owner,coalesce(m.role,'owner') AS role FROM spaces s JOIN accounts a ON a.id=s.owner LEFT JOIN members m ON m.space=s.id AND m.account=? WHERE s.owner=? OR m.account IS NOT NULL ORDER BY s.rowid",
    ).all(user.id, user.id);
    return {
      name: user.name,
      binding: user.binding,
      spaces: [...spaces, ...shared.entries(user.id)],
    };
  }
  function access(user, id) {
    const space =
      shared.lookup(user, id) ??
      sql(
        "SELECT s.id,s.version,s.name,coalesce(m.role,'owner') AS role FROM spaces s LEFT JOIN members m ON m.space=s.id AND m.account=? WHERE s.id=? AND (s.owner=? OR m.account IS NOT NULL)",
      ).get(user.id, id, user.id);
    check(space, 404, unavailable);
    return space;
  }
  async function account(req, res, action) {
    const data = safe(credentials, await body(req, 4096));
    while (attempts.length && attempts[0] <= now() - 60000) attempts.shift();
    check(ongoing < 2 && attempts.length < 20, 429, limited);
    ongoing++;
    attempts.push(now());
    try {
      const row = sql("SELECT * FROM accounts WHERE name=?").get(data.name);
      const salt = row?.salt || randomBytes(16),
        secret = await hash(data.password, salt);
      if (action === "login") {
        check(
          row && timingSafeEqual(secret, row.secret),
          401,
          "Check the username and password.",
        );
      }
      const key = token();
      const result = transaction(() => {
        let id = row?.id;
        if (action === "register") {
          check(
            !sql("SELECT 1 FROM accounts WHERE name=?").get(data.name),
            409,
            "Choose a different username.",
          );
          id = randomUUID();
          sql("INSERT INTO accounts VALUES(?,?,?,?)").run(
            id,
            data.name,
            salt,
            secret,
          );
          sql("INSERT INTO spaces(id,name,owner) VALUES(?,?,?)").run(
            randomUUID(),
            "My workspace",
            id,
          );
        } else
          check(sql("SELECT 1 FROM accounts WHERE id=?").get(id), 401, signIn);
        const old = session(req);
        if (old) sql("DELETE FROM sessions WHERE key=?").run(old.key);
        sql("DELETE FROM sessions WHERE expires<=?").run(now());
        const binding = token();
        sql("INSERT INTO sessions VALUES(?,?,?,?)").run(
          digest(key),
          binding,
          id,
          now() + sessionLength * 1000,
        );
        return directoryFor({ id, name: data.name, binding });
      });
      cookie(res, key, sessionLength);
      return send(res, result);
    } finally {
      ongoing--;
    }
  }
  async function handle(req, res) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Noesis-Records", "1");
    res.setHeader("X-Noesis-Tables", "1");
    res.setHeader("X-Noesis-Notebooks", "1");
    res.setHeader("X-Noesis-Atlas", "1");
    res.setHeader("X-Noesis-Shadows", "1");
    res.setHeader("X-Noesis-Sharing", "1");
    res.setHeader("X-Noesis-Pages", "1");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; frame-ancestors 'none'; sandbox",
    );
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    try {
      const path = req.url,
        method = req.method;
      check(
        methods.has(method) && req.headers.host === new URL(origin).host,
        403,
        "Invalid request.",
      );
      check(
        req.headers["x-noesis"] === "1" &&
          (!req.headers.origin || req.headers.origin === origin) &&
          (method === "GET" || req.headers.origin === origin),
        403,
        "Use the NOESIS app on this machine.",
      );
      if (method === "POST" && ["/api/login", "/api/register"].includes(path))
        return await account(req, res, path.slice(5));
      if (path === "/api/session" && method === "GET") {
        const current = session(req);
        return send(res, current ? directoryFor(current) : null);
      }
      const user = authorize(req);
      if (
        method === "POST" &&
        ["/api/logout", "/api/logout-all"].includes(path)
      ) {
        if (path.endsWith("-all"))
          sql("DELETE FROM sessions WHERE account=?").run(user.id);
        else sql("DELETE FROM sessions WHERE key=?").run(user.key);
        cookie(res);
        return send(res, { signedOut: true });
      }
      if (method === "POST" && path === "/api/spaces") {
        const { name } = safe(nameSchema, await body(req, 4096));
        authorize(req);
        const id = randomUUID();
        check(
          sql("SELECT count(*) n FROM spaces WHERE owner=?").get(user.id).n <
            30,
          422,
          "Limit of 30 owned workspaces.",
        );
        sql("INSERT INTO spaces(id,name,owner) VALUES(?,?,?)").run(
          id,
          name,
          user.id,
        );
        return send(res, { id });
      }
      const match =
        /^\/api\/spaces\/([a-f0-9-]{36})(?:\/(overview|status|members|projects|assets|search|activity|grants|release)(?:\/([\w-]{1,80}))?)?$/.exec(
          path,
        );
      check(match, 404, unavailable);
      const [, id, route, key] = match;
      const space = access(user, id),
        owner = space.role === "owner";
      const root = space.parent ?? id;
      const scope = space.project ? space : undefined;
      const visible = () =>
        scope ? [repo.one(root, scope.project)] : repo.snapshot(root);
      if (scope && key && route !== "assets")
        check(key === space.project, 404, unavailable);
      if (route === "release" && key) {
        check(owner, 403, denied);
        if (method === "GET")
          return send(res, pages.review(id, key, space.version));
        if (method === "POST") {
          const op = await body(req, 4096);
          check(access(authorize(req), id).role === "owner", 403, denied);
          return send(res, pages.apply(id, key, user, op));
        }
      }
      if (method === "GET") {
        if (!route)
          return send(res, {
            version: space.version,
            projects: visible(),
          });
        if (route === "activity" && key) {
          repo.one(root, key);
          return send(res, {
            ...shared.activity(root, key, owner),
            version: space.version,
          });
        }
        if (route === "overview" && !key && scope)
          return send(res, {
            id,
            version: space.version,
            name: space.name,
            role: space.role,
            bytes: 0,
            members: [],
            projects: [
              {
                id: space.project,
                title: space.name,
                removed: null,
                archived: false,
              },
            ],
          });
        if (route === "overview" && !key)
          return send(res, { ...space, ...repo.overview(id, owner) });
        if (route === "status" && !key)
          return send(res, {
            id,
            version: space.version,
            name: space.name,
            role: space.role,
          });
        if (route === "projects" && key) return send(res, repo.one(root, key));
        if (route === "assets" && key) {
          const bytes = repo.asset(root, key, space.project);
          res.setHeader("Content-Type", "application/octet-stream");
          res.setHeader(
            "Content-Disposition",
            'attachment; filename="document.pdf"',
          );
          return res.end(bytes);
        }
      } else if (method === "POST" && route === "search" && !key) {
        const { q } = safe(
          z.object({ q: z.string().trim().min(1).max(240) }),
          await body(req, 4096),
        );
        access(authorize(req), id);
        const results = [];
        for (const p of visible()) {
          if (p.archived) continue;
          for (const i of p.items)
            if (matches(i, q)) {
              results.push({ project: p.id, id: i.id, title: i.title });
              if (results.length === 50) return send(res, results);
            }
        }
        return send(res, results);
      } else if (method === "PUT" && !route) {
        check(space.role !== "viewer", 403, denied);
        check(uploading < 2, 429, "Storage is busy. Retry shortly.");
        uploading++;
        try {
          const raw = await body(req, 128 * MiB);
          check(access(authorize(req), id).role !== "viewer", 403, denied);
          return send(
            res,
            repo.put(root, safe(changeSet, raw), user.name, scope),
          );
        } finally {
          uploading--;
        }
      } else if (method === "POST" && route === "grants" && key) {
        check(owner, 403, denied);
        const op = safe(
          memberSchema.extend({ change: z.boolean().optional() }),
          await body(req, 4096),
        );
        check(access(authorize(req), id).role === "owner", 403, denied);
        return send(res, shared.grant(id, key, op, user));
      } else if (method === "POST" && route === "members" && !key) {
        check(owner, 403, denied);
        const op = safe(memberSchema, await body(req, 4096));
        check(access(authorize(req), id).role === "owner", 403, denied);
        const target = sql("SELECT id FROM accounts WHERE name=?").get(op.name);
        check(
          target && target.id !== user.id,
          422,
          "Enter another existing account on this machine.",
        );
        return send(
          res,
          transaction(() => {
            check(
              sql(
                "UPDATE spaces SET version=version+1 WHERE id=? AND version=?",
              ).run(id, op.version).changes,
              409,
              "Workspace changed. Refresh before changing access.",
            );
            check(
              shared.canJoin(id, target.id),
              422,
              "Remove this person’s project grants before granting workspace access.",
            );
            if (op.role === "remove") {
              check(
                sql("DELETE FROM members WHERE space=? AND account=?").run(
                  id,
                  target.id,
                ).changes,
                422,
                "Member unavailable.",
              );
            } else
              sql(
                "INSERT INTO members VALUES(?,?,?) ON CONFLICT(space,account) DO UPDATE SET role=excluded.role",
              ).run(id, target.id, op.role);
            return { ok: true };
          }),
        );
      } else if (method === "POST" && route === "projects" && key) {
        check(owner, 403, denied);
        const op = safe(lifecycleSchema, await body(req, 4096));
        check(access(authorize(req), id).role === "owner", 403, denied);
        return send(
          res,
          repo.lifecycle(id, key, op.action, op.version, user.name),
        );
      }
      throw new Problem(404, unavailable);
    } catch (e) {
      const known = e instanceof Problem;
      res.statusCode = known ? e.status : 500;
      if (res.statusCode === 429) res.setHeader("Retry-After", "60");
      send(res, {
        message: known
          ? e.message
          : "Storage failed. Retry or export a private copy.",
      });
    }
  }
  return { handle, reader: pages.reader, close: () => store.db.close() };
}
