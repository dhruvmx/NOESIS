import { Button, discardDraft, useDecision } from "./interaction";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  BookOpen,
  Play,
  Square,
  Download,
  Database,
  ArrowUpRight,
  Save,
  Plus,
  ShieldCheck,
  History,
  Check,
  ChevronUp,
  ChevronDown,
  Trash2,
  CodeXml,
  NotebookPen,
  RotateCcw,
  Terminal,
} from "lucide-react";
import { item, uid, stale, type Item } from "./domain";
import { type Shared, IconButton } from "./ui";
import { latest, type Dataset, fieldName } from "./tableModel";
import { inspect, standard } from "./csv";
import { execute } from "./tableJobs";
import sample from "./shade.csv?raw";
import { exportBackup } from "./backups";
import {
  environment,
  limits,
  exampleCode,
  exactExample,
  sameOutputs,
  summary,
  type Execution,
  type Output,
  type Notebook,
} from "./notebookModel";
import { insertSnapshot, replayProject } from "./notebookProject";
import { runNotebook, loadEngine, type Progress } from "./notebookRunner";
import "./notebook.css";
type Props = Shared & {
  initial: string;
  setNotebookStatus: (value: string) => void;
  dirty: { current: boolean };
  leavingPage: { current: boolean };
  verify: () => Promise<void>;
  ready: boolean;
  lab: (id: string) => void;
};
type Input = Item & { sheet: Dataset };
type Snapshot = Item & { book: Notebook };
function practice(): Input {
  const root = uid();
  const sheet: Dataset = {
    root,
    rev: 1,
    raw: sample,
    format: standard,
    fields: inspect(sample, standard).columns.map((c) => c.field),
    edits: {},
    file: "shade.csv",
    credit: "NOESIS · Fictional route survey",
    license: "CC0 1.0 · Illustrative data",
  };
  return item("data", "Shade on a 20-minute walk", "Fictional walking routes", {
    id: root,
    sheet,
  }) as Input;
}
// The approved example is generated from fixed text and field letters only.
// Authorship of other cells is scoped to this exact in-memory snapshot.
const own = new WeakSet<Notebook>();
function codeColor(text: string) {
  return text
    .split(
      /(\/\/[^\n]*|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\b(?:const|let|for|of|if|else|true|false|return|function|while|throw|new)\b|\b\d+(?:\.\d+)?\b|\b[a-zA-Z_$][\w$]*(?=\())/g,
    )
    .map((word, n) =>
      n % 2 ? (
        <span
          key={n}
          className={
            word.startsWith("//")
              ? "comment"
              : /^["']/.test(word)
                ? "string"
                : /^\d/.test(word)
                  ? "number"
                  : /^(const|let|for|of|if|else|true|false|return|function|while|throw|new)$/.test(
                        word,
                      )
                    ? "keyword"
                    : "fn"
          }
        >
          {word}
        </span>
      ) : (
        word
      ),
    );
}
function Editor({
  code,
  set,
  n,
  locked,
}: {
  code: string;
  set: (v: string) => void;
  n: number;
  locked: boolean;
}) {
  const paint = useRef<HTMLPreElement>(null);
  return (
    <div className="nbEditor">
      <pre aria-hidden="true" ref={paint}>
        {codeColor(code)}
        {"\n"}
      </pre>
      <textarea
        wrap="soft"
        rows={3}
        spellCheck={false}
        aria-label={"Cell " + n + " code"}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        maxLength={limits.code}
        value={code}
        readOnly={locked}
        onChange={(e) => set(e.target.value)}
        onScroll={(e) => {
          if (paint.current) {
            paint.current.scrollLeft = e.currentTarget.scrollLeft;
            paint.current.scrollTop = e.currentTarget.scrollTop;
          }
        }}
      />
    </div>
  );
}
function Values({ o, n }: { o: Output; n: number }) {
  return (
    <div className="nbOutput">
      {o.values.length > 0 ? (
        <table>
          <caption className="sr">Cell {n} results</caption>
          <tbody>
            {o.values.map((v, j) => (
              <tr key={j}>
                <th scope="row">{v.label}</th>
                <td title={String(v.value)}>
                  {Number(v.value.toPrecision(10))}{" "}
                  <span>
                    {v.unit === "rows" && v.value === 1 ? "row" : v.unit}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        !o.logs.length && <small>No emitted values</small>
      )}
      {!!o.logs.length && (
        <details className="nbLogs" open={o.logs.length === 1}>
          <summary>
            <Terminal />
            Log · {o.logs.length}
          </summary>
          <pre>{o.logs.join("\n")}</pre>
        </details>
      )}
      {o.clipped && (
        <small>
          Output truncated. Display limits apply to text, logs and results.
        </small>
      )}
    </div>
  );
}
function Study({
  src,
  record,
  inputs,
  saved,
  props,
  open,
}: {
  src: Input;
  record?: Snapshot;
  inputs: Input[];
  saved: Snapshot[];
  props: Props;
  open: (source: string, book?: string) => void;
}) {
  const { p, readOnly, ready, verify, lab, privateMode } = props;
  const d = src.sheet,
    original = record?.book;
  const allowed =
    !original || own.has(original) || exactExample(d, original.cells);
  const [cells, edit] = useState(() => original?.cells ?? exampleCode(d));
  const [source, select] = useState(src.id);
  const chosen = inputs.find((s) => s.id === source) ?? src;
  const [name, title] = useState(
    record?.title ??
      (d.raw === sample
        ? "Shade by route"
        : src.title.slice(0, 78) + " analysis"),
  );
  const [seed, changeSeed] = useState(String(original?.seed ?? 42));
  const [error, warn] = useState(""),
    [message, tell] = useState(""),
    [busy, report] = useState(""),
    [progress, step] = useState<Progress>();
  const [last, result] = useState<
    { run: Execution; key: string; replayed?: boolean } | undefined
  >(() =>
    original?.run
      ? {
          run: original.run,
          key: JSON.stringify([src.id, original.seed, original.cells]),
        }
      : undefined,
  );
  const [engineChanged, flag] = useState(false);
  const controller = useRef<AbortController | null>(null),
    project = useRef(p);
  const input = chosen.sheet;
  const newest = latest(p.items, input);
  const isExample = !p.items.some((i) => i.id === chosen.id);
  const currentKey = JSON.stringify([source, Number(seed), cells]);
  const changed = last && last.key !== currentKey;
  const environmentChanged =
    last &&
    (last.run.engine !== environment || (!last.replayed && engineChanged));
  const old = changed || environmentChanged;
  const isOldInput = newest > input.rev;
  const verified = last && !old && last.replayed && !error;
  const serialized =
    original &&
    JSON.stringify([original.source, original.seed, original.cells]);
  const modified = record
    ? name !== record.title || currentKey !== serialized || last?.replayed
    : !!last ||
      name !==
        (d.raw === sample
          ? "Shade by route"
          : src.title.slice(0, 78) + " analysis") ||
      !exactExample(d, cells) ||
      seed !== "42" ||
      chosen.id !== src.id;
  const lock = !!busy || !!readOnly || !allowed;
  const { dirty, setNotebookStatus } = props;
  const { ask, panel } = useDecision();
  const checking = busy === "Checking snapshot…";
  useLayoutEffect(() => {
    setNotebookStatus(checking ? "Saving…" : modified ? "Unsaved" : "");
    return () => setNotebookStatus("");
  }, [modified, checking, setNotebookStatus]);
  useLayoutEffect(() => {
    dirty.current = !!modified;
    return () => {
      dirty.current = false;
    };
  }, [modified, dirty]);
  useEffect(() => {
    if (!modified) return;
    const prevent = (e: BeforeUnloadEvent) => {
      if (props.leavingPage.current) return;
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", prevent);
    return () => window.removeEventListener("beforeunload", prevent);
  }, [modified]);
  const validSeed = /^\d{1,10}$/.test(seed) && Number(seed) <= 4294967295;
  useLayoutEffect(() => {
    project.current = p;
  }, [p]);
  useEffect(() => {
    const check = new AbortController();
    if (original?.run)
      loadEngine(check.signal)
        .then((x) => {
          if (!check.signal.aborted) flag(x.worker !== original.run?.worker);
        })
        .catch(() => {
          if (!check.signal.aborted) flag(true);
        });
    return () => {
      check.abort();
      controller.current?.abort();
      controller.current = null;
    };
  }, [original]);
  function reset() {
    warn("");
    tell("");
    step(undefined);
  }
  function replace(next: string[]) {
    reset();
    edit(next);
  }
  function move(n: number, delta: number) {
    const next = cells.slice();
    next.splice(n + delta, 0, ...next.splice(n, 1));
    replace(next);
  }
  async function access(signal: AbortSignal) {
    if (!ready || readOnly || !allowed)
      throw Error("Check edit access and wait for the current save.");
    if (!validSeed) throw Error("Choose a whole seed from 0 to 4294967295.");
    try {
      await verify();
    } catch {
      throw Error("Could not confirm access. Reload the workspace.");
    }
    signal.throwIfAborted();
    if (project.current !== p)
      throw Error("The project changed. Check the input and retry.");
  }
  async function act(save = false) {
    if (controller.current || lock) return;
    const req = new AbortController(),
      signal = req.signal;
    controller.current = req;
    reset();
    try {
      report(save ? "Checking snapshot…" : "Preparing input…");
      await access(signal);
      const book: Notebook = {
        cells,
        source: chosen.id,
        rev: input.rev,
        seed: Number(seed),
      };
      if (save) {
        if (!name.trim()) throw Error("Name your notebook before saving.");
        if (verified) book.run = last.run;
        const { snapshot, next } = insertSnapshot(p, chosen, book, name.trim());
        await execute(
          {
            kind: "check",
            items: next.items
              .filter((i) => i.sheet || i.figure)
              .map(({ id, sheet, figure }) => ({ id, sheet, figure })),
          },
          signal,
        );
        await access(signal);
        own.add(book);
        props.update(next);
        open(chosen.id, snapshot.id);
        return;
      }
      report("Starting runtime…");
      const run = await runNotebook(input, book, signal, (x) => {
        if (!signal.aborted) {
          step(x);
          report("Running cell " + x.cell + "…");
        }
      });
      await access(signal);
      const prior = last?.run;
      result({ run, key: currentKey, replayed: true });
      step(undefined);
      tell(
        prior &&
          last.key === currentKey &&
          prior.input === run.input &&
          prior.code === run.code &&
          prior.worker === run.worker &&
          prior.engine === run.engine
          ? sameOutputs(prior.outputs, run.outputs)
            ? "Reproduced · All results and logs match."
            : "Results differ from the previous run. Review before saving."
          : "Run complete",
      );
    } catch (e) {
      if (!signal.aborted)
        warn(
          (e as Error).message || "Run failed. Check the code and try again.",
        );
    } finally {
      if (controller.current === req) {
        controller.current = null;
        report("");
      }
    }
  }
  function stop() {
    controller.current?.abort();
    controller.current = null;
    report("");
    step(undefined);
    warn("Run stopped. No results were saved.");
  }
  function leave(id: string, entry?: string) {
    if (modified) ask(discardDraft(() => open(id, entry)));
    else open(id, entry);
  }
  const failed = !!error && progress?.cell;
  const latestOutput = progress?.outputs ?? last?.run.outputs;
  return (
    <>
      <section className="nbHead">
        <div className="nbName">
          <h2 className="sr">{name || "Untitled notebook"}</h2>
          <div>
            <NotebookPen />
            Notebook
            {modified
              ? " · Unsaved changes"
              : record
                ? ready
                  ? " · Saved snapshot"
                  : " · Snapshot pending"
                : " · Draft"}
          </div>
          <input
            aria-label="Notebook title"
            value={name}
            maxLength={100}
            readOnly={lock}
            onChange={(e) => title(e.target.value)}
          />
        </div>
        <div className="nbTools">
          {record && (
            <Button
              variant="outline"
              disabled={!!busy}
              onClick={() =>
                ask({
                  title: "Export this snapshot?",
                  description:
                    "The file includes saved code, logs, results, the raw input and earlier revisions. Unsaved edits stay here.",
                  confirm: "Download snapshot",
                  proceed: async () => {
                    try {
                      await exportBackup(
                        replayProject(p, record),
                        " (notebook)",
                      );
                    } catch {
                      warn("Could not export the notebook.");
                    }
                  },
                })
              }
            >
              <Download />
              Export snapshot
            </Button>
          )}
          {!readOnly && allowed && (
            <>
              <Button
                variant="outline"
                disabled={!!busy || !ready || (!modified && !!record)}
                onClick={() => void act(true)}
              >
                <Save />
                {record && !modified
                  ? ready
                    ? "Saved"
                    : "Pending"
                  : verified
                    ? "Save run"
                    : "Save draft"}
                {isExample ? " & data" : ""}
              </Button>
              {busy ? (
                <Button className="stopRun" onClick={stop}>
                  <Square />
                  Stop
                </Button>
              ) : (
                <Button disabled={!ready} onClick={() => void act()}>
                  <Play />
                  Run all
                </Button>
              )}
            </>
          )}
        </div>
      </section>
      {panel}
      {!allowed && (
        <div className="nbCaution" role="status">
          Review only. Custom code from outside this session is locked. You can
          inspect the saved text and outputs or start a new notebook.
        </div>
      )}
      {readOnly && (
        <div className="nbCaution">
          View only. An editor can run the built-in example.
        </div>
      )}
      {isExample && (
        <div className="nbNotice">
          Practice input · 18 fictional walks. Saving adds the example dataset
          to this project.
        </div>
      )}
      {isOldInput && (
        <div className="nbCaution">
          Stale input · Revision {newest} is available. This notebook uses
          revision {input.rev}. Select a newer input to compare results.
        </div>
      )}
      {old && (
        <div className="nbCaution" role="status">
          Stale output ·{" "}
          {changed
            ? "The code, input or seed changed."
            : "The runtime changed."}{" "}
          Previous results are kept for comparison.
        </div>
      )}
      <div className="nbLayout">
        <div
          className="nbWork"
          onKeyDown={(e) => {
            if (!lock && e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              void act();
            }
          }}
        >
          <div className="nbMeter">
            <span role="status">
              {busy ||
                (error ? "Run needs attention" : old ? "Stale output" : "") ||
                message ||
                (last
                  ? last.replayed
                    ? "Completed"
                    : original && own.has(original)
                      ? "Saved output · Run this session"
                      : "Saved output · Not rerun"
                  : !allowed || readOnly
                    ? "Code only"
                    : "Ready to run")}
            </span>
            <small>
              {last && !busy ? last.run.elapsed + " ms · " : ""}
              {cells.length} {cells.length === 1 ? "cell" : "cells"}
            </small>
          </div>
          {error && (
            <div className="nbError" role="alert">
              {failed ? "Cell " + progress.cell + " · " : ""}
              {error}
              {last &&
                !progress?.outputs &&
                " The prior results below are unchanged."}
            </div>
          )}
          {cells.map((code, j) => {
            const output = latestOutput?.[j],
              running = !!busy && progress?.cell === j + 1;
            return (
              <section
                className={
                  "nbCell" +
                  (running ? " running" : "") +
                  (failed === j + 1 ? " fault" : "")
                }
                key={j}
              >
                <div className="nbBar">
                  <CodeXml />
                  <h3>Cell {j + 1}</h3>
                  {running ? (
                    <span>Running…</span>
                  ) : output ? (
                    <span>
                      {progress?.outputs
                        ? "Partial"
                        : old
                          ? "Stale"
                          : verified
                            ? "Completed"
                            : "Saved"}
                    </span>
                  ) : null}
                  {!lock && (
                    <div>
                      <IconButton
                        I={ChevronUp}
                        name={"Move cell " + (j + 1) + " up"}
                        disabled={j === 0}
                        action={() => move(j, -1)}
                      />
                      <IconButton
                        I={ChevronDown}
                        name={"Move cell " + (j + 1) + " down"}
                        disabled={j === cells.length - 1}
                        action={() => move(j, 1)}
                      />
                      <IconButton
                        I={Trash2}
                        disabled={cells.length === 1}
                        name={"Remove cell " + (j + 1)}
                        action={() => replace(cells.filter((_, k) => k !== j))}
                      />
                    </div>
                  )}
                </div>
                <Editor
                  n={j + 1}
                  code={code}
                  locked={lock}
                  set={(v) => replace(cells.map((c, k) => (k === j ? v : c)))}
                />
                {output && !busy && <Values o={output} n={j + 1} />}
              </section>
            );
          })}
          {!lock && (
            <div className="nbTools">
              <button
                className="secondary"
                disabled={cells.length >= limits.cells}
                onClick={() => replace([...cells, ""])}
              >
                <Plus />
                Add cell
              </button>
              <button
                className="bare"
                onClick={() =>
                  ask({
                    title: "Reset the cells?",
                    description:
                      "This replaces your current code with the example for this dataset. Saved snapshots are preserved.",
                    confirm: "Replace cells",
                    destructive: true,
                    proceed: () => replace(exampleCode(input)),
                  })
                }
              >
                <RotateCcw />
                Reset example
              </button>
            </div>
          )}
          <details className="nbHelp">
            <summary>
              <BookOpen />
              Notebook reference
            </summary>
            <p>
              Use synchronous JavaScript. Run all starts fresh and evaluates
              cells in order. Ctrl or ⌘ + Enter runs the notebook from any cell.
              Only run code you wrote yourself. Save before leaving the view.
            </p>
            <p>
              <code>rows</code> holds typed arrays with null for missing values.{" "}
              <code>fields</code> has names, types and units. Try{" "}
              <code>numbers("B")</code>, <code>unit("B")</code>,{" "}
              <code>mean(list)</code> or <code>groups("A", "B")</code>. Groups
              skip missing keys and measures.
            </p>
            <p>
              <code>emit("Mean", 12, "min")</code> adds a numeric result.{" "}
              <code>print("Checked")</code> adds a log. Each cell allows 24
              results and 12 short log lines. Network, files and package imports
              are unavailable.
            </p>
          </details>
        </div>
        <aside className="nbAside" aria-label="Notebook details">
          <section>
            <h3>
              <Database />
              Input dataset
            </h3>
            <select
              aria-label="Input dataset"
              value={chosen.id}
              disabled={lock}
              onChange={(e) => {
                select(e.target.value);
                reset();
              }}
            >
              {inputs.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.title} · r{i.sheet.rev}
                </option>
              ))}
            </select>
            <small>
              {input.file} · Revision {input.rev}
            </small>
            <div className="nbFields">
              {input.fields.map((f, i) => (
                <div key={i}>
                  <b>{String.fromCharCode(i + 65)}</b>
                  <span>{fieldName(f)}</span>
                  <small>{f.type}</small>
                </div>
              ))}
            </div>
            <small>
              {input.credit} · {input.license}
            </small>
            <button
              className="bare"
              disabled={!!busy}
              onClick={() => lab(isExample ? "" : chosen.id)}
            >
              Open Data lab
              <ArrowUpRight />
            </button>
          </section>
          <section>
            <h3>
              <ShieldCheck />
              Run environment
            </h3>
            <p>QuickJS 0.32.0 · WebAssembly</p>
            <small>Offline · 2 seconds · 8 MiB guest heap</small>
            <label>
              Random seed
              <input
                value={seed}
                inputMode="numeric"
                maxLength={10}
                readOnly={lock}
                onChange={(e) => {
                  reset();
                  changeSeed(e.target.value);
                }}
              />
            </label>
            {last && (
              <details>
                <summary>Run record</summary>
                <p>
                  {last.run.engine} ·{" "}
                  {new Date(last.run.started).toLocaleString()}
                </p>
                {(["input", "code", "worker"] as const).map((k) => (
                  <div key={k}>
                    {k} · SHA-256<code>{last.run[k]}</code>
                  </div>
                ))}
              </details>
            )}
            {privateMode && (
              <small>
                Workspace members can read all saved code, data and results.
              </small>
            )}
          </section>
          <section>
            <h3>
              <History />
              Saved notebooks
            </h3>
            {!saved.length && (
              <small>
                Save a snapshot to keep your code, input and run together.
              </small>
            )}
            {saved.map((s) => (
              <button
                className="nbSaved"
                aria-pressed={record?.id === s.id}
                key={s.id}
                disabled={!!busy}
                onClick={() => leave(s.book.source, s.id)}
              >
                <span>
                  {s.title}
                  <small>{stale(s, p) || summary(s.book)}</small>
                </span>
                {record?.id === s.id && <Check />}
              </button>
            ))}
            {!readOnly && (
              <button
                className="bare"
                disabled={!!busy}
                onClick={() => leave(chosen.id)}
              >
                <Plus />
                New notebook
              </button>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
export default function NotebookView(props: Props) {
  const { p, initial } = props;
  const [demo] = useState(practice);
  const saved = p.items.filter((i): i is Snapshot => !!i.book).reverse();
  const tables = p.items.filter((i): i is Input => !!i.sheet).reverse();
  const [target, choose] = useState({
    id: initial || saved[0]?.id || tables[0]?.id || demo.id,
    version: 0,
  });
  const inputs = tables.some((t) => t.sheet.raw === demo.sheet.raw)
    ? tables
    : [...tables, demo];
  const record = saved.find((s) => s.id === target.id);
  const src =
    inputs.find((s) => s.id === (record?.book.source ?? target.id)) ??
    inputs[0];
  const page = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (page.current) page.current.scrollTop = 0;
  }, [target, src?.id]);
  return (
    <div className="nbPage" ref={page}>
      <div className="nbWidth">
        <Study
          key={src.id + ":" + target.version + ":" + record?.id}
          {...{ props, saved, inputs, src, record }}
          open={(id, book) =>
            choose({ id: book || id, version: target.version + 1 })
          }
        />
      </div>
    </div>
  );
}
