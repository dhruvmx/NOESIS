import type { Task, GridData } from "./analysis.ts";
import type { inspect } from "./csv.ts";
export function execute<T extends Task>(task: T, signal: AbortSignal) {
  return runWorker<
    T extends { kind: "inspect" }
      ? ReturnType<typeof inspect>
      : T extends { kind: "check" }
        ? boolean
        : GridData
  >(
    () =>
      new Worker(new URL("./analysis.worker.ts", import.meta.url), {
        type: "module",
      }),
    task,
    signal,
  );
}
export function runWorker<R>(
  create: () => Worker,
  task: unknown,
  signal: AbortSignal,
) {
  return new Promise<R>((resolve, reject) => {
    signal.throwIfAborted();
    const worker = create();
    function stop() {
      worker.terminate();
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
    }
    function cancel() {
      stop();
      reject(Error("Calculation cancelled. Nothing was saved."));
    }
    const timer = window.setTimeout(() => {
      stop();
      reject(Error("Time limit reached. Try fewer rows or shorter formulas."));
    }, 5000);
    signal.addEventListener("abort", cancel, { once: true });
    worker.onerror = (e) => {
      e.preventDefault();
      stop();
      reject(
        Error("Could not start the calculation. Reload NOESIS and retry."),
      );
    };
    worker.onmessage = ({ data }) => {
      stop();
      if (data.error) reject(Error(data.error));
      else resolve(data.result);
    };
    worker.postMessage(task);
  });
}
