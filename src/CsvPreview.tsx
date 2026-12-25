import { runWorker } from "./tableJobs";
import { useState, useRef, useEffect } from "react";
import {
  FileSpreadsheet,
  Upload,
  ArrowRight,
  Database,
  Undo2,
} from "lucide-react";
import demo from "./shade.csv?raw";
import { inspect, maxBytes, standard } from "./csv";
import { uid } from "./domain";
import { execute } from "./tableJobs";
import { useCalculation } from "./useCalculation";
import {
  type Dataset,
  type Field,
  type Format,
  tableSchema,
} from "./tableModel";

const sample = {
  raw: demo,
  title: "Shade on a 20-minute walk",
  file: "shade.csv",
  credit: "NOESIS · Fictional route survey",
  license: "CC0 1.0 · Illustrative data",
};
type Source = typeof sample;
export default function CsvPreview({
  save,
  ready,
  privateMode,
  exit,
  blank = false,
}: {
  save: (d: Dataset, title: string, signal: AbortSignal) => Promise<void>;
  ready: boolean;
  privateMode?: boolean;
  exit?: () => void;
  blank?: boolean;
}) {
  const [source, set] = useState<Source | undefined>(
    blank ? undefined : sample,
  );
  const [format, choose] = useState(standard),
    [info, report] = useState<ReturnType<typeof inspect>>(),
    [fields, map] = useState<Field[]>([]);
  const { start, status, busy, fail } = useCalculation();
  const pick = useRef<HTMLInputElement>(null);
  function prepare(src: Source, fmt: Format) {
    report(undefined);
    set(src);
    choose(fmt);
    void start("Reading file…", async (signal) => {
      const result = await execute(
        { kind: "inspect", raw: src.raw, format: fmt },
        signal,
      );
      signal.throwIfAborted();
      report(result);
      map(
        result.columns.map((c) => ({
          ...c.field,
          unit: c.field.type === "Number" ? c.field.unit : "",
        })),
      );
    });
  }
  useEffect(() => {
    if (!blank) prepare(sample, standard);
  }, []);
  function replace(i: number, patch: Partial<Field>) {
    map(fields.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  }
  function load(file: File) {
    set(undefined);
    report(undefined);
    void start("Opening CSV…", async (signal) => {
      if (file.size > maxBytes || !file.size)
        throw Error("Choose a nonempty CSV or Parquet up to 512 KiB.");
      const bytes = await file.arrayBuffer();
      signal.throwIfAborted();
      const parquet = /\.parquet$/i.test(file.name);
      let raw: string;
      try {
        raw = parquet
          ? await runWorker<string>(
              () =>
                new Worker(new URL("./parquet.worker.ts", import.meta.url), {
                  type: "module",
                }),
              bytes,
              signal,
            )
          : new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
              bytes,
            );
      } catch (e) {
        if (parquet) throw e;
        throw Error("Save the CSV as UTF-8 and choose it again.");
      }
      const first = raw.split(/[\n\r]/, 1)[0];
      const separator = parquet
        ? ","
        : first.includes("\t")
          ? "\t"
          : first.includes(";") && !first.includes(",")
            ? ";"
            : ",";
      prepare(
        {
          raw,
          title:
            file.name.replace(/\.(csv|parquet)$/i, "").slice(0, 90) ||
            "Dataset",
          file: parquet ? file.name + ".csv" : file.name,
          credit: parquet ? file.name + " · converted from Parquet" : file.name,
          license: "Rights unconfirmed · private use only",
        },
        { ...standard, separator },
      );
    });
  }
  const issues =
    info &&
    fields.some((f, j) => f.type === "Number" && info.columns[j].invalid > 0);
  function submit() {
    if (!source || !info) return;
    const result = tableSchema.safeParse({
      ...source,
      root: uid(),
      rev: 1,
      fields,
      edits: {},
      format,
    });
    if (!result.success || !source.title.trim())
      return fail(
        "Check the dataset name, field names, units, source and rights.",
      );
    void start("Checking dataset…", (signal) =>
      save(result.data, source.title.trim(), signal),
    );
  }
  return (
    <>
      <div className="labHead">
        <div>
          <h2>Data lab</h2>
          <p>Check the columns before adding a dataset to this project.</p>
        </div>
        <div className="labActions">
          {exit && (
            <button className="bare" onClick={exit}>
              <Undo2 />
              Back to data
            </button>
          )}
          {source?.raw !== demo && (
            <button
              className="secondary"
              onClick={() => prepare(sample, standard)}
            >
              Try example
            </button>
          )}
          <input
            className="sr"
            hidden
            ref={pick}
            aria-label="CSV file"
            type="file"
            accept=".csv,.parquet,.tsv,text/csv,text/tab-separated-values"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) load(file);
            }}
          />
          <button className="secondary" onClick={() => pick.current?.click()}>
            <Upload />
            Choose CSV or Parquet
          </button>
        </div>
      </div>
      <small>
        Flat Parquet files convert to CSV locally. Keep the original separately.
        Up to 2,000 rows and 20 columns.
      </small>
      {status}
      {!source ? (
        <section className="labEmpty">
          <FileSpreadsheet />
          <h3>Start with CSV or Parquet</h3>
          <p>
            Choose a UTF-8 file with headers. Use up to 2,000 rows and 20
            columns, within 512 KiB. You can also try the fictional shade
            survey.
          </p>
          <button className="primary" onClick={() => pick.current?.click()}>
            Select file
          </button>
        </section>
      ) : (
        <div className="labSplit">
          <div className="labPanel">
            <div className="fileHeading">
              <FileSpreadsheet />
              <div>
                <h3>{source.file}</h3>
                <small>
                  {info
                    ? info.size + " rows · " + fields.length + " columns · "
                    : ""}
                  {source.raw === demo
                    ? "Fictional example · CC0 1.0"
                    : "Local preview"}{" "}
                  · Nothing saved yet
                </small>
              </div>
            </div>
            <div className="parseOptions">
              <label>
                Separator
                <select
                  value={format.separator}
                  onChange={(e) =>
                    prepare(source, {
                      ...format,
                      separator: e.target.value as Format["separator"],
                    })
                  }
                >
                  <option value=",">Comma</option>
                  <option value=";">Semicolon</option>
                  <option value={"\t"}>Tab</option>
                </select>
              </label>
              <label>
                Number locale
                <select
                  value={format.decimal}
                  onChange={(e) =>
                    prepare(source, {
                      ...format,
                      decimal: e.target.value as Format["decimal"],
                    })
                  }
                >
                  <option value=".">1.5 · Point</option>
                  <option value=",">1,5 · Comma</option>
                </select>
              </label>
              <label>
                Missing marker
                <input
                  maxLength={24}
                  value={format.missing}
                  onChange={(e) =>
                    prepare(source, { ...format, missing: e.target.value })
                  }
                />
              </label>
            </div>
            <small>
              Blanks are always missing. Use one decimal mark and omit thousands
              separators.
            </small>
            {info && (
              <>
                <h4>Column mapping</h4>
                <div className="fieldHeader">
                  <span>Field</span>
                  <span>Type</span>
                  <span>Unit</span>
                  <span>Missing</span>
                </div>
                {fields.map((f, j) => (
                  <div className="fieldGroup" key={j}>
                    <div className="fieldMapping">
                      <input
                        aria-label={"Field " + (j + 1)}
                        value={f.name}
                        maxLength={90}
                        onChange={(e) => replace(j, { name: e.target.value })}
                      />
                      <select
                        aria-label={"Type for " + f.name}
                        value={f.type}
                        onChange={(e) =>
                          replace(j, {
                            type: e.target.value as Field["type"],
                            unit:
                              e.target.value === "Text"
                                ? ""
                                : info.columns[j].field.unit,
                          })
                        }
                      >
                        <option>Text</option>
                        <option>Number</option>
                      </select>
                      <input
                        aria-label={"Unit for " + f.name}
                        value={f.unit}
                        maxLength={18}
                        disabled={f.type !== "Number"}
                        onChange={(e) => replace(j, { unit: e.target.value })}
                        placeholder="—"
                      />
                      <span aria-label={info.columns[j].missing + " missing"}>
                        {info.columns[j].missing}
                      </span>
                    </div>
                    {f.type === "Number" && info.columns[j].invalid > 0 && (
                      <p role="alert">
                        {info.columns[j].invalid} nonnumeric value(s), including
                        “{info.columns[j].example}”. Check the locale or use
                        Text.
                      </p>
                    )}
                  </div>
                ))}
                <h4>Raw preview · First {info.preview.length} rows</h4>
                <div
                  className="dataScroll"
                  tabIndex={0}
                  role="region"
                  aria-label="Raw CSV preview"
                >
                  <table>
                    <thead>
                      <tr>
                        {fields.map((f, j) => (
                          <th key={j} scope="col">
                            {f.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {info.preview.map((row, r) => (
                        <tr key={r}>
                          {row.map((v, j) => (
                            <td key={j}>{v || <em>Blank</em>}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
          <section className="labPanel sourceSetup">
            <h3>
              <Database />
              Dataset details
            </h3>
            <label>
              Dataset name
              <input
                maxLength={90}
                value={source.title}
                onChange={(e) => set({ ...source, title: e.target.value })}
              />
            </label>
            <label>
              Source or attribution
              <input
                maxLength={320}
                value={source.credit}
                onChange={(e) => set({ ...source, credit: e.target.value })}
              />
            </label>
            <label>
              License or rights
              <input
                maxLength={240}
                value={source.license}
                onChange={(e) => set({ ...source, license: e.target.value })}
              />
            </label>
            <div className="sourceNote">
              {source.raw === demo && (
                <p>Which route offers the most shade on a 20-minute walk?</p>
              )}
              <p>
                Import keeps the original file and your mapping.{" "}
                {privateMode
                  ? "All workspace members can read and export this file."
                  : "The file stays in this browser."}
              </p>
              <p>
                Only import material you can use. Formulas in files stay as
                text.
              </p>
            </div>
            <button
              className="primary"
              disabled={!info || !!busy || issues || !ready}
              onClick={submit}
            >
              Import dataset
              <ArrowRight />
            </button>
            {info && <small>Revision 1 · Open chart builder</small>}
          </section>
        </div>
      )}
    </>
  );
}
