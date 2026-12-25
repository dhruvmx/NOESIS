import { useState, useEffect, useRef } from "react";
import { runWorker } from "./tableJobs";
import type { Dataset } from "./tableModel";
import type { Value } from "./csv";
type Output = { columns: string[]; values: (string | null)[][] };
export function SqlView({ sheet, rows }: { sheet: Dataset; rows: Value[][] }) {
  const [query, edit] = useState("SELECT * FROM observations LIMIT 25"),
    [result, show] = useState<Output>(),
    [error, fail] = useState(""),
    [busy, set] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  async function run() {
    const job = new AbortController();
    active.current = job;
    set(true);
    fail("");
    show(undefined);
    try {
      const value = await runWorker<Output>(
        () =>
          new Worker(new URL("./sql.worker.js", import.meta.url), {
            type: "module",
          }),
        { query, rows, names: sheet.fields.map((f) => f.name) },
        job.signal,
      );
      if (!job.signal.aborted) show(value);
    } catch (e) {
      fail(job.signal.aborted ? "Query stopped." : (e as Error).message);
    } finally {
      active.current = null;
      set(false);
    }
  }
  return (
    <section className="labPanel sqlView">
      <h3>Query revision {sheet.rev}</h3>
      <p>
        Run one read-only SELECT on <code>observations</code>. Results stay in
        this view. Use double quotes around column names.
      </p>
      <small>
        {sheet.fields
          .map((f) => f.name + (f.unit ? " (" + f.unit + ")" : ""))
          .join(" · ")}
      </small>
      <label>
        SQL query
        <textarea
          rows={4}
          value={query}
          disabled={busy}
          maxLength={4000}
          onChange={(e) => {
            edit(e.target.value);
            show(undefined);
            fail("");
          }}
        />
      </label>
      <button
        className="primary"
        onClick={() => (busy ? active.current?.abort() : run())}
      >
        {busy ? "Stop query" : "Run query"}
      </button>
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <p role="status">{result.values.length} rows</p>
          <div
            className="sqlOutput"
            tabIndex={0}
            role="region"
            aria-label="Query results"
          >
            <table>
              <thead>
                <tr>
                  {result.columns.map((v, i) => (
                    <th key={i} scope="col">
                      {v}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.values.map((row, n) => (
                  <tr key={n}>
                    {row.map((v, i) => (
                      <td key={i}>{v ?? <em>NULL</em>}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
