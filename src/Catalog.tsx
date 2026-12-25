import { useEffect, useState, useMemo, useRef } from "react";
import { ArrowRight, ArrowLeft } from "lucide-react";
import { names, sourceRecord, type RecordInfo } from "./bibliography";
import { Result, type Props } from "./Review";
import catalogURL from "../data/catalog.json?url";

type Row = { info: RecordInfo; topic: string; year: number; search: string };
const limit = 12;
const normalize = (v: string) =>
  v.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
function parse(rows: unknown): Row[] {
  if (!Array.isArray(rows) || !rows.length) throw Error();
  return rows.map((r) => {
    const info = sourceRecord.parse(r);
    const topic = String(r.subject || "Uncategorized");
    const e = info.entry;
    return {
      info,
      topic,
      year: Number(e.issued?.["date-parts"]?.[0]?.[0]) || 0,
      search: normalize(
        [e.title, names(e.author), e.DOI, e["container-title"], topic].join(
          " ",
        ),
      ),
    };
  });
}
export function Catalog({ ctx }: { ctx: Props }) {
  const [rows, fill] = useState<Row[]>([]),
    [text, search] = useState(""),
    [topic, pick] = useState(""),
    [order, sort] = useState("Source order"),
    [page, jump] = useState(0),
    [attempt, retry] = useState(0),
    [error, fail] = useState(false),
    [source, label] = useState("");
  const top = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const request = new AbortController();
    fail(false);
    fetch(catalogURL, { signal: request.signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data = parse(await r.json());
        if (!request.signal.aborted) {
          label(r.headers.get("X-Catalog") || "Crossref snapshot");
          fill(data);
        }
      })
      .catch(() => {
        if (!request.signal.aborted) fail(true);
      });
    return () => request.abort();
  }, [attempt]);
  const topics = useMemo(
    () => [...new Set(rows.map((r) => r.topic))].sort(),
    [rows],
  );
  const matches = useMemo(() => {
    const terms = normalize(text.trim()).split(/\s+/);
    const result = rows.filter(
      (r) =>
        (!topic || r.topic === topic) &&
        terms.every((t) => r.search.includes(t)),
    );
    if (order === "Topic")
      result.sort((a, b) => a.topic.localeCompare(b.topic));
    if (order === "Newest") result.sort((a, b) => b.year - a.year);
    if (order === "Title")
      result.sort((a, b) =>
        a.info.entry.title.localeCompare(b.info.entry.title),
      );
    return result;
  }, [rows, text, topic, order]);
  const pages = Math.ceil(matches.length / limit);
  function go(n: number) {
    jump(n);
    top.current?.focus({ preventScroll: true });
    top.current?.scrollIntoView({ block: "start" });
  }
  if (error)
    return (
      <p role="alert">
        The catalogue couldn’t load.{" "}
        <button className="bare" onClick={() => retry(attempt + 1)}>
          Retry catalogue
        </button>
      </p>
    );
  if (!rows.length) return <p role="status">Loading research catalogue…</p>;
  return (
    <>
      <div className="reviewTop">
        <h3 ref={top} tabIndex={-1}>
          Research catalogue
        </h3>
        <small>
          {source} · {rows.length.toLocaleString()} papers
        </small>
      </div>
      <div className="browseFields">
        <label>
          Filter papers
          <input
            type="search"
            placeholder="Title, author, journal or DOI"
            value={text}
            onChange={(e) => {
              jump(0);
              search(e.target.value);
            }}
          />
        </label>
        <label>
          Topic
          <select
            value={topic}
            onChange={(e) => {
              jump(0);
              pick(e.target.value);
            }}
          >
            <option value="">All topics</option>
            {topics.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Sort papers
          <select
            value={order}
            onChange={(e) => {
              jump(0);
              sort(e.target.value);
            }}
          >
            {["Source order", "Topic", "Newest", "Title"].map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="reviewTop">
        <small role="status">
          {matches.length
            ? page * limit +
              1 +
              "–" +
              Math.min(matches.length, (page + 1) * limit) +
              " of " +
              matches.length.toLocaleString()
            : "No matches. Try another title or topic."}
        </small>
        {(text || topic) && (
          <button
            className="bare"
            onClick={() => {
              search("");
              pick("");
              jump(0);
            }}
          >
            Reset catalogue
          </button>
        )}
      </div>
      {matches.slice(page * limit, (page + 1) * limit).map(({ info }, n) => (
        <Result
          key={info.entry.id}
          ctx={ctx}
          info={info}
          index={page * limit + n}
        />
      ))}
      {pages > 1 && (
        <div className="reviewTop pager">
          <button
            className="secondary"
            disabled={!page}
            onClick={() => go(page - 1)}
          >
            <ArrowLeft />
            Previous papers
          </button>
          <label>
            Page{" "}
            <select
              aria-label="Catalogue page"
              value={page}
              onChange={(e) => go(+e.target.value)}
            >
              {Array.from({ length: pages }, (_, i) => (
                <option key={i} value={i}>
                  {i + 1}
                </option>
              ))}
            </select>{" "}
            of {pages}
          </label>
          <button
            className="secondary"
            disabled={page + 1 >= pages}
            onClick={() => go(page + 1)}
          >
            Next papers
            <ArrowRight />
          </button>
        </div>
      )}
    </>
  );
}
