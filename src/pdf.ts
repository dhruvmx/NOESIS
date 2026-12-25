import { TextLayer, getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
GlobalWorkerOptions.workerSrc = worker;

export async function extract(
  data: ArrayBuffer,
  signal: AbortSignal,
  progress: (s: string) => void,
) {
  signal.throwIfAborted();
  const task = getDocument({
    data,
    useWasm: false,
    useSystemFonts: true,
    disableFontFace: true,
    stopAtErrors: true,
  });
  const cancel = () => {
    void task.destroy();
  };
  signal.addEventListener("abort", cancel, { once: true });
  const timer = setTimeout(cancel, 60000);
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 200)
      throw Error("Split this PDF into files of at most 200 pages.");
    const pages: string[] = [];
    let length = 0;
    for (let n = 1; n <= pdf.numPages; n++) {
      signal.throwIfAborted();
      progress("Reading page " + n + " of " + pdf.numPages);
      const page = await pdf.getPage(n);
      const content = await page.getTextContent();
      const s = runs(content.items).text;
      length += s.length;
      if (length > 2_500_000)
        throw Error(
          "This document exceeds 2.5 million characters. Split it into smaller files.",
        );
      pages.push(s);
      page.cleanup();
    }
    if (!pages.some((s) => s.trim()))
      throw Error(
        "No selectable text found. Use Recognize scanned PDF below for OCR.",
      );
    return pages;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
    await task.destroy();
  }
}
type Fragment = { str: string; hasEOL: boolean } | { type: string };
function runs(items: Fragment[]) {
  let raw = "";
  const parts = items.flatMap((item) => {
    if (!("str" in item)) return [];
    const start = raw.length;
    raw += item.str + (item.hasEOL ? "\n" : " ");
    return [{ start, length: item.str.length }];
  });
  const skip = raw.length - raw.trimStart().length;
  return {
    text: raw.trim(),
    parts: parts.map((r) => ({ ...r, start: r.start - skip })),
  };
}
export type Hit = { start: number; quote: string };
export type RegionMap = {
  mark: (hit?: Hit) => boolean;
  selection: () => Hit | undefined;
};

export async function drawPage(
  file: Blob,
  n: number,
  expected: string,
  target: HTMLDivElement,
  width: number,
  signal: AbortSignal,
): Promise<RegionMap> {
  const data = await file.arrayBuffer();
  signal.throwIfAborted();
  const task = getDocument({
    data,
    useWasm: false,
    useSystemFonts: true,
    stopAtErrors: true,
    maxImageSize: 32_000_000,
  });
  const cancel = () => {
    void task.destroy();
  };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    const doc = await task.promise;
    const page = await doc.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: width / base.width });
    const h = viewport.height;
    if (!Number.isFinite(h) || h < 1 || h > 16000)
      throw Error("Unsupported page size");
    const ratio = Math.min(
      Math.max(devicePixelRatio, 1.6),
      3,
      Math.sqrt(8_000_000 / width / h),
      16000 / h,
    );
    const paper = document.createElement("div");
    paper.className = "paper";
    paper.style.width = width + "px";
    paper.style.height = h + "px";
    paper.style.setProperty(
      "--total-scale-factor",
      String(viewport.scale * viewport.userUnit),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(width * ratio);
    canvas.height = Math.ceil(h * ratio);
    const spans = document.createElement("div");
    spans.className = "glyphs";
    const marks = document.createElement("div");
    paper.append(canvas, spans, marks);
    const content = await page.getTextContent();
    const { text, parts } = runs(content.items);
    if (expected !== text) throw Error("Page text changed");
    signal.throwIfAborted();
    target.replaceChildren(paper);
    const layer = new TextLayer({
      textContentSource: content,
      viewport,
      container: spans,
    });
    const render = page.render({
      canvas,
      viewport,
      transform: [ratio, 0, 0, ratio, 0, 0],
    });
    await Promise.all([render.promise, layer.render()]);
    signal.throwIfAborted();
    const nodes = layer.textDivs;
    if (
      parts.length !== nodes.length ||
      nodes.some((s, k) => s.textContent !== layer.textContentItemsStr[k])
    )
      throw Error("Inconsistent text layer");
    function offset(node: Node, k: number) {
      const index = nodes.indexOf(node.parentElement!);
      if (index < 0 || node.nodeType !== Node.TEXT_NODE) return;
      return parts[index].start + k;
    }
    return {
      selection() {
        const sel = window.getSelection();
        if (!sel?.rangeCount || sel.isCollapsed) return;
        const r = sel.getRangeAt(0);
        const start = offset(r.startContainer, r.startOffset),
          end = offset(r.endContainer, r.endOffset);
        if (
          start === undefined ||
          end === undefined ||
          start < 0 ||
          end > text.length ||
          end <= start
        )
          return;
        return { start, quote: text.slice(start, end) };
      },
      mark(hit) {
        marks.replaceChildren();
        if (!hit) return true;
        if (text.slice(hit.start, hit.start + hit.quote.length) !== hit.quote)
          return false;
        const rect = paper.getBoundingClientRect();
        const fragments = document.createDocumentFragment();
        const range = new Range();
        parts.forEach(({ start, length }, idx) => {
          const from = Math.max(hit.start - start, 0),
            to = Math.min(length, hit.start + hit.quote.length - start);
          if (from >= to) return;
          const node = nodes[idx].firstChild;
          if (!node) return;
          range.setStart(node, from);
          range.setEnd(node, to);
          for (const r of range.getClientRects()) {
            if (!r.width || !r.height) continue;
            const mark = document.createElement("div");
            mark.className = "region";
            Object.assign(mark.style, {
              left: r.left - rect.left + "px",
              top: r.top - rect.top + "px",
              width: r.width + "px",
              height: r.height + "px",
            });
            fragments.append(mark);
          }
        });
        marks.append(fragments);
        return !!marks.childElementCount;
      },
    };
  } finally {
    signal.removeEventListener("abort", cancel);
    await task.destroy();
  }
}
