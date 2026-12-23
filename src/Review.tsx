import { useState, useMemo, useRef } from "react";
import { ArrowUpRight, Check, Plus, BookOpen, ChevronDown } from "lucide-react";
import {
  fields,
  names,
  yearOf,
  type Entry,
  type RecordInfo,
} from "./bibliography";
import {
  apply,
  review,
  defaultChoice,
  type Choice,
  type Review,
  type Batch,
} from "./library";
import type { Item } from "./domain";
import type { Shared } from "./ui";

export type Props = Shared & { space?: string; saved: boolean };
export const when = (s: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(s));
export function Cover({ n }: { n: number }) {
  return (
    <span className={"bookSpine palette" + (n % 4)} aria-hidden="true">
      <svg viewBox="0 0 50 68">
        <path d="M9 10h28m-28 4h17" stroke="currentColor" opacity=".86" />
        {Array.from({ length: 13 }, (_, k) =>
          n % 4 === 0 ? (
            <ellipse
              key={k}
              cx="33"
              cy="54"
              rx={9 + k * 2}
              ry={15 + k * 1.4}
              transform={"rotate(" + k * 10 + " 33 54)"}
            />
          ) : n % 4 === 1 ? (
            <path
              key={k}
              d={
                "M0 " +
                (43 + k * 2) +
                " Q16 " +
                (5 + k * 6) +
                " 30 " +
                (40 + k * 2) +
                " T60 " +
                (22 + k * 2)
              }
            />
          ) : n % 4 === 2 ? (
            <circle key={k} r={6 + k * 1.9} cx="37" cy="54" />
          ) : (
            <path
              key={k}
              d={"M" + k * 4 + " 68l14 -" + (24 + k * 1.5) + " 22 10"}
            />
          ),
        )}
      </svg>
    </span>
  );
}
function authors(e: Entry) {
  const group = e.author?.length ? e.author : e.editor;
  if (!group) return "No contributor listed";
  return group.length > 3 ? names([group[0]]) + " et al." : names(group);
}
export function Metadata({ info }: { info: RecordInfo }) {
  const e = info.entry,
    u = fields(e).url;
  return (
    <>
      <div className="publication">
        {[
          e["container-title"] || e.publisher || e.type.replaceAll("-", " "),
          yearOf(e) || "Undated",
        ]
          .filter(Boolean)
          .join("  ·  ")}
      </div>
      <h4>{e.title}</h4>
      <small>{authors(e)}</small>
      {info.notice && <p className="attention">{info.notice}</p>}
      <details className="referenceFields">
        <summary>
          Details
          <ChevronDown />
        </summary>
        <dl>
          {Object.entries(e).map(([k, v]) =>
            v === undefined ? null : (
              <div key={k}>
                <dt>{k.replaceAll("-", " ")}</dt>
                <dd>{format(v)}</dd>
              </div>
            ),
          )}
          <div>
            <dt>From</dt>
            <dd>
              {info.provider} · {when(info.fetched)}
            </dd>
          </div>
          {info.zotero && (
            <div>
              <dt>Zotero</dt>
              <dd>
                {info.zotero.library} · {info.zotero.key} · v
                {info.zotero.version}
              </dd>
            </div>
          )}
        </dl>
        {u && (
          <a href={u} target="_blank" rel="noreferrer">
            Open original <ArrowUpRight />
          </a>
        )}
      </details>
    </>
  );
}
function format(v: unknown) {
  if (v === undefined) return "—";
  if (Array.isArray(v)) return names(v) || "—";
  if (
    v &&
    typeof v === "object" &&
    "date-parts" in v &&
    Array.isArray(v["date-parts"])
  )
    return v["date-parts"].map((d) => d.join("-")).join(" – ");
  return typeof v === "object" ? JSON.stringify(v) : String(v);
}
function Comparison({ row }: { row: Review }) {
  if (!row.current) return null;
  const old = row.current,
    prev = old.record?.entry,
    next = row.info.entry;
  const remote = fields(next);
  const changes = Object.keys({ ...prev, ...next }).filter(
    (k) =>
      k !== "title" &&
      k !== "author" &&
      k !== "issued" &&
      k !== "URL" &&
      k !== "DOI",
  );
  const pairs: [string, unknown, unknown][] = [
    ["Title", old.title, remote.title],
    ["Author", old.author, remote.author],
    ["Year", old.year, remote.year],
    ["URL", old.url, remote.url],
    ["DOI", old.doi, remote.doi],
    ["Issued", prev?.issued, next.issued],
    ["Contributors", prev?.author, next.author],
    ...changes.map(
      (k) =>
        [k, prev?.[k as keyof Entry], next[k as keyof Entry]] as [
          string,
          unknown,
          unknown,
        ],
    ),
  ];
  const diff = pairs.filter(
    ([, a, b]) => JSON.stringify(a) !== JSON.stringify(b) && !!(a || b),
  );
  if (row.kind === "Removed")
    return (
      <p>
        This item is missing from the selected collections. Marking it removed
        preserves the reference, local comment and citations.
      </p>
    );
  if (row.kind === "Already linked")
    return (
      <p>
        This reference is linked to a different Zotero record. Its connection
        will stay intact.
      </p>
    );
  return (
    <div className="changes">
      {old.record?.zotero &&
        row.info.zotero &&
        old.record.zotero.collections.join(",") !==
          row.info.zotero.collections.join(",") && (
          <p>
            Collection keys ·{" "}
            {old.record.zotero.collections.join(", ") || "None"} →{" "}
            {row.info.zotero?.collections.join(", ") || "None"}
          </p>
        )}
      {diff.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Field</th>
              <th>In project</th>
              <th>Incoming</th>
            </tr>
          </thead>
          <tbody>
            {diff.map(([k, a, b]) => (
              <tr key={k}>
                <th scope="row">{k}</th>
                <td>{format(a)}</td>
                <td>{format(b)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!!row.overrides.length && (
        <p className="attention">Local fields · {row.overrides.join(", ")}</p>
      )}
    </div>
  );
}
export function Shelf({
  items,
  open,
}: {
  items: Item[];
  open: (i: Item) => void;
}) {
  const refs = items
    .filter((i) => i.kind === "reference")
    .sort((a, b) => b.updated.localeCompare(a.updated));
  return (
    <section className="shelf">
      <h3>
        <BookOpen />
        In this project <span>{refs.length}</span>
      </h3>
      {refs.length === 0 ? (
        <p>Saved references will appear here and in your library.</p>
      ) : (
        refs.slice(0, 4).map((i, n) => (
          <button key={i.id} onClick={() => open(i)}>
            <Cover n={n + 1} />
            <span>
              {i.title}
              <small>
                {[i.record?.provider || "Source", i.year]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </span>
          </button>
        ))
      )}
    </section>
  );
}
export function Result({
  info,
  index,
  ctx,
}: {
  info: RecordInfo;
  index: number;
  ctx: Props;
}) {
  const { p, show, update, saved } = ctx;
  const row = useMemo(() => review([info], p.items)[0], [info, p.items]);
  const [error, fail] = useState("");
  const [comparing, compare] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const reviewBox = useRef<HTMLDivElement>(null);
  const changed = row.kind === "Changed" || row.kind === "Duplicate";
  const close = () => {
    compare(false);
    requestAnimationFrame(() => trigger.current?.focus());
  };
  if (comparing)
    return (
      <div ref={reviewBox} className="resultReview">
        <ReviewList
          ctx={ctx}
          batch={{ rows: [info] }}
          done={close}
          cancel={close}
        />
      </div>
    );
  return (
    <div className="citationResult">
      <Cover n={index} />
      <div className="paperMain">
        <Metadata info={info} />
        {error && <p role="alert">{error}</p>}
      </div>
      {changed ? (
        <button
          className="secondary"
          ref={trigger}
          onClick={() => {
            compare(true);
            requestAnimationFrame(() =>
              reviewBox.current?.querySelector("h3")?.focus(),
            );
          }}
        >
          {row.kind === "Changed" ? "Review update" : "Compare"}
        </button>
      ) : row.current ? (
        <button
          ref={trigger}
          className="savedLink"
          title="Open saved reference"
          onClick={() => show("details", row.current)}
        >
          <Check />
          Saved
        </button>
      ) : (
        <button
          className="secondary"
          title={"Save " + info.entry.title}
          disabled={!saved}
          onClick={() => {
            try {
              update(apply(p, [row], ["keep"]));
              fail("");
            } catch (e) {
              fail(
                e instanceof Error ? e.message : "Unable to save this record.",
              );
            }
          }}
        >
          <Plus />
          Save
        </button>
      )}
    </div>
  );
}
export function ReviewList({
  ctx,
  batch,
  done,
  cancel,
}: {
  ctx: Props;
  batch: Batch;
  done: (n: number) => void;
  cancel: () => void;
}) {
  const { p, update, show, space, saved } = ctx;
  const rows = useMemo(() => review(batch.rows, p.items), [p.items, batch]);
  const [options, set] = useState<Choice[]>(() => rows.map(defaultChoice));
  const [initial] = useState(p);
  const [group, move] = useState("");
  const [error, fail] = useState("");
  const [page, toPage] = useState(0);
  const listStart = useRef<HTMLHeadingElement>(null);
  function pageTo(n: number) {
    toPage(n);
    requestAnimationFrame(() => {
      listStart.current?.focus({ preventScroll: true });
      listStart.current?.scrollIntoView({ block: "start" });
    });
  }
  const count = options.filter((v) => v !== "skip").length;
  const fresh = rows.filter((r) => r.kind === "New").length;
  const duplicate = rows.filter((r) =>
    ["Duplicate", "Repeated", "Already linked"].includes(r.kind),
  ).length;
  const unchanged = rows.filter((r) => r.kind === "Unchanged").length;
  const changed = rows.filter((r) => r.kind === "Changed").length;
  const removed = rows.filter((r) => r.kind === "Removed").length;
  const select = (i: number, v: Choice) =>
    set((old) => old.map((o, n) => (n === i ? v : o)));
  if (p !== initial)
    return (
      <div className="reviewBlock">
        <p role="alert">
          Your project changed. Review the selection again before applying.
        </p>
        <button className="secondary" onClick={cancel}>
          Close preview
        </button>
      </div>
    );
  return (
    <section className="reviewBlock">
      <div className="reviewTop">
        <h3 tabIndex={-1} ref={listStart}>
          Review references
        </h3>
        <button className="secondary" onClick={cancel}>
          Cancel preview
        </button>
      </div>
      <p role="status">
        {fresh} new · {duplicate} {duplicate === 1 ? "duplicate" : "duplicates"}{" "}
        · {changed} changed · {removed} removed · {unchanged} unchanged
      </p>
      {batch.message && <p className="scope">{batch.message}</p>}
      <p>
        Destination · <strong>{p.title}</strong>
        {space
          ? " in " +
            space +
            ". All workspace members can read and export this material."
          : " in this browser."}{" "}
        Local comments, excerpts and citations stay in place.
      </p>
      {fresh > 0 && (
        <div className="reviewTop">
          <label>
            Collection for new references
            <select value={group} onChange={(e) => move(e.target.value)}>
              <option value="">Unfiled</option>
              {p.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </label>
          <div>
            <button
              className="bare"
              onClick={() => set(rows.map(defaultChoice))}
            >
              Select new
            </button>
            <button
              className="bare"
              onClick={() => set(rows.map(() => "skip"))}
            >
              Clear
            </button>
          </div>
        </div>
      )}
      {rows.slice(page * 20, page * 20 + 20).map((row, n) => {
        const i = page * 20 + n,
          kind = row.kind;
        return (
          <div className="reviewRow" key={i}>
            <div className="reviewTop">
              <strong>{kind}</strong>
              {kind === "New" ? (
                <label className="tick">
                  <input
                    type="checkbox"
                    checked={options[i] !== "skip"}
                    onChange={(e) =>
                      select(i, e.target.checked ? "keep" : "skip")
                    }
                  />
                  Import record {i + 1}
                </label>
              ) : kind === "Repeated" ? (
                <small>Repeated in this selection</small>
              ) : kind === "Already linked" || kind === "Unchanged" ? (
                <button
                  className="bare"
                  onClick={() => show("details", row.current)}
                >
                  Open saved
                </button>
              ) : (
                <select
                  aria-label={"Action for record " + (i + 1)}
                  value={options[i]}
                  onChange={(e) => select(i, e.target.value as Choice)}
                >
                  <option value="skip">Skip</option>
                  <option value="keep">
                    {kind === "Removed"
                      ? "Mark removed"
                      : kind === "Duplicate"
                        ? "Link · keep local fields"
                        : "Update · keep local fields"}
                  </option>
                  {kind !== "Removed" && (
                    <option value="replace">Use incoming fields</option>
                  )}
                </select>
              )}
            </div>
            <Metadata info={row.info} />
            {kind !== "Unchanged" && <Comparison row={row} />}
          </div>
        );
      })}
      {rows.length > 20 && (
        <div className="reviewTop">
          <button
            className="secondary"
            disabled={!page}
            onClick={() => pageTo(page - 1)}
          >
            Previous records
          </button>
          Page {page + 1} of {Math.ceil(rows.length / 20)}
          <button
            className="secondary"
            disabled={(page + 1) * 20 >= rows.length}
            onClick={() => pageTo(page + 1)}
          >
            Next records
          </button>
        </div>
      )}
      <div className="applyBar">
        {error && <p role="alert">{error}</p>}
        <span>{count} selected</span>
        <button
          className="primary"
          disabled={!saved || !count}
          onClick={() => {
            try {
              update(apply(p, rows, options, group || undefined));
              done(count);
            } catch (e) {
              fail(
                e instanceof Error ? e.message : "Cannot save this selection.",
              );
            }
          }}
        >
          Apply changes
        </button>
      </div>
    </section>
  );
}
