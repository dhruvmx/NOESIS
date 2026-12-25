export const shortcutActions = [
  { id: "canvas", label: "Open canvas", group: "Navigate" },
  { id: "list", label: "Open list", group: "Navigate" },
  { id: "graph", label: "Open graph", group: "Navigate" },
  { id: "brief", label: "Open brief", group: "Navigate" },
  { id: "library", label: "Open library", group: "Navigate" },
  { id: "discover", label: "Discover papers", group: "Navigate", edit: true },
  { id: "ask", label: "Ask sources", group: "Navigate" },
  { id: "data", label: "Open data lab", group: "Navigate" },
  { id: "notebook", label: "Open notebook", group: "Navigate" },
  { id: "atlas", label: "Open atlas", group: "Navigate" },
  { id: "note", label: "New note", group: "Create", edit: true },
  { id: "reference", label: "Add link or DOI", group: "Create", edit: true },
  { id: "file", label: "Import a file", group: "Create", edit: true },
  { id: "export", label: "Export project", group: "Project" },
  { id: "settings", label: "Open settings", group: "Project" },
  { id: "search", label: "Search workspace", group: "Project" },
] as const;
export type ShortcutId = (typeof shortcutActions)[number]["id"];
export type Bindings = Partial<Record<ShortcutId, string>>;
export const bindingKey = "noesis:shortcuts:v1";
export function readBindings(): Bindings {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(bindingKey) || "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const result: Bindings = {};
    const used = new Set<string>();
    for (const action of shortcutActions) {
      const key = (value as Record<string, unknown>)[action.id];
      if (typeof key === "string" && /^[a-z]$/.test(key) && !used.has(key)) {
        result[action.id] = key;
        used.add(key);
      }
    }
    return result;
  } catch {
    return {};
  }
}
