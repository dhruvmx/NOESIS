import { compile, type Project, type Store } from "./domain";
function Changes({ p, other }: { p?: Project; other?: Project }) {
  if (!p) return <p>Project absent in this version.</p>;
  const titles = new Map(p.items.map((i) => [i.id, i.title]));
  const byId = new Map(other?.items.map((i) => [i.id, i]));
  const different = p.items.filter(
    (i) => JSON.stringify(i) !== JSON.stringify(byId.get(i.id)),
  );
  return (
    <div className="differences">
      <h3 className="taskLabel">
        {p.title}
        {p.archived ? " · Archived" : ""}
      </h3>
      <small>
        {p.items.length} items · {p.boxes.length} placements · {p.links.length}{" "}
        links
      </small>
      {p.brief !== other?.brief && (
        <>
          <strong>Brief</strong>
          <pre>{p.brief ? compile(p).body : "Empty"}</pre>
        </>
      )}
      {different.map((i) => (
        <details key={i.id} open={different.length <= 3}>
          <summary>{i.title}</summary>
          <small>
            {[
              i.kind,
              i.starred ? "Starred" : "",
              p.groups.find((g) => g.id === i.group)?.title,
              i.tags,
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
          {i.anchor && <blockquote>{i.anchor.quote}</blockquote>}
          {i.body && <pre>{i.body}</pre>}
          {i.kind === "reference" && (
            <>
              <p>
                {[
                  i.citationTitle,
                  i.author,
                  i.year,
                  i.file,
                  i.edition ? "Edition " + i.edition : "",
                  i.url,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <small>{i.rights || "No rights recorded"}</small>
            </>
          )}
        </details>
      ))}
      {JSON.stringify(p.groups) !== JSON.stringify(other?.groups) && (
        <details>
          <summary>Collections</summary>
          {p.groups.map((g) => g.title).join(", ") || "None"}
        </details>
      )}
      {JSON.stringify(p.links) !== JSON.stringify(other?.links) && (
        <details>
          <summary>Connections</summary>
          <pre>
            {p.links
              .map(
                (l) =>
                  titles.get(l.from) +
                  " → " +
                  l.kind +
                  " → " +
                  titles.get(l.to) +
                  (l.why ? " (" + l.why + ")" : ""),
              )
              .join("\n") || "None"}
          </pre>
        </details>
      )}
      {JSON.stringify(p.boxes) !== JSON.stringify(other?.boxes) && (
        <details>
          <summary>Placements</summary>
          <pre>
            {p.boxes
              .map(
                (b) =>
                  titles.get(b.item) +
                  " · " +
                  Math.round(b.w) +
                  " × " +
                  Math.round(b.h) +
                  " at (" +
                  Math.round(b.x) +
                  ", " +
                  Math.round(b.y) +
                  ")",
              )
              .join("\n") || "None"}
          </pre>
        </details>
      )}
    </div>
  );
}
export function Compare({
  local,
  limited,
  download,
  saved,
  choose,
}: {
  limited?: boolean;
  download?: () => void;
  local: Store;
  saved: Store;
  choose: (k: boolean) => void;
}) {
  const ids = [
    ...new Set([...local.projects, ...saved.projects].map((x) => x.id)),
  ];
  const changed = ids
    .map((id) => ({
      id,
      a: local.projects.find((x) => x.id === id),
      b: saved.projects.find((x) => x.id === id),
    }))
    .filter(({ a, b }) => JSON.stringify(a) !== JSON.stringify(b));
  return (
    <section className="compare">
      {limited ? (
        <p>
          Review the changes side by side. Export this tab first to keep a
          private copy. Loading the saved workspace replaces this tab and clears
          its undo history.
        </p>
      ) : (
        <p>
          Choose <strong>Keep both</strong> to save this tab’s changes as
          separate projects. Loading the saved workspace discards your unsaved
          edits.
        </p>
      )}
      {changed.length === 0 && <p>Project contents match.</p>}
      {changed.map(({ id, a, b }) => (
        <div key={id} className="versions">
          <div>
            <h2>This tab</h2>
            <Changes p={a} other={b} />
          </div>
          <div>
            <h2>Saved workspace</h2>
            <Changes p={b} other={a} />
          </div>
        </div>
      ))}
      <div className="actions end">
        <button className="secondary" onClick={() => choose(false)}>
          Load saved workspace
        </button>
        {limited ? (
          <button className="primary" onClick={download}>
            Export this tab
          </button>
        ) : (
          <button className="primary" onClick={() => choose(true)}>
            Keep both
          </button>
        )}
      </div>
    </section>
  );
}
