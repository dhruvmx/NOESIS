import { Button } from "./interaction";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  lazy,
  Suspense,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  FileText,
  Globe2,
  Quote,
  Image,
  StickyNote,
  CircleHelp,
  ChartColumn,
  ArrowUpRight,
  BookOpen,
  type LucideIcon,
} from "lucide-react";
import { type Item, type Project, type Link, type Box } from "./domain";
import type { Update } from "./storage";

export type TaskName =
  | "add"
  | "reference"
  | "file"
  | "note"
  | "project"
  | "editProject"
  | "collection"
  | "search"
  | "export"
  | "connect"
  | "shortcuts"
  | "details"
  | "archive"
  | "edition"
  | "compare"
  | "graphExample"
  | "example"
  | "edit"
  | "restore"
  | "remove"
  | "settings"
  | "groups";
export type Show = (
  name: TaskName,
  item?: Item,
  box?: Box,
  link?: Link,
  position?: number,
) => void;
export type Shared = {
  readOnly?: boolean;
  privateMode?: boolean;
  p: Project;
  update: Update;
  show: Show;
  toast: (message: string) => void;
};
export const labels = {
  reference: "Source",
  note: "Note",
  image: "Image",
  question: "Research question",
  passage: "Highlight",
  data: "Data",
};
export function icon(i: Item): LucideIcon {
  return {
    reference: i.file ? FileText : i.doi ? BookOpen : Globe2,
    note: StickyNote,
    image: Image,
    question: CircleHelp,
    passage: Quote,
    data: ChartColumn,
  }[i.kind];
}
export function Glyph({ i }: { i: Item }) {
  const I = icon(i);
  return (
    <span className={"glyph " + i.kind}>
      <I size={17} />
    </span>
  );
}
export function Photo({
  i,
  captioned = false,
}: {
  i: Item;
  captioned?: boolean;
}) {
  return (
    <img
      draggable={false}
      src={i.image || "/" + i.illustration + ".jpg"}
      alt={
        i.illustration === "blocks"
          ? "Illustrative aerial view of city blocks"
          : captioned
            ? ""
            : i.illustration === "promenade"
              ? "Sunlight through a canopy above a broad walkway"
              : i.title
      }
    />
  );
}
export function Row({
  i,
  meta,
  onClick,
}: {
  i: Item;
  meta?: string;
  onClick: () => void;
}) {
  return (
    <button className="row" onClick={onClick}>
      <Glyph i={i} />
      <span className="grow">
        <strong>{i.title}</strong>
        <small>{meta || labels[i.kind]}</small>
      </span>
      <ArrowUpRight size={16} />
    </button>
  );
}
export function IconButton({
  I,
  name,
  action,
  active,
  disabled,
}: {
  I: LucideIcon;
  name: string;
  action: () => void;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <Button
      variant="icon"
      className={active ? "active" : ""}
      title={name}
      aria-label={name}
      aria-pressed={active}
      onClick={action}
      disabled={disabled}
    >
      <I />
    </Button>
  );
}
export function WorkspaceHome({ home }: { home: () => void }) {
  return (
    <Button
      variant="ghost"
      className="homeBrand"
      aria-label="NOESIS workspace home"
      onClick={home}
    >
      <img src="/mark.svg" alt="" />
      NOESIS
    </Button>
  );
}
// Keep the workspace mounted so a visit preserves unsaved input and scroll.
// The task occupies the document flow. Only its contents change between steps.
export function TaskPage({
  home,
  title,
  close,
  children,
  wide = false,
  step,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
  step: string;
  home?: () => void;
}) {
  const root = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const trigger = document.activeElement;
    return () => {
      queueMicrotask(() => {
        if (document.querySelector(".taskPage")) return;
        const original =
          trigger instanceof HTMLElement &&
          trigger !== document.body &&
          trigger.isConnected &&
          trigger.getClientRects().length
            ? trigger
            : null;
        const fallback = document.querySelector<HTMLElement>(
          ".headerleft button, .directory .spaceMain button, .directory header button",
        );
        (original ?? fallback)?.focus({ preventScroll: true });
      });
    };
  }, []);
  useLayoutEffect(() => {
    const page = root.current!;
    page.scrollTop = 0;
    (
      page.querySelector<HTMLElement>("[data-first]:not(:disabled)") ??
      page.querySelector("button")
    )?.focus({ preventScroll: true });
  }, [step]);
  useLayoutEffect(() => {
    function back(e: KeyboardEvent) {
      if (e.key !== "Escape" || e.defaultPrevented || e.isComposing) return;
      e.preventDefault();
      e.stopPropagation();
      close();
    }
    document.addEventListener("keydown", back);
    return () => document.removeEventListener("keydown", back);
  }, [close]);
  return (
    <section
      ref={root}
      role="main"
      aria-labelledby="task-title"
      className={"taskPage" + (wide ? " wide" : "")}
    >
      <div className="taskHead">
        <Button
          variant="ghost"
          className="taskBack"
          onClick={close}
          aria-keyshortcuts="Escape"
        >
          <ArrowLeft />
          Back<kbd aria-hidden="true">Esc</kbd>
        </Button>
        {wide && <h1 id="task-title">{title}</h1>}
        <div className="taskBrand">
          <WorkspaceHome home={home ?? close} />
        </div>
      </div>
      <div key={step} className="taskBody">
        {!wide && <h1 id="task-title">{title}</h1>}
        {children}
      </div>
    </section>
  );
}
const Markdown = lazy(() => import("react-markdown"));
const CitationContext = createContext<((n: number) => void) | undefined>(
  undefined,
);
function MarkdownLink({
  href,
  children,
}: {
  href?: string;
  children?: ReactNode;
}) {
  const onRef = useContext(CitationContext);
  if (onRef && href?.startsWith("#citation-"))
    return (
      <button
        className="inlinecite"
        onClick={() => onRef(Number(href.slice(10)) - 1)}
      >
        {children}
      </button>
    );
  if (href && /^https?:\/\//i.test(href))
    return (
      <a href={href} target="_blank" rel="noreferrer">
        {children}
      </a>
    );
  return <span>{children}</span>;
}
export function Prose({
  text,
  onRef,
}: {
  text: string;
  onRef?: (k: number) => void;
}) {
  return (
    <div className="prose">
      <CitationContext.Provider value={onRef}>
        <Suspense fallback={text}>
          <Markdown
            skipHtml
            components={{
              img: ({ alt }) => <span>{alt}</span>,
              a: MarkdownLink,
            }}
          >
            {text}
          </Markdown>
        </Suspense>
      </CitationContext.Provider>
    </div>
  );
}
export function Chart({ i }: { i: Item }) {
  const c = i.chart!;
  return (
    <div
      className="plot"
      role="img"
      aria-label={c.labels
        .map((l, j) => l + " " + c.values[j] + c.unit)
        .join(", ")}
    >
      {c.values.map((v, j) => (
        <div className="bar" key={j}>
          <b style={{ height: (v / Math.max(...c.values)) * 66 + "%" }}>
            <span>
              {v.toFixed(1)}
              {c.unit}
            </span>
          </b>
          <small>{c.labels[j]}</small>
        </div>
      ))}
    </div>
  );
}
