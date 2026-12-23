import { citePattern, type Item, type Project, type Link } from "./domain.ts";

export const hues = {
  question: "#784ade",
  reference: "#21966c",
  note: "#46495d",
  passage: "#3378d3",
  data: "#df8a2f",
  image: "#d65a62",
};
export const dayKey = (date: Date) =>
  Number.isFinite(date.getTime())
    ? [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
      ].join("-")
    : "";
export function tagsOf(s?: string) {
  return [
    ...new Set(
      (s || "")
        .split(",")
        .map((t) => t.trim().replace(/^#/, "").trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
}
export type Vertex = {
  data: Item;
  incoming: Link[];
  outgoing: Link[];
  tags: string[];
  day: string;
  cited: number;
  group: string;
  weight: number;
};
export type Index = ReturnType<typeof indexGraph>;
export function indexGraph(p: Project) {
  const nodes = new Map<string, Vertex>(),
    groups = new Map(p.groups.map((g) => [g.id, g.title]));
  const tags = new Map<string, number>(),
    days = new Map<string, number>();
  for (const data of p.items) {
    const list = tagsOf(data.tags),
      day = dayKey(new Date(data.updated));
    for (const t of list) tags.set(t, (tags.get(t) || 0) + 1);
    if (day) days.set(day, (days.get(day) || 0) + 1);
    nodes.set(data.id, {
      data,
      incoming: [],
      outgoing: [],
      tags: list,
      day,
      cited: 0,
      group: groups.get(data.group || "") || "",
      weight: 0,
    });
  }
  for (const l of p.links) {
    const from = nodes.get(l.from),
      to = nodes.get(l.to);
    if (!from || !to) continue;
    from.outgoing.push(l);
    to.incoming.push(l);
    from.weight++;
    to.weight++;
  }
  for (const m of p.brief.matchAll(citePattern)) {
    const node = nodes.get(m[1]);
    if (node) node.cited++;
  }
  return {
    nodes,
    days,
    tags: [...tags].sort(([a, n], [b, m]) => m - n || a.localeCompare(b)),
    links: p.links,
  };
}
export type Filters = {
  text: string;
  day: string;
  tag: string;
  kind: string;
  near: string;
  connected: boolean;
};
export const allItems: Filters = {
  text: "",
  day: "",
  tag: "",
  kind: "",
  near: "",
  connected: false,
};
export function visibleGraph(index: Index, f: Filters) {
  const match = f.text.trim().toLowerCase(),
    center = index.nodes.get(f.near);
  const area = center
    ? new Set([
        f.near,
        ...center.outgoing.map((l) => l.to),
        ...center.incoming.map((l) => l.from),
      ])
    : null;
  const vertices = [...index.nodes.values()].filter(
    (v) =>
      (!area || area.has(v.data.id)) &&
      (!f.kind || f.kind === v.data.kind) &&
      (!f.day || v.day === f.day) &&
      (!f.tag || v.tags.includes(f.tag)) &&
      (!f.connected || v.weight) &&
      (!match ||
        [v.data.title, v.data.author, v.data.doi, v.data.tags, v.group].some(
          (t) => t?.toLowerCase().includes(match),
        )),
  );
  const ids = new Map(vertices.map((v, i) => [v.data.id, i]));
  const edges = index.links.flatMap((l) => {
    const a = ids.get(l.from),
      b = ids.get(l.to);
    return a === undefined || b === undefined ? [] : [{ a, b, kind: l.kind }];
  });
  return { vertices, edges, ids };
}
export type Model = ReturnType<typeof visibleGraph>;
