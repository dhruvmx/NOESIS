// Operator-only backup. This command has filesystem access to every account.
import { DatabaseSync, backup } from "node:sqlite";
import { mkdirSync, mkdtempSync, renameSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(process.env.NOESIS_DATA || ".noesis");
const source = new DatabaseSync(join(root, "workspace.sqlite"), {
  readOnly: true,
  allowExtension: false,
});
let folder;
try {
  const base = join(root, "backups");
  mkdirSync(base, { recursive: true, mode: 0o700 });
  folder = mkdtempSync(
    join(base, new Date().toISOString().replace(/[:.]/g, "-") + "-"),
  );
  const partial = join(folder, "partial.sqlite");
  await backup(source, partial);
  const copy = new DatabaseSync(partial, { allowExtension: false });
  try {
    if (
      ![1, 2, 3].includes(
        copy.prepare("PRAGMA user_version").get().user_version,
      )
    )
      throw Error("Unknown database version.");
    copy.exec("PRAGMA secure_delete=ON; DELETE FROM sessions;");
    if (copy.prepare("PRAGMA user_version").get().user_version === 3)
      copy.exec("DELETE FROM publications;");
    if (
      copy.prepare("PRAGMA integrity_check").get().integrity_check !== "ok" ||
      copy.prepare("PRAGMA foreign_key_check").get()
    )
      throw Error("Snapshot failed verification.");
  } finally {
    copy.close();
  }
  renameSync(partial, join(folder, "workspace.sqlite"));
  console.log(folder);
} catch (error) {
  if (folder) rmSync(folder, { recursive: true, force: true });
  throw error;
} finally {
  source.close();
}
