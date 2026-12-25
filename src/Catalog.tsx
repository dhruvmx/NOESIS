import { useEffect, useState, useRef } from "react";
import { ArrowRight, ArrowLeft } from "lucide-react";
import type { CatalogPage, CatalogQuery } from "./catalog.worker";
import { Result, type Props } from "./Review";
import catalogURL from "../data/catalog.json?url";

const limit = 12;
export function Catalog({ ctx }: { ctx: Props }) {
  const [result, fill] = useState<CatalogPage>(),
    [text, search] = useState(""),
    [topic, pick] = useState(""),
    [order, sort] = useState("Source order"),
    [page, jump] = useState(0),
    [attempt, retry] = useState(0),
    [error, fail] = useState(false),
    [pending, wait] = useState(true);
  const top = useRef<HTMLHeadingElement>(null);
  const worker = useRef<Worker | null>(null);
  const sequence = useRef(0);
  useEffect(() => {
    fail(false);
    const engine = new Worker(new URL("./catalog.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.current = engine;
    engine.onerror = () => fail(true);
    engine.onmessage = ({ data }) => {
      if (data.id !== sequence.current) return;
      if (data.error) fail(true);
      else fill(data);
      wait(false);
    };
    return () => {
      engine.terminate();
      worker.current = null;
    };
  }, [attempt]);
  const started = useRef<Worker | null>(null);
  useEffect(() => {
    const engine = worker.current;
    if (!engine) return;
    const msg: CatalogQuery = {
      id: ++sequence.current,
      text,
      topic,
      order,
      page,
      limit,
    };
    wait(true);
    engine.postMessage(
      started.current === engine
        ? msg
        : { ...msg, url: new URL(catalogURL, location.href).href },
    );
    started.current = engine;
  }, [text, topic, order, page, attempt]);
  const {
    topics = [],
    source = "",
    total = 0,
    count = 0,
    papers = [],
  } = result ?? {};
  const pages = Math.ceil(count / limit);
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
  if (!result) return <p role="status">Loading research catalogue…</p>;
  return (
    <>
      <div className="reviewTop">
        <h3 ref={top} tabIndex={-1}>
          Research catalogue
        </h3>
        <small>
          {source} · {total.toLocaleString()} papers
        </small>
      </div>
      {source.includes("unavailable") && (
        <div className="reviewTop">
          <small>
            Showing saved Crossref data. Connection retries are limited to once
            every 15 seconds.
          </small>
          <button
            className="bare"
            disabled={pending}
            onClick={() => {
              jump(0);
              pick("");
              retry(attempt + 1);
            }}
          >
            Retry database
          </button>
        </div>
      )}
      <div className="browseFields">
        <label>
          Filter papers
          <input
            type="search"
            maxLength={240}
            placeholder="Title, author, year or DOI"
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
          {pending
            ? "Filtering…"
            : count
              ? page * limit +
                1 +
                "–" +
                Math.min(count, (page + 1) * limit) +
                " of " +
                count.toLocaleString()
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
      <div aria-busy={pending} inert={pending}>
        {papers.map((info, n) => (
          <Result
            key={info.entry.DOI}
            ctx={ctx}
            info={info}
            index={page * limit + n}
          />
        ))}
      </div>
      {pages > 1 && (
        <div className="reviewTop pager">
          <button
            className="secondary"
            disabled={pending || !page}
            onClick={() => go(page - 1)}
          >
            <ArrowLeft />
            Previous papers
          </button>
          <label>
            Page{" "}
            <select
              aria-label="Catalogue page"
              disabled={pending}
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
            disabled={pending || page + 1 >= pages}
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
