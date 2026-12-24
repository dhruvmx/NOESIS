import { useEffect, useLayoutEffect, useState, useRef, useMemo } from "react";
import { Minus, Plus, Scan, Type } from "lucide-react";
import { IconButton as Tool } from "./ui";
import { hues, type Model } from "./network";
import { layout, type Point, type LayoutInput } from "./layout";

type Camera = { x: number; y: number; zoom: number };
function radius(weight: number, n: number, w: number, h: number, zoom: number) {
  const density =
    Math.min(1.05, Math.sqrt((w * h) / (2800 * n))) * Math.pow(zoom, 0.48);
  return Math.min(
    26,
    Math.max(
      1.5,
      (n < 20 ? 9 : 3.1) * density +
        Math.sqrt(weight) * Math.min(5, 2.65 * density),
    ),
  );
}
const home: Camera = { x: 0, y: 0, zoom: 1 };
type Hit = { x: number; y: number; r: number; i: number };
type Rect = { x: number; y: number; w: number; h: number; i: number };
const intersects = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
function hitTest(hits: Hit[], labels: Rect[], x: number, y: number) {
  let target = -1,
    min = Infinity;
  for (const h of hits) {
    const d = Math.hypot(h.x - x, h.y - y);
    if (d <= Math.max(h.r + 4, 12) && d < min) {
      target = h.i;
      min = d;
    }
  }
  return target < 0
    ? (labels.find(
        (a) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h,
      )?.i ?? -1)
    : target;
}
type Props = {
  model: Model;
  selected: string;
  pick: (id: string) => void;
  open: (index: number) => void;
  dark: boolean;
};
export default function NetworkMap({
  model,
  selected,
  pick,
  open,
  dark,
}: Props) {
  const { vertices, edges, ids } = model;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, resize] = useState({ w: 0, h: 0 });
  const [lines, place] = useState<{ model: Model; points: Point[] }>();
  const [hover, highlight] = useState(-1),
    [labels, label] = useState(true);
  const [view, move] = useState(home);
  const [failed, fail] = useState(false);
  const gesture = useRef<{
    id: number;
    start: Point;
    pos: Camera;
    hit: number;
    moved: boolean;
  } | null>(null);
  const regions = useRef<{ hits: Hit[]; boxes: Rect[] }>({
    hits: [],
    boxes: [],
  });
  const index = ids.get(selected) ?? -1;
  const focus = hover >= 0 && vertices[hover] ? hover : index;
  const { w, h } = size;
  const geometry = useMemo(() => {
    const groups = new Map<string, number>();
    const input: LayoutInput = {
      size: vertices.length,
      edges: edges.map((e) => [e.a, e.b]),
      groups: vertices.map((v) => {
        if (!groups.has(v.group)) groups.set(v.group, groups.size);
        return groups.get(v.group)!;
      }),
    };
    return input;
  }, [model]);
  useEffect(() => {
    gesture.current = null;
    highlight(-1);
    move(home);
    fail(false);
    if (geometry.size < 75) {
      place({ model, points: layout(geometry) });
      return;
    }
    let worker: Worker | undefined;
    try {
      worker = new Worker(new URL("./layout.worker.ts", import.meta.url), {
        type: "module",
      });
      worker.onmessage = (event: MessageEvent<Point[]>) => {
        place({ model, points: event.data });
        worker?.terminate();
      };
      worker.onerror = () => fail(true);
      worker.postMessage(geometry);
    } catch {
      fail(true);
    }
    return () => worker?.terminate();
  }, [geometry]);
  useLayoutEffect(() => {
    const el = canvas.current!;
    const observer = new ResizeObserver(
      ([entry]) =>
        entry.contentRect.width &&
        entry.contentRect.height &&
        resize({
          w: Math.round(entry.contentRect.width),
          h: Math.round(entry.contentRect.height),
        }),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const positions = useMemo(() => {
    if (!w || !h || lines?.model !== model || !lines.points.length) return [];
    const xs = lines.points.map((pt) => pt.x),
      ys = lines.points.map((pt) => pt.y);
    const minX = Math.min(...xs),
      maxX = Math.max(...xs),
      minY = Math.min(...ys),
      maxY = Math.max(...ys);
    const small = vertices.length < 25;
    const sx =
      Math.max(w * 0.46, w - (small ? Math.min(215, w * 0.38) : 80)) /
      Math.max(maxX - minX, 160);
    const sy =
      Math.max(h * 0.45, h - (small ? 190 : 123)) / Math.max(maxY - minY, 180);
    const scale = Math.min(sx, sy);
    const result = lines.points.map(({ x, y }) => ({
      x: (x - (minX + maxX) / 2) * Math.min(sx, scale * 1.32),
      y: (y - (minY + maxY) / 2) * Math.min(sy, scale * 1.24),
    }));
    if (result.length <= 320) {
      const radii = vertices.map(
        (v) => radius(v.weight, result.length, w, h, 1) + 1.5,
      );
      for (let step = 0; step < 6; step++)
        for (let a = 0; a < result.length; a++)
          for (let b = 0; b < a; b++) {
            const u = result[a],
              v = result[b],
              dx = u.x - v.x,
              dy = u.y - v.y,
              apart = radii[a] + radii[b];
            if (Math.abs(dx) >= apart || Math.abs(dy) >= apart) continue;
            const distance = Math.hypot(dx, dy) || 0.01;
            if (distance >= apart) continue;
            const shift = (apart - distance) / (2 * distance);
            u.x += dx * shift;
            u.y += dy * shift;
            v.x -= dx * shift;
            v.y -= dy * shift;
          }
    }
    return result;
  }, [model, lines, size]);
  function zoomBy(factor: number, x = w / 2, y = h / 2) {
    move((v) => {
      const zoom = Math.max(0.3, Math.min(v.zoom * factor, 24)),
        ratio = zoom / v.zoom;
      return {
        x: (x - w / 2) * (1 - ratio) + v.x * ratio,
        y: (y - h / 2) * (1 - ratio) + v.y * ratio,
        zoom,
      };
    });
  }
  useEffect(() => {
    const el = canvas.current!;
    function wheel(e: WheelEvent) {
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      zoomBy(
        Math.exp(Math.max(-0.5, Math.min(0.5, -e.deltaY * 0.002))),
        e.clientX - rect.left,
        e.clientY - rect.top,
      );
    }
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [w, h]);
  useLayoutEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d");
    regions.current = { hits: [], boxes: [] };
    if (!ctx) {
      fail(true);
      return;
    }
    const dpr = Math.min(devicePixelRatio, 2);
    if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (!positions.length) return;
    const n = vertices.length;
    const near = new Set<number>([focus]);
    const points = positions.map((pt, i) => {
      const r = radius(vertices[i].weight, n, w, h, view.zoom);
      return {
        x: w / 2 + view.x + pt.x * view.zoom,
        y: h / 2 + view.y + pt.y * view.zoom - 7,
        r,
        i,
      };
    });
    const tint = dark ? "#bca7ff" : "#7050c7";
    if (n > 600) {
      ctx.globalAlpha = focus >= 0 ? 0.12 : 0.34;
      ctx.strokeStyle = dark ? "#9398b9" : "#9297aa";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (const { a, b, kind } of edges) {
        if (a === focus || b === focus || kind === "Contradicts") continue;
        const u = points[a],
          v = points[b];
        if (
          (u.x < 0 && v.x < 0) ||
          (u.y < 0 && v.y < 0) ||
          (u.x > w && v.x > w) ||
          (u.y > h && v.y > h)
        )
          continue;
        ctx.moveTo(u.x, u.y);
        ctx.lineTo(v.x, v.y);
      }
      ctx.stroke();
    }
    for (const { a, b, kind } of edges) {
      if (n > 600 && a !== focus && b !== focus && kind !== "Contradicts")
        continue;
      const left = points[a],
        right = points[b];
      const active = a === focus || b === focus;
      if (active) {
        near.add(a);
        near.add(b);
      }
      const contrast = kind === "Contradicts";
      ctx.strokeStyle = contrast
        ? dark
          ? "#ff8492"
          : "#bc4053"
        : active
          ? tint
          : dark
            ? "#9398b9"
            : "#9297aa";
      ctx.lineWidth = active ? 1.65 : contrast ? 1.45 : n > 160 ? 0.72 : 1.05;
      ctx.globalAlpha = active
        ? 0.87
        : focus >= 0
          ? 0.1
          : contrast
            ? 0.84
            : n > 450
              ? 0.27
              : 0.46;
      ctx.beginPath();
      ctx.moveTo(left.x, left.y);
      ctx.lineTo(right.x, right.y);
      ctx.stroke();
      if (active || n < 23) {
        const angle = Math.atan2(right.y - left.y, right.x - left.x);
        const tip = {
          x: right.x - (right.r + 3) * Math.cos(angle),
          y: right.y - (right.r + 3) * Math.sin(angle),
        };
        if (
          Math.hypot(right.x - left.x, right.y - left.y) >
          left.r + right.r + 14
        ) {
          ctx.beginPath();
          ctx.moveTo(
            tip.x - 6 * Math.cos(angle - 0.5),
            tip.y - 6 * Math.sin(angle - 0.5),
          );
          ctx.lineTo(tip.x, tip.y);
          ctx.lineTo(
            tip.x - 6 * Math.cos(angle + 0.5),
            tip.y - 6 * Math.sin(angle + 0.5),
          );
          ctx.stroke();
        }
      }
    }
    const shown = points.filter(
      (pt) => pt.x >= -5 && pt.y >= -5 && pt.x < w + 5 && pt.y < h + 5,
    );
    const { boxes } = regions.current;
    regions.current.hits = shown;
    const paper = dark ? "#22232a" : "#ffffff";
    shown.sort(
      (a, b) =>
        Number(a.i === focus) - Number(b.i === focus) ||
        Number(near.has(a.i)) - Number(near.has(b.i)) ||
        Number(vertices[a.i].data.kind === "question") -
          Number(vertices[b.i].data.kind === "question") ||
        vertices[a.i].weight - vertices[b.i].weight,
    );
    for (const { x, y, r, i } of shown) {
      const kind = vertices[i].data.kind;
      const color = dark && kind === "note" ? "#b8b9ca" : hues[kind];
      ctx.globalAlpha = focus >= 0 && !near.has(i) ? 0.28 : 1;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = paper;
      ctx.lineWidth = r > 5 ? 1.8 : 1;
      ctx.stroke();
      if (i === index || i === focus) {
        ctx.beginPath();
        ctx.arc(x, y, r + 3, 0, Math.PI * 2);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    const around =
      shown.length < 320
        ? shown.map((pt) => ({
            x: pt.x - pt.r,
            y: pt.y - pt.r,
            w: pt.r * 2,
            h: pt.r * 2,
            i: pt.i,
          }))
        : [];
    let attempts = 0;
    for (const { x, y, r, i } of shown.reverse()) {
      if (
        (!labels && i !== focus) ||
        (focus >= 0 && !near.has(i) && shown.length > 25)
      )
        continue;
      if (++attempts > (shown.length > 1200 ? 135 : 600)) break;
      const priority = i === focus || (near.has(i) && focus >= 0);
      ctx.globalAlpha = focus >= 0 && !priority ? 0.48 : 1;
      const font = n < 25 ? 13.5 : priority || r > 10 ? 12.5 : 11;
      ctx.font =
        (priority || r > 12 ? "610 " : "480 ") + font + "px DM, sans-serif";
      const title = vertices[i].data.title;
      const maxWidth = Math.min(w * 0.76, n < 25 || priority ? 304 : 141);
      let text = title;
      if (ctx.measureText(text).width > maxWidth) {
        const chars = Array.from(title);
        let lo = 0,
          hi = chars.length;
        while (lo < hi) {
          const mid = Math.ceil((lo + hi) / 2);
          if (
            ctx.measureText(chars.slice(0, mid).join("") + "…").width > maxWidth
          )
            hi = mid - 1;
          else lo = mid;
        }
        text = chars.slice(0, lo).join("").trimEnd() + "…";
      }
      const width = ctx.measureText(text).width + 9;
      const left = Math.max(2, Math.min(w - width - 2, x - width / 2));
      const options = [y + r + 6, y - r - font - 11].map((top) => ({
        x: left,
        y: top,
        w: width,
        h: font + 5,
        i,
      }));
      if (vertices[i].weight >= 5 || priority || n <= 20) {
        for (const dx of [r + 7, -width - r - 7]) {
          options.push({
            x: x + dx,
            y: y - (font + 5) / 2,
            w: width,
            h: font + 5,
            i,
          });
        }
        for (const dx of [0.27, -0.27, 0.43, -0.43])
          for (const top of [y + r + 6, y - r - font - 11]) {
            options.push({
              x: left + width * dx,
              y: top,
              w: width,
              h: font + 5,
              i,
            });
          }
      }
      const valid = options.find(
        (rect) =>
          rect.x > 0 &&
          rect.x + rect.w < w &&
          rect.y > 0 &&
          rect.y + rect.h < h - 5 &&
          !boxes.some((other) => intersects(rect, other)) &&
          !around.some((other) => intersects(rect, other)),
      );
      if (!valid && i !== focus) continue;
      const box = valid || options[0];
      ctx.strokeStyle = paper;
      ctx.lineWidth = 4;
      ctx.strokeText(text, box.x + width / 2, box.y + box.h / 2);
      ctx.fillStyle = dark ? "#eeedf8" : "#2c2b39";
      ctx.fillText(text, box.x + width / 2, box.y + box.h / 2);
      boxes.push(box);
    }
    ctx.globalAlpha = 1;
  }, [w, h, view, positions, focus, index, dark, labels]);
  function hit(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return hitTest(
      regions.current.hits,
      regions.current.boxes,
      e.clientX - rect.left,
      e.clientY - rect.top,
    );
  }
  function release(e: React.PointerEvent<HTMLCanvasElement>) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    gesture.current = null;
    highlight(-1);
    if (e.currentTarget.style.transform) {
      e.currentTarget.style.transform = "";
      move({
        ...g.pos,
        x: g.pos.x + e.clientX - g.start.x,
        y: g.pos.y + e.clientY - g.start.y,
      });
    }
    if (!g.moved) pick(vertices[g.hit]?.data.id || "");
  }
  return (
    <div
      className="networkMap"
      data-ready={lines?.model === model ? "true" : "false"}
    >
      <canvas
        ref={canvas}
        role="img"
        tabIndex={0}
        aria-label={
          "Graph of " +
          vertices.length +
          " items and " +
          edges.length +
          " links. Arrow keys select items. Enter opens an item. Use the item index for a list."
        }
        className={focus >= 0 ? "hoverPoint" : ""}
        onPointerDown={(e) => {
          if (e.button !== 0 || gesture.current) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          gesture.current = {
            id: e.pointerId,
            start: { x: e.clientX, y: e.clientY },
            pos: view,
            hit: hit(e),
            moved: false,
          };
        }}
        onPointerLeave={() => highlight(-1)}
        onPointerMove={(e) => {
          const g = gesture.current;
          if (!g) {
            if (
              e.pointerType !== "touch" &&
              (vertices.length < 1200 || view.zoom > 2)
            )
              highlight(hit(e));
            return;
          }
          if (e.pointerId !== g.id) return;
          const dx = e.clientX - g.start.x,
            dy = e.clientY - g.start.y;
          if (!g.moved && Math.hypot(dx, dy) < 5) return;
          g.moved = true;
          highlight(-1);
          if (vertices.length >= 600 && (g.hit < 0 || view.zoom <= 2)) {
            e.currentTarget.style.transform =
              "translate3d(" + dx + "px," + dy + "px,0)";
          } else if (g.hit < 0) {
            move({ ...g.pos, x: g.pos.x + dx, y: g.pos.y + dy });
          } else if (positions[g.hit]) {
            // A drag changes only the map, never canvas placement.
            const rect = e.currentTarget.getBoundingClientRect();
            const pos = positions[g.hit];
            pos.x = (e.clientX - rect.left - w / 2 - g.pos.x) / view.zoom;
            pos.y = (e.clientY - rect.top - h / 2 - g.pos.y + 7) / view.zoom;
            move({ ...g.pos });
          }
        }}
        onPointerCancel={(e) => {
          e.currentTarget.style.transform = "";
          gesture.current = null;
          highlight(-1);
        }}
        onPointerUp={release}
        onKeyDown={(e) => {
          if (e.metaKey || e.ctrlKey) return;
          if (e.key.startsWith("Arrow")) {
            e.preventDefault();
            const prev = e.key === "ArrowLeft" || e.key === "ArrowUp";
            const next =
              index < 0
                ? 0
                : (index + (prev ? -1 : 1) + vertices.length) % vertices.length;
            if (vertices[next]) {
              highlight(-1);
              pick(vertices[next].data.id);
              const pt = positions[next];
              if (pt && view.zoom > 1)
                move({ ...view, x: -pt.x * view.zoom, y: -pt.y * view.zoom });
            }
          }
          if (e.key === "Enter" && index >= 0) {
            e.preventDefault();
            open(index);
          }
          if (e.key === "Escape") pick("");
          if (e.key === "+" || e.key === "=") zoomBy(1.3);
          if (e.key === "-") zoomBy(1 / 1.3);
          if (e.key === "0") move(home);
        }}
      />
      {(failed || lines?.model !== model) && (
        <div className="arranging" role="status">
          {failed ? "Map unavailable. Use the item index." : "Arranging items…"}
        </div>
      )}
      <div className="graphZoom">
        <Tool
          name="Show graph labels"
          I={Type}
          active={labels}
          action={() => label(!labels)}
        />
        <Tool
          name="Zoom graph out"
          I={Minus}
          action={() => zoomBy(1 / 1.3)}
          disabled={view.zoom <= 0.3}
        />
        <button
          className="scalePercent"
          title="Reset graph zoom"
          onClick={() => move(home)}
        >
          {Math.round(view.zoom * 100)}%
        </button>
        <Tool
          name="Zoom graph in"
          I={Plus}
          action={() => zoomBy(1.3)}
          disabled={view.zoom >= 24}
        />
        <Tool
          name="Fit graph"
          I={Scan}
          action={() => {
            move(home);
            if (lines) place({ ...lines });
          }}
        />
      </div>
    </div>
  );
}
