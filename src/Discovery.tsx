import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Search,
  Library,
  Upload,
  ArrowLeft,
  ArrowRight,
  Folder,
  FileUp,
  SlidersHorizontal,
  Globe2,
  RefreshCw,
  KeyRound,
  X,
} from "lucide-react";

import {
  search,
  collections,
  sync,
  AccessEnded,
  waitFor,
  type Query,
  type Collection,
} from "./providers";
import { parseFile, type Batch } from "./library";
import { Catalog } from "./Catalog";
import { Result, ReviewList, Shelf, when, type Props } from "./Review";

import "./discovery.css";

function useRequest() {
  const ref = useRef<AbortController | null>(null);
  const [busy, working] = useState(""),
    [error, fail] = useState("");
  useEffect(() => () => ref.current?.abort(), []);
  function stop() {
    ref.current?.abort();
    working("");
    fail("");
  }
  async function run(
    msg: string,
    action: (signal: AbortSignal) => Promise<void>,
    ended?: () => void,
  ) {
    stop();
    const request = new AbortController();
    ref.current = request;
    working(msg);
    try {
      await action(request.signal);
    } catch (e) {
      if (!request.signal.aborted) {
        if (e instanceof AccessEnded) ended?.();
        fail(
          e instanceof Error
            ? e.message
            : "Check your connection and try again.",
        );
      }
    } finally {
      if (ref.current === request) working("");
    }
  }
  return {
    busy,
    error,
    run,
    stop,
    notice: busy ? (
      <div className="requestStatus">
        <span role="status">{busy}</span>
        <button className="secondary" onClick={stop}>
          Cancel request
        </button>
      </div>
    ) : error ? (
      <p role="alert">{error}</p>
    ) : null,
  };
}
function useDelay(source: "Crossref" | "Zotero") {
  const [, tick] = useState(0);
  const seconds = waitFor(source);
  useEffect(() => {
    if (seconds) {
      const timer = setTimeout(() => tick((t) => t + 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [seconds]);
  return seconds;
}
const fresh: Query = { text: "", kind: "", from: "", to: "" };
type Results = Awaited<ReturnType<typeof search>> & { q: Query; page: number };
function Crossref({ ctx }: { ctx: Props }) {
  const [query, set] = useState(fresh),
    [filters, toggle] = useState(false);
  const [results, display] = useState<Results>();
  const { busy, run, notice, stop } = useRequest();
  const seconds = useDelay("Crossref");
  const [attempt, retry] = useState<{ q: Query; page: number }>();
  const heading = useRef<HTMLHeadingElement>(null);
  function load(q: Query, page: number) {
    retry({ q, page });
    void run("Searching Crossref…", async (signal) => {
      const value = await search(q, page, signal);
      signal.throwIfAborted();
      display({ ...value, q, page });
      requestAnimationFrame(() => {
        heading.current?.focus({ preventScroll: true });
        heading.current?.scrollIntoView({ block: "nearest" });
      });
    });
  }
  const edit = (patch: Partial<Query>) => {
    stop();
    set({ ...query, ...patch });
    retry(undefined);
  };
  const filtered = !!(query.from || query.to || query.kind);
  const list = results?.rows ?? [];
  return (
    <>
      <form
        className="queryForm"
        onSubmit={(e) => {
          e.preventDefault();
          load(query, 0);
        }}
      >
        <div className="discoverySearch">
          <div className="queryInput">
            <Search />
            <input
              type="search"
              required
              aria-label="Search Crossref"
              placeholder="Title, author, keywords or DOI"
              value={query.text}
              maxLength={240}
              onChange={(e) => edit({ text: e.target.value })}
            />
          </div>
          <button
            className={"searchFilters" + (filtered ? " set" : "")}
            type="button"
            aria-expanded={filters}
            onClick={() => toggle(!filters)}
          >
            <SlidersHorizontal />
            Filters
            {filtered
              ? " · " +
                [query.kind, query.from, query.to].filter(Boolean).length
              : ""}
          </button>
          <button className="primary" disabled={!!busy || !!seconds}>
            {seconds ? "Wait " + seconds + "s" : "Search Crossref"}
            <ArrowRight />
          </button>
        </div>
        {filters && (
          <div className="filterPanel">
            <label>
              Publication type
              <select
                value={query.kind}
                onChange={(e) => edit({ kind: e.target.value })}
              >
                <option value="">All types</option>
                <option value="journal-article">Journal article</option>
                <option value="book">Book</option>
                <option value="book-chapter">Book chapter</option>
                <option value="proceedings-article">Conference paper</option>
                <option value="dissertation">Dissertation</option>
              </select>
            </label>
            <label>
              From year
              <input
                inputMode="numeric"
                maxLength={4}
                placeholder="YYYY"
                value={query.from}
                onChange={(e) => edit({ from: e.target.value })}
              />
            </label>
            <label>
              To year
              <input
                inputMode="numeric"
                maxLength={4}
                placeholder="YYYY"
                value={query.to}
                onChange={(e) => edit({ to: e.target.value })}
              />
            </label>
            <button
              type="button"
              className="bare"
              onClick={() => edit({ ...fresh, text: query.text })}
            >
              Clear filters
            </button>
          </div>
        )}
        <small className="scope">
          <Globe2 />
          Only your search terms, filters and page request go to Crossref.
          Saving adds metadata to this project.
        </small>
      </form>
      {notice}
      {!!notice && !busy && attempt && (
        <button
          className="secondary"
          disabled={!!seconds}
          onClick={() => load(attempt.q, attempt.page)}
        >
          Retry search
        </button>
      )}
      <div className="discoveryColumns">
        <section className="resultSection">
          {!results ? (
            <Catalog ctx={ctx} />
          ) : (
            <>
              <div className="reviewTop">
                <h3 ref={heading} tabIndex={-1}>
                  Crossref results
                </h3>
                <button
                  className="bare"
                  onClick={() => {
                    stop();
                    display(undefined);
                    retry(undefined);
                    set(fresh);
                  }}
                >
                  Clear results
                </button>
              </div>
              <p className="resultCaption" role="status">
                {[
                  "“" + results.q.text + "”",
                  results.q.kind.replaceAll("-", " "),
                  results.q.from && "from " + results.q.from,
                  results.q.to && "to " + results.q.to,
                  results.total.toLocaleString() + " matches",
                  when(results.fetched),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {results && results.skipped > 0 && (
                <p>
                  {results.skipped} incomplete records omitted on this page.
                </p>
              )}
              {list.map((info, n) => (
                <Result
                  key={info.fetched + "-" + String(info.entry.id) + "-" + n}
                  ctx={ctx}
                  info={info}
                  index={n}
                />
              ))}
              {!list.length && (
                <div className="noPapers">
                  <BookOpen />
                  <h4>No readable matches</h4>
                  <p>Try a shorter title, a DOI or a wider date range.</p>
                </div>
              )}
              {results && (
                <div className="reviewTop pager">
                  <button
                    className="secondary"
                    disabled={!!seconds || !!busy || !results.page}
                    onClick={() => load(results.q, results.page - 1)}
                  >
                    <ArrowLeft />
                    Previous
                  </button>
                  <span>Page {results.page + 1}</span>
                  <button
                    className="secondary"
                    disabled={!!seconds || !!busy || !results.more}
                    onClick={() => load(results.q, results.page + 1)}
                  >
                    Next
                    <ArrowRight />
                  </button>
                </div>
              )}
            </>
          )}
        </section>
        <Shelf items={ctx.p.items} open={(i) => ctx.show("details", i)} />
      </div>
    </>
  );
}
function Import({ ctx }: { ctx: Props }) {
  const { run, notice, busy, stop } = useRequest();
  const [batch, preview] = useState<Batch>(),
    [status, tell] = useState("");
  return (
    <div className="mediumColumn">
      <h3>Import CSL-JSON</h3>
      <p>
        In Zotero, choose Export Collection, then CSL JSON. Check the file in
        this browser before choosing what to save.
      </p>
      {!batch && (
        <label className="referenceDrop">
          <FileUp />
          Choose a reference file
          <input
            type="file"
            accept=".json,application/json"
            disabled={!!busy}
            onChange={(e) => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = "";
              if (!file) return;
              tell("");
              void run("Checking references…", async (signal) => {
                if (file.size > 5242880)
                  throw Error("Choose a CSL-JSON file up to 5 MiB.");
                const batch = parseFile(await file.text());
                signal.throwIfAborted();
                preview(batch);
              });
            }}
          />
          <small>Up to 500 records · 5 MiB · No external request</small>
        </label>
      )}
      <small>
        Only citation fields are imported. Attachments, annotations, abstracts
        and private notes stay out of the project.
      </small>
      {notice}
      {status && (
        <p className="notice" role="status">
          {status}
        </p>
      )}
      {batch && (
        <ReviewList
          ctx={ctx}
          batch={batch}
          cancel={() => {
            preview(undefined);
            stop();
          }}
          done={(n) => {
            preview(undefined);
            tell(n + " reference changes applied. Check save status above.");
          }}
        />
      )}
    </div>
  );
}
function Zotero({ ctx }: { ctx: Props }) {
  const { busy, run, notice, stop } = useRequest(),
    seconds = useDelay("Zotero");
  const [scope, kind] = useState("users"),
    [id, identify] = useState("");
  const [filter, filterCollections] = useState("");
  const [list, loaded] = useState<Collection[]>(),
    [selection, pick] = useState<string[]>([]);
  const [batch, preview] = useState<Batch>(),
    [status, tell] = useState(""),
    [attempt, inc] = useState(0);
  const input = useRef<HTMLInputElement>(null),
    token = useRef("");
  const library = scope + "/" + id;
  function clear() {
    stop();
    loaded(undefined);
    filterCollections("");
    pick([]);
    preview(undefined);
    token.current = "";
    if (input.current) input.current.value = "";
    tell("");
  }
  useEffect(() => {
    const reset = () => {
      token.current = "";
      clear();
    };
    window.addEventListener("pagehide", reset);
    return () => {
      token.current = "";
      window.removeEventListener("pagehide", reset);
    };
  }, []);
  const imported = ctx.p.items.filter(
    (i) => i.record?.zotero?.library === library,
  );
  const existing = new Set(
    imported.flatMap((i) => i.record!.zotero!.collections),
  );
  const visible =
    list?.filter((c) =>
      (c.name + " " + c.key)
        .toLowerCase()
        .includes(filter.trim().toLowerCase()),
    ) ?? [];
  function compare() {
    tell("");
    preview(undefined);
    void run(
      "Checking selected collections…",
      async (signal) => {
        const b = await sync(
          library,
          token.current,
          selection,
          ctx.p.items,
          signal,
        );
        signal.throwIfAborted();
        preview(b);
        inc((x) => x + 1);
      },
      clear,
    );
  }
  return (
    <div className="mediumColumn">
      <div className="reviewTop">
        <h3>Read from Zotero</h3>
        {list && (
          <button
            className="secondary"
            onClick={() => {
              clear();
              tell(
                "Disconnected. Saved copies remain in your project. Remove them from their item menu if needed.",
              );
            }}
          >
            <X />
            Disconnect
          </button>
        )}
      </div>
      {!list ? (
        <>
          <p>
            Choose a library. NOESIS uses the Zotero Web API to verify access
            and list collections. You choose which collections to check next.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const secret = input.current?.value.trim() || "";
              if (input.current) input.current.value = "";
              tell("");
              void run(
                "Listing collections…",
                async (signal) => {
                  const result = await collections(library, secret, signal);
                  signal.throwIfAborted();
                  token.current = secret;
                  loaded(result);
                  pick(
                    result
                      .filter((c) => existing.has(c.key))
                      .slice(0, 10)
                      .map((c) => c.key),
                  );
                },
                clear,
              );
            }}
          >
            <div className="libFields">
              <label>
                Library
                <select
                  disabled={!!busy}
                  value={scope}
                  onChange={(e) => {
                    clear();
                    kind(e.target.value);
                    identify("");
                  }}
                >
                  <option value="users">Personal</option>
                  <option value="groups">Group</option>
                </select>
              </label>
              <label>
                {scope === "users" ? "Zotero user ID" : "Zotero group ID"}
                <input
                  disabled={!!busy}
                  required
                  inputMode="numeric"
                  pattern="[1-9][0-9]{0,12}"
                  value={id}
                  onChange={(e) => {
                    identify(e.target.value.trim());
                    stop();
                  }}
                />
              </label>
            </div>
            <label>
              Read-only API key
              <input
                ref={input}
                disabled={!!busy}
                type="password"
                autoComplete="off"
                placeholder="Leave empty for a public library"
              />
            </label>
            <small className="scope">
              <KeyRound />
              The key goes directly to Zotero over HTTPS to verify its
              permissions. Use a read-only key. NOESIS keeps it in memory until
              you disconnect or leave this view.
            </small>
            <button className="primary" disabled={!!busy || !id || !!seconds}>
              {seconds ? "Wait " + seconds + "s" : "List collections"}
            </button>
          </form>
        </>
      ) : (
        <>
          <p>
            {scope === "users" ? "Personal library" : "Group"} {id} ·{" "}
            {list.length} collections · {imported.length} linked sources
          </p>
          {!list.length && (
            <p>
              No visible collections. Check the library ID and access settings.
            </p>
          )}
          {!!list.length && (
            <>
              <label>
                Filter collections
                <input
                  type="search"
                  value={filter}
                  onChange={(e) => filterCollections(e.target.value)}
                  placeholder="Name or collection key"
                />
              </label>
              <p role="status">
                {visible.length} shown · {selection.length} selected
              </p>
              {filter && (
                <button className="bare" onClick={() => filterCollections("")}>
                  Show all collections
                </button>
              )}
              {filter && selection.length > 0 && (
                <p>
                  Selected for review ·{" "}
                  {list
                    .filter((c) => selection.includes(c.key))
                    .map((c) => c.name)
                    .join(", ")}
                </p>
              )}
              <fieldset className="collectionList" disabled={!!busy}>
                <legend>Choose up to 10 collections</legend>
                {visible.map((c) => (
                  <label className="tick" key={c.key}>
                    <input
                      type="checkbox"
                      checked={selection.includes(c.key)}
                      disabled={
                        selection.length === 10 && !selection.includes(c.key)
                      }
                      onChange={(e) => {
                        stop();
                        tell("");
                        preview(undefined);
                        pick(
                          e.target.checked
                            ? [...selection, c.key]
                            : selection.filter((k) => k !== c.key),
                        );
                      }}
                    />
                    <Folder />
                    {c.name}
                    <small>{c.key}</small>
                  </label>
                ))}
              </fieldset>
            </>
          )}
          <p className="scope">
            Checks item keys and versions in the selected collections, then
            requests only new or changed citation metadata. NOESIS skips
            annotations, attachments and notes. It never downloads files or full
            text. Refresh is manual.
          </p>
          {!!list.length && (
            <button
              className="primary"
              disabled={!!busy || !selection.length || !!seconds}
              onClick={compare}
            >
              <RefreshCw />
              {seconds ? "Wait " + seconds + "s" : "Check collections"}
            </button>
          )}
        </>
      )}
      {notice}
      {status && (
        <p className="notice" role="status">
          {status}
        </p>
      )}
      {batch && (
        <ReviewList
          key={attempt}
          ctx={ctx}
          batch={batch}
          cancel={() => preview(undefined)}
          done={(n) => {
            preview(undefined);
            tell(n + " reference changes applied. Check save status above.");
          }}
        />
      )}
      <p className="scope">
        Disconnect or leave this tab to clear the key. Revoke the key in{" "}
        <a
          href="https://www.zotero.org/settings/keys"
          target="_blank"
          rel="noreferrer"
        >
          Zotero settings
        </a>{" "}
        to end its access everywhere. Disconnecting keeps saved references and
        local comments.
      </p>
    </div>
  );
}
const modes = [
  ["Crossref", Globe2],
  ["Zotero", Library],
  ["Import file", Upload],
] as const;
export default function Discovery(ctx: Props) {
  const [mode, choose] = useState("Crossref");
  return (
    <div className="scroll discover">
      <div className="discoverInner">
        <div className="discoverTitle">
          <div>
            <h2>Discover</h2>
            <p>Find papers and bring references into your project.</p>
          </div>
          <div
            className="modeButtons"
            role="group"
            aria-label="Reference source"
          >
            {modes.map(([k, Icon]) => (
              <button
                key={k}
                aria-pressed={mode === k}
                onClick={() => choose(k)}
              >
                <Icon />
                {k}
              </button>
            ))}
          </div>
        </div>
        {ctx.space && (
          <small className="scope">
            Saving to {ctx.space} · All workspace members can read and export
            imported references.
          </small>
        )}
        {mode === "Crossref" ? (
          <Crossref ctx={ctx} />
        ) : mode === "Zotero" ? (
          <Zotero ctx={ctx} />
        ) : (
          <Import ctx={ctx} />
        )}
      </div>
    </div>
  );
}
