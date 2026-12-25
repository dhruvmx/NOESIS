import { Fragment } from "react";
import { ProjectAccess } from "./ProjectAccess";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowUpFromLine,
  ChevronRight,
  Folder,
  FolderPlus,
  HardDrive,
  Layers,
  LockKeyhole,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  api,
  asCopy,
  message,
  openWorkspace,
  saveChanges,
  ServiceError,
  type Space,
  type Account,
  type Remote,
  type Overview,
  type Summary,
  type Role,
} from "./remote";
import { WorkspaceHome, TaskPage, IconButton } from "./ui";
import { readLocal } from "./storage";
import { project, type Project } from "./domain";
import { pdfBytes, readBackup } from "./backups";
import "./accounts.css";

function Brand() {
  return (
    <a href="/" className="wordmark" aria-label="NOESIS workspace home">
      <img src="/mark.svg" width="30" height="30" alt="" />
      NOESIS
    </a>
  );
}
function Local() {
  return (
    <a className="localLink" href="/">
      <HardDrive />
      Browser workspace
      <ArrowRight />
    </a>
  );
}
function Access({
  enter,
  notice,
}: {
  enter: (a: Account) => void;
  notice: string;
}) {
  const [register, mode] = useState(false),
    [name, rename] = useState(""),
    [password, type] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  return (
    <main className="access">
      <header>
        <Brand />
        <Local />
      </header>
      <div className="accessGrid">
        <section className="accountIntro">
          <div className="folio" aria-hidden="true">
            <div></div>
            <img alt="" src="/blocks.jpg" />
            <div>
              <img src="/mark.svg" width="28" height="28" alt="" />
              <span>Field notes</span>
            </div>
          </div>
          <h1>
            Your research,
            <br />
            in its own space.
          </h1>
          <p>
            Keep projects on this machine and choose who can read or edit them.
          </p>
        </section>
        <form
          className="accountForm"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            wait(true);
            fail("");
            try {
              enter(
                await api<Account>(register ? "register" : "login", "", {
                  name,
                  password,
                }),
              );
            } catch (e) {
              fail(message(e));
            } finally {
              wait(false);
            }
          }}
        >
          <h2>{register ? "Create an account" : "Sign in"}</h2>
          <p>
            {register
              ? "Choose a username for this machine. Your browser projects stay separate."
              : "Use a NOESIS account created on this machine."}
          </p>
          {notice && !error && <p role="status">{notice}</p>}
          <label>
            Username
            <input
              autoComplete="username"
              autoCapitalize="none"
              required
              pattern="[a-zA-Z0-9][a-zA-Z0-9_\-]{2,31}"
              minLength={3}
              maxLength={32}
              value={name}
              onChange={(e) => rename(e.target.value)}
            />
          </label>
          {register && (
            <small>
              3–32 letters, numbers, hyphens or underscores. Start with a letter
              or number.
            </small>
          )}
          <label>
            Password
            <input
              type="password"
              autoComplete={register ? "new-password" : "current-password"}
              required
              minLength={15}
              maxLength={256}
              value={password}
              onChange={(e) => type(e.target.value)}
            />
          </label>
          {register && (
            <small>
              At least 15 characters. Save it in your password manager. This
              local account has no email reset.
            </small>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
            <ArrowRight />
          </button>
          <button
            className="bare"
            type="button"
            onClick={() => {
              mode(!register);
              fail("");
              type("");
            }}
          >
            {register
              ? "Already registered? Sign in"
              : "Create a local account"}
          </button>
        </form>
      </div>
    </main>
  );
}

type Panel =
  | "create"
  | "import"
  | "members"
  | "workspace"
  | "delete"
  | "logout"
  | undefined;
const titles = {
  create: "New project",
  import: "Copy a browser project",
  members: "Workspace access",
  workspace: "New workspace",
  delete: "Project removal",
  logout: "Sign out",
};
const labels: Record<Role, string> = {
  owner: "Owner",
  editor: "Editor",
  viewer: "Viewer",
};
const route = (s: Space) => "spaces/" + s.id;

