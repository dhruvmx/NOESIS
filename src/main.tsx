import { Button, Segments, useDecision, discardDraft } from "./interaction";
import { ShortcutCenter } from "./ShortcutCenter";
import {
  bindingKey,
  readBindings,
  shortcutActions,
  type ShortcutId,
} from "./shortcutModel";
import { createRoot } from "react-dom/client";
import type { Remote } from "./remote";
import {
  lazy,
  Suspense,
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";
import {
  Map as AtlasIcon,
  Table2,
  NotebookPen,
  Network,
  Compass,
  MessageSquareQuote,
  Layers,
  PanelLeft,
  Sun,
  Moon,
  Search,
  Library as Books,
  Star,
  Archive,
  Folder,
  FolderOpen,
  Plus,
  Settings2,
  Keyboard,
  ChevronDown,
  LayoutDashboard,
  List,
  FileText,
  Download,
  CheckCheck,
  Menu,
  StickyNote,
  Paperclip,
  Link2,
  HardDrive,
  FolderPlus,
  RotateCcw,
  Share,
  ChevronRight,
  FileJson,
  BookOpen,
  SquareDashedMousePointer,
  CloudOff,
} from "lucide-react";
import { Board } from "./Board";
import { Library, Brief, type View } from "./Views";
import { Reader } from "./Reader";
import {
  IconButton as Tool,
  Row,
  TaskPage,
  WorkspaceHome,
  type TaskName,
  type Show,
  labels,
} from "./ui";
import {
  GroupForm,
  ItemForm,
  LinkForm,
  EditionForm,
  ProjectForm,
  RestoreForm,
} from "./Forms";
import {
  type Project,
  type Item,
  type Link,
  type Box,
  download,
  origin,
  compile,
  claim,
  csl,
  evidenceManifest,
  matches,
  newBox,
} from "./domain";
import { Example } from "./Example";
import { Compare } from "./Compare";
import { useWorkspace } from "./storage";
import "./style.css";
import "./reader.css";
import "./motion.css";

const Atlas = lazy(() => import("./Atlas"));
const Notebook = lazy(() => import("./Notebook"));
const DataLab = lazy(() => import("./DataLab"));
const Graph = lazy(() => import("./Graph"));
const GraphExample = lazy(() => import("./GraphExample"));
const Ask = lazy(() => import("./Ask"));
const Discovery = lazy(() => import("./Discovery"));
type WorkspaceTask = {
  temporary?: Item;
  position?: number;
  name: TaskName;
  id?: string;
  box?: Box;
  link?: Link;
};
const headings: Record<TaskName, string> = {
  graphExample: "Explore a connected project",
  example: "Check a citation across editions",
  note: "New note",
  file: "Import a file",
  reference: "Add a source",
  add: "Add to canvas",
  edition: "Add revised PDF",
  compare: "Compare changes",
  edit: "Edit item",
  project: "New project",
  editProject: "Project settings",
  archive: "Archive project",
  collection: "New collection",
  groups: "Edit collection",
  search: "Search workspace",
  settings: "Workspace settings",
  remove: "Delete item",
  export: "Export project",
  connect: "Connection",
  restore: "Restore project",
  details: "Item",
  shortcuts: "Keyboard shortcuts",
};
const startView = (): View => (window.innerWidth < 768 ? "List" : "Canvas");
const choices = [
  ["Canvas", LayoutDashboard],
  ["List", List],
  ["Graph", Network],
  ["Brief", FileText],
] as const;
const commands = [
  ["note", StickyNote, "New note"],
  ["reference", Link2, "Add link or DOI"],
  ["file", Paperclip, "Import a file"],
  ["project", FolderPlus, "New project"],
  ["restore", RotateCcw, "Restore project"],
  ["export", Download, "Export project"],
  ["shortcuts", Keyboard, "Keyboard shortcuts"],
] as const;
import {
  estimatedBytes,
  exportBackup,
  portableLimit,
  pdfBytes,
} from "./backups";

function App({ remote }: { remote?: Remote }) {
  const scoped = !!remote?.space.project;
  const readOnly = remote?.space.role === "viewer";
  const notebookDirty = useRef(false);
  const addTrigger = useRef<HTMLButtonElement>(null);
  const [notebookStatus, setNotebookStatus] = useState("");
  const { ask, dismiss, panel } = useDecision();
  const leavingPage = useRef(false);
  function canLeaveNotebook(proceed: () => void) {
    if (!notebookDirty.current) return true;
    drop(false);
    if (window.innerWidth < 1050) sidebar(false);
    ask(
      discardDraft(() => {
        notebookDirty.current = false;
        proceed();
      }),
    );
    return false;
  }
  const accountLabel = remote ? "Workspaces" : "Private accounts";
  function accounts() {
    if (remote && status === "Saving…") {
      toast("Wait for the save to finish.");
      return;
    }
    const leave = () => {
      if (remote) remote.leave();
      else {
        leavingPage.current = true;
        location.assign(
          ["5183", "5184"].includes(location.port)
            ? "http://127.0.0.1:5185/?account"
            : "/?account",
        );
      }
    };
    if (remote && error) {
      ask({
        title: "Leave without saving?",
        description:
          "The last save failed. Export a backup to keep your changes before leaving this workspace.",
        confirm: "Discard and leave",
        cancel: "Stay here",
        destructive: true,
        proceed: leave,
      });
    } else if (canLeaveNotebook(leave)) leave();
  }
  const {
    data,
    verify,
    error,
    compare,
    comparison,
    remoteStatus,
    retry,
    resolve,
    change,
    update,
    navigate,
    status,
    history,
    canUndo,
    canRedo,
  } = useWorkspace(remote);
  const [atlasOpen, reopenAtlas] = useState(0);
  const [entry, focusEntry] = useState(
    !remote && new URLSearchParams(location.search).has("shadows")
      ? "shadows"
      : "",
  );
  const [view, go] = useState<View>(() =>
      !remote &&
      (entry === "shadows" || new URLSearchParams(location.search).has("atlas"))
        ? "Atlas"
        : !remote && new URLSearchParams(location.search).has("notebook")
          ? "Notebook"
          : !remote && new URLSearchParams(location.search).has("data")
            ? "Data"
            : !remote && new URLSearchParams(location.search).has("graph")
              ? "Graph"
              : !remote && new URLSearchParams(location.search).has("ask")
                ? "Ask"
                : !remote &&
                    new URLSearchParams(location.search).has("discover")
                  ? "Discover"
                  : startView(),
    ),
    [group, choose] = useState(""),
    [nav, sidebar] = useState(
      () => window.matchMedia("(min-width:1050px)").matches,
    ),
    [task, setTask] = useState<WorkspaceTask | undefined>(() =>
      !remote && new URLSearchParams(location.search).get("example") === "graph"
        ? { name: "graphExample" }
        : !remote &&
            new URLSearchParams(location.search).get("example") === "pdf"
          ? { name: "example" }
          : undefined,
    );
  const [previewId, preview] = useState("");
  useEffect(() => {
    if (["?example=pdf", "?example=graph"].includes(location.search))
      window.history.replaceState(null, "", location.pathname);
  }, []);
  const [query, search] = useState(""),
    [message, tell] = useState(""),
    [focusId, focus] = useState(""),
    [menu, drop] = useState(false);
  const [theme, paint] = useState(() => {
    try {
      return localStorage.getItem("theme") || "Light";
    } catch {
      return "Light";
    }
  });
  const [bindings, setBindings] = useState(readBindings);
  function assignShortcut(id: ShortcutId, key: string) {
    const next = { ...bindings };
    if (
      key &&
      /^[a-z]$/.test(key) &&
      !Object.entries(next).some(
        ([other, value]) => other !== id && value === key,
      )
    )
      next[id] = key;
    else if (!key) delete next[id];
    else return;
    try {
      localStorage.setItem(bindingKey, JSON.stringify(next));
    } catch {
      toast("Could not save shortcuts on this device.");
      return;
    }
    setBindings(next);
  }
  const timer = useRef<number>(0),
    navRef = useRef<HTMLElement>(null);
  const p = data?.projects.find((v) => v.id === data.current);
  const current = p?.items.find((i) => i.id === task?.id) ?? task?.temporary;
  const close = () => {
    dismiss();
    setTask(undefined);
    drop(false);
  };
  const show: Show = (name, i, b, link, position) => {
    drop(false);
    search("");
    if (
      scoped &&
      ["project", "archive", "example", "graphExample", "restore"].includes(
        name,
      )
    ) {
      toast("Use your own workspace to create or archive a project.");
      return;
    }
    if (
      readOnly &&
      !(
        [
          "details",
          "compare",
          "settings",
          "shortcuts",
          "export",
          "search",
        ] as TaskName[]
      ).includes(name)
    ) {
      toast("Viewers have read-only access.");
      return;
    }
    if (menu) addTrigger.current?.focus({ preventScroll: true });
    setTask({
      name,
      id: i?.id,
      position,
      box: b,
      link,
      temporary:
        name === "details" &&
        i?.kind === "passage" &&
        !p?.items.some((x) => x.id === i.id)
          ? i
          : undefined,
    });
    if (window.innerWidth < 1050) sidebar(false);
  };
  function toast(s: string) {
    tell(s);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => tell(""), 3300);
  }
  function home() {
    viewPage(startView());
  }
  function runShortcut(id: ShortcutId) {
    const action = shortcutActions.find((x) => x.id === id);
    if (!action || ("edit" in action && readOnly)) return;
    const views = {
      canvas: "Canvas",
      list: "List",
      graph: "Graph",
      brief: "Brief",
      library: "Library",
      discover: "Discover",
      ask: "Ask",
      data: "Data",
      notebook: "Notebook",
      atlas: "Atlas",
    } as const;
    if (id in views) viewPage(views[id as keyof typeof views]);
    else show(id as TaskName);
  }
  function viewPage(v: View, g = "", itemId = "") {
    if (
      (v !== view || entry !== itemId) &&
      !canLeaveNotebook(() => viewPage(v, g, itemId))
    )
      return;
    if (v === "Atlas") reopenAtlas((n) => n + 1);
    focusEntry(itemId);
    choose(g);
    go(v);
    close();
    if (window.innerWidth < 1050) sidebar(false);
  }
  const selectedGroup = p?.groups.some((g) => g.id === group) ? group : "";
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("theme", theme);
    } catch {
      /* Storage status is reported by the workspace. */
    }
  }, [theme]);
  useLayoutEffect(() => {
    // A resize can land between the initial render and subscription. Reconcile
    // immediately, then reset navigation only when changing layout modes.
    const mq = window.matchMedia("(min-width:1050px)");
    let desktop = mq.matches;
    sidebar(desktop);
    const resize = () => {
      if (desktop === mq.matches) return;
      desktop = mq.matches;
      sidebar(desktop);
    };
    mq.addEventListener("change", resize);
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      mq.removeEventListener("change", resize);
    };
  }, []);
  // On small screens navigation is its own page. Focus follows the page.
  const mobileNav = useRef(false);
  useLayoutEffect(() => {
    const open = nav && window.innerWidth < 1050;
    if (open && !mobileNav.current)
      navRef.current?.querySelector<HTMLButtonElement>(".brand .ic")?.focus();
    if (!open && mobileNav.current && !task)
      document
        .querySelector<HTMLElement>(".headerleft button")
        ?.focus({ preventScroll: true });
    mobileNav.current = open;
  }, [nav, task]);
  // Keep shortcuts in sync with the current task before the next key event.
  useLayoutEffect(() => {
    function key(e: KeyboardEvent) {
      if (task || !p || e.defaultPrevented) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        show("search");
        return;
      }
      if (e.key === "Escape") {
        if (menu) addTrigger.current?.focus();
        drop(false);
        if (window.innerWidth < 1050) sidebar(false);
      }
      if (
        (e.target as Element)?.closest(
          "textarea,input,select,[contenteditable]",
        )
      )
        return;
      if (
        e.altKey &&
        e.shiftKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.repeat &&
        !e.isComposing
      ) {
        const entry = Object.entries(bindings).find(
          ([, key]) => e.code === "Key" + key?.toUpperCase(),
        );
        if (entry) {
          e.preventDefault();
          runShortcut(entry[0] as ShortcutId);
          return;
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        history(e.shiftKey);
        focus("fit");
      }
      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key === "n") {
        e.preventDefault();
        show("note");
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  if (!data || !p)
    return <main className="loading">{error || "Opening workspace…"}</main>;
  const store = data,
    project = p;
  const pdfView =
    task?.name === "details" && !!current && !!origin(current, p)?.pdf;
  async function backup(suffix = "") {
    try {
      await exportBackup(project, suffix);
      // Reading a large PDF can outlive the sheet that started the download.
      setTask((open) => (open === task ? undefined : open));
    } catch {
      toast("Backup failed. Check storage and try again.");
    }
  }
  const shared = { p, show, update, toast, readOnly, privateMode: !!remote };
  function visit(x: Project, i?: Item) {
    if (x.id !== project.id) {
      if (!canLeaveNotebook(() => visit(x, i))) return;
      navigate({ ...store, current: x.id });
      viewPage(startView());
    }
    if (i)
      show(
        "details",
        i,
        x.boxes.find((b) => b.item === i.id),
      );
    else viewPage(startView());
  }
  function create(x: Project, destination: View = startView()) {
    if (!canLeaveNotebook(() => create(x, destination))) return;
    change({ current: x.id, projects: [...store.projects, x] });
    if (destination === "Brief") preview(x.id);
    viewPage(destination);
  }
  function put(i: Item, again = false) {
    if (!canLeaveNotebook(() => put(i, again))) return;
    const b = !again && project.boxes.find((b) => b.item === i.id);
    if (!b && project.boxes.length >= 10000) {
      toast("Remove an unused placement before adding another.");
      return;
    }
    const target = b || newBox(i, project.boxes);
    if (!b) update({ ...project, boxes: [...project.boxes, target] });
    focus(target.id);
    viewPage("Canvas");
  }
  function add(i: Item, base = project) {
    if (!canLeaveNotebook(() => add(i, base))) return;
    if (
      base.items.length >= 10000 ||
      base.boxes.length >= 10000 ||
      base.links.length > 30000
    ) {
      toast(
        "Project limit reached. Remove an unused placement or start another project.",
      );
      return;
    }
    const box = newBox(i, base.boxes);
    update({ ...base, items: [...base.items, i], boxes: [...base.boxes, box] });
    if (view === "Canvas") {
      focus(base.boxes.length < 4 ? "fit" : box.id);
      close();
    } else {
      viewPage("List");
      show("details", i, box);
    }
    toast("Added to project and canvas");
  }
  function cite(i: Item, n = 0) {
    if (!canLeaveNotebook(() => cite(i, n))) return;
    const text = i.figure || i.site ? "\n\n" + claim(i, project, n) : "";
    const brief =
      project.brief +
      text +
      " [[cite:" +
      i.id +
      (i.figure ? ":" + (n + 1) : "") +
      "]]";
    if (brief.length > 2500000) {
      toast("Shorten the brief before adding another citation.");
      return;
    }
    update({ ...project, brief });
    if (i.figure || i.site) preview(project.id);
    viewPage("Brief");
    toast("Citation added at the end of your brief.");
  }
  function commit(i: Item) {
    if (!current) add(i);
    else {
      update({
        ...project,
        items: project.items.map((x) => (x.id === i.id ? i : x)),
      });
      close();
      toast("Changes applied to every view.");
    }
  }
  const active = store.projects.filter((x) => !x.archived);
  function archive() {
    const other = active.find((x) => x.id !== project.id);
    if (other && canLeaveNotebook(archive)) {
      change({
        current: other.id,
        projects: store.projects.map((x) =>
          x === project ? { ...project, archived: true } : x,
        ),
      });
      viewPage(startView());
      toast("Project moved to archive");
    }
  }
  function groupPage(id: string) {
    viewPage(id ? "Collection" : "List", id);
  }
  const name = task?.name;
  function content(): ReactNode {
    if (!name) return;
    switch (name) {
      case "graphExample":
        return (
          <Suspense fallback={<p>Opening example…</p>}>
            <GraphExample
              open={(x) => {
                create(x, "Graph");
              }}
            />
          </Suspense>
        );
      case "example":
        return (
          <Example
            open={(x) => {
              create(x, "Brief");
            }}
          />
        );
      case "compare":
        return (
          comparison && (
            <Compare
              limited={scoped || readOnly || !error}
              download={() => backup(" (draft)")}
              saved={comparison.data}
              local={store}
              choose={async (keep) => {
                await resolve(keep);
                close();
                viewPage("List");
              }}
            />
          )
        );
      case "project":
      case "editProject":
        return (
          <ProjectForm
            p={project}
            isNew={name === "project"}
            commit={(x) => {
              if (name === "project") create(x);
              else {
                update(x);
                close();
              }
            }}
            close={close}
            archive={() => show("archive")}
          />
        );
      case "archive":
        return active.length > 1 ? (
          <>
            <p>
              Move “{project.title}” and its contents to the archive? You can
              restore it later.
            </p>
            <button className="primary" onClick={archive}>
              Archive project
            </button>
          </>
        ) : (
          <>
            <p>
              This is your only active project. Create a project first to keep a
              workspace open.
            </p>
            <button className="primary" onClick={() => show("project")}>
              New project
            </button>
          </>
        );
      case "restore":
        return (
          <RestoreForm
            destination={remote?.space}
            close={close}
            commit={(x) => create(x)}
          />
        );
      case "collection":
      case "groups":
        return (
          <GroupForm
            {...shared}
            group={name === "groups" ? selectedGroup : ""}
            go={groupPage}
            close={close}
          />
        );
      case "note":
      case "reference":
      case "file":
      case "edit":
        return (
          <ItemForm
            {...shared}
            csv={() => viewPage("Data", "", "import")}
            type={name}
            group={selectedGroup}
            i={current}
            add={commit}
            close={close}
          />
        );
      case "edition":
        return (
          current && (
            <EditionForm p={project} i={current} add={add} close={close} />
          )
        );
      case "details":
        return (
          current && (
            <Reader
              {...shared}
              readOnly={readOnly || !!task?.temporary}
              graph={
                task?.temporary
                  ? undefined
                  : () => viewPage("Graph", "", current.id)
              }
              b={task?.box}
              i={current}
              add={add}
              put={put}
              position={task?.position}
              notebook={(id) => viewPage("Notebook", "", id)}
              atlas={(id) => viewPage("Atlas", "", id)}
              data={(id) => viewPage("Data", "", id)}
              cite={cite}
              close={close}
            />
          )
        );
      case "connect":
        return (
          current && (
            <LinkForm {...shared} i={current} l={task?.link} close={close} />
          )
        );
      case "remove": {
        if (!current) return;
        const linked =
          project.items.some(
            (i) =>
              i.anchor?.source === current.id ||
              i.family === current.id ||
              i.figure?.source === current.id ||
              i.book?.source === current.id ||
              (current.sheet &&
                i.sheet?.root === current.sheet.root &&
                i.sheet.rev > current.sheet.rev),
          ) ||
          project.brief.includes("[[cite:" + current.id + "]]") ||
          project.brief.includes("[[cite:" + current.id + ":");
        return linked ? (
          <p>
            “{current.title}” is used in another edition, chart, notebook,
            dataset revision, highlight or brief. Remove those references first
            to keep your evidence intact.
          </p>
        ) : (
          <>
            <p>
              Delete “{current.title}”, its placements and its connections? You
              can undo this during this session.
            </p>
            <button
              className="primary destructive"
              onClick={() => {
                update({
                  ...project,
                  items: project.items.filter((x) => x !== current),
                  links: project.links.filter(
                    (l) => l.to !== current.id && l.from !== current.id,
                  ),
                  boxes: project.boxes.filter((b) => b.item !== current.id),
                });
                close();
                toast("Item deleted. Ctrl+Z to undo.");
              }}
            >
              Delete item
            </button>
          </>
        );
      }
      case "settings":
        return (
          <>
            <div className="appearance">
              <h2>Appearance</h2>
              <Segments label="Appearance" value={theme}>
                {(["Light", "Dark"] as const).map((mode) => (
                  <button
                    key={mode}
                    data-value={mode}
                    aria-pressed={mode === theme}
                    className={mode === theme ? "chosen" : ""}
                    onClick={() => paint(mode)}
                  >
                    {mode === "Light" ? <Sun /> : <Moon />}
                    {mode}
                  </button>
                ))}
              </Segments>
            </div>
            <h2 className="spaceHeading">
              {remote ? remote.space.name : "Local workspace"}
            </h2>
            <div className="storageMeter">
              <div>
                <HardDrive />
                PDF storage
              </div>
              <small>
                {(pdfBytes(project) / 1048576).toFixed(2)} of 60 MiB
              </small>
              <meter
                aria-label="Project PDF storage in MiB"
                value={pdfBytes(project) / 1048576}
                max={60}
              />
            </div>
            <p>
              {remote
                ? "Stored on this machine. People with project access can read and export a copy."
                : "Anyone using this browser profile can open these projects. Use a local account to keep workspaces separate."}
            </p>
            <div className="settingLinks">
              <button className="row" onClick={accounts}>
                <Layers />
                {accountLabel}
                <ChevronRight className="push" />
              </button>
              <button className="row" onClick={() => show("export")}>
                <Download />
                Export current project
              </button>
              {!readOnly && !scoped && (
                <>
                  <button className="row" onClick={() => show("restore")}>
                    <RotateCcw />
                    Restore project
                  </button>
                  <button className="row" onClick={() => show("example")}>
                    <BookOpen />
                    Try the PDF example
                  </button>
                </>
              )}
            </div>
            {project.example && (
              <p className="settingFoot">
                “{project.title}” started as an editable example. Check the
                evidence notes before using sample material.
              </p>
            )}
          </>
        );
      case "shortcuts":
        return (
          <ShortcutCenter
            bindings={bindings}
            assign={assignShortcut}
            run={runShortcut}
            readOnly={!!readOnly}
            reset={() => {
              try {
                localStorage.removeItem(bindingKey);
                setBindings({});
              } catch {
                toast("Could not clear shortcuts on this device.");
              }
            }}
          />
        );
      case "export": {
        const result = compile(project);
        const tooLarge = estimatedBytes(project) > portableLimit;
        function out(ext: string, data: unknown) {
          download(
            project.title + ext,
            data,
            ext === ".md" ? "text/markdown" : "application/json",
          );
          close();
        }
        return (
          <>
            <p>
              {project.title}
              {project.example ? " · Example project" : ""}
            </p>
            {tooLarge && (
              <p role="alert">
                This backup exceeds the 128 MiB restore limit. Save a copy, then
                reduce the size of this project before restoring.
              </p>
            )}
            {result.warnings.length > 0 && (
              <p role="alert">{[...new Set(result.warnings)].join(" ")}</p>
            )}
            <button className="row" onClick={() => out(".md", result.markdown)}>
              <FileText />
              <span>
                Brief with references
                <small>Markdown · {result.refs.length} citations</small>
              </span>
              <Download className="push" />
            </button>
            <button
              className="row"
              onClick={() => out(".csl.json", csl(project))}
            >
              <BookOpen />
              <span>
                Source library<small>CSL-JSON · all project references</small>
              </span>
              <Download className="push" />
            </button>
            <button
              className="row"
              onClick={() => out(".evidence.json", evidenceManifest(project))}
            >
              <FileJson />
              <span>
                Evidence manifest
                <small>JSON · cited sources, editions and locations only</small>
              </span>
              <Download className="push" />
            </button>
            <button className="row" onClick={() => backup()}>
              <FileJson />
              <span>
                Private project backup
                <small>
                  JSON · notes, notebooks, datasets, maps, images and original
                  PDFs
                </small>
              </span>
              <Download className="push" />
            </button>
            <p>
              Backups include private working material. Keep this file private.
              Share the brief separately after reviewing usage rights.
            </p>
          </>
        );
      }
      case "add":
      case "search": {
        const global = name === "search";
        const choices = global
          ? commands.filter(
              (c) =>
                (!scoped ||
                  !["project", "restore", "example", "graphExample"].includes(
                    c[0],
                  )) &&
                (!readOnly || ["shortcuts", "export"].includes(c[0])) &&
                c[2].toLowerCase().includes(query.toLowerCase()),
            )
          : [];
        const pool = (global ? active : [project]).flatMap((x) =>
          x.items.filter((i) => matches(i, query)).map((i) => ({ x, i })),
        );
        return (
          <>
            <div className="find">
              <Search />
              <input
                aria-label="Search"
                data-first
                placeholder={
                  global ? "Find items or commands…" : "Find a project item…"
                }
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </div>
            {choices.length > 0 && <h2 className="taskLabel">Commands</h2>}
            {global &&
              "graph backlinks tags network".includes(
                query.trim().toLowerCase(),
              ) && (
                <button className="row" onClick={() => viewPage("Graph")}>
                  <Network />
                  Graph view
                </button>
              )}
            {global &&
              "atlas shadow study shade street design".includes(
                query.trim().toLowerCase(),
              ) && (
                <button
                  className="row"
                  onClick={() => viewPage("Atlas", "", "shadows")}
                >
                  <AtlasIcon />
                  Shadow study
                </button>
              )}
            {global &&
              "atlas county heat temperature map".includes(
                query.trim().toLowerCase(),
              ) && (
                <button className="row" onClick={() => viewPage("Atlas")}>
                  <AtlasIcon />
                  Atlas
                </button>
              )}
            {global &&
              "notebook calculations run code".includes(
                query.trim().toLowerCase(),
              ) && (
                <button className="row" onClick={() => viewPage("Notebook")}>
                  <NotebookPen />
                  Notebook
                </button>
              )}
            {global &&
              "data lab csv chart spreadsheet tables formulas".includes(
                query.trim().toLowerCase(),
              ) && (
                <button className="row" onClick={() => viewPage("Data")}>
                  <Table2 />
                  Data lab
                </button>
              )}
            {global &&
              "ask sources evidence citations".includes(
                query.trim().toLowerCase(),
              ) && (
                <button className="row" onClick={() => viewPage("Ask")}>
                  <MessageSquareQuote />
                  Ask sources
                </button>
              )}
            {global &&
              !readOnly &&
              "discover find sources zotero import csl-json crossref".includes(
                query.trim().toLowerCase(),
              ) && (
                <button className="row" onClick={() => viewPage("Discover")}>
                  <Compass />
                  Discover sources
                </button>
              )}
            {choices.map(([k, I, label]) => (
              <button className="row" key={k} onClick={() => show(k)}>
                <I />
                {label}
                <ChevronRight className="push" />
              </button>
            ))}
            <h2 className="taskLabel">
              {global ? "Items" : "Place an item from this project"}
            </h2>
            {!pool.length && <p>No items match this search.</p>}
            {pool.slice(0, 50).map(({ i, x }) => (
              <Row
                key={x.id + i.id}
                i={i}
                meta={
                  global
                    ? x.title
                    : project.boxes.some((b) => b.item === i.id)
                      ? "Already on canvas · place again"
                      : labels[i.kind]
                }
                onClick={() => (global ? visit(x, i) : put(i, true))}
              />
            ))}
            {pool.length > 50 && <p>Refine your search to see more matches.</p>}
          </>
        );
      }
    }
  }
  const saveLabel =
    status === "Saved" && notebookStatus ? notebookStatus : status;
  const currentView = view === "Collection" && !selectedGroup ? "List" : view;
  return (
    <div className="app">
      {nav && (
        <aside ref={navRef} aria-label="Workspace navigation">
          <div className="brand">
            <WorkspaceHome home={home} />
            <Tool
              I={PanelLeft}
              name="Collapse sidebar"
              action={() => sidebar(false)}
            />
          </div>
          <div className="navscroll">
            <button className="search" onClick={() => show("search")}>
              <Search />
              Search<kbd className="push">Ctrl K</kbd>
            </button>
            <button
              className={view === "Library" ? "on" : ""}
              onClick={() => viewPage("Library")}
            >
              <Books />
              Library
            </button>
            {!readOnly && (
              <button
                className={view === "Discover" ? "on" : ""}
                onClick={() => viewPage("Discover")}
              >
                <Compass />
                Discover
              </button>
            )}
            <button
              className={view === "Ask" ? "on" : ""}
              onClick={() => viewPage("Ask")}
            >
              <MessageSquareQuote />
              Ask sources
            </button>
            <button
              className={view === "Data" ? "on" : ""}
              onClick={() => viewPage("Data")}
            >
              <Table2 />
              Data lab
            </button>
            <button
              className={view === "Notebook" ? "on" : ""}
              onClick={() => viewPage("Notebook")}
            >
              <NotebookPen />
              Notebook
            </button>
            <button
              className={view === "Atlas" ? "on" : ""}
              onClick={() => viewPage("Atlas")}
            >
              <AtlasIcon />
              Atlas
            </button>
            <button
              className={view === "Starred" ? "on" : ""}
              onClick={() => viewPage("Starred")}
            >
              <Star />
              Starred
            </button>
            <div className="navlabel">
              Projects
              {!readOnly && !scoped && (
                <Tool
                  I={Plus}
                  name="New project"
                  action={() => show("project")}
                />
              )}
            </div>
            {active.map((x) => {
              const selected =
                p.id === x.id && choices.some(([k]) => k === currentView);
              return (
                <button
                  key={x.id}
                  className={selected ? "on" : ""}
                  onClick={() => visit(x)}
                >
                  {selected ? <FolderOpen /> : <Folder />}
                  <span>{x.title}</span>
                </button>
              );
            })}
            <div className="navlabel">
              Collections
              {!readOnly && (
                <Tool
                  I={Plus}
                  name="New collection"
                  action={() => show("collection")}
                />
              )}
            </div>
            {p.groups.map((g, j) => (
              <button
                key={g.id}
                onClick={() => groupPage(g.id)}
                className={g.id === selectedGroup ? "on" : ""}
              >
                <i
                  style={{
                    background: [
                      "#8d72df",
                      "#4ca990",
                      "#ea9959",
                      "#578cd6",
                      "#d47890",
                    ][j % 5],
                  }}
                />
                <span>{g.title}</span>
                <em className="push">
                  {p.items.filter((i) => i.group === g.id).length}
                </em>
              </button>
            ))}
            {!p.groups.length && (
              <small style={{ paddingLeft: 11 }}>No collections yet</small>
            )}
          </div>
          <div className="navfoot">
            <button
              className={view === "Archive" ? "on" : ""}
              onClick={() => viewPage("Archive")}
            >
              <Archive />
              Archive
            </button>
            <button onClick={() => show("shortcuts")}>
              <Keyboard />
              Shortcuts
            </button>
            <button onClick={() => show("settings")}>
              <Settings2 />
              Settings
            </button>
          </div>
          <button className="profile" onClick={accounts} title={accountLabel}>
            <span>{remote ? <Layers /> : <HardDrive />}</span>
            <div>
              {remote ? (
                <>
                  <span className="sr">Workspaces</span>
                  <span>{remote.space.name}</span>
                  <small>
                    {remote.account.name} · {remote.space.role}
                  </small>
                </>
              ) : (
                <>
                  Local workspace<small>Private accounts</small>
                </>
              )}
            </div>
            <ChevronRight className="push" />
          </button>
        </aside>
      )}
      <main data-view={currentView}>
        {currentView !== "Brief" && (
          <h1 className="sr">
            {p.title} · {currentView}
          </h1>
        )}
        <header>
          <div className="headerleft">
            {!nav && (
              <Tool I={Menu} name="Open sidebar" action={() => sidebar(true)} />
            )}
            <button
              className="project"
              onClick={() =>
                readOnly || scoped ? accounts() : show("editProject")
              }
            >
              <span>{p.title}</span>
              <ChevronDown />
            </button>
            <span
              className="save"
              data-pending={saveLabel !== "Saved" || undefined}
              title={
                remote
                  ? remote.space.name + " · " + remote.space.role
                  : saveLabel + " in this browser"
              }
            >
              {error || saveLabel === "Unsaved" ? <CloudOff /> : <CheckCheck />}
              <span>{readOnly ? "Viewer" : saveLabel}</span>
            </span>
          </div>
          <Segments value={currentView} label="Project views">
            {choices.map(([k, I]) => (
              <button
                key={k}
                data-value={k}
                aria-pressed={currentView === k}
                className={currentView === k ? "chosen" : ""}
                onClick={() => viewPage(k)}
              >
                <I />
                {k}
              </button>
            ))}
          </Segments>
          <div className="right">
            <Button
              variant="outline"
              aria-label="Export"
              onClick={() => show("export")}
            >
              <Share />
              <span>Export</span>
            </Button>
            {!readOnly && (
              <Button
                aria-label="Add"
                ref={addTrigger}
                aria-controls="add-actions"
                aria-expanded={menu}
                onClick={() => drop(!menu)}
              >
                <Plus />
                Add
                <ChevronDown size={14} />
              </Button>
            )}
          </div>
        </header>
        {!readOnly && (
          <div
            className="actionTray"
            inert={!menu}
            data-open={menu}
            id="add-actions"
          >
            <div className="trayClip">
              <div
                className="actionList"
                role="group"
                aria-label="Add to project"
                onKeyDown={(e) => {
                  if (
                    !["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)
                  )
                    return;
                  const buttons = Array.from(
                    e.currentTarget.querySelectorAll("button"),
                  );
                  const index = buttons.indexOf(e.target as HTMLButtonElement);
                  e.preventDefault();
                  buttons[
                    e.key === "Home"
                      ? 0
                      : e.key === "End"
                        ? buttons.length - 1
                        : (index +
                            (e.key === "ArrowLeft" ? -1 : 1) +
                            buttons.length) %
                          buttons.length
                  ]?.focus();
                }}
              >
                {commands.slice(0, 3).map(([key, I, label]) => (
                  <button key={key} onClick={() => show(key)}>
                    <I />
                    {label}
                  </button>
                ))}
                <button
                  onClick={() => {
                    drop(false);
                    viewPage("Discover");
                  }}
                >
                  <Compass />
                  Find sources
                </button>
                <button onClick={() => viewPage("Data", "", "import")}>
                  <Table2 />
                  Import CSV
                </button>
                <button onClick={() => show("add")}>
                  <SquareDashedMousePointer />
                  From project library
                </button>
                {!scoped && (
                  <button onClick={() => show("project")}>
                    <FolderPlus />
                    New project
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
        {!name && panel}
        {remoteStatus && !error && status === "Saved" && (
          <div className="syncInfo" role="status">
            {remoteStatus === "offline"
              ? "Connection interrupted. Checking again…"
              : "A newer version is available."}
            <button
              onClick={() => {
                const check = () =>
                  compare()
                    .then(() => show("compare"))
                    .catch(() =>
                      toast("Unable to load changes. Check the connection."),
                    );
                if (canLeaveNotebook(check)) void check();
              }}
            >
              {remoteStatus === "offline" ? "Check now" : "Review changes"}
            </button>
          </div>
        )}
        <div
          role="status"
          className={"statusLine " + (message && !name ? "visible" : "")}
        >
          <div>
            <span>{!name && message}</span>
          </div>
        </div>
        {error && (
          <div className="error" role="alert">
            {error}
            <button
              className="secondary"
              onClick={() =>
                compare()
                  .then(() => show("compare"))
                  .catch(() =>
                    toast("Unable to read storage. Export your draft."),
                  )
              }
            >
              Compare changes
            </button>
            {(error.includes("Storage failed") ||
              (remote && !error.includes("another tab"))) && (
              <button className="primary" onClick={retry}>
                Retry save
              </button>
            )}
            <button onClick={() => backup(" (unsaved)")}>
              Export current draft
            </button>
          </div>
        )}
        {currentView === "Atlas" ? (
          <Suspense
            fallback={
              <div className="loading" role="status">
                Opening atlas…
              </div>
            }
          >
            <Atlas
              lab={(id) => viewPage("Data", "", id)}
              {...shared}
              key={p.id + ":" + entry + ":" + atlasOpen}
              initial={entry}
              ready={status === "Saved" && !error}
              verify={verify}
              reveal={(id) => {
                if (id) {
                  focus(id);
                  viewPage("Canvas");
                } else {
                  preview(p.id);
                  viewPage("Brief");
                }
              }}
            />
          </Suspense>
        ) : currentView === "Notebook" ? (
          <Suspense
            fallback={
              <div className="loading" role="status">
                Opening notebook…
              </div>
            }
          >
            <Notebook
              {...shared}
              dirty={notebookDirty}
              leavingPage={leavingPage}
              setNotebookStatus={setNotebookStatus}
              key={p.id + ":" + entry}
              initial={entry}
              verify={verify}
              ready={status === "Saved" && !error}
              lab={(id) => viewPage("Data", "", id)}
            />
          </Suspense>
        ) : currentView === "Data" ? (
          <Suspense
            fallback={
              <div role="status" className="loading">
                Opening Data lab…
              </div>
            }
          >
            <DataLab
              atlas={(id) => viewPage("Atlas", "", id)}
              notebook={(id) => viewPage("Notebook", "", id)}
              {...shared}
              key={p.id + ":" + entry}
              initial={entry}
              verify={verify}
              ready={status === "Saved" && !error}
              reveal={(b) => {
                focus(b.id);
                viewPage("Canvas");
              }}
            />
          </Suspense>
        ) : currentView === "Graph" ? (
          <Suspense
            fallback={
              <div className="loading" role="status">
                Opening graph…
              </div>
            }
          >
            <Graph
              key={p.id + ":" + entry}
              {...shared}
              dark={theme === "Dark"}
              put={put}
              initial={entry}
              ask={(s) => viewPage("Ask", "", s.id)}
              brief={() => {
                preview(p.id);
                viewPage("Brief");
              }}
            />
          </Suspense>
        ) : currentView === "Ask" ? (
          <Suspense
            fallback={
              <div role="status" className="loading">
                Opening sources…
              </div>
            }
          >
            <Ask
              key={p.id}
              {...shared}
              initial={entry}
              verify={verify}
              ready={status === "Saved" && !error}
              toBrief={() => {
                preview(p.id);
                viewPage("Brief");
              }}
              discover={() => viewPage("Discover")}
            />
          </Suspense>
        ) : currentView === "Discover" && !readOnly ? (
          <Suspense
            fallback={
              <div className="loading" role="status">
                Opening discovery…
              </div>
            }
          >
            <Discovery
              key={p.id}
              {...shared}
              space={remote?.space.name}
              saved={status === "Saved" && !error}
            />
          </Suspense>
        ) : currentView === "Canvas" ? (
          <Board
            key={p.id}
            {...shared}
            {...{ canRedo, canUndo, history, focusId }}
            resetFocus={() => focus("")}
          />
        ) : currentView === "Brief" ? (
          <Brief key={p.id} initialPreview={p.id === previewId} {...shared} />
        ) : currentView === "Archive" ? (
          <div className="scroll">
            <div className="library">
              <h2>Archive</h2>
              {!data.projects.some((x) => x.archived) && (
                <p>
                  Archived projects will appear here. Use the project name in
                  the header to archive a project.
                </p>
              )}
              {data.projects
                .filter((x) => x.archived)
                .map((x) => (
                  <button
                    key={x.id}
                    className="row"
                    disabled={readOnly}
                    onClick={() => {
                      update({ ...x, archived: false });
                      toast("Restored to projects");
                    }}
                  >
                    <Folder />
                    {x.title}
                    {!readOnly && (
                      <>
                        <RotateCcw className="push" />
                        Restore
                      </>
                    )}
                  </button>
                ))}
            </div>
          </div>
        ) : (
          <Library
            key={currentView + group + p.id}
            {...shared}
            {...{ group, visit, put }}
            view={currentView}
            discover={() => viewPage("Discover")}
            projects={data.projects}
          />
        )}
      </main>
      {name && (
        <TaskPage
          home={home}
          step={name + (task?.id || "")}
          title={
            name === "details" && current
              ? pdfView
                ? current.anchor
                  ? "Cited passage"
                  : "PDF reader"
                : labels[current.kind]
              : headings[name]
          }
          close={close}

          wide={pdfView || name === "compare"}
        >
          {panel}
          {content()}
        </TaskPage>
      )}
    </div>
  );
}
const Accounts = lazy(() =>
  import("./Accounts").then((m) => ({ default: m.Accounts })),
);
try {
  if (localStorage.getItem("theme") === "Dark")
    document.documentElement.dataset.theme = "Dark";
} catch {
  /* The account area also works without local storage. */
}
createRoot(document.getElementById("root")!).render(
  new URLSearchParams(location.search).has("account") ? (
    <Suspense fallback={<main className="loading">Opening accounts…</main>}>
      <Accounts render={(r) => <App remote={r} />} />
    </Suspense>
  ) : (
    <App />
  ),
);
