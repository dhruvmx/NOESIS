import { useState, useRef } from "react";
import {
  ArrowUp,
  ArrowDown,
  Trash2,
  BookMarked,
  ArrowUpRight,
  Star,
  Search,
  Plus,
  MapPin,
  PenLine,
  Eye,
  Quote,
} from "lucide-react";
import {
  type Item,
  type Project,
  compile,
  matches,
  citation,
  citationRights,
  stale,
  origin,
} from "./domain";
import { Prose, Row, labels, Glyph, IconButton, type Shared } from "./ui";
import {
  blocks,
  markers,
  joinBlocks,
  toDisplay,
  fromDisplay,
  type Block,
  type BlockType,
} from "./blocks";
export type View =
  | "Canvas"
  | "Graph"
  | "List"
  | "Brief"
  | "Discover"
  | "Ask"
  | "Data"
  | "Notebook"
  | "Atlas"
  | "Library"
  | "Starred"
  | "Archive"
  | "Collection";
export function Library({
  readOnly,
  p,
  show,
  update,
  view,
  group,
  projects,
  visit,
  discover,
  put,
}: Shared & {
  view: View;
  group: string;
  projects: Project[];
  discover: () => void;
  visit: (p: Project, i?: Item) => void;
  put: (i: Item) => void;
}) {
  const [q, search] = useState(""),
    [kind, filter] = useState(""),
    [sort, order] = useState("recent");
  const [page, toPage] = useState(0);
  const global = view === "Starred" || view === "Library";
  const placed = new Set(p.boxes.map((b) => b.item));
  const items = (global ? projects.filter((x) => !x.archived) : [p])
    .flatMap((x) =>
      x.items
        .filter(
          (i) =>
            matches(i, q) &&
            (!kind || i.kind === kind) &&
            (view !== "Collection" || i.group === group) &&
            (view !== "Starred" || i.starred),
        )
        .map((i) => ({ i, x })),
    )
    .sort((a, b) =>
      sort === "recent"
        ? b.i.updated.localeCompare(a.i.updated)
        : a.i.title.localeCompare(b.i.title),
    );
  const pages = Math.ceil(items.length / 50),
    offset = Math.min(page, Math.max(0, pages - 1)) * 50;
  const title =
    view === "Collection"
      ? p.groups.find((g) => g.id === group)?.title
      : view === "List"
        ? "Project items"
        : view;
  return (
    <div className="scroll">
      <section className="library">
        <div className="hrow">
          <h2>{title}</h2>
          <span className="count">{items.length}</span>
          {!readOnly && view === "Library" && (
            <button className="primary push" onClick={discover}>
              <Plus />
              Find sources
            </button>
          )}
          {!readOnly && view === "Collection" && (
            <button className="secondary push" onClick={() => show("groups")}>
              Edit collection
            </button>
          )}
        </div>
        <div className="filters">
          <div className="find">
            <Search />
            <input
              aria-label="Filter items"
              value={q}
              onChange={(e) => {
                toPage(0);
                search(e.target.value);
              }}
              placeholder="Find an item…"
            />
          </div>
          <select
            aria-label="Filter by type"
            value={kind}
            onChange={(e) => {
              toPage(0);
              filter(e.target.value);
            }}
          >
            <option value="">All types</option>
            {Object.entries(labels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select
            aria-label="Sort items"
            value={sort}
            onChange={(e) => {
              toPage(0);
              order(e.target.value);
            }}
          >
            <option value="recent">Recent first</option>
            <option value="alpha">Title A–Z</option>
          </select>
        </div>
        {!items.length && (
          <div className="empty">
            <BookMarked />
            <h3>
              {q || kind
                ? "No matches"
                : view === "Starred"
                  ? "No starred items yet"
                  : "This collection is empty"}
            </h3>
            <p>
              {q || kind
                ? "Try another term or clear the filters."
                : view === "Starred"
                  ? "Select the star beside a library item to keep it here."
                  : "Edit an item to move it here, or add a source."}
            </p>
            {!readOnly && !q && !kind && view !== "Starred" && (
              <button className="primary" onClick={() => show("reference")}>
                Add a source
              </button>
            )}
          </div>
        )}
        {pages > 1 && (
          <div className="pages">
            <span aria-live="polite">
              {offset + 1}–{offset + Math.min(50, items.length - offset)} of{" "}
              {items.length}
            </span>
            <button
              className="secondary push"
              disabled={!offset}
              onClick={() => toPage(offset / 50 - 1)}
            >
              Previous
            </button>
            <select
              aria-label="Results page"
              value={offset / 50 + 1}
              onChange={(e) => toPage(+e.target.value - 1)}
            >
              {Array.from({ length: pages }, (_, k) => (
                <option key={k} value={k + 1}>
                  {k + 1}
                </option>
              ))}
            </select>
            <button
              className="secondary"
              disabled={offset + 50 >= items.length}
              onClick={() => toPage(offset / 50 + 1)}
            >
              Next
            </button>
          </div>
        )}
        {items.slice(offset, offset + 50).map(({ i, x }) => (
          <div key={x.id + i.id} className="listrow">
            <button onClick={() => visit(x, i)} className="listitem">
              <Glyph i={i} />
              <span>
                <strong>{i.title}</strong>
                <small>
                  {[
                    i.site
                      ? (i.study ? "Shadow study" : "Atlas") +
                        " · FIPS " +
                        i.site.code
                      : i.book
                        ? "Notebook · revision " + i.book.rev
                        : i.sheet
                          ? "Dataset · revision " + i.sheet.rev
                          : i.figure
                            ? "Chart · revision " + i.figure.rev
                            : i.record?.provider || labels[i.kind],
                    stale(i, x) ? "Stale" : undefined,
                    global
                      ? x.title
                      : x.groups.find((g) => g.id === i.group)?.title,
                    i.edition && "Ed. " + i.edition,
                    i.record?.notice,
                    i.author,
                    i.year,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </span>
            </button>
            {x.id === p.id && (!readOnly || placed.has(i.id)) && (
              <IconButton
                I={placed.has(i.id) ? MapPin : Plus}
                name={
                  placed.has(i.id) ? "Locate " + i.title : "Place " + i.title
                }
                action={() => put(i)}
              />
            )}
            {!readOnly && (
              <IconButton
                I={Star}
                name={(i.starred ? "Unstar " : "Star ") + i.title}
                active={!!i.starred}
                action={() =>
                  update({
                    ...x,
                    items: x.items.map((j) =>
                      j.id === i.id ? { ...j, starred: !i.starred } : j,
                    ),
                  })
                }
              />
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
export function Brief({
  readOnly,
  p,
  update,
  show,
  initialPreview = false,
}: Shared & { initialPreview?: boolean }) {
  const [preview, toggle] = useState(!!readOnly || initialPreview),
    [choosing, choose] = useState(false);
  const [q, search] = useState("");
  const editor = useRef<HTMLTextAreaElement>(null);
  const { refs, positions, keys, body, warnings } = compile(p, true);
  const numbers = useRef<string[]>([]);
  for (const key of keys)
    if (!numbers.current.includes(key)) numbers.current.push(key);
  const plain = toDisplay(p.brief, numbers.current);
  const storeText = (s: string) => fromDisplay(s, numbers.current);
  const [structured, switchMode] = useState(false);
  const [documentBlocks, setBlocks] = useState<Block[]>([]);
  const active = useRef(0);
  const fields = useRef<(HTMLTextAreaElement | null)[]>([]);
  const parts = !structured
    ? []
    : joinBlocks(documentBlocks) === plain
      ? documentBlocks
      : blocks(plain);
  function apply(next: Block[], merge = false) {
    const brief = storeText(joinBlocks(next));
    if (brief.length > 2500000) return;
    setBlocks(next);
    update({ ...p, brief }, merge ? "brief" + p.id : undefined);
  }
  function edit(n: number, patch: Partial<Block>, merge = false) {
    apply(
      parts.map((b, k) => (k === n ? { ...b, ...patch } : b)),
      merge,
    );
  }
  function change(target: number, next: Block[]) {
    const separators = parts.map((b) => b.separator);
    const normalized = next.map((b, k) => ({
      ...b,
      separator: k === next.length - 1 ? "" : separators[k] || "\n\n",
    }));
    apply(normalized);
    active.current = target;
    requestAnimationFrame(() => fields.current[target]?.focus());
  }
  function shift(n: number, step: number) {
    const next = parts.slice();
    next.splice(n + step, 0, ...next.splice(n, 1));
    change(n + step, next);
  }
  const candidates = choosing
    ? p.items.filter(
        (i) =>
          (i.kind === "reference" || i.anchor || i.figure || i.site) &&
          origin(i, p) &&
          matches(i, q),
      )
    : [];
  function insert(i: Item) {
    const n = structured ? Math.min(active.current, parts.length - 1) : 0;
    const el = structured ? fields.current[n] : editor.current;
    if (!el) return;
    const from = el.selectionStart,
      to = el.selectionEnd;
    if (!numbers.current.includes(i.id)) numbers.current.push(i.id);
    const token = "[^" + (numbers.current.indexOf(i.id) + 1) + "]";
    const value = el.value.slice(0, from) + token + el.value.slice(to);
    if (structured) edit(n, { body: value });
    else update({ ...p, brief: storeText(value) });
    choose(false);
    search("");
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(from + token.length, from + token.length);
    });
  }
  return (
    <div className="scroll">
      <div className="document">
        <div className="hrow">
          <h2>Brief</h2>
          {!preview && (
            <button
              className="secondary"
              onClick={() => {
                setBlocks(blocks(plain));
                active.current = 0;
                switchMode(!structured);
                choose(false);
              }}
            >
              {structured ? "Markdown" : "Blocks"}
            </button>
          )}
          {!readOnly && (
            <button
              className="secondary push"
              onClick={() => {
                toggle(!preview);
                choose(false);
              }}
            >
              {preview ? (
                <>
                  <PenLine />
                  Edit
                </>
              ) : (
                <>
                  <Eye />
                  Preview
                </>
              )}
            </button>
          )}
          {!preview && (
            <button className="primary" onClick={() => choose(!choosing)}>
              <Quote />
              Cite
            </button>
          )}
        </div>
        {choosing && (
          <div className="picker">
            <div className="find">
              <Search />
              <input
                autoFocus
                placeholder="Search sources, charts and highlights"
                aria-label="Search citations"
                value={q}
                onChange={(e) => search(e.target.value)}
              />
            </div>
            {candidates.length > 50 && (
              <small>First 50 results. Search to narrow the list.</small>
            )}
            {candidates.slice(0, 50).map((i) => (
              <Row
                key={i.id}
                i={i}
                meta={
                  i.figure || i.site
                    ? citation(i, p)
                    : i.anchor?.quote || i.author
                }
                onClick={() => insert(i)}
              />
            ))}
            {!candidates.length && <p>No matching sources or highlights.</p>}
          </div>
        )}
        {warnings.length > 0 && (
          <p role="alert">{[...new Set(warnings)].join(" ")}</p>
        )}
        <article>
          <h1>{p.title}</h1>
          {preview ? (
            <Prose
              text={body || "Your brief is empty."}
              onRef={(n) => {
                if (refs[n])
                  show("details", refs[n], undefined, undefined, positions[n]);
              }}
            />
          ) : structured ? (
            <div className="blocks">
              {parts.map((b, n) => (
                <div className="block" key={n}>
                  <div className="blockTools">
                    <select
                      aria-label={"Block " + (n + 1) + " type"}
                      value={b.kind}
                      onChange={(e) =>
                        edit(n, { kind: e.target.value as BlockType })
                      }
                    >
                      {Object.keys(markers).map((k) => (
                        <option key={k}>{k}</option>
                      ))}
                    </select>
                    <IconButton
                      name={"Move block " + (n + 1) + " up"}
                      I={ArrowUp}
                      disabled={!n}
                      action={() => shift(n, -1)}
                    />
                    <IconButton
                      name={"Move block " + (n + 1) + " down"}
                      I={ArrowDown}
                      disabled={n === parts.length - 1}
                      action={() => shift(n, 1)}
                    />
                    <IconButton
                      name={"Remove block " + (n + 1)}
                      I={Trash2}
                      disabled={parts.length === 1}
                      action={() =>
                        change(
                          Math.max(0, n - 1),
                          parts.filter((_, k) => k !== n),
                        )
                      }
                    />
                  </div>
                  <textarea
                    className={b.kind}
                    value={b.body}
                    ref={(el) => {
                      fields.current[n] = el;
                    }}
                    onFocus={() => (active.current = n)}
                    aria-label={"Block " + (n + 1) + " text"}
                    rows={Math.min(
                      14,
                      Math.max(
                        1,
                        b.body.split("\n").length,
                        Math.ceil(b.body.length / 60),
                      ),
                    )}
                    onChange={(e) => edit(n, { body: e.target.value }, true)}
                    placeholder="Write here…"
                  />
                </div>
              ))}
              <button
                className="secondary"
                onClick={() =>
                  change(parts.length, [
                    ...parts,
                    { kind: "Paragraph", body: "", separator: "" },
                  ])
                }
              >
                <Plus />
                Add block
              </button>
            </div>
          ) : (
            <textarea
              value={plain}
              maxLength={500000}
              onChange={(e) =>
                update(
                  { ...p, brief: storeText(e.target.value) },
                  "brief" + p.id,
                )
              }
              ref={editor}
              aria-label="Brief in Markdown"
              placeholder="Write an argument in Markdown. Insert a citation where it belongs."
            />
          )}
          {!!refs.length && (
            <>
              <h2 className="referenceTitle">References</h2>
              <details className="rightsReview">
                <summary>Review source rights</summary>
                <p>
                  Check permissions before sharing excerpts. A recorded license
                  doesn’t confirm permission for every use.
                </p>
                <ol>
                  {refs.map((i, j) => (
                    <li key={keys[j]}>
                      <b>{origin(i, p)?.title}</b>
                      {positions[j] !== undefined &&
                        " · Row " + (positions[j]! + 1)}
                      <div>{citationRights(i, p)}</div>
                    </li>
                  ))}
                </ol>
              </details>
              {refs.map((i, j) => (
                <button
                  className="cite"
                  key={keys[j]}
                  onClick={() =>
                    show("details", i, undefined, undefined, positions[j])
                  }
                >
                  <b>
                    [
                    {preview
                      ? j + 1
                      : "^" + (numbers.current.indexOf(keys[j]) + 1)}
                    ]
                  </b>
                  {citation(i, p, positions[j])}
                  <ArrowUpRight />
                </button>
              ))}
            </>
          )}
        </article>
      </div>
    </div>
  );
}
