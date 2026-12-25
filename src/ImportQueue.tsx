import { useEffect, useState } from "react";
import { createStore, del, get, set } from "idb-keyval";
import { duplicate, parseFile } from "./imports";
import { pdfBytes, pdfLimit } from "./backups";
import { newBox, type Item } from "./domain";
import type { Shared } from "./ui";

let cache: ReturnType<typeof createStore> | undefined;
const store = () =>
  (cache ??= createStore("noesis-pending-imports", "batches"));
type Row = { file: File; reason?: string; item?: Item };
type Props = Pick<Shared, "p" | "update" | "toast"> & {
  files: File[];
  close: () => void;
  group: string;
  clear: () => void;
};
export function ImportQueue({
  p,
  update,
  toast,
  files,
  clear,
  close,
  group,
}: Props) {
  const [saved, hold] = useState<File[]>([]),
    [batch, choose] = useState(files),
    [rows, review] = useState<Row[]>([]),
    [message, say] = useState(""),
    [error, fail] = useState(""),
    [run, again] = useState(0),
    [pending, wait] = useState(false);
  useEffect(() => {
    let active = true;
    get<File[]>(p.id, store())
      .then((v) => {
        if (active && v) hold(v);
      })
      .catch(() => {
        if (active) fail("Local queue storage unavailable.");
      });
    return () => {
      active = false;
    };
  }, [p.id]);
  useEffect(() => {
    if (!batch.length) return;
    const controller = new AbortController(),
      { signal } = controller;
    const accepted: Item[] = [];
    let size = pdfBytes(p);
    review([]);
    async function read() {
      for (const file of batch) {
        if (signal.aborted) return;
        const row: Row = { file };
        try {
          say("Reading " + file.name);
          const item = await parseFile(file, signal, (s) => {
            if (!signal.aborted) say(file.name + " · " + s);
          });
          signal.throwIfAborted();
          const same = duplicate(item, [...p.items, ...accepted]);
          if (same) row.reason = "Already included as " + same.title;
          else if (size + (item.pdf?.size || 0) > pdfLimit)
            row.reason = "Project PDF limit reached.";
          else {
            size += item.pdf?.size || 0;
            row.item = { ...item, group: group || undefined };
            accepted.push(row.item);
          }
        } catch (e) {
          row.reason = (e as Error).message;
        }
        if (signal.aborted) return;
        review((prev) => [...prev, row]);
      }
      say("");
    }
    void read();
    return () => controller.abort();
  }, [batch, run, p, group]);
  async function persist(next: File[]) {
    wait(true);
    fail("");
    try {
      if (next.length) await set(p.id, next, store());
      else await del(p.id, store());
      hold(next);
    } catch {
      fail("Could not change the saved queue. Check browser storage.");
    } finally {
      wait(false);
    }
  }
  const selected = rows.flatMap((r) => (r.item ? [r.item] : []));
  function apply() {
    if (
      p.items.length + selected.length > 10000 ||
      p.boxes.length + selected.length > 10000
    ) {
      fail("Project full. Try a smaller batch.");
      return;
    }
    const boxes = [...p.boxes];
    for (const row of selected) boxes.push(newBox(row, boxes));
    update({ ...p, items: [...p.items, ...selected], boxes });
    close();
    toast("Added " + selected.length + " files to this project.");
  }
  return (
    <>
      {!!saved.length && (
        <div className="recovery">
          <p>
            {saved.length} files saved in this browser. Clear the queue when
            you’re finished.
          </p>
          {!batch.length && (
            <button
              type="button"
              className="secondary"
              onClick={() => choose(saved)}
            >
              Resume queue
            </button>
          )}
          <button
            type="button"
            disabled={pending}
            className="bare"
            onClick={() => persist([])}
          >
            Clear saved queue
          </button>
        </div>
      )}
      {!!batch.length && (
        <section className="fileQueue">
          <h3>
            Review files · {rows.length} of {batch.length}
          </h3>
          <ol>
            {rows.map((r, n) => (
              <li key={n}>
                {r.file.name} · {r.reason || "Ready"}
              </li>
            ))}
          </ol>
          {message && <p role="status">{message}</p>}
          {!saved.length && (
            <>
              <p>
                Save a copy of these files on this device to resume later. The
                copy remains until you clear the saved queue.
              </p>
              <button
                disabled={pending}
                type="button"
                className="secondary"
                onClick={() => persist(batch)}
              >
                Save queue locally
              </button>
            </>
          )}
          <button
            type="button"
            className="bare"
            onClick={() => {
              choose([]);
              say("");
              clear();
            }}
          >
            Stop and clear selection
          </button>
          {!message && rows.some((r) => r.reason) && (
            <button
              type="button"
              className="bare"
              onClick={() => again(run + 1)}
            >
              Check again
            </button>
          )}
          <button
            type="button"
            className="primary"
            disabled={
              pending || rows.length !== batch.length || !selected.length
            }
            onClick={apply}
          >
            Import {selected.length} files
          </button>
        </section>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