function Preview({
  space,
  overview,
  commit,
  busy,
}: {
  space: Space;
  overview: Overview;
  commit: (p: Project) => void;
  busy: boolean;
}) {
  const [local, set] = useState<Project[]>(),
    [error, fail] = useState(""),
    [id, pick] = useState("");
  useEffect(() => {
    readLocal(true)
      .then((d) => set(d.data.projects))
      .catch(() =>
        fail("Browser storage is unavailable. Use a private backup instead."),
      );
  }, []);
  const [fileProject, fromFile] = useState<Project>(),
    [checking, check] = useState("");
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => () => ctrl.current?.abort(), []);
  const p = fileProject || local?.find((x) => x.id === id);
  return (
    <>
      <p>
        Review what you’ll share on this machine. The original stays where it
        is.
      </p>
      {local && (
        <label>
          Browser project
          <select
            data-first
            value={id}
            disabled={busy || !!checking}
            onChange={(e) => {
              fromFile(undefined);
              fail("");
              pick(e.target.value);
            }}
          >
            <option value="">Choose a project</option>
            {local.map((x) => (
              <option key={x.id} value={x.id}>
                {x.title}
                {x.archived ? " (archived)" : ""}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="backupSelect">
        Or open a NOESIS backup
        <input
          type="file"
          disabled={busy}
          accept=".json"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            ctrl.current?.abort();
            fromFile(undefined);
            fail("");
            pick("");
            check("");
            e.target.value = "";
            if (!file) return;
            const job = new AbortController();
            ctrl.current = job;
            check("Checking backup…");
            try {
              const result = await readBackup(file, job.signal, check);
              if (!job.signal.aborted)
                fromFile({
                  ...result,
                  title: result.title.replace(/ \(restored\)$/, ""),
                });
            } catch {
              if (!job.signal.aborted)
                fail(
                  "Cannot verify this backup. Choose an intact NOESIS project file up to 128 MiB.",
                );
            } finally {
              if (!job.signal.aborted) check("");
            }
          }}
        />
      </label>
      <small>
        Moving from Stage 2? Choose Export → Private project backup there first.
      </small>
      {checking && <p role="status">{checking}</p>}
      {error && <p role="alert">{error}</p>}
      {p && (
        <div className="copySheet">
          <strong>{p.title}</strong>
          <p>{p.items.find((x) => x.kind === "question")?.title}</p>
          <div className="copyLine">
            <span>Destination</span>
            <strong>{space.name}</strong>
          </div>
          <div className="copyLine">
            <span>Owner</span>
            <strong>{space.owner}</strong>
          </div>
          <div className="copyLine">
            <span>Visible to</span>
            <strong>
              {space.role === "owner" && !overview.members.length
                ? "Only you"
                : "All workspace members"}
            </strong>
          </div>
          {!!overview.members.length && (
            <small>
              {overview.members
                .map((m) => m.name + " (" + m.role + ")")
                .join(", ")}
            </small>
          )}
          <div className="copyLine">
            <span>Project</span>
            <span>
              {p.items.length} items · {p.links.length} links
            </span>
          </div>
          <div className="copyLine">
            <span>Files</span>
            <span>
              {p.items.filter((i) => i.site).length} map records ·{" "}
              {p.items.filter((i) => i.book).length} notebooks with logs ·{" "}
              {p.items.filter((i) => i.sheet).length} raw dataset revisions ·{" "}
              {p.items.filter((i) => i.pdf).length} PDFs ·{" "}
              {p.items.filter((i) => i.image).length} images
            </span>
          </div>
          <details>
            <summary>Review included material</summary>
            <ul>
              {p.items.map((i) => (
                <li key={i.id}>
                  {i.title}
                  {i.file ? " · " + i.file : ""}
                </li>
              ))}
            </ul>
          </details>
          <small>
            Includes your brief, notes, metadata history and original PDFs (
            {(pdfBytes(p) / 1048576).toFixed(2)} MiB). Members can export
            copies. Only copy material you have permission to share.
          </small>
        </div>
      )}
      <div className="actions end copyFooter">
        <button
          className="primary"
          disabled={!p || busy}
          onClick={() => p && commit(asCopy(p))}
        >
          <ArrowUpFromLine />
          {busy ? "Copying…" : "Copy to workspace"}
        </button>
      </div>
    </>
  );
}

function Desk({
  account,
  choose,
  exit,
  open,
  initial,
  notice,
}: {
  account: Account;
  choose: (a: Account) => void;
  exit: (msg: string) => void;
  open: (r: Remote) => void;
  initial?: string;
  notice: string;
}) {
  const [sharing, inspect] = useState("");
  const [id, select] = useState(initial || account.spaces[0].id);
  const space = account.spaces.find((s) => s.id === id) || account.spaces[0];
  const [overview, set] = useState<Overview>(),
    [error, fail] = useState(""),
    [busy, working] = useState(false),
    [panel, show] = useState<Panel>(),
    [name, rename] = useState(""),
    [question, ask] = useState(""),
    [role, grant] = useState("viewer"),
    [removed, target] = useState<Summary>(),
    [trash, bin] = useState(false),
    [flash, tell] = useState(notice);
  const selected = useRef(space.id);
  selected.current = space.id;
  const info = overview?.id === space.id ? overview : undefined;
  const owner = space.role === "owner",
    canEdit = space.role !== "viewer";
  const list =
    info?.projects.filter((x) =>
      trash ? x.removed : !x.removed && !x.archived,
    ) || [];
  function accountTask(p?: Panel) {
    show(p);
    fail("");
    rename("");
    ask("");
    grant("viewer");
    tell("");
  }
  function changeSpace(s: string) {
    select(s);
    inspect("");
    bin(false);
    accountTask();
  }
  async function run(task: () => Promise<void>) {
    if (busy) return;
    working(true);
    fail("");
    tell("");
    try {
      await task();
    } catch (e) {
      if (e instanceof ServiceError && e.status === 401) exit(e.message);
      else fail(message(e));
    } finally {
      working(false);
    }
  }
  async function refresh(s = space) {
    const result = await api<Overview>(route(s) + "/overview", account.binding);
    if (selected.current === s.id) set(result);
  }
  async function reload() {
    const a = await api<Account | null>("session");
    if (a?.binding !== account.binding) {
      exit("Your session changed. Sign in again.");
      return;
    }
    choose(a);
    accountTask();
    const active = a.spaces.find((s) => s.id === space.id) || a.spaces[0];
    if (active.id !== space.id) changeSpace(active.id);
    else {
      bin(false);
      await refresh(active);
    }
  }
  useEffect(() => {
    let live = true;
    set(undefined);
    api<Overview>(route(space) + "/overview", account.binding)
      .then((r) => {
        if (live) set(r);
      })
      .catch((e) => {
        if (live) fail(message(e));
      });
    return () => {
      live = false;
    };
  }, [space.id, space.role, account.binding]);
  const view = (id: string) =>
    run(async () => open(await openWorkspace(account, space, id, () => {})));
  const changeMember = (name: string, role: string) =>
    run(async () => {
      // Edits advance the workspace version, but only a changed roster needs new consent.
      const current = await api<Overview>(
        route(space) + "/overview",
        account.binding,
      );
      if (JSON.stringify(current.members) !== JSON.stringify(info!.members)) {
        set(current);
        fail(
          "Access changed in another window. Review the current members and try again.",
        );
        return;
      }
      await api(route(space) + "/members", account.binding, {
        name,
        role,
        version: current.version,
      });
      await refresh();
      rename("");
      tell(role === "remove" ? "Access revoked." : "Access updated.");
    });
  const action = (x: Summary, action: "trash" | "purge" | "restore") =>
    run(async () => {
      await api(route(space) + "/projects/" + x.id, account.binding, {
        action,
        version: info!.version,
      });
      await refresh();
      accountTask();
      tell(
        action === "trash"
          ? "Moved to trash."
          : action === "restore"
            ? "Restored to projects."
            : "Project permanently deleted.",
      );
    });
  const save = (p: Project) =>
    run(async () => {
      if (panel === "import") {
        const current = await api<Overview>(
          route(space) + "/overview",
          account.binding,
        );
        if (current.version !== info!.version) {
          set(current);
          fail(
            "The workspace changed during preview. Review access again before copying.",
          );
          return;
        }
      }
      await saveChanges(account, space, [p], info!.version);
      await refresh();
      accountTask();
      bin(false);
      tell("Saved “" + p.title + "” in " + space.name + ".");
    });
  const alert = error ? (
    <p role="alert">{error}</p>
  ) : flash ? (
    <p className="notice" role="status">
      {flash}
    </p>
  ) : null;
  return (
    <div className="directory">
      <main className="directoryContent">
        <header>
          <div className="wordmark">
            <WorkspaceHome home={() => changeSpace(space.id)} />
          </div>
          <button className="secondary" onClick={() => accountTask("logout")}>
            <LogOut />
            Sign out
          </button>
        </header>
        <div className="directoryBody">
          <nav aria-label="Account workspaces">
            <div className="identity">
              <span>{account.name[0].toUpperCase()}</span>
              <div>
                <strong>{account.name}</strong>
                <small>Local account</small>
              </div>
            </div>
            <div className="hrow">
              <h2>Workspaces</h2>
              <IconButton
                name="New workspace"
                I={Plus}
                action={() => accountTask("workspace")}
              />
            </div>
            <div className="spaceList">
              {account.spaces.map((x) => (
                <button
                  key={x.id}
                  disabled={busy}
                  aria-pressed={x.id === space.id}
                  onClick={() => changeSpace(x.id)}
                >
                  <Layers />
                  <span>
                    {x.name}
                    <small>
                      {x.project ? "Project · " : ""}
                      {labels[x.role]}
                      {x.role !== "owner" ? " · " + x.owner : ""}
                    </small>
                  </span>
                </button>
              ))}
            </div>
            <Local />
          </nav>
          <section className="spaceMain">
            <div className="spaceTitle">
              <div>
                <small>
                  <LockKeyhole /> {labels[space.role]} · Owned by {space.owner}
                </small>
                <h1>{space.name}</h1>
              </div>
              <div>
                <IconButton
                  name="Refresh workspaces"
                  I={RefreshCw}
                  action={() => run(reload)}
                  disabled={busy}
                />
                {owner && (
                  <button
                    disabled={!info || busy}
                    className="secondary"
                    onClick={() => accountTask("members")}
                  >
                    <Users />
                    Manage access
                  </button>
                )}
              </div>
            </div>
            {!panel && alert}
            {info ? (
              <>
                <div className="spaceTabs">
                  <button aria-pressed={!trash} onClick={() => bin(false)}>
                    Projects
                  </button>
                  {owner && (
                    <button aria-pressed={trash} onClick={() => bin(true)}>
                      Trash
                    </button>
                  )}
                </div>
                {trash ? (
                  <p>
                    Only the owner can restore or permanently delete these
                    projects. Trash counts toward the storage limit.
                  </p>
                ) : space.project ? (
                  <p>
                    Shared project ·{" "}
                    {canEdit
                      ? "You can edit this project."
                      : "You can view and export this project."}
                  </p>
                ) : canEdit ? (
                  <div className="spaceActions">
                    <button
                      className="primary"
                      onClick={() => accountTask("create")}
                    >
                      <Plus />
                      New project
                    </button>
                    <button
                      className="secondary"
                      onClick={() => accountTask("import")}
                    >
                      <ArrowUpFromLine />
                      Copy from browser
                    </button>
                  </div>
                ) : (
                  <p>
                    You can read, search and export projects in this workspace.
                  </p>
                )}
                {list.length ? (
                  list.map((x) => (
                    <Fragment key={x.id}>
                      <div className="projectLine">
                        {trash ? (
                          <>
                            <span>
                              <Trash2 />
                              {x.title}
                            </span>
                            <button
                              className="secondary"
                              disabled={busy}
                              onClick={() => action(x, "restore")}
                            >
                              <RotateCcw />
                              Restore
                            </button>
                          </>
                        ) : (
                          <button disabled={busy} onClick={() => view(x.id)}>
                            <Folder />
                            <span>{x.title}</span>
                            <ChevronRight className="push" />
                          </button>
                        )}
                        {!trash && (
                          <button
                            className="accessToggle"
                            aria-label={
                              (owner
                                ? "Share and history for "
                                : "History for ") + x.title
                            }
                            aria-expanded={sharing === x.id}
                            onClick={() =>
                              inspect(sharing === x.id ? "" : x.id)
                            }
                          >
                            <Users />
                            {owner ? "Share" : "History"}
                          </button>
                        )}
                        {owner && (
                          <IconButton
                            I={trash ? X : Trash2}
                            name={
                              (trash
                                ? "Permanently delete "
                                : "Move to trash ") + x.title
                            }
                            disabled={busy}
                            action={() => {
                              target(x);
                              accountTask("delete");
                            }}
                          />
                        )}
                      </div>
                      {!trash && sharing === x.id && (
                        <ProjectAccess
                          account={account}
                          project={x}
                          info={info}
                          refresh={refresh}
                        />
                      )}
                    </Fragment>
                  ))
                ) : (
                  <div className="deskEmpty">
                    {trash ? <Trash2 /> : <FolderPlus />}
                    <h2>{trash ? "Trash is empty" : "No active projects"}</h2>
                    <p>
                      {trash
                        ? "Deleted projects will appear here."
                        : canEdit
                          ? "Start with a question or choose a project to copy from this browser."
                          : "When a member adds a project, refresh to see it here."}
                    </p>
                  </div>
                )}
                {!trash &&
                  info.projects
                    .filter((x) => !x.removed && x.archived)
                    .map((x) => (
                      <div key={x.id} className="projectLine">
                        <span>
                          <Folder />
                          {x.title} · Archived
                        </span>
                        {canEdit && (
                          <button
                            className="secondary"
                            disabled={busy}
                            onClick={() =>
                              run(async () => {
                                const p = await api<Project>(
                                  route(space) + "/projects/" + x.id,
                                  account.binding,
                                );
                                await saveChanges(
                                  account,
                                  space,
                                  [{ ...p, archived: false }],
                                  info.version,
                                );
                                await refresh();
                                tell("Project restored.");
                              })
                            }
                          >
                            Restore
                          </button>
                        )}
                        {owner && (
                          <IconButton
                            I={Trash2}
                            name={"Move to trash " + x.title}
                            action={() => {
                              target(x);
                              accountTask("delete");
                            }}
                          />
                        )}
                      </div>
                    ))}
                <small className="storageLine">
                  <HardDrive /> {(info.bytes / 1048576).toFixed(2)} of 100 MiB
                  in PDFs · Stored on this machine
                </small>
              </>
            ) : (
              !error && <p role="status">Opening workspace…</p>
            )}
          </section>
        </div>
      </main>
      {panel && (
        <TaskPage
          step={panel}
          title={titles[panel]}
          close={() => {
            if (!busy) accountTask();
          }}
        >
          {panel === "import" && info && (
            <Preview space={space} overview={info} busy={busy} commit={save} />
          )}
          {(panel === "create" || panel === "workspace") && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (panel === "create")
                  save(project(name.trim(), question.trim()));
                else
                  void run(async () => {
                    const { id } = await api<{ id: string }>(
                      "spaces",
                      account.binding,
                      { name },
                    );
                    const a = await api<Account>("session");
                    if (a.binding !== account.binding) {
                      exit("Your session changed.");
                      return;
                    }
                    choose(a);
                    changeSpace(id);
                  });
              }}
            >
              <label>
                {panel === "create" ? "Project name" : "Workspace name"}
                <input
                  data-first
                  required
                  maxLength={panel === "create" ? 400 : 64}
                  value={name}
                  onChange={(e) => rename(e.target.value)}
                />
              </label>
              {panel === "create" && (
                <label>
                  Research question
                  <textarea
                    required
                    maxLength={400}
                    value={question}
                    onChange={(e) => ask(e.target.value)}
                  />
                </label>
              )}
              <div className="actions end">
                <button
                  className="primary"
                  disabled={
                    busy ||
                    !name.trim() ||
                    (panel === "create" && !question.trim())
                  }
                >
                  {panel === "create" ? "Create project" : "Create workspace"}
                </button>
              </div>
            </form>
          )}
          {panel === "members" && info && (
            <>
              <p>
                Members can read and download all projects in{" "}
                <strong>{space.name}</strong>. Editors can also change content
                and archive projects. Only you can grant access or remove
                projects.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  changeMember(name, role);
                }}
              >
                <label>
                  Existing username
                  <input
                    required
                    data-first
                    maxLength={32}
                    value={name}
                    onChange={(e) => rename(e.target.value)}
                  />
                </label>
                <div className="roleLine">
                  <select
                    aria-label="New member role"
                    value={role}
                    onChange={(e) => grant(e.target.value)}
                  >
                    <option value="viewer">Viewer</option>
                    <option value="editor">Editor</option>
                  </select>
                  <button className="primary" disabled={busy || !name.trim()}>
                    Grant access
                  </button>
                </div>
              </form>
              <div className="rule" />
              <div className="roleLine">
                <strong>{account.name}</strong>
                <span>Owner</span>
              </div>
              {info.members.map((m) => (
                <div className="roleLine" key={m.name}>
                  <strong>{m.name}</strong>
                  <select
                    aria-label={"Role for " + m.name}
                    value={m.role}
                    disabled={busy}
                    onChange={(e) => changeMember(m.name, e.target.value)}
                  >
                    <option value="viewer">Viewer</option>
                    <option value="editor">Editor</option>
                  </select>
                  <IconButton
                    I={X}
                    name={"Revoke access for " + m.name}
                    disabled={busy}
                    action={() => changeMember(m.name, "remove")}
                  />
                </div>
              ))}
            </>
          )}
          {panel === "logout" && (
            <>
              <p>
                End the account session for <strong>{account.name}</strong>.
                Browser projects remain available to anyone using this browser
                profile.
              </p>
              <div className="actions">
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await api("logout", account.binding, {});
                      exit("Signed out.");
                    })
                  }
                >
                  Sign out here
                </button>
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await api("logout-all", account.binding, {});
                      exit("All sessions signed out.");
                    })
                  }
                >
                  Sign out everywhere
                </button>
              </div>
            </>
          )}
          {panel === "delete" && removed && (
            <>
              <h2>{removed.title}</h2>
              <p>
                {trash
                  ? "This permanently removes this project and any unshared PDF files. Type DELETE to continue."
                  : "Move this project to trash? It will disappear for all members. Restoring it later does not restore individual guest access."}
              </p>
              {trash && (
                <label>
                  Confirmation
                  <input
                    data-first
                    value={name}
                    onChange={(e) => rename(e.target.value)}
                  />
                </label>
              )}
              <div className="actions end">
                <button className="secondary" onClick={() => accountTask()}>
                  Cancel
                </button>
                <button
                  className="primary destructive"
                  disabled={busy || (trash && name !== "DELETE")}
                  onClick={() => action(removed, trash ? "purge" : "trash")}
                >
                  {trash ? "Permanently delete" : "Move to trash"}
                </button>
              </div>
            </>
          )}
          {alert}
        </TaskPage>
      )}
    </div>
  );
}

