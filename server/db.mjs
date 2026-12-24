import { publicationSchema } from "./publications.mjs";
import { shareSchema } from "./sharing.mjs";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const schema = `
CREATE TABLE accounts (
  id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, salt BLOB NOT NULL, secret BLOB NOT NULL
) STRICT;
CREATE TABLE sessions (
  key TEXT PRIMARY KEY, binding TEXT NOT NULL, account TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE,
  expires INTEGER NOT NULL
) STRICT;
CREATE TABLE spaces (
  id TEXT PRIMARY KEY, name TEXT NOT NULL,
  owner TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE, version INTEGER NOT NULL DEFAULT 1
) STRICT;
CREATE TABLE members (
  space TEXT NOT NULL REFERENCES spaces ON DELETE CASCADE, account TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE,
  role TEXT NOT NULL CHECK(role IN ('viewer','editor')), PRIMARY KEY(space,account)
) STRICT;
CREATE TABLE projects (
  space TEXT NOT NULL REFERENCES spaces ON DELETE CASCADE, id TEXT NOT NULL, payload TEXT NOT NULL,
  removed INTEGER, PRIMARY KEY(space,id)
) STRICT;
CREATE TABLE assets (
  space TEXT NOT NULL REFERENCES spaces ON DELETE CASCADE, digest TEXT NOT NULL, bytes BLOB NOT NULL,
  PRIMARY KEY(space,digest)
) STRICT;
CREATE TABLE objects (
  space TEXT NOT NULL, project TEXT NOT NULL, id TEXT NOT NULL, payload TEXT NOT NULL, attachment TEXT,
  PRIMARY KEY(space,project,id),
  FOREIGN KEY(space,project) REFERENCES projects(space,id) ON DELETE CASCADE,
  FOREIGN KEY(space,attachment) REFERENCES assets(space,digest) ON DELETE CASCADE
) STRICT;
CREATE TABLE edges (
  space TEXT NOT NULL, project TEXT NOT NULL, id TEXT NOT NULL, src TEXT NOT NULL, dst TEXT NOT NULL, payload TEXT NOT NULL,
  PRIMARY KEY(space,project,id),
  FOREIGN KEY(space,project,src) REFERENCES objects(space,project,id) ON DELETE CASCADE,
  FOREIGN KEY(space,project,dst) REFERENCES objects(space,project,id) ON DELETE CASCADE
) STRICT;
CREATE INDEX members_by_account ON members(account);
CREATE INDEX object_files ON objects(space,attachment);
CREATE INDEX edges_source ON edges(space,project,src);
CREATE INDEX edges_target ON edges(space,project,dst);
CREATE INDEX sessions_expiry ON sessions(expires);
PRAGMA user_version=1;`;

export function openStore(directory) {
  if (directory !== ":memory:")
    mkdirSync(directory, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(
    directory === ":memory:" ? directory : join(directory, "workspace.sqlite"),
    { enableForeignKeyConstraints: true, allowExtension: false },
  );
  db.exec(
    "PRAGMA busy_timeout=5000; PRAGMA secure_delete=ON; PRAGMA trusted_schema=OFF;",
  );
  const sql = (s) => db.prepare(s);
  function transaction(action) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const value = action();
      db.exec("COMMIT");
      return value;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  transaction(() => {
    const version = sql("PRAGMA user_version").get().user_version;
    if (!version) db.exec(schema);
    if (version < 2) db.exec(shareSchema);
    if (version < 3) db.exec(publicationSchema);
    else if (version !== 3) throw Error("Unsupported NOESIS database version.");
  });
  return { db, sql, transaction };
}
