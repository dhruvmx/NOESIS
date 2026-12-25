import { createWorker, OEM } from "tesseract.js";
import workerPath from "tesseract.js/dist/worker.min.js?url";
import corePath from "tesseract.js-core/tesseract-core-lstm.wasm.js?url";
import { getDocument } from "pdfjs-dist";
import "./pdf";
import { item } from "./domain";

export async function transcribe(
  file: File,
  signal: AbortSignal,
  progress: (s: string) => void,
) {
  if (file.size > 25 * 1024 * 1024) throw Error("Choose a PDF up to 25 MiB.");
  const bytes = await file.arrayBuffer();
  signal.throwIfAborted();
  const task = getDocument({
    data: bytes,
    useWasm: false,
    useSystemFonts: true,
    disableFontFace: true,
    stopAtErrors: true,
  });
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
  const cancel = () => {
    void task.destroy();
    void worker?.terminate();
  };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 20)
      throw Error("Split scans into files of at most 20 pages.");
    progress("Loading local English recognition…");
    worker = await createWorker("eng", OEM.LSTM_ONLY, {
      workerPath,
      corePath,
      langPath: location.origin + "/assets",
      workerBlobURL: false,
      cacheMethod: "none",
      errorHandler: () => {},
    });
    const pages: string[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      signal.throwIfAborted();
      progress("Recognizing page " + n + " of " + pdf.numPages);
      const page = await pdf.getPage(n);
      const size = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({
        scale: Math.min(4, 2300 / Math.max(size.width, size.height)),
      });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ viewport, canvas }).promise;
      signal.throwIfAborted();
      const { data } = await worker.recognize(canvas);
      pages.push(data.text.trim());
      page.cleanup();
      canvas.width = canvas.height = 0;
    }
    if (!pages.some(Boolean))
      throw Error("No text recognized. Try a clearer scan.");
    return item(
      "reference",
      file.name.replace(/\.pdf$/i, "").slice(0, 140) + " · OCR transcript",
      "",
      {
        pages,
        rights:
          "Local OCR transcript. Verify text and rights against the original.",
        file: file.name.slice(0, 255),
      },
    );
  } finally {
    signal.removeEventListener("abort", cancel);
    cancel();
  }
}
