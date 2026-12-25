import { siteCitation } from "./atlasModel";
import { FigureDetails } from "./ChartView";
import { useState } from "react";
import {
  Network,
  Layers,
  ArrowUpRight,
  Quote,
  PenLine,
  Waypoints,
  Star,
  MapPin,
  Trash2,
  Plus,
  BookOpen,
  Minus,
} from "lucide-react";
import {
  pageText,
  origin,
  locator,
  item,
  connect,
  type Item,
  type Box,
  type Project,
} from "./domain";
import {
  Chart,
  IconButton,
  labels,
  Photo,
  Prose,
  Row,
  type Shared,
} from "./ui";

import { PdfPage } from "./PdfPage";
export function Reader({
  position,
  data,
  notebook,
  atlas,
  graph,
  readOnly,
  p,
  update,
  i,
  b,
  show,
  put,
  add,
  cite,
  close,
}: Shared & {
  i: Item;
  position?: number;
  graph?: () => void;
  b?: Box;
  close: () => void;
  put: (i: Item, again?: boolean) => void;
  add: (i: Item, p: Project) => void;
  notebook: (id: string) => void;
  atlas: (id: string) => void;
  data: (id: string) => void;
  cite: (i: Item, n?: number) => void;
}) {
  const [choice, pick] = useState(position ?? 0);
  const [page, setPage] = useState(i.anchor?.page || 1);
  const [quote, setQuote] = useState<{ start: number; quote: string }>();
  const [comment, note] = useState("");
  const [warning, warn] = useState("");
  const a = i.anchor,
    source = origin(i, p),
    original = source && pageText(source, page);
  const links = p.links.filter((l) => l.from === i.id || l.to === i.id);
  const isPlaced = p.boxes.find((x) => x.item === i.id);
  const isSource = i.kind === "reference";
  const editions = source
    ? p.items.filter((x) => (x.family || x.id) === (source.family || source.id))
    : [];
  function select(hit: { start: number; quote: string }) {
    const valid = hit.quote.trim() && hit.quote.length <= 10000;
    warn(hit.quote.length > 10000 ? "Select up to 10,000 characters." : "");
    setQuote(valid ? hit : undefined);
  }
  function highlight() {
    if (
      !quote ||
      !original ||
      original.slice(quote.start, quote.start + quote.quote.length) !==
        quote.quote
    )
      return;
    const passage = item("passage", quote.quote.trim().slice(0, 72), comment, {
      anchor: { ...quote, source: i.id, page, revision: i.edition || 1 },
      group: i.group,
    });
    add(passage, {
      ...p,
      links: [...p.links, connect(passage.id, i.id, "Derived from")],
    });
  }
  const date = new Date(i.updated);
  return (
    <div className={source?.pdf ? "readingDesk" : "plainDesk"}>
      {source?.pdf && (
        <PdfPage
          source={source}
          page={page}
          hit={a || quote}
          select={select}
          go={
            isSource
              ? (n) => {
                  setPage(n);
                  setQuote(undefined);
                  note("");
                  warn("");
                }
              : undefined
          }
        />
      )}
      <div className="reader">
        {source?.pdf && (
          <div className="fileStamp">
            <Layers />
            Edition {source.edition} · {source.file}
          </div>
        )}
        <div className="hrow">
          <h2>{i.title}</h2>
          {!readOnly && (
            <>
              <IconButton
                I={Star}
                name="Star item"
                active={!!i.starred}
                action={() =>
                  update({
                    ...p,
                    items: p.items.map((j) =>
                      j.id === i.id ? { ...i, starred: !i.starred } : j,
                    ),
                  })
                }
              />
              {!i.figure && !i.sheet && !i.book && !i.site && (
                <IconButton
                  I={PenLine}
                  name="Edit item"
                  action={() => show("edit", i)}
                />
              )}
            </>
          )}
        </div>
        <small>
          {[p.groups.find((g) => g.id === i.group)?.title, i.author, i.year]
            .filter(Boolean)
            .join(" · ")}
        </small>
        {i.citationTitle && <p>{i.citationTitle}</p>}
        {i.record && (
          <section className="sourceRecord">
            <strong>
              {i.record.provider} · {i.record.entry.type.replaceAll("-", " ")}
            </strong>
            <small>
              {[
                i.record.entry["container-title"],
                i.record.entry.volume,
                i.record.entry.page,
              ]
                .filter(Boolean)
                .join(" · ")}
            </small>
            <small>
              Retrieved {new Date(i.record.fetched).toLocaleDateString()} ·{" "}
              {i.doi || i.record.entry.id}
            </small>
            {i.record.zotero && (
              <small>
                {i.record.zotero.library} · {i.record.zotero.key} · Version{" "}
                {i.record.zotero.version}
                {!i.record.zotero.collections.length
                  ? " · Removed from selection"
                  : ""}
              </small>
            )}
            {i.record.notice && <p role="alert">{i.record.notice}</p>}
            {!i.pdf && !i.pages && !i.body && (
              <p>Reference only. No full text was imported.</p>
            )}
          </section>
        )}
        {i.comment && (
          <section>
            <h3 className="taskLabel">Local comment</h3>
            <p style={{ whiteSpace: "pre-wrap" }}>{i.comment}</p>
          </section>
        )}
        {(i.illustration || i.image) && (
          <>
            <Photo i={i} captioned />
            {i.illustration && <small>AI-generated concept image</small>}
          </>
        )}
        {i.url && (
          <a target="_blank" rel="noreferrer" href={i.url}>
            Open original at {new URL(i.url).hostname}
            <ArrowUpRight />
          </a>
        )}
        {i.site && (
          <section className="geoRecord">
            <p>{i.body}</p>
            <small>{siteCitation(i.site, i.study)}</small>
            <p>Historical county estimate. Street conditions can differ.</p>
            <button className="secondary" onClick={() => atlas(i.id)}>
              {i.study ? "Open shadow study" : "Open in Atlas"}
            </button>
          </section>
        )}
        {i.book && (
          <>
            <button className="primary" onClick={() => notebook(i.id)}>
              Open notebook
            </button>
            <p>
              Input revision {i.book.rev} ·{" "}
              {i.book.run ? "Saved output" : "Unrun draft"}
            </p>
          </>
        )}
        {(i.sheet || i.figure) && (
          <FigureDetails
            i={i}
            p={p}
            open={data}
            choice={choice}
            pick={readOnly ? undefined : pick}
          />
        )}
        {i.chart && <Chart i={i} />}
        {!i.figure &&
          !i.sheet &&
          !i.book &&
          !i.site &&
          i.body &&
          (!isSource || i.pages) && <Prose text={i.body} />}
        {isSource && original !== undefined && (
          <section>
            {!i.pdf && i.pages && i.pages.length > 1 && (
              <label>
                Transcript page
                <select
                  value={page}
                  onChange={(e) => {
                    setPage(+e.target.value);
                    setQuote(undefined);
                    note("");
                    warn("");
                  }}
                >
                  {i.pages.map((_, n) => (
                    <option key={n} value={n + 1}>
                      Page {n + 1} of {i.pages!.length}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {(i.pdf || i.file?.toLowerCase().endsWith(".pdf")) && (
              <div className="editions">
                {editions.length > 1 && (
                  <select
                    aria-label="View edition"
                    value={i.id}
                    onChange={(e) =>
                      show(
                        "details",
                        editions.find((x) => x.id === e.target.value),
                      )
                    }
                  >
                    {editions.map((x) => (
                      <option value={x.id} key={x.id}>
                        Edition {x.edition || 1} · {x.title}
                      </option>
                    ))}
                  </select>
                )}
                {!readOnly && (
                  <button
                    className="secondary"
                    onClick={() => show("edition", i)}
                  >
                    <Plus />
                    Add revised PDF
                  </button>
                )}
                {!i.pdf && (
                  <small>
                    This source contains text only. The original PDF is
                    unavailable.
                  </small>
                )}
              </div>
            )}
            {!!original && (
              <>
                <h3 className="taskLabel">Page text</h3>
                <small>
                  Select a passage with the pointer or Shift + arrow keys.
                </small>
                <textarea
                  key={page}
                  rows={Math.min(
                    8,
                    Math.max(3, Math.ceil(original.length / 36)),
                  )}
                  aria-label="Page text"
                  aria-readonly="true"
                  spellCheck={false}
                  inputMode="none"
                  onBeforeInput={(e) => e.preventDefault()}
                  onChange={(e) => {
                    e.currentTarget.value = original;
                  }}
                  onCut={(e) => e.preventDefault()}
                  onPaste={(e) => e.preventDefault()}
                  onDrop={(e) => e.preventDefault()}
                  className="sourceText"
                  value={original}
                  onSelect={(e) => {
                    const {
                      selectionStart: start,
                      selectionEnd: end,
                      value,
                    } = e.currentTarget;
                    // Native textarea values normalize CRLF. Retain legacy offsets.
                    const index = (n: number) => {
                      if (!original.includes("\r")) return n;
                      let pos = 0;
                      for (let k = 0; k < n; k++)
                        pos += original.startsWith("\r\n", pos) ? 2 : 1;
                      return pos;
                    };
                    if (value || start !== end)
                      select({
                        start: index(start),
                        quote: original.slice(index(start), index(end)),
                      });
                  }}
                />
                {!readOnly && (
                  <>
                    {warning && <p role="alert">{warning}</p>}
                    <button
                      className="bare"
                      onClick={() => {
                        const s = original.slice(0, 10000);
                        select({ start: 0, quote: s });
                      }}
                    >
                      <Quote />
                      Select{" "}
                      {original.length > 10000
                        ? "first 10,000 characters"
                        : "whole passage"}
                    </button>
                    {quote && (
                      <div className="capture">
                        <p>
                          <mark>{quote.quote}</mark>
                        </p>
                        <label>
                          Interpretation
                          <textarea
                            maxLength={100000}
                            value={comment}
                            placeholder="What does this show?"
                            onChange={(e) => note(e.target.value)}
                          />
                        </label>
                        <button className="primary" onClick={highlight}>
                          Save highlight
                        </button>{" "}
                        <button
                          className="secondary"
                          onClick={() => setQuote(undefined)}
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </>
                )}
              </>
            )}
            {!original && source?.pages && (
              <p>No selectable text on this page.</p>
            )}
          </section>
        )}
        {a && (
          <>
            {original ? (
              <>
                <small>
                  {locator(i)} · Source revision {a.revision}
                </small>
                <div className="sourceText">
                  {a.start > 95
                    ? "…" +
                      original
                        .slice(a.start - 95, a.start)
                        .replace(/^\S*\s/, "")
                    : original.slice(0, a.start)}
                  <mark>{a.quote}</mark>
                  {original.slice(
                    a.start + a.quote.length,
                    a.start + a.quote.length + 110,
                  )}
                  {original.length > a.start + a.quote.length + 110 ? "…" : ""}
                </div>
                <Row
                  i={source!}
                  meta="See source"
                  onClick={() => show("details", source)}
                />
              </>
            ) : (
              <p role="alert">This source or exact passage is unavailable.</p>
            )}
          </>
        )}
        {i.tags && <small>{i.tags}</small>}
        {!!i.audit?.length && (
          <details className="metadata">
            <summary>Metadata history ({i.audit.length})</summary>
            {i.audit
              .slice()
              .reverse()
              .map((c, n) => (
                <div key={n}>
                  <strong>
                    {c.field === "citationTitle" ? "Citation title" : c.field}
                  </strong>
                  <small>{new Date(c.at).toLocaleString()}</small>
                  {c.before || "Empty"} → {c.after || "Empty"}
                </div>
              ))}
          </details>
        )}
        {i.rights && <small>{i.rights}</small>}
        <div className="actions">
          {!readOnly && source && (
            <button className="primary" onClick={() => cite(i, choice)}>
              <BookOpen />
              {i.figure ? "Cite result in brief" : "Cite in brief"}
            </button>
          )}
          {(!readOnly || isPlaced) && (
            <button className="secondary" onClick={() => put(i)}>
              <MapPin />
              {isPlaced ? "Show on canvas" : "Add to canvas"}
            </button>
          )}
          {!readOnly && (
            <button className="secondary" onClick={() => show("connect", i)}>
              <Waypoints />
              Connect
            </button>
          )}
        </div>
        {graph && (
          <button className="bare" onClick={graph}>
            <Network />
            View in graph
          </button>
        )}
        <h3 className="taskLabel">Connections ({links.length})</h3>
        {links.map((l) => {
          const other = p.items.find(
            (v) => v.id === (l.from === i.id ? l.to : l.from),
          )!;
          return (
            <div className="hrow" key={l.id}>
              <Row
                i={other}
                meta={
                  (l.from === i.id ? "→ " : "← ") +
                  l.kind +
                  (l.why ? " · " + l.why : "")
                }
                onClick={() => show("details", other)}
              />
              {!readOnly && (
                <IconButton
                  I={PenLine}
                  name="Edit connection"
                  action={() =>
                    show(
                      "connect",
                      p.items.find((j) => j.id === l.from),
                      undefined,
                      l,
                    )
                  }
                />
              )}
            </div>
          );
        })}
        {!links.length && !readOnly && (
          <small>
            Connect this {labels[i.kind].toLowerCase()} to another item to see
            it here.
          </small>
        )}
        <div className="rule" />
        {!readOnly && isPlaced && (
          <button className="bare" onClick={() => put(i, true)}>
            <Plus />
            Place another copy
          </button>
        )}
        {!readOnly && b && (
          <button
            className="bare"
            onClick={() => {
              update({ ...p, boxes: p.boxes.filter((x) => x.id !== b.id) });
              close();
            }}
          >
            <Minus />
            Remove this placement
          </button>
        )}
        {!readOnly && i.kind !== "question" && (
          <button className="danger bare" onClick={() => show("remove", i)}>
            <Trash2 />
            Delete from project
          </button>
        )}
        <small>Updated {date.toLocaleString()}</small>
      </div>
    </div>
  );
}
