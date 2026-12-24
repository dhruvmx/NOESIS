import { formatTemp } from "./atlasModel";
import { summary } from "./notebookModel";
import { Bars } from "./ChartView";
import { stale, origin } from "./domain";
import { measureUnit } from "./tableModel";
import {
  useState,
  useLayoutEffect,
  useEffect,
  useRef,
  memo,
  useMemo,
  type PointerEvent,
  type KeyboardEvent,
  type JSX,
} from "react";
import {
  MousePointer2,
  Hand,
  Maximize,
  Plus,
  Minus,
  StickyNote,
  Link2,
  ArrowUpRight,
  ImagePlus,
  Ellipsis,
  Globe2,
  Quote,
  FileText,
  CircleHelp,
  ChartColumn,
  MoveUpRight,
  Library,
  Undo2,
  Redo2,
  Waypoints,
  Expand,
  Shrink,
  Unlink,
} from "lucide-react";
import { type Box, type Item, type Link, type Project } from "./domain";
import { Chart, IconButton as Tool, Photo, type Shared } from "./ui";

type Point = { x: number; y: number };
type Camera = Point & { z: number };
export function framing(boxes: Box[], w: number, h: number) {
  if (!boxes.length) return { x: w / 2, y: h / 2, z: 1 };
  const x = Math.min(...boxes.map((b) => b.x)),
    y = Math.min(...boxes.map((b) => b.y));
  const width = Math.max(...boxes.map((b) => b.x + b.w)) - x,
    height = Math.max(...boxes.map((b) => b.y + b.h)) - y;
  const z = Math.max(
    0.06,
    Math.min(1.16, (w - 70) / width, (h - 139) / height),
  );
  return {
    x: (w - width * z) / 2 - x * z,
    y: (h - height * z) / 2 - y * z - 17,
    z,
  };
}
function route(a: Box, b: Box) {
  const dx = b.x + b.w / 2 - a.x - a.w / 2,
    dy = b.y + b.h / 2 - a.y - a.h / 2;
  const vertical = Math.abs(dy) > Math.abs(dx);
  const x = a.x + a.w / 2 + (vertical ? 0 : (Math.sign(dx) * a.w) / 2),
    y = a.y + a.h / 2 + (vertical ? (Math.sign(dy) * a.h) / 2 : 0);
  const u = b.x + b.w / 2 - (vertical ? 0 : (Math.sign(dx) * b.w) / 2),
    v = b.y + b.h / 2 - (vertical ? (Math.sign(dy) * b.h) / 2 : 0);
  const path = vertical
    ? "M" +
      x +
      " " +
      y +
      " C" +
      x +
      " " +
      (y + v) / 2 +
      " " +
      u +
      " " +
      (y + v) / 2 +
      " " +
      u +
      " " +
      v
    : "M" +
      x +
      " " +
      y +
      " C" +
      (x + u) / 2 +
      " " +
      y +
      " " +
      (x + u) / 2 +
      " " +
      v +
      " " +
      u +
      " " +
      v;
  return { path, x, y, u, v };
}
function Edges({
  boxes,
  links,
  select,
}: {
  boxes: Box[];
  links: Link[];
  select: (l: Link) => void;
}) {
  const map = new Map<string, Box[]>();
  for (const b of boxes) {
    const list = map.get(b.item) || [];
    list.push(b);
    map.set(b.item, list);
  }
  const paths: JSX.Element[] = [];
  for (const link of links) {
    const left = map.get(link.from),
      right = map.get(link.to);
    if (!left || !right) continue;
    const pair = (a: Box, b: Box) => {
      const { path, x, y, u, v } = route(a, b);
      paths.push(
        <g key={link.id + a.id + b.id} onClick={() => select(link)}>
          <title>{link.kind}</title>
          <path d={path} />
          <path d={path} className="hit" />
          <circle cx={x} cy={y} r={4} />
          <circle cx={u} cy={v} r={4} />
        </g>,
      );
    };
    left.forEach((a) => pair(a, right[0]));
    right.slice(1).forEach((b) => pair(left[0], b));
  }
  return (
    <svg className="edges" width="1" height="1" aria-hidden="true">
      {paths}
    </svg>
  );
}
function TileBody({ i, p }: { i: Item; p: Project }) {
  const source = i.anchor
    ? p.items.find((s) => s.id === i.anchor?.source)
    : undefined;
  const more = <Ellipsis size={19} className="more" />;
  switch (i.kind) {
    case "question":
      return (
        <>
          <div className="kind">
            <CircleHelp />
            Research question{more}
          </div>
          <strong>{i.title}</strong>
          <small>
            <Waypoints />
            {
              p.links.filter((l) => l.from === i.id || l.to === i.id).length
            }{" "}
            connections
          </small>
        </>
      );
    case "image":
      return (
        <>
          <Photo i={i} />
          <div className="caption">
            {i.title}
            {more}
          </div>
        </>
      );
    case "note":
      return (
        <>
          <div className="kind">
            <StickyNote />
            Note{more}
          </div>
          <strong>{i.title}</strong>
          <span className="snippet">
            {i.body.replaceAll("\n\n", "\n").replace(/^- /gm, "• ")}
          </span>
        </>
      );
    case "passage":
      return (
        <>
          <div className="kind">
            <Quote fill="currentColor" />
            Highlight{more}
          </div>
          <span className="quote">
            <mark>{i.anchor!.quote}</mark>
          </span>
          <small>
            <FileText />
            {source?.author || source?.title || "Source unavailable"} · p.{" "}
            {i.anchor!.page}
          </small>
        </>
      );
    case "data": {
      if (i.site)
        return (
          <>
            <div className="kind">
              <FileText />
              {i.study ? "Shadow study" : "Atlas"} · FIPS {i.site.code}
              {more}
            </div>
            <strong>{i.title}</strong>
            <span className="dataLine">
              {i.study
                ? i.body.split(" County context")[0]
                : formatTemp(i.site.tenths, i.site.unit) + " mean daily high"}
              <br />
              {!i.study && "NOAA NCEI · nClimDiv"}
            </span>
          </>
        );
      if (i.book)
        return (
          <>
            <div className="kind">
              <FileText />
              Notebook · {stale(i, p) || "r" + i.book.rev}
              {more}
            </div>
            <strong>{i.title}</strong>
            <span className="dataLine">
              {summary(i.book)}
              <br />
              {i.book.cells.length} cells ·{" "}
              {i.book.run ? "Saved output" : "Draft"}
            </span>
          </>
        );
      const d = i.sheet ?? (i.figure && origin(i, p)?.sheet);
      if (d) {
        const old = stale(i, p);
        return (
          <>
            <div className="kind">
              <ChartColumn />
              <span className={old ? "staleFlag" : ""}>
                {old || (i.figure ? "Chart" : "Dataset") + " · r" + d.rev}
              </span>
              {more}
            </div>
            <strong>{i.title}</strong>
            {i.figure ? (
              <>
                <Bars
                  figure={i.figure}
                  unit={measureUnit(d, i.figure.query)}
                  mini
                />
                <span className="dataLine">
                  {i.figure.rows.length > 4
                    ? "First 4 of " + i.figure.rows.length + " · "
                    : ""}
                  {measureUnit(d, i.figure.query)} · {d.file}
                </span>
              </>
            ) : (
              <span className="dataLine">
                {d.fields.map((f) => f.name).join(" · ")}
                <br />
                {d.credit}
              </span>
            )}
          </>
        );
      }
      return (
        <>
          <div className="kind">
            <ChartColumn />
            Data{more}
          </div>
          <strong>{i.title}</strong>
          <Chart i={i} />
        </>
      );
    }
    default:
      return (
        <>
          {i.illustration ? (
            <Photo i={i} />
          ) : (
            <div className="kind">
              <FileText />
              {i.edition
                ? "PDF · Ed. " + i.edition
                : i.doi
                  ? "Paper"
                  : i.file
                    ? "Document"
                    : "Web source"}
              {more}
            </div>
          )}
          <strong>{i.title}</strong>
          {!i.illustration && (
            <span className="snippet">{i.body || i.pages?.[0]}</span>
          )}
          <small>
            {i.url ? <Globe2 /> : <FileText />}
            {i.url
              ? new URL(i.url).hostname.replace(/^www\./, "")
              : i.author || i.file}
            {i.url && <ArrowUpRight className="more" />}
          </small>
        </>
      );
  }
}
type Drag = {
  pointer: number;
  start: Point;
  cam: Camera;
  box?: Box;
  resize: boolean;
  moved: boolean;
};
type Props = Shared & {
  history: (r?: boolean) => void;
  canUndo: boolean;
  canRedo: boolean;
  focusId: string;
  resetFocus: () => void;
};
const Tile = memo(TileBody);
export function Board({
  readOnly,
  p,
  update,
  show,
  history,
  canUndo,
  canRedo,
  focusId,
  resetFocus,
  toast,
}: Props) {
  const frame = useRef<HTMLDivElement>(null),
    drag = useRef<Drag | null>(null),
    skip = useRef(false);
  const [cam, setCam] = useState<Camera>({ x: 0, y: 0, z: 1 }),
    [temp, setTemp] = useState<Box>(),
    [hand, pan] = useState(false),
    [space, setSpace] = useState(false);
  const [wire, connect] = useState<string | null>(null),
    [full, expand] = useState(false),
    [active, select] = useState("");
  const panOnly = hand || space;
  function fit() {
    const el = frame.current!;
    setCam(framing(p.boxes, el.clientWidth, el.clientHeight));
  }
  const latest = useRef(fit);
  latest.current = fit;
  useLayoutEffect(() => {
    let width = -1,
      height = -1;
    const observer = new ResizeObserver(([{ contentRect: r }]) => {
      if (!r.width || !r.height || (r.width === width && r.height === height))
        return;
      width = r.width;
      height = r.height;
      latest.current();
    });
    // The connection guide can change the board height without changing the viewport.
    observer.observe(frame.current!.parentElement!);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    if (!focusId) return;
    const el = frame.current!,
      b = p.boxes.find((b) => b.id === focusId);
    if (b) {
      const z = Math.min(
        1,
        (el.clientWidth - 36) / b.w,
        (el.clientHeight - 132) / b.h,
      );
      setCam({
        z,
        x: el.clientWidth / 2 - z * (b.x + b.w / 2),
        y: el.clientHeight / 2 - 20 - z * (b.y + b.h / 2),
      });
      select(b.id);
    } else fit();
    resetFocus();
  }, [focusId]);
  useEffect(() => {
    function key(e: globalThis.KeyboardEvent) {
      if (document.querySelector(".taskPage") || !frame.current?.clientWidth)
        return;
      if (e.key === "Escape") {
        connect(null);
        expand(false);
        pan(false);
        select("");
      }
      if (e.code === "Space" && e.target === document.body) {
        e.preventDefault();
        setSpace(true);
      }
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.key === "v") {
        pan(false);
        connect(null);
      }
      if (e.key === "h") {
        pan(true);
        connect(null);
      }
      if (e.key === "0") latest.current();
    }
    const stop = () => setSpace(false);
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", stop);
    window.addEventListener("blur", stop);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", stop);
      window.removeEventListener("blur", stop);
    };
  }, []);
  function zoom(factor: number, point?: Point) {
    const el = frame.current!,
      x = point?.x ?? el.clientWidth / 2,
      y = point?.y ?? el.clientHeight / 2;
    setCam((c) => {
      const z = Math.max(0.06, Math.min(2.5, c.z * factor));
      return { x: x - ((x - c.x) * z) / c.z, y: y - ((y - c.y) * z) / c.z, z };
    });
  }
  function start(e: PointerEvent<HTMLDivElement>) {
    if (e.button > 1 || drag.current) return;
    const target = e.target as HTMLElement;
    const box =
      readOnly || panOnly || e.button === 1
        ? undefined
        : p.boxes.find(
            (b) =>
              b.id === target.closest<HTMLElement>("[data-box]")?.dataset.box,
          );
    drag.current = {
      box,
      resize: target.classList.contains("resize"),
      pointer: e.pointerId,
      cam,
      start: { x: e.clientX, y: e.clientY },
      moved: false,
    };
    skip.current = false;
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    const dx = e.clientX - d.start.x,
      dy = e.clientY - d.start.y;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    d.moved = true;
    const b = d.box;
    if (!b) setCam({ ...d.cam, x: d.cam.x + dx, y: d.cam.y + dy });
    else {
      select(b.id);
      setTemp(
        d.resize
          ? {
              ...b,
              w: Math.max(215, Math.min(700, b.w + dx / cam.z)),
              h: Math.max(140, Math.min(800, b.h + dy / cam.z)),
            }
          : { ...b, x: b.x + dx / cam.z, y: b.y + dy / cam.z },
      );
    }
  }
  function position(b: Box, key?: string) {
    update({ ...p, boxes: p.boxes.map((a) => (a.id === b.id ? b : a)) }, key);
  }
  function end(e: PointerEvent) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    skip.current = d.moved || panOnly;
    if (d.moved && temp && e.type === "pointerup") position(temp);
    setTemp(undefined);
    drag.current = null;
  }
  function keyMove(e: KeyboardEvent, b: Box) {
    if (readOnly || !e.key.startsWith("Arrow")) return;
    e.preventDefault();
    const s = e.shiftKey ? 40 : 10;
    const x = e.key === "ArrowRight" ? s : e.key === "ArrowLeft" ? -s : 0,
      y = e.key === "ArrowDown" ? s : e.key === "ArrowUp" ? -s : 0;
    position(
      e.altKey
        ? {
            ...b,
            w: Math.max(215, Math.min(700, b.w + x)),
            h: Math.max(140, Math.min(800, b.h + y)),
          }
        : { ...b, x: b.x + x, y: b.y + y },
      b.id,
    );
  }
  function open(i: Item, b: Box) {
    select(b.id);
    if (wire === null) show("details", i, b);
    else if (!wire) connect(i.id);
    else if (i.id === wire) toast("Choose a different item.");
    else {
      show(
        "connect",
        p.items.find((s) => s.id === wire),
        undefined,
        { id: "", from: wire, to: i.id, kind: "Related to", why: "" },
      );
      connect(null);
    }
  }
  const boxes = temp
    ? p.boxes.map((b) => (b.id === temp.id ? temp : b))
    : p.boxes;
  const camera = useRef(cam);
  camera.current = cam;
  const items = useMemo(
    () => new Map(p.items.map((i) => [i.id, i])),
    [p.items],
  );
  return (
    <div
      className={"board" + (full ? " full" : "")}
      aria-label="Research canvas"
    >
      {wire !== null && (
        <div className="connectGuide">
          <span role="status">
            {wire ? "Select the second item" : "Select two items to connect"}
          </span>
          <button className="bare" onClick={() => connect(null)}>
            <Unlink size={15} />
            Cancel
          </button>
        </div>
      )}
      <div ref={frame} className="boardSpace">
        <div
          className={
            "surface" + (panOnly ? " pan" : wire !== null ? " wire" : "")
          }
          style={{
            backgroundSize: 24 * cam.z + "px " + 24 * cam.z + "px",
            backgroundPosition: cam.x + "px " + cam.y + "px",
          }}
          onPointerDown={start}
          onPointerMove={move}
          onPointerCancel={end}
          onPointerUp={end}
          onWheel={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            if (e.shiftKey)
              setCam((c) => ({ ...c, x: c.x - e.deltaY, y: c.y - e.deltaX }));
            else
              zoom(Math.exp(-e.deltaY * 0.0016), {
                x: e.clientX - rect.left,
                y: e.clientY - rect.top,
              });
          }}
          onClick={(e) => {
            if (e.currentTarget === e.target && !skip.current) select("");
          }}
        >
          <div
            className={"plane" + (p.boxes.length > 100 ? " large" : "")}
            style={{
              transform:
                "translate(" +
                cam.x +
                "px," +
                cam.y +
                "px) scale(" +
                cam.z +
                ")",
            }}
          >
            {useMemo(
              () => (
                <>
                  <Edges
                    boxes={boxes}
                    links={p.links}
                    select={(l) => {
                      if (!skip.current)
                        show(
                          readOnly ? "details" : "connect",
                          items.get(l.from),
                          undefined,
                          l,
                        );
                    }}
                  />
                  {boxes.map((b) => {
                    const i = items.get(b.item)!;
                    return (
                      <div
                        key={b.id}
                        data-box={b.id}
                        className={
                          "placed " +
                          (wire === i.id || active === b.id ? "selected" : "")
                        }
                        style={{ width: b.w, height: b.h, top: b.y, left: b.x }}
                      >
                        <button
                          className={"tile " + i.kind}
                          onClick={(e) => {
                            if (!skip.current || !e.detail) open(i, b);
                          }}
                          onKeyDown={(e) => keyMove(e, b)}
                          title={"Open " + i.title}
                          onFocus={(e) => {
                            if (e.target.matches(":focus-visible")) {
                              const cam = camera.current;
                              const el = frame.current!;
                              if (
                                b.x * cam.z + cam.x < 0 ||
                                b.y * cam.z + cam.y < 0 ||
                                (b.x + b.w) * cam.z + cam.x > el.clientWidth ||
                                (b.y + b.h) * cam.z + cam.y >
                                  el.clientHeight - 70
                              )
                                setCam({
                                  ...cam,
                                  x:
                                    el.clientWidth / 2 -
                                    (b.x + b.w / 2) * cam.z,
                                  y:
                                    el.clientHeight / 2 -
                                    (b.y + b.h / 2) * cam.z,
                                });
                            }
                          }}
                        >
                          <span className="sr">
                            Open {i.kind === "passage" ? i.title : ""}
                          </span>
                          <Tile p={p} i={i} />
                        </button>
                        {!readOnly && (
                          <span
                            className="resize"
                            title="Resize with drag or Alt + arrow keys"
                          >
                            <MoveUpRight size={14} />
                          </span>
                        )}
                      </div>
                    );
                  })}
                </>
              ),
              [boxes, p, active, wire, show, update, toast, items],
            )}
          </div>
        </div>
        {!readOnly && p.example && !full && (
          <button
            className="example"
            onClick={() => show("project")}
            title="Start your own project"
          >
            Example project <Plus />
          </button>
        )}
        {!readOnly && (
          <div className="dock undo">
            <Tool
              I={Undo2}
              name="Undo"
              disabled={!canUndo}
              action={() => {
                history();
                requestAnimationFrame(() => latest.current());
              }}
            />
            <Tool
              I={Redo2}
              name="Redo"
              disabled={!canRedo}
              action={() => {
                history(true);
                requestAnimationFrame(() => latest.current());
              }}
            />
          </div>
        )}
        <div className="dock tools">
          <Tool
            I={MousePointer2}
            name="Select (V)"
            active={!hand && wire === null}
            action={() => {
              pan(false);
              connect(null);
            }}
          />
          <Tool
            I={Hand}
            name="Pan (H)"
            active={hand}
            action={() => {
              pan(true);
              connect(null);
            }}
          />
          {!readOnly && (
            <>
              <i />
              <Tool
                I={StickyNote}
                name="Add note (N)"
                action={() => show("note")}
              />
              <Tool
                I={Link2}
                name="Add link or DOI"
                action={() => show("reference")}
              />
              <Tool
                I={ImagePlus}
                name="Import image or document"
                action={() => show("file")}
              />
              <Tool
                I={Library}
                name="Place from library"
                action={() => show("add")}
              />
              <i />
              <Tool
                I={Waypoints}
                name="Connect items"
                active={wire !== null}
                action={() => {
                  pan(false);
                  connect(wire === null ? "" : null);
                }}
              />
            </>
          )}
        </div>
        <div className="dock zoom">
          <Tool I={Minus} name="Zoom out" action={() => zoom(0.85)} />
          <button title="Reset to 100%" onClick={() => zoom(1 / cam.z)}>
            {Math.round(cam.z * 100)}%
          </button>
          <Tool I={Plus} name="Zoom in" action={() => zoom(1 / 0.85)} />
          <i />
          <Tool I={Maximize} name="Fit canvas (0)" action={fit} />
        </div>
        <div className="dock expand">
          <Tool
            I={full ? Shrink : Expand}
            name={full ? "Exit focus mode" : "Focus mode"}
            action={() => expand(!full)}
          />
        </div>
      </div>
    </div>
  );
}
