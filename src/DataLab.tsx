import { SqlView } from "./SqlView";
import { Segments } from "./interaction";
import { chartQuery } from "./chartQuery";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ChartNoAxesColumn,
  ArrowUpRight,
  Database,
  Table2,
  Upload,
  SlidersHorizontal,
  MapPin,
  RefreshCw,
} from "lucide-react";
import {
  type Item,
  type Project,
  type Box,
  newBox,
  item,
  connect,
  stale,
} from "./domain";
import type { Shared } from "./ui";
import {
  type Dataset,
  type Query,
  type Result,
  titleOf,
  fieldName,
  method,
  measureUnit,
  display,
} from "./tableModel";
import { type GridData, initialQuery } from "./analysis";
import { execute } from "./tableJobs";
import { useCalculation } from "./useCalculation";
import CsvPreview from "./CsvPreview";
import DataGrid, { hasDraft, clearDraft } from "./DataGrid";
import { Bars, ResultTable } from "./ChartView";
import "./lab.css";

type Props = Shared & {
  atlas: (id: string) => void;
  notebook: (id: string) => void;
  verify: () => Promise<void>;
  ready: boolean;
  initial: string;
  reveal: (b: Box) => void;
};
type Saved = Item & { sheet: Dataset };
function builderFields(
  d: Dataset,
  query: Query,
  set: (patch: Partial<Query>) => void,
) {
  const column = (index: number) => d.fields[index];
  const choices = d.fields.map((f, j) => (
    <option key={j} value={j}>
      {fieldName(f)}
    </option>
  ));
  return (
    <>
      <h3>
        <SlidersHorizontal />
        Chart settings
      </h3>
      <label>
        Group by
        <select
          value={query.group}
          onChange={(e) => set({ group: +e.target.value })}
        >
          {choices}
        </select>
      </label>
      <label>
        Measure
        <select
          value={query.measure}
          onChange={(e) => {
            const measure = +e.target.value;
            set({
              measure,
              metric: column(measure).type === "Text" ? "Count" : "Mean",
              blanks: "Exclude",
            });
          }}
        >
          {choices}
        </select>
      </label>
      <label>
        Calculation
        <select
          value={query.metric}
          onChange={(e) => set({ metric: e.target.value as Query["metric"] })}
        >
          {column(query.measure).type === "Number" && (
            <>
              <option>Mean</option>
              <option>Sum</option>
              <option>Minimum</option>
              <option>Maximum</option>
            </>
          )}
          <option>Count</option>
        </select>
      </label>
      <label>
        Missing measures
        <select
          value={query.blanks}
          onChange={(e) => set({ blanks: e.target.value as Query["blanks"] })}
        >
          <option>Exclude</option>
          {column(query.measure).type === "Number" && <option>Use zero</option>}
        </select>
      </label>
      <div className="rule" />
      <label>
        Filter rows
        <select
          value={query.filter}
          onChange={(e) =>
            set({ filter: +e.target.value, target: "", op: "=" })
          }
        >
          <option value={-1}>All rows</option>
          {choices}
        </select>
      </label>
      {query.filter >= 0 && (
        <div className="filterValue">
          <select
            aria-label="Comparison"
            value={query.op}
            onChange={(e) => set({ op: e.target.value as Query["op"] })}
          >
            <option>=</option>
            <option>≠</option>
            {column(query.filter).type === "Number" && (
              <>
                <option>≥</option>
                <option>≤</option>
                <option>&gt;</option>
                <option>&lt;</option>
              </>
            )}
          </select>
          <input
            placeholder="Filter value"
            aria-label="Filter value"
            value={query.target}
            maxLength={256}
            onChange={(e) => set({ target: e.target.value })}
          />
        </div>
      )}
      <div className="orderOptions">
        <label>
          Sort
          <select
            value={query.order}
            onChange={(e) => set({ order: e.target.value as Query["order"] })}
          >
            <option>Highest first</option>
            <option>Lowest first</option>
            <option>As recorded</option>
          </select>
        </label>
        <label>
          Limit
          <input
            type="number"
            value={query.limit || ""}
            min={1}
            max={30}
            onChange={(e) => set({ limit: +e.target.value })}
          />
        </label>
      </div>
      <small>
        Up to 30 groups. Rows with missing group names are always skipped.
      </small>
    </>
  );
}
function QueryDetails({ d, q }: { d: Dataset; q: Query }) {
  const { sql, args } = chartQuery(d, q);
  return (
    <details className="chartQuery">
      <summary>Check with SQL</summary>
      <p>
        This read-only query uses the typed table after edits. Name it{" "}
        <code>cells</code> with the data row number in <code>row_no</code>,
        fields in order from A, and blanks as NULL.
      </p>
      <pre>{sql}</pre>
      <p>Bind in order</p>
      <pre>{JSON.stringify(args)}</pre>
    </details>
  );
}
function Workspace({
  src,
  initialFigure,
  commit,
  props,
}: {
  src: Saved;
  initialFigure?: Result;
  commit: (next: Dataset, title: string, signal: AbortSignal) => Promise<void>;
  props: Props;
}) {
  const { p, toast, readOnly, ready, show } = props,
    d = src.sheet;
  const [tab, view] = useState<"Chart" | "Table" | "SQL">("Chart");
  const [q, choose] = useState(() => initialFigure?.query ?? initialQuery(d));
  const [grid, load] = useState<GridData>();
  const [version, retry] = useState(0);
  const [snapshot, set] = useState<{ q: Query; f: Result }>();
  const { busy, start, status } = useCalculation();
  const result = snapshot?.q === q ? snapshot.f : undefined;
  const previous = stale(src, p);
  const currentProject = useRef(p);
  useLayoutEffect(() => {
    currentProject.current = p;
  }, [p]);
  const saved = p.items.filter((i) => i.figure?.source === src.id);
  useEffect(() => {
    void start("Calculating…", async (signal) => {
      const data = await execute(
        { kind: "run", sheet: d, query: tab === "Chart" ? q : undefined },
        signal,
      );
      signal.throwIfAborted();
      load(data);
      if (data.summary)
        set({
          q,
          f: { source: src.id, rev: d.rev, query: q, ...data.summary },
        });
    });
  }, [q, tab, version, d, src.id]);
  const update = (patch: Partial<Query>) => {
    set(undefined);
    choose({ ...q, ...patch });
  };
  function publish(f: Result) {
    void start("Checking chart…", async (signal) => {
      if (p.boxes.length >= 10000 || p.links.length >= 30000)
        throw Error("Make room on the canvas first.");
      const chart = item("data", titleOf(d, q), method(d, q), {
        figure: f,
        group: src.group,
      });
      const box = { ...newBox(chart, p.boxes), w: 320, h: 245 };
      const next = {
        ...p,
        items: [...p.items, chart],
        boxes: [...p.boxes, box],
        links: [
          ...p.links,
          connect(
            chart.id,
            src.id,
            "Derived from",
            "Dataset revision " + d.rev,
          ),
        ],
      };
      await check(props, next, signal);
      if (currentProject.current !== p)
        throw Error("Project changed. Try saving the chart again.");
      props.update(next);
      props.reveal(box);
      toast("Chart added. Open it to cite a result.");
    });
  }
  const unit = measureUnit(d, q);
  return (
    <>
      <div className="labHead labTools">
        <Segments value={tab} label="Dataset views">
          {(["Chart", "Table", "SQL"] as const).map((k) => (
            <button
              data-value={k}
              aria-pressed={tab === k}
              className={tab === k ? "chosen" : ""}
              key={k}
              onClick={() => {
                if (tab !== k) {
                  view(k);
                  set(undefined);
                }
              }}
            >
              {k === "Chart" ? <ChartNoAxesColumn /> : <Table2 />}
              {k}
            </button>
          ))}
        </Segments>
        <small>
          Revision {d.rev} · {d.file}
        </small>
        {d.atlas && (
          <button className="bare" onClick={() => props.atlas(src.id)}>
            <MapPin />
            Original in Atlas
          </button>
        )}
        {!readOnly && (
          <button className="bare" onClick={() => props.notebook(src.id)}>
            New notebook
            <ArrowUpRight />
          </button>
        )}
        <button className="bare" onClick={() => show("details", src)}>
          Dataset details
          <ArrowUpRight />
        </button>
      </div>
      {!previous && tab === "Chart" && hasDraft(d) && (
        <div className="oldData">
          This chart uses the saved revision.{" "}
          <button className="bare" onClick={() => view("Table")}>
            Resume unsaved edits
          </button>
        </div>
      )}
      {previous && (
        <div className="oldData">
          Stale · This is revision {d.rev}. Switch to the latest revision to
          edit the table or create a new chart.
        </div>
      )}
      {status}
      {!busy && status && (
        <button className="secondary" onClick={() => retry(version + 1)}>
          <RefreshCw />
          Retry calculation
        </button>
      )}
      {tab === "Chart" ? (
        <div className="labSplit">
          <div className="labPanel chartPreview">
            <div className="chartTitle">
              <div>
                <h3>{titleOf(d, q)}</h3>
                <small>
                  {unit ? "Values in " + unit : "Unitless values"} · {d.credit}
                </small>
              </div>
              {!readOnly && !previous && (
                <button
                  className="primary"
                  disabled={!ready || !result || !!busy}
                  onClick={() => result && publish(result)}
                >
                  <MapPin />
                  Save to canvas
                </button>
              )}
            </div>
            {result ? (
              <>
                <Bars figure={result} unit={unit} />
                <div className="chartSummary">
                  <span>
                    {result.matched - result.dropped} of {result.matched}{" "}
                    matching rows used
                  </span>
                  <span>
                    {result.missing} missing ·{" "}
                    {result.groups > result.rows.length
                      ? "Showing " + result.rows.length + " of "
                      : ""}
                    {result.groups} groups
                  </span>
                </div>
                <h4>Chart data</h4>
                <ResultTable f={result} d={d} />
                <div className="methodInfo">
                  <strong>Source &amp; method</strong>
                  <p>
                    {d.credit} · {d.license} · Revision {d.rev}
                  </p>
                  <p>{method(d, q)}</p>
                  <QueryDetails d={d} q={q} />
                </div>
              </>
            ) : (
              <p className="chartPlaceholder">
                {busy
                  ? "Preparing chart…"
                  : "Adjust the settings to preview chart values."}
              </p>
            )}
          </div>
          <section className="labPanel chartSetup">
            {builderFields(d, q, update)}
            {initialFigure && result && initialFigure.rev !== d.rev && (
              <p>
                Applied the saved revision {initialFigure.rev} settings to
                revision {d.rev}.
              </p>
            )}
            {initialFigure && result && initialFigure.rev === d.rev && (
              <p className="rebuild">
                {Object.entries(initialFigure.query).some(
                  ([key, v]) => q[key as keyof Query] !== v,
                )
                  ? "Previewing a different query."
                  : result.rows.length === initialFigure.rows.length &&
                      result.rows.every(({ label, value, count }, j) => {
                        const row = initialFigure.rows[j];
                        return (
                          row.value === value &&
                          label === row.label &&
                          count === row.count
                        );
                      })
                    ? "Rebuilt values match the saved chart."
                    : "Rebuilt values differ. Check the saved steps."}
              </p>
            )}
          </section>
        </div>
      ) : tab === "SQL" ? (
        grid && <SqlView sheet={d} rows={grid.values} />
      ) : (
        grid && (
          <DataGrid
            d={d}
            grid={grid}
            ready={ready}
            toast={toast}
            edit={!readOnly && !previous && d.rev < 100}
            save={(revision, signal) => commit(revision, src.title, signal)}
          />
        )
      )}
      {!!saved.length && (
        <div className="savedCharts">
          <h3>Saved charts · {saved.length}</h3>
          {saved.map((i) => (
            <button
              className="row"
              key={i.id}
              onClick={() => show("details", i)}
            >
              <ChartNoAxesColumn />
              <span>
                {i.title}
                <small>
                  {i.figure!.rows[0].label} · {display(i.figure!.rows[0].value)}{" "}
                  {measureUnit(d, i.figure!.query)} ·{" "}
                  {method(d, i.figure!.query)}
                </small>
              </span>
              <ArrowUpRight className="push" />
            </button>
          ))}
        </div>
      )}
    </>
  );
}
async function check(props: Props, next: Project, signal: AbortSignal) {
  if (props.readOnly || !props.ready)
    throw Error("Check your access and wait for the current save.");
  if (next.items.length > 10000)
    throw Error("The project has reached its item limit.");
  const items = next.items
    .filter((i) => i.sheet || i.figure)
    .map(({ id, sheet, figure }) => ({ id, sheet, figure }));
  await execute({ kind: "check", items }, signal);
  signal.throwIfAborted();
  try {
    await props.verify();
  } catch {
    throw Error(
      "Could not confirm edit access. Check your workspace and reload.",
    );
  }
  signal.throwIfAborted();
}
export default function DataLab(props: Props) {
  const { p, initial, ready, readOnly, privateMode } = props;
  const saved = p.items.filter((i): i is Saved => !!i.sheet).reverse();
  const requested = p.items.find((i) => i.id === initial);
  const [active, select] = useState(
    requested?.figure?.source ?? requested?.id ?? "",
  );
  const original = saved.find((x) => x.id === requested?.figure?.source);
  const src = saved.find((i) => i.id === active) ?? saved[0];
  const [importing, open] = useState(initial === "import");
  const current = useRef(p),
    page = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    current.current = p;
  }, [p]);
  useLayoutEffect(() => {
    if (page.current) page.current.scrollTop = 0;
  }, [src?.id, importing]);
  async function commit(sheet: Dataset, title: string, signal: AbortSignal) {
    const revision = item(
      "data",
      title,
      "Dataset revision " +
        sheet.rev +
        " · " +
        sheet.credit +
        " · " +
        sheet.fields.map(fieldName).join(", "),
      { sheet },
    );
    if (sheet.rev === 1) revision.id = sheet.root;
    const next = { ...p, items: [...p.items, revision] };
    await check(props, next, signal);
    if (p !== current.current)
      throw Error("Project changed. Check this table and retry.");
    if (sheet.rev > 1 && src) clearDraft(src.sheet);
    props.update(next);
    open(false);
    select(revision.id);
    if (sheet.rev !== 1)
      props.toast(
        "Revision " +
          sheet.rev +
          " added. Older charts keep their original values.",
      );
  }
  return (
    <div className="dataLab" ref={page}>
      <div className="labWidth">
        {!src || importing ? (
          readOnly ? (
            <p>There are no datasets here. An editor can import a CSV.</p>
          ) : (
            <CsvPreview
              blank={importing}
              exit={src ? () => open(false) : undefined}
              save={commit}
              ready={ready}
              privateMode={privateMode}
            />
          )
        ) : (
          <>
            <div className="labHead">
              <div className="labTitle">
                <h2>Data lab</h2>
                <Database />
                <select
                  value={src.id}
                  onChange={(e) => select(e.target.value)}
                  aria-label="Dataset revision"
                >
                  {saved.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.title} · r{i.sheet.rev}
                    </option>
                  ))}
                </select>
              </div>
              {!readOnly && (
                <button className="secondary" onClick={() => open(true)}>
                  <Upload />
                  Import CSV
                </button>
              )}
            </div>
            <Workspace
              key={src.id}
              src={src}
              props={props}
              commit={commit}
              initialFigure={
                original?.sheet.root === src.sheet.root &&
                src.sheet.rev >= original.sheet.rev
                  ? requested?.figure
                  : undefined
              }
            />
          </>
        )}
      </div>
    </div>
  );
}
