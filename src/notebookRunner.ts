import workerUrl from "./notebook.worker.ts?worker&url";
import {
  program,
  output,
  environment,
  limits,
  type Notebook,
  type Output,
  type Execution,
  type Payload,
} from "./notebookModel";
import { execute } from "./tableJobs";
import { tableSchema, type Dataset } from "./tableModel";

export async function fingerprint(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(b), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
export async function hashes(sheet: Dataset, cells: string[], seed: number) {
  const [input, code] = await Promise.all([
    fingerprint(JSON.stringify(tableSchema.parse(sheet))),
    fingerprint(JSON.stringify([seed, cells])),
  ]);
  return { input, code };
}
export async function loadEngine(signal: AbortSignal) {
  const url = new URL(workerUrl, location.href);
  if (url.origin !== location.origin)
    throw Error("Check the local runtime address.");
  const response = await fetch(url, {
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
  });
  if (!response.ok) throw Error("Rebuild the local notebook runtime.");
  const source = await response.text();
  if (source.length > 4000000 || source.startsWith("<"))
    throw Error("Local runtime unavailable.");
  return { source, worker: await fingerprint(source) };
}
// Only this fixed launcher runs in the opaque frame. The MessagePort is
// single-use and independent of all other tabs, runs and workspace clients.
export type Progress = { cell: number; outputs?: Output[] };
export function isolate(
  source: string,
  payload: Payload,
  signal: AbortSignal,
  onProgress: (p: Progress) => void,
) {
  return new Promise<Output[]>((resolve, reject) => {
    signal.throwIfAborted();
    const frame = document.createElement("iframe");
    const channel = new MessageChannel(),
      port = channel.port1;

    let finished = false;
    function finish(error?: string, result?: Output[]) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
      port.postMessage("stop");
      port.close();
      frame.remove();
      if (error || !result)
        reject(Error(error || "The runtime returned no output."));
      else resolve(result);
    }
    const cancel = () => finish("Run stopped. No results were saved.");
    const timer = setTimeout(
      () => finish("Run timed out. Try fewer rows or a shorter calculation."),
      5000,
    );
    signal.addEventListener("abort", cancel, { once: true });
    port.onmessage = ({ data }) => {
      const cell =
        Number.isInteger(data?.cell) &&
        data.cell >= 0 &&
        data.cell <= payload.cells.length
          ? Number(data.cell)
          : 0;
      if (data?.error) {
        const prior = output
          .array()
          .max(payload.cells.length)
          .safeParse(data.outputs);
        onProgress({ cell, outputs: prior.success ? prior.data : undefined });
        finish(String(data.error).slice(0, 320));
        return;
      }
      if (cell) {
        onProgress({ cell });
        return;
      }
      const parsed = output
        .array()
        .length(payload.cells.length)
        .safeParse(data?.outputs);
      if (!parsed.success) finish("Invalid result from the notebook.");
      else finish(undefined, parsed.data);
    };
    frame.hidden = true;
    frame.title = "Isolated computation";
    frame.referrerPolicy = "no-referrer";
    frame.setAttribute("sandbox", "allow-scripts");
    frame.addEventListener(
      "load",
      () => {
        if (!finished)
          frame.contentWindow?.postMessage({ source, payload }, "*", [
            channel.port2,
          ]);
      },
      { once: true },
    );
    frame.src = "/notebook-frame.html";
    document.body.appendChild(frame);
  });
}
export async function runNotebook(
  sheet: Dataset,
  book: Notebook,
  signal: AbortSignal,
  onProgress: (p: Progress) => void,
): Promise<Execution> {
  signal.throwIfAborted();
  const started = new Date().toISOString(),
    begin = performance.now();
  const cells = program.parse(book.cells);
  if (cells.some((c) => !c.trim()))
    throw Error("Add code to each cell before running.");
  const [grid, engine, digests] = await Promise.all([
    execute({ kind: "run", sheet }, signal),
    loadEngine(signal),
    hashes(sheet, cells, book.seed),
  ]);
  const input = JSON.stringify({ fields: sheet.fields, rows: grid.values });
  if (new TextEncoder().encode(input).length > limits.input)
    throw Error("The typed table exceeds the 1 MiB notebook limit.");
  signal.throwIfAborted();
  const outputs = await isolate(
    engine.source,
    { input, cells, seed: book.seed },
    signal,
    onProgress,
  );
  signal.throwIfAborted();
  return {
    engine: environment,
    worker: engine.worker,
    ...digests,
    outputs,
    started,
    ended: new Date().toISOString(),
    elapsed: Math.round(performance.now() - begin),
  };
}
