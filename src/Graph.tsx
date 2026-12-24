import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Hash,
  Search,
  ListFilter,
  Layers,
  Waypoints,
  PanelRight,
  PanelRightClose,
  Network,
  Link2,
  X,
  MessageSquareQuote,
  MapPin,
  Filter,
  List,
} from "lucide-react";
import { Button } from "./interaction";
import { Glyph, IconButton as Tool, labels, type Shared } from "./ui";
import { kinds, type Item } from "./domain";
import {
  indexGraph,
  visibleGraph,
  hues,
  allItems,
  dayKey,
  type Index,
  type Vertex,
  type Filters,
} from "./network";
import NetworkMap from "./NetworkMap";
import { unavailable } from "./evidence";
import "./graph.css";

export type GraphProps = Shared & {
  dark: boolean;
  put: (i: Item) => void;
  ask: (s: Item) => void;
  brief: () => void;
  initial: string;
};
const short = { ...labels, question: "Question" };
function Calendar({
  days,
  day,
  set,
}: {
  days: Map<string, number>;
  day: string;
  set: (v: string) => void;
}) {
  const now = new Date(),
    today = dayKey(now);
  const [month, go] = useState(
    () =>
      new Date((day || [...days.keys()].sort().at(-1) || today) + "T12:00:00"),
  );
  const year = month.getFullYear(),
    m = month.getMonth();
  const start = (new Date(year, m, 1).getDay() + 6) % 7;
  const last = new Date(year, m + 1, 0).getDate();
  const title = month.toLocaleString("en", { month: "long" });
  return (
    <section className="activity">
      <div className="gBar">
        <h3>
          {title} <span>{year}</span>
        </h3>
        <div className="gRow">
          <Tool
            name="Previous month"
            I={ChevronLeft}
            action={() => go(new Date(year, m - 1, 1))}
          />
          <button
            onClick={() => {
              go(now);
              set(day === today ? "" : today);
            }}
          >
            Today
          </button>
          <Tool
            name="Next month"
            I={ChevronRight}
            action={() => go(new Date(year, m + 1, 1))}
          />
        </div>
      </div>
      <div className="gCal">
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
          <span key={d}>{d}</span>
        ))}
        {Array.from({ length: start }, (_, n) => (
          <i key={"empty" + n} />
        ))}
        {Array.from({ length: last }, (_, n) => {
          const key = dayKey(new Date(year, m, n + 1)),
            count = days.get(key) || 0;
          const text =
            n +
            1 +
            " " +
            title +
            " " +
            year +
            " · " +
            count +
            (count === 1 ? " item" : " items") +
            " last edited";
          return (
            <button
              key={key}
              title={text}
              aria-label={text}
              disabled={!count && key !== today}
              aria-current={key === today ? "date" : undefined}
              className={count ? "hasItems" : ""}
              aria-pressed={key === day}
              onClick={() => set(day === key ? "" : key)}
            >
              {n + 1}
            </button>
          );
        })}
      </div>
      <small>
        <CalendarDays /> Filter by last edit
      </small>
    </section>
  );
}
function TagBrowser({
  index,
  filter,
  set,
}: {
  index: Index;
  filter: Filters;
  set: (f: Partial<Filters>) => void;
}) {
  const [alpha, sort] = useState(false),
    [q, search] = useState(""),
    [limit, increase] = useState(30);
  const [finding, find] = useState(false);
  const list = index.tags.filter(([t]) => t.includes(q.trim().toLowerCase()));
  if (alpha) list.sort(([a], [b]) => a.localeCompare(b));
  return (
    <>
      <Calendar
        days={index.days}
        day={filter.day}
        set={(day) => set({ day })}
      />
      <div className="tagBrowser">
        <div className="gBar">
          <h3>
            Tags <small>{index.tags.length}</small>
          </h3>
          <div className="gRow">
            <Tool
              I={ListFilter}
              name="Sort tags alphabetically"
              active={alpha}
              action={() => sort(!alpha)}
            />
            <Tool
              I={Search}
              name="Find a tag"
              active={finding}
              action={() => {
                find(!finding);
                search("");
              }}
            />
          </div>
        </div>
        {finding && (
          <input
            type="search"
            autoFocus
            aria-label="Search tags"
            placeholder="Find a tag"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        )}
        {list.slice(0, limit).map(([tag, count]) => (
          <button
            className="tagEntry"
            key={tag}
            aria-pressed={filter.tag === tag}
            onClick={() => set({ tag: filter.tag === tag ? "" : tag })}
          >
            <Hash />
            <span>{tag}</span>
            <small>{count}</small>
          </button>
        ))}
        {list.length > limit && (
          <button className="bare" onClick={() => increase(limit + 30)}>
            More tags
          </button>
        )}
        {!list.length && (
          <p>
            {q
              ? "No tags found."
              : "Add comma-separated tags to an item to filter your graph."}
          </p>
        )}
      </div>
    </>
  );
}
function Inspector({
  vertex: v,
  index,
  ctx,
  select,
  tag,
  near,
  isNear,
}: {
  vertex: Vertex;
  index: Index;
  ctx: GraphProps;
  select: (id: string) => void;
  tag: (t: string) => void;
  near: () => void;
  isNear: boolean;
}) {
  const { data: i, outgoing, incoming } = v,
    { show, readOnly, p } = ctx;
  const [limit, more] = useState(25);
  const placed = p.boxes.some((b) => b.item === i.id);
  return (
    <div className="nodeInfo">
      <div className="gBar">
        <small>
          <Glyph i={i} />
          {labels[i.kind]}
        </small>
        <Tool name="Close item inspector" I={X} action={() => select("")} />
      </div>
      <h3>{i.title}</h3>
      <small>
        {[v.group, i.author, i.year, v.day].filter(Boolean).join(" · ")}
      </small>
      {v.tags.length > 0 && (
        <div className="gTags">
          {v.tags.map((t) => (
            <button key={t} onClick={() => tag(t)}>
              #{t}
            </button>
          ))}
        </div>
      )}
      {i.anchor && (
        <blockquote>
          {i.anchor.quote.slice(0, 220)}
          {i.anchor.quote.length > 220 ? "…" : ""}
        </blockquote>
      )}
      {i.body && !i.anchor && (
        <p>
          {i.body.slice(0, 180)}
          {i.body.length > 180 ? "…" : ""}
        </p>
      )}
      <div className="nodeActions">
        <button className="primary" onClick={() => show("details", i)}>
          Open item <ArrowUpRight />
        </button>
        <Tool
          name="Focus on neighbors"
          active={isNear}
          I={Network}
          action={near}
        />
        {(!readOnly || placed) && (
          <Tool
            name={placed ? "Show on canvas" : "Add to canvas"}
            I={MapPin}
            action={() => ctx.put(i)}
          />
        )}
        {!readOnly && (
          <Tool
            name="Connect item"
            I={Link2}
            action={() => show("connect", i)}
          />
        )}
      </div>
      {!unavailable(i) && (
        <button className="gText" onClick={() => ctx.ask(i)}>
          <MessageSquareQuote />
          Ask this source
        </button>
      )}
      {!!v.cited && (
        <button className="gText" onClick={ctx.brief}>
          <BookOpen />
          Cited in brief · {v.cited}
        </button>
      )}
      {(
        [
          ["Backlinks", incoming, true],
          ["Outgoing", outgoing, false],
        ] as const
      ).map(([title, links, back]) => (
        <section key={title}>
          <h4>
            {title} <small>{links.length}</small>
          </h4>
          {!links.length && (
            <p>
              {back ? "No links point here yet." : "No outgoing connections."}
            </p>
          )}
          {links.slice(0, limit).map((l) => {
            const other = index.nodes.get(back ? l.from : l.to)!.data;
            return (
              <button
                key={l.id}
                className="gNeighbor"
                onClick={() => select(other.id)}
              >
                {back ? <ArrowLeft /> : <ArrowRight />}
                <span>
                  {other.title}
                  <small>
                    {l.kind}
                    {l.why ? " · " + l.why : ""}
                  </small>
                </span>
              </button>
            );
          })}
          {links.length > limit && (
            <button className="bare" onClick={() => more(limit + 25)}>
              Show more
            </button>
          )}
        </section>
      ))}
    </div>
  );
}

