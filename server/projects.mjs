import { check, MiB, validate, locked } from "./validation.mjs";

export function repository({ sql, transaction }, shared) {
  const list = sql(
    "SELECT * FROM projects WHERE space=? AND removed IS NULL ORDER BY rowid",
  );
  const items = sql(
    "SELECT payload FROM objects WHERE space=? AND project=? ORDER BY rowid",
  );
  const links = sql(
    "SELECT payload FROM edges WHERE space=? AND project=? ORDER BY rowid",
  );
  const addItem = sql("INSERT INTO objects VALUES(?,?,?,?,?)");
  const addEdge = sql("INSERT INTO edges VALUES(?,?,?,?,?,?)");
  const trim = sql(
    "DELETE FROM assets WHERE space=? AND NOT EXISTS(SELECT 1 FROM objects WHERE space=assets.space AND attachment=assets.digest)",
  );
  const bump = sql(
    "UPDATE spaces SET version=version+1 WHERE id=? AND version=?",
  );
  const conflict =
    "This workspace changed in another tab. Compare changes or reopen it before saving.";
  const getProject = ({ space, id, payload }) => ({
    ...JSON.parse(payload),
    items: items.all(space, id).map((x) => JSON.parse(x.payload)),
    links: links.all(space, id).map((x) => JSON.parse(x.payload)),
  });
  function advance(id, version) {
    check(bump.run(id, version).changes, 409, conflict);
  }
  function put(id, body, actor, scope) {
    const uploads = validate(body);
    return transaction(() => {
      advance(id, shared.authorizedVersion(id, scope, body.version));
      if (scope)
        check(
          body.projects.length === 1 &&
            body.projects[0].id === scope.project &&
            !body.projects[0].archived,
          403,
          "Edit only this shared project.",
        );
      for (const p of body.projects)
        for (const i of p.items) {
          if (i.edition && !uploads.has(i.digest)) {
            check(
              sql(
                "SELECT 1 FROM objects o JOIN projects p ON p.space=o.space AND p.id=o.project WHERE o.space=? AND o.attachment=? AND p.removed IS NULL AND (? IS NULL OR o.project=?)",
              ).get(
                id,
                i.digest,
                scope?.project ?? null,
                scope?.project ?? null,
              ),
              422,
              "Add the original file to this project first.",
            );
          }
        }
      for (const [hash, bytes] of uploads)
        sql("INSERT OR IGNORE INTO assets VALUES(?,?,?)").run(id, hash, bytes);
      for (const p of body.projects) {
        const { items: objects, links: edges, ...info } = p;
        const previous = sql(
          "SELECT * FROM projects WHERE space=? AND id=?",
        ).get(id, p.id);
        check(!previous?.removed, 409, conflict);
        const prior = previous ? getProject(previous) : null;
        const existing = new Map(
          items.all(id, p.id).map(({ payload }) => {
            const x = JSON.parse(payload);
            return [x.id, locked(x)];
          }),
        );
        const save = JSON.stringify(info);
        if (previous) {
          sql("UPDATE projects SET payload=? WHERE space=? AND id=?").run(
            save,
            id,
            p.id,
          );
          sql("DELETE FROM objects WHERE space=? AND project=?").run(id, p.id);
        } else
          sql("INSERT INTO projects(space,id,payload) VALUES(?,?,?)").run(
            id,
            p.id,
            save,
          );
        shared.changed(id, p, prior, actor);
        let size = 0;
        const file = sql(
          "SELECT length(bytes) AS size FROM assets WHERE space=? AND digest=?",
        );
        for (const i of objects) {
          if (existing.has(i.id))
            check(
              existing.get(i.id) === locked(i),
              422,
              "Keep the original intact and attach a new edition.",
            );
          if (i.edition) {
            const a = file.get(id, i.digest);
            check(
              a,
              422,
              "The workspace is missing a PDF. Reopen and try again.",
            );
            size += a.size;
          }
          addItem.run(
            id,
            p.id,
            i.id,
            JSON.stringify(i),
            i.edition ? i.digest : null,
          );
        }
        check(size <= 60 * MiB, 413, "Each project can hold 60 MiB of PDFs.");
        for (const l of edges)
          addEdge.run(id, p.id, l.id, l.from, l.to, JSON.stringify(l));
      }
      trim.run(id);
      const stats = sql(`SELECT count(*) AS n,
       sum(CASE WHEN removed IS NULL AND json_extract(payload,'$.archived')=0 THEN 1 ELSE 0 END) AS active
       FROM projects WHERE space=?`).get(id);
      check(
        stats.n <= 100 && stats.active > 0,
        422,
        "Keep an active project and at most 100 projects per workspace.",
      );
      const size = sql(
        "SELECT coalesce(sum(length(bytes)),0) total FROM assets WHERE space=?",
      ).get(id).total;
      const metadata = ["projects", "objects", "edges"].reduce(
        (n, table) =>
          n +
          sql(
            "SELECT coalesce(sum(length(CAST(payload AS BLOB))),0) n FROM " +
              table +
              " WHERE space=?",
          ).get(id).n,
        0,
      );
      check(
        size <= 100 * MiB && metadata <= 24 * MiB,
        413,
        "This workspace can hold 100 MiB of PDFs and 24 MiB of text and images, including trash.",
      );
      return { version: body.version + 1 };
    });
  }
  function lifecycle(space, id, action, version, actor) {
    return transaction(() => {
      advance(space, version);
      const row = sql(
        "SELECT removed,payload FROM projects WHERE space=? AND id=?",
      ).get(space, id);
      check(row, 404, "Project unavailable.");
      if (action === "trash") {
        shared.end(space, id, actor);
        shared.log(space, id, actor, "Moved project to trash");
        check(!row.removed, 404, "Project unavailable.");
        sql("UPDATE projects SET removed=? WHERE space=? AND id=?").run(
          Date.now(),
          space,
          id,
        );
      } else {
        check(row.removed, 404, "Project unavailable.");
        if (action === "restore") {
          shared.log(space, id, actor, "Restored from trash");
          const p = JSON.parse(row.payload);
          sql(
            "UPDATE projects SET removed=NULL,payload=? WHERE space=? AND id=?",
          ).run(JSON.stringify({ ...p, archived: false }), space, id);
        } else {
          sql("DELETE FROM projects WHERE space=? AND id=?").run(space, id);
          trim.run(space);
        }
      }
      return { version: version + 1 };
    });
  }
  function overview(space, owner) {
    const projects = sql(
      "SELECT id,payload,removed FROM projects WHERE space=? AND (removed IS NULL OR ?=1) ORDER BY rowid",
    )
      .all(space, +owner)
      .map((row) => {
        const { title, archived } = JSON.parse(row.payload);
        return { id: row.id, title, archived, removed: row.removed };
      });
    const members = owner
      ? sql(
          "SELECT a.name,m.role FROM members m JOIN accounts a ON a.id=m.account WHERE m.space=? ORDER BY a.name",
        ).all(space)
      : [];
    const bytes = sql(
      "SELECT coalesce(sum(length(bytes)),0) n FROM assets WHERE space=?",
    ).get(space).n;
    return { projects, members, bytes };
  }
  return {
    overview,
    put,
    lifecycle,
    snapshot: (id) => list.all(id).map(getProject),
    one(space, id) {
      const row = sql(
        "SELECT * FROM projects WHERE space=? AND id=? AND removed IS NULL",
      ).get(space, id);
      check(row, 404, "Project unavailable.");
      return getProject(row);
    },
    asset(space, digest, project = null) {
      const row =
        sql(`SELECT bytes FROM assets a WHERE a.space=? AND a.digest=? AND EXISTS (
      SELECT 1 FROM objects o JOIN projects p ON p.space=o.space AND p.id=o.project
      WHERE o.space=a.space AND o.attachment=a.digest AND p.removed IS NULL AND (? IS NULL OR o.project=?))`).get(
          space,
          digest,
          project,
          project,
        );
      check(row, 404, "File unavailable.");
      return row.bytes;
    },
  };
}
