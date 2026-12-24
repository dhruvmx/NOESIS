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
  X,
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

export type ModalName =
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
  name: ModalName,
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
export function Sheet({
  title,
  close,
  children,
  side = false,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  side?: boolean;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const exitTimer = useRef<number>(0);
  function dismiss() {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      close();
      return;
    }
    if (exitTimer.current) return;
    el.classList.add("dismissing");
    exitTimer.current = window.setTimeout(close, 140);
  }
  useLayoutEffect(() => {
    const el = ref.current!;
    const trigger = document.activeElement;
    el.showModal();
    (
      el.querySelector<HTMLElement>("[data-first]") ||
      el.querySelector("button")
    )?.focus();
    return () => {
      clearTimeout(exitTimer.current);
      el.close();
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={side ? "side" : wide ? "wide" : ""}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const bounds = ref.current.getBoundingClientRect();
          if (
            e.clientX < bounds.left ||
            e.clientX > bounds.right ||
            e.clientY < bounds.top ||
            e.clientY > bounds.bottom
          )
            dismiss();
        }
      }}
    >
      <section className="dialogbody">
        <div className="sheethead">
          <h2>{title}</h2>
          <IconButton I={X} name="Close" action={dismiss} />
        </div>
        {children}
      </section>
    </dialog>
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
