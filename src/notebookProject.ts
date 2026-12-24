import { connect, item, project, type Item, type Project } from "./domain.ts";
import { summary, type Notebook } from "./notebookModel.ts";
export function insertSnapshot(
  p: Project,
  source: Item,
  book: Notebook,
  name: string,
) {
  if (source.id !== book.source || source.sheet?.rev !== book.rev)
    throw Error("Check the input revision.");
  const snapshot = item("data", name, summary(book), { book });
  const need = !p.items.some((i) => i.id === source.id);
  const items = [...p.items, ...(need ? [source] : []), snapshot];
  if (items.length > 10000 || p.links.length >= 30000)
    throw Error("Make room in the project before saving.");
  return {
    snapshot,
    next: {
      ...p,
      items,
      links: [
        ...p.links,
        connect(
          snapshot.id,
          source.id,
          "Derived from",
          "Input revision " + book.rev,
        ),
      ],
    },
  };
}
// Export a minimal replay project with just the required dataset family,
// excluding private notes, tags, unrelated projects and account metadata.
export function replayProject(p: Project, snapshot: Item) {
  const b = snapshot.book,
    d = p.items.find((i) => i.id === b?.source)?.sheet;
  if (!d || !b) throw Error("Missing notebook source.");
  const next = project(
    snapshot.title,
    "Can the recorded result be repeated with the same inputs?",
  );
  const revisions = p.items.filter(
    (i) => i.sheet?.root === d.root && i.sheet.rev <= d.rev,
  );
  for (const i of revisions)
    next.items.push(
      item("data", i.title, "Dataset revision " + i.sheet!.rev, {
        id: i.id,
        updated: i.updated,
        sheet: i.sheet,
      }),
    );
  next.items.push(
    item("data", snapshot.title, summary(b), {
      id: snapshot.id,
      updated: snapshot.updated,
      book: b,
    }),
  );
  next.links.push(
    connect(snapshot.id, b.source, "Derived from", "Input revision " + b.rev),
  );
  return next;
}
