import { useCallback, useEffect, useRef, useState } from "react";
import { type Store, type Project, uid } from "./domain";
import type { Remote } from "./remote";
import { sample } from "./sample";

export type Snapshot = { data: Store; version: number };
let db: IDBDatabase;
export async function readLocal(preview = false) {
  db ??= await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("visual-research-desk", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("workspace");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return new Promise<Snapshot>((resolve, reject) => {
    const store = db
      .transaction("workspace", "readwrite")
      .objectStore("workspace");
    const r = store.get("stage2");
    let snap: Snapshot;
    r.onsuccess = () => {
      if (r.result) {
        snap = r.result;
        return;
      }
      const legacy = store.get("current");
      legacy.onsuccess = () => {
        snap = legacy.result ?? { data: sample(), version: 1 };
        if (!preview) store.put(snap, "stage2");
      };
    };
    store.transaction.oncomplete = () => resolve(snap);
    store.transaction.onabort = () => reject(store.transaction.error);
  });
}
export function write(data: Store, version: number) {
  return new Promise<void>((resolve, reject) => {
    const store = db
      .transaction("workspace", "readwrite")
      .objectStore("workspace");
    const r = store.get("stage2");
    let conflict = false;
    r.onsuccess = () => {
      if (r.result?.version !== version) {
        conflict = true;
        store.transaction.abort();
        return;
      }
      store.put({ data, version: version + 1 }, "stage2");
    };
    store.transaction.oncomplete = () => resolve();
    store.transaction.onabort = () =>
      reject(
        new Error(
          conflict
            ? "A newer copy exists in another tab. Compare your changes before continuing."
            : "Storage failed. Export your draft before leaving.",
        ),
      );
  });
}
// Each tab can retain a failed write without replacing the authoritative snapshot.
const recoveryKey = "noesis:pending";
function journal(data?: Store) {
  try {
    if (!data) {
      sessionStorage.removeItem(recoveryKey);
      return;
    }
    const p = data.projects.find((x) => x.id === data.current)!;
    sessionStorage.setItem(
      recoveryKey,
      JSON.stringify({ id: p.id, brief: p.brief }),
    );
  } catch {
    /* session storage unavailable or full */
  }
}
function rescue(data?: Store) {
  try {
    let id = sessionStorage.getItem("noesis:tab");
    if (!id) {
      id = uid();
      sessionStorage.setItem("noesis:tab", id);
    }
    const store = db
      .transaction("workspace", "readwrite")
      .objectStore("workspace");
    if (data) store.put(data, "draft:" + id);
    else store.delete("draft:" + id);
  } catch {
    /* keep the in-memory copy available for private export */
  }
}
async function recover(saved: Store) {
  try {
    const id = sessionStorage.getItem("noesis:tab");
    if (id) {
      const copy = await new Promise<Store | undefined>((resolve, reject) => {
        const r = db
          .transaction("workspace")
          .objectStore("workspace")
          .get("draft:" + id);
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      if (copy) return copy;
    }
    const last = JSON.parse(sessionStorage.getItem(recoveryKey) || "null");
    const p = saved.projects.find((x) => x.id === last?.id);
    if (p && typeof last.brief === "string" && p.brief !== last.brief)
      return {
        ...saved,
        current: p.id,
        projects: saved.projects.map((x) =>
          x === p ? { ...p, brief: last.brief } : x,
        ),
      };
  } catch {
    /* no stored fallback */
  }
}
export type Update = (p: Project, merge?: string) => void;
export function useWorkspace(remote?: Remote) {
  const [data, set] = useState<Store | undefined>(remote?.initial.data);
  const read = remote?.read ?? readLocal;
  const persist = remote?.write ?? write;
  const viewer = remote?.space.role === "viewer";
  const [remoteStatus, seen] = useState<"new" | "offline" | "">("");
  const [comparison, compareWith] = useState<Snapshot>();
  const [status, report] = useState(remote ? "Saved" : "Opening");
  const [error, fail] = useState("");
  const refs = useRef({
    version: remote?.initial.version ?? 0,
    pending: 0,
    queue: Promise.resolve(),
    blocked: false,
    latest: undefined as Store | undefined,
    undo: [] as Store[],
    redo: [] as Store[],
    last: "",
    time: 0,
  });
  const state = refs.current;
  useEffect(
    () =>
      remote?.listen((v) =>
        seen(v === null ? "offline" : v > state.version ? "new" : ""),
      ),
    [remote, state],
  );
  useEffect(() => {
    if (!remote)
      read()
        .then(async (s) => {
          const draft = await recover(s.data);
          state.version = s.version;
          if (draft) {
            set(draft);
            state.blocked = true;
            report("Unsaved");
            fail("Recovered a draft from this tab. Compare before saving.");
          } else {
            set(s.data);
            report("Saved");
          }
        })
        .catch(() =>
          fail(
            "This browser could not open local storage. Allow site data and reload.",
          ),
        );
    const warn = (e: BeforeUnloadEvent) => {
      if (state.pending || state.blocked) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [state]);
  const save = useCallback(
    (d: Store) => {
      set(d);
      state.latest = d;
      if (!remote) journal(d);
      if (state.blocked) {
        if (!remote) rescue(d);
        return;
      }
      report("Saving…");
      state.pending++;
      state.queue = state.queue
        .then(async () => {
          if (state.blocked) return;
          if (remote && state.latest !== d) return;
          await persist(d, state.version);
          state.version++;
          seen("");
        })
        .catch((e) => {
          if (!state.blocked) fail(e.message);
          state.blocked = true;
          if (!remote) rescue(state.latest);
          report("Unsaved");
        })
        .finally(() => {
          if (!--state.pending && !state.blocked) {
            report("Saved");
            if (!remote) {
              journal();
              rescue();
            }
          }
        });
    },
    [state, remote, persist],
  );
  function change(d: Store, merge = "") {
    if (!data || viewer) return;
    if (remote && d.projects.length !== data.projects.length) {
      state.undo = [];
      state.redo = [];
      save(d);
      return;
    }
    if (!merge || state.last !== merge || Date.now() - state.time > 1000) {
      state.undo.push(data);
      if (state.undo.length > 60) state.undo.shift();
    }
    state.time = Date.now();
    state.last = merge;
    state.redo = [];
    save(d);
  }
  const update: Update = (p, key) => {
    if (data)
      change(
        {
          ...data,
          projects: data.projects.map((x) => (p.id === x.id ? p : x)),
        },
        key,
      );
  };
  function history(redo = false) {
    const stack = redo ? state.redo : state.undo;
    if (viewer || !data || !stack.length) return;
    const last = stack.pop()!;
    (redo ? state.undo : state.redo).push(data);
    state.last = "";
    save(last);
  }
  async function compare() {
    const saved = await read();
    compareWith(saved);
  }
  function retry() {
    if (!data || !state.blocked) return;
    state.blocked = false;
    fail("");
    save(data);
  }
  async function resolve(keep: boolean) {
    if (!data || !comparison || state.pending) return;
    const saved = comparison.data;
    let result = saved;
    state.pending++;
    report("Saving…");
    try {
      if (keep) {
        const forks = data.projects
          .filter(
            (p) =>
              JSON.stringify(p) !==
              JSON.stringify(saved.projects.find((x) => x.id === p.id)),
          )
          .map((p) => ({
            ...p,
            archived: false,
            id: uid(),
            title: p.title.slice(0, 380) + " (draft)",
          }));
        result = {
          current: forks[0]?.id || saved.current,
          projects: [...saved.projects, ...forks],
        };
        // Don't expose provisional forks to the editor until the comparison is still current.
        await persist(result, comparison.version);
      } else if ((await read()).version !== comparison.version) {
        throw Error("The saved copy changed in another tab. Compare again.");
      }
      state.version = comparison.version + (keep ? 1 : 0);
      seen("");
      state.undo = [];
      state.redo = [];
      state.last = "";
      state.blocked = false;
      state.latest = result;
      set(result);
      if (!remote) {
        journal();
        rescue();
      }
      fail("");
      report("Saved");
    } catch (e) {
      fail(
        e instanceof Error ? e.message : "Storage failed. Export your draft.",
      );
      report("Unsaved");
    } finally {
      state.pending--;
      compareWith(undefined);
    }
  }
  return {
    data,
    verify: async () => {
      if (remote) await remote.verify(state.version);
    },
    comparison,
    remoteStatus,
    compare,
    retry,
    resolve,
    change,
    navigate: (d: Store) => (remote ? set(d) : save(d)),
    update,
    history,
    save,
    error,
    status,
    canUndo: !!state.undo.length,
    canRedo: !!state.redo.length,
  };
}
