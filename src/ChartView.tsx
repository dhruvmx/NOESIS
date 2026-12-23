import { useState } from "react";
import { Table2, RefreshCw, ArrowUpRight } from "lucide-react";
import { type Item, type Project, origin, stale } from "./domain";
import {
  measureUnit,
  display,
  fieldName,
  method,
  type Dataset,
  type Result,
} from "./tableModel";
import "./chart.css";

export function Bars({
  figure: f,
  unit,
  mini = false,
}: {
  figure: Result;
  unit: string;
  mini?: boolean;
}) {
  const rows = mini ? f.rows.slice(0, 4) : f.rows;
  const lo = Math.min(0, ...rows.map((r) => r.value)),
    hi = Math.max(0, ...rows.map((r) => r.value)),
    range = hi - lo || 1;
  const baseline = (-lo / range) * 100;
  return (
    <div
      className={"researchBars" + (mini ? " compactBars" : "")}
      role="img"
      aria-label={rows
        .map((r) => r.label + " " + display(r.value) + " " + unit)
        .join(", ")}
    >
      {rows.map((r, j) => (
        <div className="resultBar" key={j}>
          <span title={r.label}>{r.label}</span>
          <div className="measureTrack">
            <i style={{ left: baseline + "%" }} />
            <b
              className={r.value < 0 ? "minus" : ""}
              style={{
                left: ((Math.min(0, r.value) - lo) / range) * 100 + "%",
                width: (Math.abs(r.value) / range) * 100 + "%",
              }}
            />
          </div>
          <span title={String(r.value)}>{display(r.value)}</span>
        </div>
      ))}
    </div>
  );
}
export function ResultTable({ d, f }: { d: Dataset; f: Result }) {
  const unit = measureUnit(d, f.query);
  return (
    <div className="resultTable">
      <table>
        <caption className="sr">Chart values and included rows</caption>
        <thead>
          <tr>
            <th scope="col">{fieldName(d.fields[f.query.group])}</th>
            <th scope="col">
              {f.query.metric}
              {unit ? " (" + unit + ")" : ""}
            </th>
            <th scope="col">Rows</th>
          </tr>
        </thead>
        <tbody>
          {f.rows.map((r, j) => (
            <tr key={j}>
              <th scope="row">{r.label}</th>
              <td title={String(r.value)}>{display(r.value)}</td>
              <td>{r.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function FigureDetails({
  i,
  p,
  open,
  pick,
  choice,
}: {
  i: Item;
  p: Project;
  open: (id: string) => void;
  pick?: (n: number) => void;
  choice: number;
}) {
  const f = i.figure,
    d = i.sheet ?? origin(i, p)?.sheet;
  const [expanded, toggle] = useState(false);
  if (!d) return <p role="alert">Dataset unavailable.</p>;
  const old = stale(i, p);
  const last =
    old && p.items.find((x) => x.sheet?.root === d.root && !stale(x, p));
  return (
    <div className="figureDetails">
      <small>
        Dataset revision {d.rev} · {d.file}
      </small>
      {old && (
        <div className="oldData" role="status">
          Stale · A newer dataset is available. This {f ? "chart" : "table"}{" "}
          keeps revision {d.rev}.
          {last && (
            <button onClick={() => open(last.id)}>
              <RefreshCw />
              Open latest revision
            </button>
          )}
        </div>
      )}
      {f && (
        <>
          <p>{method(d, f.query)}</p>
          <div className="pinnedValue">
            <strong>{f.rows[choice].label}</strong>
            <span>
              {display(f.rows[choice].value)} {measureUnit(d, f.query)} ·{" "}
              {f.rows[choice].count}{" "}
              {f.rows[choice].count === 1 ? "row" : "rows"}
            </span>
          </div>
          <Bars figure={f} unit={measureUnit(d, f.query)} />
          <button
            className="bare"
            aria-expanded={expanded}
            onClick={() => toggle(!expanded)}
          >
            <Table2 />
            {expanded ? "Hide" : "Show"} data table
          </button>
          {expanded && <ResultTable d={d} f={f} />}
          {pick && (
            <label>
              Result to cite
              <select value={choice} onChange={(e) => pick(+e.target.value)}>
                {f.rows.map((r, j) => (
                  <option value={j} key={j}>
                    {r.label} · {display(r.value)} {measureUnit(d, f.query)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      )}
      <p>
        {d.credit} · {d.license}
      </p>
      <button className="secondary" onClick={() => open(i.id)}>
        {f ? "Rebuild in Data lab" : "Open in Data lab"}
        <ArrowUpRight />
      </button>
    </div>
  );
}
