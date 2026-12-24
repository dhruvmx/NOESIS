import { useDecision } from "./interaction";
import { useLayoutEffect, useState, useRef, type KeyboardEvent } from "react";
import { Copy, Download, Table2, Plus, Check } from "lucide-react";
import type { GridData } from "./analysis";
import { download } from "./domain";
import { copied, safeCsv } from "./csv";
import { address, display, fieldName, type Dataset } from "./tableModel";
import { useCalculation } from "./useCalculation";
import { execute } from "./tableJobs";

type Point = [number, number];
// Keep unsaved work attached to this in-memory revision across view changes.
// No second copy in local/session storage. A session reload drops these drafts.
const drafts = new WeakMap<
  Dataset,
  { changes: Dataset; data: GridData; cell: Point; input?: string }
>();
export const hasDraft = (d: Dataset) => drafts.has(d);
export const clearDraft = (d: Dataset) => drafts.delete(d);
export default function DataGrid({
  d,
  grid,
  edit,
  save,
  ready,
  toast,
}: {
  d: Dataset;
  grid: GridData;
  edit: boolean;
  save: (d: Dataset, signal: AbortSignal) => Promise<void>;
  ready: boolean;
  toast: (s: string) => void;
}) {
  const { ask, panel } = useDecision();
  const draft = edit ? drafts.get(d) : undefined;
  const [changes, apply] = useState(draft?.changes ?? d),
    [data, show] = useState(draft?.data ?? grid);
  const [cell, move] = useState<Point>(draft?.cell ?? [0, 0]),
    [anchor, mark] = useState<Point>(draft?.cell ?? [0, 0]),
    [input, write] = useState<string | undefined>(draft?.input);
  const [name, title] = useState(""),
    [unit, setUnit] = useState("");
  const { busy, start, status, fail } = useCalculation();
  const [r, c] = cell,
    field = changes.fields[c],
    id = address(r, c),
    rows = data.values.length;
  const form = useRef<HTMLInputElement>(null),
    region = useRef<HTMLDivElement>(null);
  const focusCell = useRef(false);
  useLayoutEffect(() => {
    if (focusCell.current) {
      focusCell.current = false;
      region.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
    }
  });
  const page = Math.floor(r / 40) * 40;
  const sourceValue = changes.edits[id] ?? data.records[r][c] ?? "";
  const pending = input !== undefined && input !== sourceValue;
  const dirty = changes !== d;
  useLayoutEffect(() => {
    if (!edit) return;
    if (!pending && !dirty) {
      clearDraft(d);
      return;
    }
    drafts.set(d, { changes, data, cell, input });
  }, [edit, d, changes, data, cell, input, dirty, pending]);
  function select(row: number, col: number, extend = false, focus = false) {
    if (busy) return;
    if (pending) {
      fail("Apply the edit or press Escape in the formula bar first.");
      form.current?.focus();
      return;
    }
    write(undefined);
    const at: Point = [
      Math.max(0, Math.min(rows - 1, row)),
      Math.max(0, Math.min(changes.fields.length - 1, col)),
    ];
    move(at);
    if (!extend) mark(at);
    focusCell.current = focus;
  }
  const top = Math.min(r, anchor[0]),
    bottom = Math.max(r, anchor[0]),
    left = Math.min(c, anchor[1]),
    right = Math.max(c, anchor[1]);
  const range =
    top === bottom && left === right
      ? id
      : address(top, left) + "–" + address(bottom, right);
  async function copy() {
    const text = data.values
      .slice(top, bottom + 1)
      .map((row) =>
        row
          .slice(left, right + 1)
          .map(copied)
          .join("\t"),
      )
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      toast("Copied " + range);
    } catch {
      fail(
        "Clipboard unavailable. Allow clipboard access or export the safe CSV.",
      );
    }
  }
  function key(e: KeyboardEvent) {
    const k = e.key;
    if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === "c") {
      e.preventDefault();
      void copy();
      return;
    }
    if (edit && (k === "Enter" || k === "F2")) {
      e.preventDefault();
      form.current?.select();
      return;
    }
    const next: Record<string, Point> = {
      ArrowDown: [r + 1, c],
      ArrowUp: [r - 1, c],
      ArrowLeft: [r, c - 1],
      ArrowRight: [r, c + 1],
      Home: [e.ctrlKey ? 0 : r, 0],
      End: [e.ctrlKey ? rows - 1 : r, changes.fields.length - 1],
      PageUp: [r - 40, c],
      PageDown: [r + 40, c],
    };
    if (Object.hasOwn(next, k)) {
      e.preventDefault();
      select(...next[k], e.shiftKey, true);
    }
  }
  function preview(next: Dataset, at: Point) {
    void start("Recalculating…", async (signal) => {
      const result = await execute({ kind: "run", sheet: next }, signal);
      signal.throwIfAborted();
      apply(next);
      show(result);
      write(undefined);
      move(at);
      mark(at);
      title("");
      setUnit("");
      focusCell.current = true;
    });
  }
  function update(fill = false) {
    const edits = { ...changes.edits };
    for (let j = r; j < (fill ? rows : r + 1); j++) {
      const v = input ?? sourceValue,
        ref = address(j, c);
      const value =
        fill && v.startsWith("=")
          ? v.replace(
              /\b([A-T])(\d+)\b/gi,
              (_, letter, n) => letter + (Number(n) + j - r),
            )
          : v;
      if (value === (data.records[j][c] ?? "")) delete edits[ref];
      else edits[ref] = value;
    }
    preview({ ...changes, edits }, cell);
  }
  const actions = edit ? (
    <div className="labActions">
      {(dirty || pending) && (
        <button
          className="bare"
          onClick={() => {
            apply(d);
            show(grid);
            move([0, 0]);
            mark([0, 0]);
            write(undefined);
            fail("");
          }}
        >
          Discard edits
        </button>
      )}
      <button
        className="primary"
        disabled={!dirty || pending || !!busy || !ready}
        onClick={() =>
          void start("Checking revision…", (signal) =>
            save({ ...changes, rev: d.rev + 1 }, signal),
          )
        }
      >
        <Check />
        Save revision {d.rev + 1}
      </button>
    </div>
  ) : (
    <small>Read-only revision</small>
  );
  return (
    <section className="labPanel gridPanel">
      <div className="labHead">
        <h3>
          <Table2 />
          {rows} rows · {changes.fields.length} columns
        </h3>
        {actions}
      </div>
      {edit && (
        <>
          <div className="formulaLine">
            <strong>{id}</strong>
            <span>ƒx</span>
            <input
              ref={form}
              aria-label="Cell value or formula"
              maxLength={256}
              disabled={!!busy}
              value={input ?? sourceValue}
              onChange={(e) => {
                write(e.target.value);
                fail("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  update();
                }
                if (e.key === "Escape") {
                  write(undefined);
                  fail("");
                }
              }}
            />
            <button
              className="secondary"
              disabled={!pending || !!busy}
              onClick={() => update()}
            >
              Apply
            </button>
            <button
              className="secondary"
              disabled={
                !!busy ||
                r === rows - 1 ||
                field.type !== "Number" ||
                !(input ?? sourceValue).startsWith("=")
              }
              onClick={() => update(true)}
            >
              Fill down
            </button>
          </div>
          <div className="labActions hints">
            <small>
              {field.name} · {field.type} {field.unit} · Original{" "}
              {data.records[r][c] || "blank"}
            </small>
            <details>
              <summary>Formulas &amp; keys</summary>
              <p>
                Data starts at row 1. Use arrows to move, Shift + arrows to
                select and Ctrl or ⌘ + C to copy. Enter edits a cell. Escape
                cancels a pending edit.
              </p>
              <p>
                Numeric cells accept =C1-B1, =SUM(B1:B3), AVERAGE, MIN, MAX and
                =IF(B1&gt;5,1,0). Use a decimal point inside formulas. Match the
                output unit. Both IF branches are checked. Fill down replaces
                cells below and shifts row numbers.
              </p>
            </details>
          </div>
        </>
      )}
      {(dirty || pending) && (
        <div className="oldData">
          Unsaved table edits.{" "}
          {pending
            ? "Apply the cell edit, then save a revision."
            : "Save this revision to include your changes in charts and backups. Reloading discards the draft."}
        </div>
      )}
      {status}
      <div className="dataScroll sheetGrid" ref={region}>
        <table
          role="grid"
          aria-label="Dataset cells"
          aria-multiselectable="true"
          aria-rowcount={rows + 1}
          aria-readonly={!edit}
        >
          <thead>
            <tr>
              <th scope="col">Row</th>
              {changes.fields.map((f, j) => (
                <th key={j} scope="col">
                  <span>{String.fromCharCode(65 + j)}</span>
                  {fieldName(f)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.values.slice(page, page + 40).map((row, k) => (
              <tr key={page + k} aria-rowindex={page + k + 2}>
                <th scope="row">{page + k + 1}</th>
                {row.map((v, j) => {
                  const n = page + k,
                    ref = address(n, j),
                    selected =
                      n >= top && n <= bottom && j >= left && j <= right;
                  return (
                    <td
                      key={j}
                      role="gridcell"
                      tabIndex={n === r && j === c ? 0 : -1}
                      className={
                        (changes.edits[ref] !== undefined
                          ? "editedCell "
                          : "") +
                        (changes.fields[j].type === "Number"
                          ? "numberCell"
                          : "")
                      }
                      aria-label={ref + " · " + (v ?? "Missing")}
                      aria-selected={selected}
                      onClick={(e) => select(n, j, e.shiftKey)}
                      onDoubleClick={() => form.current?.select()}
                      onKeyDown={key}
                      title={changes.edits[ref] ?? String(v ?? "Missing")}
                    >
                      {v === null ? (
                        <em>Missing</em>
                      ) : typeof v === "number" ? (
                        display(v)
                      ) : (
                        v
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="labActions gridFoot">
        <button className="bare" onClick={copy}>
          <Copy />
          Copy {range}
        </button>
        <button
          className="secondary"
          onClick={() =>
            download(
              "table-" + d.rev + (dirty ? "-preview" : "") + ".csv",
              safeCsv(changes, data.values),
              "text/csv;charset=utf-8",
            )
          }
        >
          <Download />
          Safe CSV
        </button>
        {rows > 40 && (
          <>
            <button
              className="bare"
              disabled={!page}
              onClick={() => select(page - 40, 0, false, true)}
            >
              Previous
            </button>
            <small>
              {page + 1}–{Math.min(page + 40, rows)} of {rows}
            </small>
            <button
              className="bare"
              disabled={page + 40 >= rows}
              onClick={() => select(page + 40, 0, false, true)}
            >
              Next
            </button>
          </>
        )}
      </div>
      {edit && changes.fields.length < 20 && (
        <details>
          <summary>
            <Plus />
            Add numeric column
          </summary>
          <form
            className="appendField"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return fail("Name the new field.");
              preview(
                {
                  ...changes,
                  fields: [
                    ...changes.fields,
                    { name: name.trim(), unit: unit.trim(), type: "Number" },
                  ],
                },
                [0, changes.fields.length],
              );
            }}
          >
            <label>
              Column name
              <input
                value={name}
                maxLength={90}
                required
                onChange={(e) => title(e.target.value)}
              />
            </label>
            <label>
              Unit
              <input
                value={unit}
                maxLength={18}
                onChange={(e) => setUnit(e.target.value)}
              />
            </label>
            <button className="secondary" disabled={!!busy || pending}>
              Add column
            </button>
          </form>
        </details>
      )}
      <details>
        <summary>Original file and steps</summary>
        <p>
          {d.file} · {d.credit} · {d.license}
        </p>
        <p>
          UTF-8 ·{" "}
          {d.format.separator === ","
            ? "Comma"
            : d.format.separator === ";"
              ? "Semicolon"
              : "Tab"}{" "}
          separator · decimal {d.format.decimal} · missing values are blanks
          {d.format.missing ? " and " + d.format.missing : ""}.
        </p>
        <p>{d.fields.map((f) => fieldName(f) + " · " + f.type).join(" / ")}</p>
        <p>{Object.keys(d.edits).length} saved changes from the original.</p>
        <pre>
          {Object.entries(d.edits)
            .map(([k, v]) => k + " → " + (v || "blank"))
            .join("\n")}
        </pre>
        <p>
          Raw CSV can contain active spreadsheet formulas. Inspect it in a plain
          text editor. Use Safe CSV for spreadsheets.
        </p>
        <button
          className="secondary"
          onClick={() =>
            ask({
              title: "Download the original CSV?",
              description:
                "This file may contain active formulas. Open it in a text editor or choose Safe CSV for spreadsheets.",
              confirm: "Download original",
              proceed: () =>
                download(
                  "original-r" + d.rev + ".csv",
                  d.raw,
                  "text/csv;charset=utf-8",
                ),
            })
          }
        >
          Download raw CSV
        </button>
        {panel}
      </details>
    </section>
  );
}