export function Accounts({ render }: { render: (r: Remote) => ReactNode }) {
  const [account, set] = useState<Account | null>(),
    [remote, open] = useState<Remote>(),
    [notice, say] = useState(""),
    [id, select] = useState("");
  const [accessVersion, resetDesk] = useState(0);
  const leave = (msg = "") => {
    open(undefined);
    say(msg);
  };
  function exit(msg: string) {
    leave(msg);
    set(null);
    select("");
  }
  useEffect(() => {
    api<Account | null>("session")
      .then(set)
      .catch((e) => exit(message(e)));
  }, []);
  useEffect(() => {
    if (!account) return;
    let alive = true;
    const check = async () => {
      try {
        if (remote) {
          const state = await api<Overview>(
            route(remote.space) + "/status",
            account.binding,
          );
          if (alive) remote.poll(state.version);
          if (alive && state.role !== remote.space.role) {
            const a = await api<Account | null>("session");
            if (!alive) return;
            if (a?.binding !== account.binding) exit("Sign in again.");
            else {
              set(a);
              leave("Workspace access changed.");
            }
          }
        } else {
          const a = await api<Account | null>("session");
          if (!alive) return;
          if (a?.binding !== account.binding)
            exit("Account session changed. Sign in again.");
          else if (
            account.spaces.some(
              (s) => !a.spaces.some((t) => t.id === s.id && s.role === t.role),
            )
          ) {
            set(a);
            resetDesk((n) => n + 1);
            say("Workspace access changed.");
          }
        }
      } catch (e) {
        if (!alive) return;
        remote?.poll(null);
        if (e instanceof ServiceError && e.status === 401) exit(e.message);
        else if (e instanceof ServiceError && e.status === 404) {
          const a = await api<Account | null>("session").catch(() => null);
          if (alive) {
            if (a?.binding === account.binding) {
              set(a);
              select("");
              leave("Access to that workspace ended.");
            } else exit("Sign in again.");
          }
        }
      }
    };
    const timer = setInterval(check, remote?.space.project ? 1600 : 3500);
    window.addEventListener("online", check);
    window.addEventListener("focus", check);
    window.addEventListener("pageshow", check);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener("online", check);
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
    };
  }, [account, remote]);
  if (account === undefined)
    return <main className="loading">Checking account…</main>;
  if (!account)
    return (
      <Access
        notice={notice}
        enter={(a) => {
          say("");
          set(a);
        }}
      />
    );
  if (remote) return render(remote);
  return (
    <Desk
      key={accessVersion}
      account={account}
      choose={(a) => {
        set(a);
        say("");
      }}
      exit={exit}
      open={(r) => {
        select(r.space.id);
        say("");
        open({ ...r, leave: () => leave() });
      }}
      initial={id}
      notice={notice}
    />
  );
}
