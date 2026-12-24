import { type Project, type Store, type Item, uid } from "./domain";
import type { Snapshot } from "./storage";

export type Role = "owner" | "editor" | "viewer";
export type Space = {
  project?: string;
  id: string;
  name: string;
  role: Role;
  owner: string;
};
export type Account = { name: string; binding: string; spaces: Space[] };
export type Summary = {
  id: string;
  title: string;
  removed: number | null;
  archived: boolean;
};
export type Overview = {
  id: string;
  name: string;
  role: Role;
  version: number;
  bytes: number;
  projects: Summary[];
  members: { name: string; role: Role }[];
};
export class ServiceError extends Error {
  status: number;
  constructor(code: number, message: string) {
    super(message);
    this.status = code;
  }
}
export function message(e: unknown) {
  return e instanceof ServiceError
    ? e.message
    : "The local service is unavailable. Check that NOESIS is running and try again.";
}
export async function api<T>(
  path: string,
  binding = "",
  data?: unknown,
  method = data === undefined ? "GET" : "POST",
  binary = false,
): Promise<T> {
  const response = await fetch("/api/" + path, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(60000),
    headers: {
      "X-Noesis": "1",
      "X-Noesis-Session": binding,
      ...(data !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  if (
    path === "session" &&
    response.ok &&
    !response.headers.has("X-Noesis-Sharing")
  ) {
    // A previous service may still serve the current static files on this machine.
    if (location.port === "5184")
      location.replace("http://127.0.0.1:5185/?account");
    throw new ServiceError(
      409,
      "Open the latest NOESIS service to check project access.",
    );
  }
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new ServiceError(
      response.status,
      error?.message || "The local service could not complete the request.",
    );
  }
  return binary ? ((await response.blob()) as T) : await response.json();
}
const path = (s: Space) => "spaces/" + s.id;
function hashes(projects: Project[]) {
  return new Set(
    projects.flatMap((p) =>
      p.items.flatMap((i) => (i.pdf && i.digest ? [i.digest] : [])),
    ),
  );
}
async function contents(i: Item) {
  const raw = await new Promise<string>((resolve, reject) => {
    const f = new FileReader();
    f.onload = () => resolve(String(f.result).split(",")[1]);
    f.onerror = () => reject(f.error);
    f.readAsDataURL(i.pdf!);
  });
  return { digest: i.digest, data: raw };
}
export async function saveChanges(
  account: Account,
  s: Space,
  projects: Project[],
  version: number,
  known = new Set<string>(),
) {
  const assets = [];
  for (const p of projects)
    for (const i of p.items) {
      if (!i.pdf || !i.digest || known.has(i.digest)) continue;
      assets.push(await contents(i));
      known.add(i.digest);
    }
  const payload = {
    version,
    assets,
    projects: projects.map((p) => ({
      ...p,
      items: p.items.map(({ pdf, ...item }) => item),
    })),
  };
  await api(path(s), account.binding, payload, "PUT");
}
export type Remote = {
  account: Account;
  space: Space;
  initial: Snapshot;
  poll: (version: number | null) => void;
  listen: (fn: (version: number | null) => void) => () => void;
  leave: () => void;
  read: () => Promise<Snapshot>;
  verify: (version: number) => Promise<void>;
  write: (store: Store, version: number) => Promise<void>;
};

export async function openWorkspace(
  account: Account,
  space: Space,
  selected: string,
  leave: () => void,
): Promise<Remote> {
  let notify: ((v: number | null) => void) | undefined;
  let baseline: Project[] = [];
  async function read() {
    const { projects, version } = await api<{
      projects: Project[];
      version: number;
    }>(path(space), account.binding);
    const fallback = projects.find((p) => !p.archived);
    if (!fallback)
      throw new ServiceError(
        409,
        "No active projects. Return to workspaces to create or restore one.",
      );
    const pdfs = new Map<string, Blob>();
    for (const p of projects)
      for (const i of p.items) {
        if (!i.edition || !i.digest) continue;
        let pdf = pdfs.get(i.digest);
        if (!pdf) {
          const file = await api<Blob>(
            path(space) + "/assets/" + i.digest,
            account.binding,
            undefined,
            "GET",
            true,
          );
          const digest = await crypto.subtle.digest(
            "SHA-256",
            await file.arrayBuffer(),
          );
          const hex = Array.from(new Uint8Array(digest))
            .map((x) => x.toString(16).padStart(2, "0"))
            .join("");
          if (hex !== i.digest)
            throw new ServiceError(
              422,
              "This PDF could not be verified. Reopen the workspace.",
            );
          pdf = file.slice(0, file.size, "application/pdf");
          pdfs.set(i.digest, pdf);
        }
        i.pdf = pdf;
      }
    return {
      version,
      data: {
        current:
          projects.find((p) => p.id === selected && !p.archived)?.id ||
          fallback.id,
        projects,
      },
    };
  }
  const initial = await read();
  baseline = initial.data.projects;
  if (initial.data.current !== selected)
    throw new ServiceError(
      409,
      "That project changed. Refresh the workspace to choose a project.",
    );
  const latest = await api<Pick<Overview, "version" | "role">>(
    path(space) + "/status",
    account.binding,
  );
  if (latest.role !== space.role || latest.version !== initial.version)
    throw new ServiceError(
      409,
      "The workspace changed while opening. Refresh and try again.",
    );
  return {
    space,
    account,
    leave,
    initial,
    poll: (v) => notify?.(v),
    listen: (fn) => {
      notify = fn;
      return () => {
        notify = undefined;
      };
    },
    read: async () => {
      const saved = await read();
      baseline = saved.data.projects;
      return saved;
    },
    verify: async (version) => {
      const state = await api<Pick<Overview, "version" | "role">>(
        path(space) + "/status",
        account.binding,
      );
      if (state.role !== space.role || state.version !== version)
        throw new ServiceError(
          409,
          "Workspace changed. Reopen the project to refresh access and sources.",
        );
    },
    write: async (data, version) => {
      if (space.role === "viewer")
        throw new ServiceError(403, "This workspace is read only.");
      try {
        const changes = data.projects.filter((p) => !baseline.includes(p));
        await saveChanges(
          account,
          space,
          changes.length ? changes : [data.projects[0]],
          version,
          hashes(baseline),
        );
        baseline = data.projects;
      } catch (e) {
        throw Error(message(e));
      }
    },
  };
}
export function asCopy(project: Project) {
  return { ...project, id: uid(), archived: false };
}