export default function Graph(ctx: GraphProps) {
  const { p, privateMode, show, dark } = ctx;
  const index = useMemo(() => indexGraph(p), [p]);
  const [id, choose] = useState(ctx.initial),
    [list, display] = useState(false),
    [filters, apply] = useState(allItems),
    [limit, increase] = useState(50);
  const [narrow, resize] = useState(window.innerWidth < 980);
  const [panel, toggle] = useState(!narrow || !!ctx.initial);
  const lastPanel = useRef(panel);
  const shell = useRef<HTMLDivElement>(null);
  const [options, expand] = useState(false);
  const inspector = useRef<HTMLDivElement>(null);
  const graph = useMemo(() => visibleGraph(index, filters), [index, filters]);
  const selected = index.nodes.get(id);
  const center = index.nodes.get(filters.near);
  const active = Object.values(filters).some(Boolean);
  const total = graph.vertices.length;
  const compact = () => narrow;
  useEffect(() => {
    const media = window.matchMedia("(max-width:979px)");
    const change = () => {
      resize(media.matches);
      toggle(!media.matches);
    };
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    const was = lastPanel.current;
    lastPanel.current = panel;
    if (!narrow) return;
    if (panel) inspector.current?.focus({ preventScroll: true });
    else if (was)
      shell.current
        ?.querySelector<HTMLButtonElement>('[aria-label="Graph details"]')
        ?.focus({ preventScroll: true });
  }, [panel, narrow]);
  useEffect(() => {
    if (id && !index.nodes.has(id)) choose("");
    if (filters.near && !center) apply(allItems);
  }, [index]);
  useEffect(() => {
    if (inspector.current) inspector.current.scrollTop = 0;
  }, [id, list]);
  function set(f: Partial<Filters>) {
    apply((old) => ({ ...old, ...f }));
    choose("");
    display(false);
    increase(50);
    if (compact() && !("text" in f)) toggle(false);
  }
  function select(next: string) {
    if (next && !graph.ids.has(next)) apply(allItems);
    choose(next);
    display(false);
    if (next) toggle(true);
    else if (compact()) toggle(false);
  }
  function clear() {
    set(allItems);
    expand(false);
  }
  function browse() {
    choose("");
    display(!list || !panel);
    toggle(true);
  }
  const changeKind = (k: string) => set({ kind: filters.kind === k ? "" : k });
  const counts =
    total +
    " " +
    (total === 1 ? "item" : "items") +
    " · " +
    graph.edges.length +
    " " +
    (graph.edges.length === 1 ? "link" : "links");
  const item = selected?.data;
  return (
    <div
      ref={shell}
      className={"graphPage" + (panel ? " showRail" : "")}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          if (narrow && panel) {
            toggle(false);
            return;
          }
          if (item || list) {
            select("");
            return;
          }
          if (compact()) toggle(false);
          if (active) clear();
          expand(false);
        }
      }}
    >
      <h2 className="sr">Project connections</h2>
      <div className="graphCenter" inert={panel && narrow}>
        <div className="graphTools">
          <div className="gSearch">
            <Search />
            <input
              type="search"
              value={filters.text}
              onChange={(e) => set({ text: e.target.value })}
              placeholder="Find in graph"
              aria-label="Find in graph"
              onKeyDown={(e) => {
                if (e.key === "Enter" && total)
                  select(graph.vertices[0].data.id);
              }}
            />
          </div>
          <small className="networkCount" role="status">
            {counts}
          </small>
          <div className="gRow">
            <Tool
              I={Filter}
              name="Graph filters"
              active={options || filters.connected}
              action={() => expand(!options)}
            />
            <Tool
              I={List}
              name="Item index"
              active={panel && list}
              action={browse}
            />
            <Tool
              I={narrow ? Layers : panel ? PanelRightClose : PanelRight}
              name={
                narrow
                  ? "Graph details"
                  : panel
                    ? "Hide graph sidebar"
                    : "Show graph sidebar"
              }
              active={panel}
              action={() => toggle(!panel)}
            />
          </div>
        </div>
        {options && (
          <div className="gOptions">
            <label>
              <input
                type="checkbox"
                checked={filters.connected}
                onChange={(e) => set({ connected: e.target.checked })}
              />
              Hide isolated items
            </label>
            <label>
              Type
              <select
                value={filters.kind}
                onChange={(e) => set({ kind: e.target.value })}
              >
                <option value="">All items</option>
                {kinds.map((k) => (
                  <option key={k} value={k}>
                    {labels[k]}
                  </option>
                ))}
              </select>
            </label>
            <small>{counts}</small>
          </div>
        )}
        {active && (
          <div className="graphPills">
            {!!filters.day && (
              <button onClick={() => set({ day: "" })}>
                {filters.day}
                <X />
              </button>
            )}
            {!!filters.tag && (
              <button onClick={() => set({ tag: "" })}>
                #{filters.tag}
                <X />
              </button>
            )}
            {!!filters.kind && (
              <button onClick={() => set({ kind: "" })}>
                {short[filters.kind as Item["kind"]]}
                <X />
              </button>
            )}
            {!!filters.connected && (
              <button onClick={() => set({ connected: false })}>
                Connected
                <X />
              </button>
            )}
            {!!center && (
              <button onClick={() => set({ near: "" })}>
                Near {center.data.title}
                <X />
              </button>
            )}
            <button onClick={clear}>Reset filters</button>
          </div>
        )}
        <div className="networkStage">
          {total ? (
            <NetworkMap
              model={graph}
              selected={id}
              pick={select}
              open={(i) => show("details", graph.vertices[i].data)}
              dark={dark}
            />
          ) : (
            <div className="graphEmpty">
              <Waypoints />
              <h3>No matching items</h3>
              <button className="secondary" onClick={clear}>
                Clear filters
              </button>
            </div>
          )}
        </div>
        <div className="gLegend" aria-label="Filter by item type">
          {kinds
            .filter((k) => p.items.some((i) => i.kind === k))
            .map((k) => (
              <button
                key={k}
                aria-pressed={filters.kind === k}
                onClick={() => changeKind(k)}
              >
                <i
                  style={{
                    backgroundColor: dark && k === "note" ? "#b8b9ca" : hues[k],
                  }}
                />
                {short[k]}
              </button>
            ))}
        </div>
      </div>
      <div className="sr" aria-live="polite">
        {selected
          ? selected.data.title + " · " + selected.weight + " connections"
          : ""}
      </div>
      {panel && (
        <div
          className="graphRail"
          tabIndex={-1}
          ref={inspector}
          role="region"
          aria-label={narrow ? "Graph details" : "Graph sidebar"}
        >
          <div className="gRailHead">
            {narrow && (
              <Button
                variant="ghost"
                className="gBack"
                aria-label="Back to graph"
                onClick={() => toggle(false)}
              >
                <ArrowLeft />
                Graph
              </Button>
            )}
            <button
              className={list || selected ? "" : "active"}
              onClick={() => {
                choose("");
                display(false);
              }}
            >
              <Layers />
              Overview
            </button>
            <button
              className={list ? "active" : ""}
              onClick={() => {
                choose("");
                display(true);
              }}
            >
              <List />
              Items
            </button>
            {!narrow && (
              <Tool
                name="Collapse graph sidebar"
                I={X}
                action={() => toggle(false)}
              />
            )}
          </div>
          {selected ? (
            <Inspector
              key={id}
              ctx={ctx}
              index={index}
              vertex={selected}
              select={select}
              tag={(tag) => set({ ...allItems, tag })}
              isNear={filters.near === id}
              near={() => {
                apply({ ...allItems, near: filters.near === id ? "" : id });
                if (compact()) toggle(false);
              }}
            />
          ) : list ? (
            <div className="gList">
              <div className="gBar">
                <h3>Item index</h3>
                <small>{total}</small>
              </div>
              {graph.vertices.slice(0, limit).map(({ data: i, weight }) => (
                <button key={i.id} onClick={() => select(i.id)}>
                  <i style={{ backgroundColor: hues[i.kind] }} />
                  <span>{i.title}</span>
                  <small>{weight}</small>
                </button>
              ))}
              {total > limit && (
                <button className="bare" onClick={() => increase(limit + 50)}>
                  Show more items
                </button>
              )}
              {!total && (
                <button className="secondary" onClick={clear}>
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <>
              <TagBrowser index={index} filter={filters} set={set} />
              {!privateMode && p.items.length < 50 && (
                <button
                  className="gSample"
                  onClick={() => show("graphExample")}
                >
                  <Network />
                  Try a larger graph
                  <ChevronRight />
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
