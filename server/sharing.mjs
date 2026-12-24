import { randomUUID } from "node:crypto";
import { check } from "./validation.mjs";

export const shareSchema = `
CREATE TABLE grants (
 id TEXT PRIMARY KEY, space TEXT NOT NULL, project TEXT NOT NULL,
 account TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE,
 role TEXT NOT NULL CHECK(role IN ('viewer','editor')), revision INTEGER NOT NULL DEFAULT 1,
 UNIQUE(space,project,account),
 FOREIGN KEY(space,project) REFERENCES projects(space,id) ON DELETE CASCADE
) STRICT;
CREATE INDEX by_guest ON grants(account);
CREATE TABLE events (
 seq INTEGER PRIMARY KEY, space TEXT NOT NULL, project TEXT NOT NULL,
 actor TEXT NOT NULL, summary TEXT NOT NULL, time INTEGER NOT NULL,
 FOREIGN KEY(space,project) REFERENCES projects(space,id) ON DELETE CASCADE
) STRICT;
CREATE INDEX by_project ON events(space,project,seq);
PRAGMA user_version=2;`;

// A guest receives a separate directory entry and revision counter. No real
// workspace identifiers or edits to sibling projects enter the guest feed.
export function sharing({ sql, transaction }) {
  const visible = `SELECT g.id, g.role,g.project,g.space AS parent,g.revision AS version,
 json_extract(p.payload,'$.title') AS name, a.name AS owner FROM grants g
 JOIN projects p ON g.space=p.space AND g.project=p.id
 JOIN spaces s ON s.id=g.space JOIN accounts a ON s.owner=a.id
 WHERE g.account=? AND p.removed IS NULL AND json_extract(p.payload,'$.archived')=0`;
  function log(space, project, actor, summary) {
    sql(
      "INSERT INTO events(space,project,actor,summary,time) VALUES(?,?,?,?,?)",
    ).run(space, project, actor, summary, Date.now());
    sql(
      "DELETE FROM events WHERE space=? AND project=? AND seq NOT IN (SELECT seq FROM events WHERE space=? AND project=? ORDER BY seq DESC LIMIT 100)",
    ).run(space, project, space, project);
  }
  function changed(space, p, prior, actor) {
    const changes = [];
    if (!prior) changes.push("Created project");
    else {
      for (const [field, text] of Object.entries({
        title: "Renamed project",
        brief: "Edited brief",
        boxes: "Changed canvas",
        items: "Updated library",
        groups: "Edited collections",
        links: "Changed connections",
        archived: p.archived ? "Archived project" : "Restored project",
      })) {
        if (JSON.stringify(prior[field]) !== JSON.stringify(p[field]))
          changes.push(text);
      }
    }
    if (changes.length) log(space, p.id, actor, changes.join(" · "));
    if (p.archived) end(space, p.id, actor);
    else
      sql(
        "UPDATE grants SET revision=revision+1 WHERE space=? AND project=?",
      ).run(space, p.id);
  }
  function end(space, project, actor) {
    if (
      sql("DELETE FROM grants WHERE space=? AND project=?").run(space, project)
        .changes
    )
      log(space, project, actor, "Ended project access for all guests");
  }
  function activity(space, project, owner) {
    const history = sql(
      "SELECT actor, summary, time FROM events WHERE space=? AND project=? ORDER BY seq DESC",
    ).all(space, project);
    const guests = owner
      ? sql(
          "SELECT a.name,g.role FROM grants g JOIN accounts a ON a.id=g.account WHERE g.space=? AND g.project=? ORDER BY a.name",
        ).all(space, project)
      : [];
    return { history, guests };
  }
  function grant(space, project, op, user) {
    return transaction(() => {
      check(
        sql("UPDATE spaces SET version=version+1 WHERE id=? AND version=?").run(
          space,
          op.version,
        ).changes,
        409,
        "Changes are available. Refresh and review access again.",
      );
      check(
        sql(
          "SELECT 1 FROM projects WHERE space=? AND id=? AND removed IS NULL AND json_extract(payload,'$.archived')=0",
        ).get(space, project),
        404,
        "Project unavailable.",
      );
      const account = sql("SELECT id FROM accounts WHERE name=?").get(op.name);
      check(
        account && account.id !== user.id,
        422,
        "Choose another local account.",
      );
      check(
        !sql("SELECT 1 FROM members WHERE space=? AND account=?").get(
          space,
          account.id,
        ),
        422,
        "This person already has workspace access. Review Manage access first.",
      );
      if (op.role === "remove") {
        check(
          sql(
            "DELETE FROM grants WHERE space=? AND project=? AND account=?",
          ).run(space, project, account.id).changes,
          422,
          "Access already ended.",
        );
      } else {
        const current = sql(
          "SELECT role FROM grants WHERE space=? AND project=? AND account=?",
        ).get(space, project, account.id);
        check(
          current ||
            sql(
              "SELECT count(*) n FROM grants WHERE space=? AND project=?",
            ).get(space, project).n < 30,
          422,
          "A project can have up to 30 guests.",
        );
        check(
          !current || op.change,
          422,
          "Use the role control next to this guest to change existing access.",
        );
        sql(
          "INSERT INTO grants(id,space,project,account,role) VALUES(?,?,?,?,?) ON CONFLICT(space,project,account) DO UPDATE SET role=excluded.role,revision=revision+1",
        ).run(randomUUID(), space, project, account.id, op.role);
      }
      log(
        space,
        project,
        user.name,
        op.role === "remove"
          ? "Revoked access for " + op.name
          : "Granted " + op.role + " access to " + op.name,
      );
      return { ok: true };
    });
  }
  return {
    log,
    changed,
    end,
    activity,
    grant,
    entries: (id) =>
      sql(visible)
        .all(id)
        .map(({ id, role, name, project, owner }) => ({
          id,
          role,
          name,
          project,
          owner,
        })),
    lookup: (user, id) => sql(visible + " AND g.id=?").get(user.id, id),
    canJoin: (space, account) =>
      !sql("SELECT 1 FROM grants WHERE space=? AND account=?").get(
        space,
        account,
      ),
    authorizedVersion(space, scope, version) {
      if (!scope) return version;
      const row = sql(
        "SELECT s.version FROM grants g JOIN spaces s ON s.id=g.space WHERE g.space=? AND g.id=? AND g.role='editor' AND g.revision=?",
      ).get(space, scope.id, version);
      check(
        row,
        409,
        "This project changed in another tab. Compare changes before saving.",
      );
      return row.version;
    },
  };
}
