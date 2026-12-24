import { useLayoutEffect, useEffect, useRef, useState, useMemo } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  CircleHelp,
  FileSearch,
  Link2,
  LockKeyhole,
  Search,
  X,
  Library,
  CornerDownRight,
  Quote,
  Plus,
} from "lucide-react";
import { Glyph, type Shared } from "./ui";
import { type Item, locator, origin } from "./domain";
import {
  accept,
  compose,
  excerpt,
  identity,
  maxClaims,
  maxSources,
  retrieve,
  unavailable,
  type Draft,
  type Result,
  type Hit,
  type Scope,
} from "./evidence";
import "./ask.css";

type Props = Shared & {
  initial?: string;
  ready: boolean;
  verify: () => Promise<void>;
  toBrief: () => void;
  discover: () => void;
};
function pageLabel(hit: Hit) {
  return locator({ anchor: hit } as Item);
}
export default function Ask({
  initial,
  p,
  readOnly,
  privateMode,
  show,
  toast,
  update,
  verify,
  ready,
  toBrief,
  discover,
}: Props) {
  const sources = useMemo(
    () => p.items.filter((i) => i.kind === "reference"),
    [p.items],
  );
  const available = useMemo(
    () => sources.filter((s) => !unavailable(s)),
    [sources],
  );
  const [picked, setPicked] = useState(() =>
    initial ? [initial] : available.slice(0, maxSources).map((s) => s.id),
  );
  const [q, write] = useState(""),
    [filter, search] = useState(""),
    [limit, more] = useState(30);
  const [result, setResult] = useState<Result>(),
    [checked, choose] = useState<Hit[]>([]),
    [draft, answer] = useState<Draft>();
  const [dismissed, dismiss] = useState(false);
  const [busy, working] = useState(""),
    [error, fail] = useState("");
  const task = useRef<AbortController | null>(null);
  const input = useRef<HTMLTextAreaElement>(null),
    target = useRef<HTMLHeadingElement>(null);
  const prior = useRef(sources);
  const current = useRef(p);
  useLayoutEffect(() => {
    current.current = p;
  }, [p]);
  const selected = available.filter((s) => picked.includes(s.id));
  const scope: Scope = {
    question: q.trim(),
    sources: selected.map((i) => i.id),
  };
  const visible = sources.filter((s) =>
    [s.title, s.author, s.year].some((t) =>
      t?.toLowerCase().includes(filter.trim().toLowerCase()),
    ),
  );
  const mainQuestion = p.items.find((i) => i.kind === "question")!.title;
  const prompts =
    p.example && sources.some((x) => x.doi === "10.1073/pnas.1817561116")
      ? [
          "When was canopy cooling greatest?",
          "Why are cities warmer than surrounding land?",
          mainQuestion,
        ]
      : [mainQuestion];
  function clear() {
    task.current?.abort();
    working("");
    fail("");
    setResult(undefined);
    choose([]);
    answer(undefined);
    dismiss(false);
  }
  useEffect(() => () => task.current?.abort(), []);
  useEffect(() => {
    if (
      prior.current.length !== sources.length ||
      sources.some((s, i) => s !== prior.current[i])
    ) {
      clear();
      setPicked((list) =>
        list.filter((id) => available.some((s) => s.id === id)),
      );
      fail("Sources changed. Review your selection and find passages again.");
    }
    prior.current = sources;
  }, [sources, available]);
  // The result may commit after the next animation frame on a busy device.
  // Focus the new heading only once its matching view is in the DOM.
  useLayoutEffect(() => {
    if (!result && !draft) return;
    const heading = target.current;
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "nearest" });
  }, [result, draft]);
  async function run(
    label: string,
    fn: (signal: AbortSignal) => Promise<void>,
  ) {
    task.current?.abort();
    const job = new AbortController();
    task.current = job;
    working(label);
    fail("");
    let verified = false;
    try {
      await verify();
      verified = true;
      if (current.current !== p)
        throw Error(
          "The project changed. Review the current sources and try again.",
        );
      job.signal.throwIfAborted();
      await fn(job.signal);
    } catch (e) {
      if (job.signal.aborted) return;
      if (privateMode && !verified) {
        setResult(undefined);
        answer(undefined);
        choose([]);
        fail(
          "Unable to confirm access to the current sources. Reopen the workspace or try again.",
        );
      } else
        fail(
          e instanceof Error
            ? e.message
            : "Could not check the sources. Try again.",
        );
    } finally {
      if (task.current === job) working("");
    }
  }
  function find() {
    clear();
    void run("Finding passages…", async (signal) => {
      const found = await retrieve(p, scope, signal);
      signal.throwIfAborted();
      setResult(found);
      choose(found.hits.slice(0, 3));
    });
  }
  function prepare() {
    void run("Preparing answer…", async (signal) => {
      const d = await compose(p, scope, checked, signal);
      signal.throwIfAborted();
      answer(d);
    });
  }
  function save(mode: "brief" | "link") {
    if (!draft || !ready || readOnly) return;
    void run("Checking citations…", async (signal) => {
      signal.throwIfAborted();
      const next = accept(p, scope, draft, mode, !dismissed);
      update(next);
      if (mode === "brief") {
        toBrief();
        toast("Answer added to the brief. Undo with Ctrl or ⌘ Z.");
      } else {
        toast("Connection added between the two highlights.");
      }
    });
  }
  function cite(hit: Hit, n: number) {
    const source = selected.find((s) => s.id === hit.source);
    if (!source) return null;
    const record = excerpt(source, hit);
    return (
      <button
        className="refJump"
        disabled={!!busy}
        title={"Inspect citation " + (n + 1)}
        onClick={() =>
          void run("Checking access…", async () => {
            if (!origin(record, p))
              throw Error("Passage unavailable. Search again.");
            show("details", record);
          })
        }
      >
        <span>
          <span className="sr">Inspect citation </span>
          {n + 1}
        </span>
        <span>
          {source.title}
          <small>
            {[source.author, source.year, "Ed. " + hit.revision, pageLabel(hit)]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </span>
        <ChevronRight />
      </button>
    );
  }
  const pair = draft?.pair;
  const linked = useMemo(() => {
    if (!draft || !pair) return false;
    const [from, to] = [pair.left, pair.right].map(
      (n) =>
        p.items.find(
          (i) =>
            i.kind === "passage" &&
            i.anchor &&
            identity(i.anchor) === identity(draft.quotes[n]),
        )?.id,
    );
    return (
      !!from &&
      !!to &&
      p.links.some(
        (l) =>
          l.kind === (pair.conflict ? "Contradicts" : "Related to") &&
          ((l.from === from && l.to === to) ||
            (l.from === to && l.to === from)),
      )
    );
  }, [p, draft, pair]);
  return (
    <div className="askPage">
      <div className="askWrap">
        <div className="askHead">
          <h2>Ask sources</h2>
          <p>
            Check the passages behind an answer before adding it to your brief.
          </p>
        </div>
        <div className="askGrid">
          <div className="askMain">
            <form
              className="questionBox"
              onSubmit={(e) => {
                e.preventDefault();
                find();
              }}
            >
              <textarea
                ref={input}
                aria-label="Your question"
                value={q}
                disabled={!!busy}
                maxLength={400}
                placeholder="What would you like to know?"
                onChange={(e) => {
                  clear();
                  write(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    if (ready && q.trim() && selected.length) find();
                  }
                }}
              />
              <div className="askLine">
                <span>
                  <Library />
                  {selected.length}{" "}
                  {selected.length === 1 ? "source" : "sources"} selected
                </span>
                <button
                  className="primary"
                  disabled={!!busy || !ready || !q.trim() || !selected.length}
                >
                  Find passages <ArrowRight />
                </button>
              </div>
            </form>
            <div className="localOnly">
              <LockKeyhole />
              Local search · No model requests or charges
            </div>
            {busy && (
              <div className="askLine" role="status">
                {busy}
                <button
                  className="secondary"
                  onClick={() => {
                    task.current?.abort();
                    working("");
                    fail("Cancelled. Your project is unchanged.");
                  }}
                >
                  Cancel
                </button>
              </div>
            )}
            {error && (
              <p className="askWarning" role="alert">
                {error}
              </p>
            )}
            {!result && !busy && (
              <div className="starters">
                <h3>
                  {available.length
                    ? "Questions to try"
                    : "Add text to get started"}
                </h3>
                {!available.length ? (
                  <p>
                    {readOnly
                      ? "Ask an editor to add a text source."
                      : "Import a selectable PDF, Markdown or text file, or paste permitted text into a new reference."}
                  </p>
                ) : (
                  prompts.map((question) => (
                    <button
                      key={question}
                      onClick={() => {
                        clear();
                        write(question);
                        input.current?.focus();
                      }}
                    >
                      <CornerDownRight />
                      <span>{question}</span>
                      <ArrowRight />
                    </button>
                  ))
                )}
                {!available.length && !readOnly && (
                  <button className="secondary" onClick={() => show("file")}>
                    <Plus />
                    Import a file
                  </button>
                )}
              </div>
            )}
            {result && !draft && (
              <section className="askResults">
                <div className="askLine">
                  <h3 tabIndex={-1} ref={target}>
                    {result.hits.length
                      ? "Review passages"
                      : "Insufficient evidence"}
                  </h3>
                  {!!result.hits.length && (
                    <small>
                      {checked.length} of {maxClaims} selected
                    </small>
                  )}
                </div>
                {result.reason && (
                  <p>
                    {result.reason} Try another phrase or select different
                    sources.
                  </p>
                )}
                {result.skipped > 0 && (
                  <p className="askWarning">
                    {result.skipped} possible instructions in source text
                    skipped.
                  </p>
                )}
                {!!result.missing.length && (
                  <details>
                    <summary>
                      {result.missing.length}{" "}
                      {result.missing.length === 1
                        ? "source has"
                        : "sources have"}{" "}
                      no close match
                    </summary>
                    <ul>
                      {result.missing.map((m, n) => (
                        <li key={n}>{m}</li>
                      ))}
                    </ul>
                  </details>
                )}
                {!!result.hits.length && (
                  <>
                    <p>
                      Choose only passages that address the question. A text
                      match alone doesn’t establish the answer.
                    </p>
                    {result.hits.map((a, n) => (
                      <div className="passageLine" key={identity(a)}>
                        <label>
                          <input
                            type="checkbox"
                            aria-label={"Include passage " + (n + 1)}
                            checked={checked.includes(a)}
                            disabled={
                              !!busy ||
                              (!checked.includes(a) &&
                                checked.length >= maxClaims)
                            }
                            onChange={(e) => {
                              const include = e.target.checked;
                              choose(
                                result.hits.filter((x) =>
                                  x === a ? include : checked.includes(x),
                                ),
                              );
                            }}
                          />
                          <span>{a.quote}</span>
                        </label>
                        {cite(a, n)}
                      </div>
                    ))}
                    <div className="askLine askCommit">
                      <button
                        className="bare"
                        disabled={!!busy}
                        onClick={() => {
                          clear();
                          fail(
                            "No answer saved. Try other sources or revise the question.",
                          );
                        }}
                      >
                        None answer this
                      </button>
                      <button
                        className="primary"
                        disabled={!checked.length || !!busy || !ready}
                        onClick={prepare}
                      >
                        Draft answer <ArrowRight />
                      </button>
                    </div>
                  </>
                )}
                {!result.hits.length && !readOnly && (
                  <button className="secondary" onClick={discover}>
                    Discover sources
                    <ArrowRight />
                  </button>
                )}
              </section>
            )}
            {draft && (
              <section className="askResults">
                <div className="askLine">
                  <h3 tabIndex={-1} ref={target}>
                    Answer draft
                  </h3>
                  <button
                    className="bare"
                    disabled={!!busy}
                    onClick={() => {
                      answer(undefined);
                      fail("");
                      dismiss(false);
                    }}
                  >
                    Review passages
                  </button>
                </div>
                <p>
                  Exact extracts from your selection. Check the context and
                  quotation rights before sharing.
                </p>
                {draft.quotes.map((a, n) => (
                  <div key={identity(a)} className="quoteLine">
                    <Quote />
                    <div>
                      <blockquote>{a.quote}</blockquote>
                      {cite(a, n)}
                    </div>
                  </div>
                ))}
                {pair && !dismissed && (
                  <div
                    className={
                      "suggestion" + (pair.conflict ? " conflict" : "")
                    }
                  >
                    <h4>
                      {pair.conflict
                        ? "Possible disagreement"
                        : "Related passages"}
                    </h4>
                    <p>
                      Passages {pair.left + 1} and {pair.right + 1} ·{" "}
                      {pair.reason}
                    </p>
                    {!readOnly && !dismissed && !linked && (
                      <div className="askLine">
                        <button
                          className="secondary"
                          disabled={!ready || !!busy}
                          onClick={() => save("link")}
                        >
                          <Link2 />
                          {pair.conflict
                            ? "Connect as contradicting"
                            : "Connect as related"}
                        </button>
                        <button
                          className="bare"
                          disabled={!!busy}
                          onClick={() => dismiss(true)}
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                    {linked && (
                      <span role="status">
                        <Check /> Connection added
                      </span>
                    )}
                  </div>
                )}
                {!!result?.missing.length && (
                  <p>
                    <CircleHelp /> No close match in {result.missing.length}{" "}
                    selected{" "}
                    {result.missing.length === 1 ? "source" : "sources"}. Other
                    accounts may differ.
                  </p>
                )}
                <div className="askLine askCommit">
                  <button
                    className="bare"
                    disabled={!!busy}
                    onClick={() => {
                      clear();
                      input.current?.focus();
                    }}
                  >
                    <X />
                    Discard draft
                  </button>
                  {!readOnly && (
                    <button
                      className="primary"
                      disabled={!ready || !!busy}
                      onClick={() => save("brief")}
                    >
                      <BookOpen />
                      Add to brief
                    </button>
                  )}
                </div>
              </section>
            )}
          </div>
          <section className="sourcePicker" aria-label="Choose sources">
            <div className="askLine">
              <h3>Project sources</h3>
              <span>
                {available.length} of {sources.length} available
              </span>
            </div>
            {sources.length > 5 && (
              <div className="sourceFilter">
                <Search />
                <input
                  type="search"
                  aria-label="Filter project sources"
                  placeholder="Filter sources"
                  onChange={(e) => {
                    search(e.target.value);
                    more(30);
                  }}
                  value={filter}
                />
              </div>
            )}
            {available.length > 0 && (
              <div className="askLine selectSources">
                <button
                  disabled={!!busy}
                  onClick={() => {
                    clear();
                    setPicked(available.slice(0, maxSources).map((i) => i.id));
                    search("");
                  }}
                >
                  {available.length > maxSources ? "First 24" : "Select all"}
                </button>
                <button
                  disabled={!!busy || !selected.length}
                  onClick={() => {
                    clear();
                    setPicked([]);
                  }}
                >
                  Clear
                </button>
              </div>
            )}
            <div className="sourceChoices">
              {visible.slice(0, limit).map((s) => {
                const why = unavailable(s);
                const on = selected.includes(s);
                return (
                  <label key={s.id} className={on ? "picked" : ""}>
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={
                        !!why ||
                        !!busy ||
                        (!on && selected.length >= maxSources)
                      }
                      onChange={(e) => {
                        clear();
                        setPicked(
                          e.target.checked
                            ? [...scope.sources, s.id]
                            : scope.sources.filter((id) => id !== s.id),
                        );
                      }}
                    />
                    <Glyph i={s} />
                    <span>
                      {s.title}
                      <small>
                        {why ||
                          [
                            s.author,
                            s.year,
                            s.pdf
                              ? s.pages?.length + " pages"
                              : s.pages
                                ? "Saved text"
                                : "Local text",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                      </small>
                    </span>
                  </label>
                );
              })}
              {!visible.length && (
                <p>
                  {filter
                    ? "No sources match this filter."
                    : "No sources in this project yet."}
                </p>
              )}
              {visible.length > limit && (
                <button className="bare" onClick={() => more(limit + 30)}>
                  Show more
                </button>
              )}
            </div>
            {!readOnly && (
              <button className="addText" onClick={() => show("file")}>
                <Plus />
                Import text or PDF
              </button>
            )}
            <div className="askHelp">
              <FileSearch />
              <span>
                Search up to 24 sources. Only the text saved in this project is
                searched.
              </span>
            </div>
            {privateMode && (
              <small>
                Access is checked with the local account service. Saved excerpts
                are visible to all workspace members.
              </small>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
