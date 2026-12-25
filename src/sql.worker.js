import init from "sql.js";
import wasm from "sql.js/dist/sql-wasm-browser.wasm?url";
// Each run has a fresh, isolated database and a bounded result.
self.onmessage = async ({ data: { names, rows, query } }) => {
  let db;
  try {
    const statement = query.trim().replace(/;$/, "");
    if (
      !/^select\s/i.test(statement) ||
      statement.includes(";") ||
      statement.length > 4000
    )
      throw Error("Enter a single SELECT query against observations.");
    const api = await init({ locateFile: () => wasm });
    db = new api.Database();
    const identifiers = names.map((n) => '"' + n.replaceAll('"', '""') + '"');
    db.run("CREATE TABLE observations (" + identifiers.join(",") + ")");
    const add = db.prepare(
      "INSERT INTO observations VALUES (" +
        names.map(() => "?").join(",") +
        ")",
    );
    for (const row of rows) add.run(row);
    add.free();
    db.run("PRAGMA query_only=ON");
    const read = db.prepare(statement);
    const columns = read.getColumnNames();
    if (columns.length > 40) throw Error("Select up to 40 columns.");
    const values = [];
    let size = 0;
    while (read.step()) {
      const row = read.get().map((v) => (v == null ? null : String(v)));
      for (const cell of row) size += cell?.length ?? 0;
      if (size > 524288 || values.length >= 2000)
        throw Error("Reduce the output with LIMIT or a narrower selection.");
      values.push(row);
    }
    read.free();
    self.postMessage({ result: { columns, values } });
  } catch (e) {
    self.postMessage({ error: e.message || "Could not run the query." });
  } finally {
    db?.close();
  }
};
