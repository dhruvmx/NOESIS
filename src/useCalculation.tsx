import { useEffect, useRef, useState } from "react";
export function useCalculation() {
  const current = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(""),
    [error, fail] = useState("");
  useEffect(
    () => () => {
      current.current?.abort();
      current.current = null;
    },
    [],
  );
  async function start(
    label: string,
    fn: (signal: AbortSignal) => Promise<void>,
  ) {
    current.current?.abort();
    const request = new AbortController();
    current.current = request;
    setBusy(label);
    fail("");
    try {
      await fn(request.signal);
    } catch (e) {
      if (current.current === request)
        fail((e as Error).message || "Unable to finish. Try again.");
    } finally {
      if (current.current === request) {
        current.current = null;
        setBusy("");
      }
    }
  }
  function stop() {
    current.current?.abort();
    current.current = null;
    setBusy("");
    fail("Cancelled. No changes were saved.");
  }
  const status = busy ? (
    <div className="labStatus" role="status">
      {busy}
      <button className="secondary" onClick={stop} type="button">
        Cancel
      </button>
    </div>
  ) : error ? (
    <div className="labFailure" role="alert">
      {error}
    </div>
  ) : null;
  return { start, status, busy, fail };
}
