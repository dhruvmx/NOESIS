import { useEffect, useRef, useState } from "react";
import { Download, ChevronLeft, ChevronRight } from "lucide-react";
import { IconButton } from "./ui";
import { download, type Item } from "./domain";
import type { Hit, RegionMap } from "./pdf";

export function PdfPage({
  source,
  page,
  hit,
  go,
  select,
}: {
  source: Item;
  page: number;
  hit?: Hit;
  go?: (n: number) => void;
  select: (hit: Hit) => void;
}) {
  const [zoom, scale] = useState(1),
    [width, resize] = useState(0);
  const [map, ready] = useState<RegionMap>(),
    [status, say] = useState(""),
    [attempt, retry] = useState(0);
  const port = useRef<HTMLDivElement>(null),
    target = useRef<HTMLDivElement>(null);
  const pages = source.pages!;
  useEffect(() => {
    const el = port.current!;
    const observer = new ResizeObserver(() =>
      resize(Math.max(220, Math.min(900, el.clientWidth - 36))),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const el = target.current!;
    ready(undefined);
    if (!width) return;
    say("Opening page…");
    import("./pdf")
      .then(({ drawPage }) =>
        drawPage(
          source.pdf!,
          page,
          pages[page - 1],
          el,
          width * zoom,
          controller.signal,
        ),
      )
      .then((layer) => {
        if (!controller.signal.aborted) {
          ready(layer);
          say("");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          el.replaceChildren();
          say(
            "Cannot display this page. Use the page text or download the original.",
          );
        }
      });
    return () => {
      controller.abort();
      el.replaceChildren();
    };
  }, [source.pdf, pages, width, page, zoom, attempt]);
  useEffect(() => {
    if (!map) return;
    say(
      map.mark(hit)
        ? ""
        : "The text matches, but the page region is unavailable.",
    );
    const first = target.current?.querySelector<HTMLElement>(".region");
    const el = port.current!;
    if (first) {
      const a = first.getBoundingClientRect(),
        b = el.getBoundingClientRect();
      if (
        a.top < b.top + 8 ||
        a.bottom > b.bottom - 8 ||
        a.left < b.left + 8 ||
        a.right > b.right - 8
      )
        el.scrollBy(
          a.left + a.width / 2 - b.left - b.width / 2,
          a.top - b.top - b.height * 0.36,
        );
    } else if (!hit) el.scrollTo(0, 0);
  }, [map, hit, go]);
  const capture = () => {
    const v = map?.selection();
    if (go && v) select(v);
  };
  return (
    <div className="pdfView">
      <div className="pdfBar">
        {go ? (
          <>
            <IconButton
              I={ChevronLeft}
              name="Previous page"
              disabled={page <= 1}
              action={() => go(page - 1)}
            />
            <select
              aria-label="Page"
              value={page}
              onChange={(e) => go(+e.target.value)}
            >
              {pages.map((_, idx) => (
                <option key={idx}>{idx + 1}</option>
              ))}
            </select>
            <span>/ {pages.length}</span>
            <IconButton
              I={ChevronRight}
              name="Next page"
              disabled={page >= pages.length}
              action={() => go(page + 1)}
            />
          </>
        ) : (
          <strong>
            Page {page} of {pages.length}
          </strong>
        )}
        <select
          className="push"
          aria-label="PDF zoom"
          value={zoom}
          onChange={(e) => scale(+e.target.value)}
        >
          {[0.75, 1, 1.25, 1.5, 2, 3].map((z) => (
            <option value={z} key={z}>
              {z === 1 ? "Fit width" : z * 100 + "%"}
            </option>
          ))}
        </select>
        <IconButton
          I={Download}
          name="Download original PDF"
          action={() => download(source.file!, source.pdf)}
        />
      </div>
      <div
        className="pagePort"
        role="region"
        tabIndex={0}
        aria-label={
          "PDF page " + page + ". Text available in the reading pane."
        }
        ref={port}
      >
        {status && (
          <div className="pageStatus" role="status">
            {status}
            {!map && status.startsWith("Cannot") && (
              <button className="secondary" onClick={() => retry(attempt + 1)}>
                Retry
              </button>
            )}
          </div>
        )}
        <div
          ref={target}
          aria-hidden="true"
          onPointerUp={capture}
          onTouchEnd={capture}
        />
      </div>
    </div>
  );
}
