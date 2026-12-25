import { ImportQueue } from "./ImportQueue";
import { NoteEditor } from "./NoteEditor";
import { useRef, useState, useEffect, type ReactNode } from "react";
import { Upload, BookOpen, RotateCcw } from "lucide-react";
import {
  uid,
  stamp,
  item,
  project,
  auditEdit,
  web,
  connect,
  relations,
  type Project,
  type Item,
  type Link,
} from "./domain";
import { duplicate, parseFile, reference, crossref, doiValue } from "./imports";
import type { TaskName, Shared } from "./ui";

import { fields as citationFields, type RecordInfo } from "./bibliography";
import { pdfBytes, pdfLimit, readBackup } from "./backups";
type NoteDraft = {
  title: string;
  body: string;
  tags: string;
  collection: string;
  base?: string;
};
function getDraft(key: string): NoteDraft | undefined {
  try {
    return JSON.parse(sessionStorage.getItem(key) || "null") || undefined;
  } catch {
    return undefined;
  }
}
type End = () => void;
export function Footer({
  close,
  label,
  disabled = false,
}: {
  close: End;
  label: string;
  disabled?: boolean;
}) {
  return (
    <div className="actions end">
      <button type="button" className="secondary" onClick={close}>
        Cancel
      </button>
      <button className="primary" disabled={disabled}>
        {label}
      </button>
    </div>
  );
}
function Title({
  value,
  set,
  label = "Title",
}: {
  value: string;
  set: (s: string) => void;
  label?: string;
}) {
  return (
    <label>
      {label}
      <input
        required
        maxLength={400}
        data-first
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
export function ProjectForm({
  p,
  isNew,
  commit,
  close,
  archive,
}: {
  p: Project;
  isNew: boolean;
  commit: (p: Project) => void;
  close: End;
  archive: End;
}) {
  const [title, name] = useState(isNew ? "" : p.title),
    [q, question] = useState(
      isNew ? "" : p.items.find((i) => i.kind === "question")!.title,
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        commit(
          isNew
            ? project(title.trim(), q.trim())
            : {
                ...p,
                title: title.trim(),
                items: p.items.map((i) =>
                  i.kind === "question"
                    ? { ...i, title: q.trim(), updated: stamp() }
                    : i,
                ),
              },
        );
      }}
    >
      <Title value={title} set={name} label="Project name" />
      <label>
        Research question
        <textarea
          required
          maxLength={400}
          value={q}
          onChange={(e) => question(e.target.value)}
          placeholder="What are you trying to find out?"
        />
      </label>
      {!isNew && (
        <button type="button" className="danger bare" onClick={archive}>
          Archive project
        </button>
      )}
      <Footer
        label={isNew ? "Create project" : "Save project"}
        disabled={!title.trim() || !q.trim()}
        close={close}
      />
    </form>
  );
}
export function GroupForm({
  p,
  update,
  group,
  close,
  go,
}: Shared & { group: string; close: End; go: (id: string) => void }) {
  const [title, name] = useState(
    p.groups.find((g) => g.id === group)?.title || "",
  );
  const exists = p.groups.some(
    (g) =>
      g.id !== group && g.title.toLowerCase() === title.trim().toLowerCase(),
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const id = group || uid();
        update({
          ...p,
          groups: group
            ? p.groups.map((g) =>
                g.id === group ? { ...g, title: title.trim() } : g,
              )
            : [...p.groups, { id, title: title.trim() }],
        });
        go(id);
      }}
    >
      <Title value={title} set={name} label="Collection name" />
      {exists && <p role="alert">Use a different collection name.</p>}
      {group && (
        <>
          <p>Removing this collection keeps all of its items in the project.</p>
          <button
            type="button"
            className="bare danger"
            onClick={() => {
              update({
                ...p,
                groups: p.groups.filter((g) => g.id !== group),
                items: p.items.map((i) =>
                  i.group === group ? { ...i, group: undefined } : i,
                ),
              });
              go("");
            }}
          >
            Remove collection
          </button>
        </>
      )}
      <Footer
        label={group ? "Save changes" : "Create collection"}
        disabled={exists || !title.trim()}
        close={close}
      />
    </form>
  );
}
export function LinkForm({
  p,
  update,
  i,
  l,
  close,
}: Shared & { i: Item; l?: Link; close: End }) {
  const [to, target] = useState(l?.to || ""),
    [kind, setKind] = useState<Link["kind"]>(l?.kind || "Related to"),
    [why, explain] = useState(l?.why || "");
  const conflict = p.links.some(
    (x) => x.id !== l?.id && x.from === i.id && x.to === to && x.kind === kind,
  );
  const rest = p.links.filter((x) => x.id !== l?.id);
  if (p.items.length < 2)
    return <p>Add a note or source to connect to this item.</p>;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const link = connect(i.id, to, kind, why);
        update({ ...p, links: [...rest, { ...link, id: l?.id || link.id }] });
        close();
      }}
    >
      <strong>{i.title}</strong>
      <label>
        Relationship
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as Link["kind"])}
        >
          {relations.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <label>
        To
        <select
          required
          data-first
          value={to}
          onChange={(e) => target(e.target.value)}
        >
          <option value="">Choose an item</option>
          {p.items
            .filter((x) => x.id !== i.id)
            .map((x) => (
              <option key={x.id} value={x.id}>
                {x.title}
              </option>
            ))}
        </select>
      </label>
      <label>
        Reason
        <textarea
          value={why}
          maxLength={3000}
          onChange={(e) => explain(e.target.value)}
        />
      </label>
      {!l?.id && p.links.length >= 30000 && (
        <p role="alert">
          This project has reached its 30,000 connection limit.
        </p>
      )}
      {conflict && <p>This connection already exists.</p>}
      {l?.id && (
        <button
          type="button"
          className="bare danger"
          onClick={() => {
            update({ ...p, links: rest });
            close();
          }}
        >
          Remove connection
        </button>
      )}
      <Footer
        close={close}
        label={l?.id ? "Update connection" : "Connect"}
        disabled={conflict || !to || (!l?.id && p.links.length >= 30000)}
      />
    </form>
  );
}
export function ItemForm({
  update,
  toast,
  csv,
  privateMode,
  p,
  i,
  add,
  close,
  type,
  group,
}: Shared & {
  i?: Item;
  add: (i: Item) => void;
  close: End;
  csv: () => void;
  type: TaskName;
  group: string;
}) {
  const [batch, queue] = useState<File[]>([]);
  const [selectionVersion, bump] = useState(0);
  const [scan, scanFile] = useState<File>();
  const [ocr, reviewScan] = useState(false);
  const draftKey = "noesis:note:" + p.id + ":" + (i?.id || "new");
  const [draft, restoreNote] = useState(() =>
    privateMode ? undefined : getDraft(draftKey),
  );
  const [lookup, record] = useState<RecordInfo>();
  const [comment, commentOn] = useState(i?.comment || "");
  const [rights, license] = useState(i?.rights || ""),
    [citationTitle, titleForCite] = useState(i?.citationTitle || "");
  const [title, name] = useState(i?.title || ""),
    [body, write] = useState(i?.body || ""),
    [url, setUrl] = useState(i?.url || "");
  const [author, by] = useState(i?.author || ""),
    [year, date] = useState(i?.year || ""),
    [collection, move] = useState(i?.group || group),
    [tags, tag] = useState(i?.tags || "");
  const [error, fail] = useState(""),
    [dup, warn] = useState(""),
    [busy, progress] = useState(""),
    [file, loaded] = useState<Item>();
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const isRef = type === "reference",
    isFile = type === "file",
    isNote = type === "note" || i?.kind === "note",
    doi = doiValue(url);
  const [draftState, inform] = useState("");
  useEffect(() => {
    if (privateMode || !isNote || draft) return;
    try {
      if (
        title === (i?.title || "") &&
        body === (i?.body || "") &&
        tags === (i?.tags || "") &&
        collection === (i?.group || group)
      ) {
        sessionStorage.removeItem(draftKey);
        inform("");
      } else {
        sessionStorage.setItem(
          draftKey,
          JSON.stringify({ title, body, tags, collection, base: i?.updated }),
        );
        inform("Draft kept in this tab");
      }
    } catch {
      inform("Draft unavailable. Save this note before leaving.");
    }
  }, [draftKey, isNote, i, group, title, body, tags, collection, draft]);
  async function run(action: (signal: AbortSignal) => Promise<void>) {
    request.current?.abort();
    const ctrl = new AbortController();
    request.current = ctrl;
    progress("Reading…");
    fail("");
    warn("");
    try {
      await action(ctrl.signal);
    } catch (e) {
      if (!ctrl.signal.aborted)
        fail(
          e instanceof Error
            ? e.message
            : "Unable to read the source. Try another file.",
        );
    } finally {
      if (!ctrl.signal.aborted) progress("");
    }
  }
  function commit() {
    try {
      const source =
        i ||
        file ||
        (isRef
          ? reference(url, title, body, author, year)
          : item("note", title.trim(), body));
      const same = !i && duplicate(source, p.items);
      if (same && !dup) {
        warn("Already saved as “" + same.title + "”. Keep a second copy?");
        return;
      }
      if (i?.kind === "reference" && url && !web(url))
        throw Error("Use an http or https source URL.");
      const next: Item = {
        ...source,
        ...(isRef && lookup ? { record: lookup } : {}),
        title: title.trim() || source.title,
        body,
        group: collection || undefined,
        tags,
        author,
        year,
        ...(i?.kind === "reference"
          ? {
              rights,
              comment: comment.trim() || undefined,
              url: url || undefined,
              citationTitle: citationTitle.trim() || undefined,
            }
          : {}),
        updated: stamp(),
      };
      if (file?.pdf && pdfBytes(p) + file.pdf.size > pdfLimit)
        throw Error(
          "Each project can hold 60 MiB of PDFs. Start a new project or remove an unused file.",
        );
      if (!i && (p.items.length >= 10000 || p.boxes.length >= 10000))
        throw Error("Project full. Start a new project.");
      add(i ? auditEdit(i, next) : next);
      if (isNote && !privateMode)
        try {
          sessionStorage.removeItem(draftKey);
        } catch {
          /* unavailable */
        }
    } catch (e) {
      fail(String(e));
    }
  }
  let fields: ReactNode;
  if (isFile)
    fields = (
      <>
        <label className="drop">
          <Upload />
          Choose a PDF, Markdown, TXT or image
          <input
            type="file"
            multiple={!privateMode}
            data-first
            disabled={!!busy}
            accept=".pdf,.txt,.md,.markdown,.jpeg,.jpg,.webp,.png"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              const f = files[0];
              if (!f) return;
              e.target.value = "";
              loaded(undefined);
              fail("");
              warn("");
              queue([]);
              if (!privateMode && files.length > 1) {
                scanFile(undefined);
                reviewScan(false);
                name("");
                if (
                  files.length > 20 ||
                  files.reduce((a, b) => a + b.size, 0) > 60 * 1024 * 1024
                ) {
                  fail("Choose up to 20 files totalling at most 60 MiB.");
                  return;
                }
                bump((v) => v + 1);
                queue(files);
                return;
              }
              scanFile(/\.pdf$/i.test(f.name) ? f : undefined);
              reviewScan(false);
              name("");
              void run(async (signal) => {
                const entry = await parseFile(f, signal, progress);
                signal.throwIfAborted();
                loaded(entry);
                name(entry.title);
              });
            }}
          />
        </label>
        <small>
          Import files you have permission to use.{" "}
          {privateMode
            ? "Workspace members can download the originals."
            : "Original PDFs stay in this browser."}{" "}
          Up to 25 MiB and 200 pages per PDF, 60 MiB per project. Other files up
          to 5 MiB.
        </small>
        {!privateMode && !busy && !file && !scan && (
          <>
            <small>Choose multiple files to review a batch of up to 20.</small>
            <ImportQueue
              key={selectionVersion}
              files={batch}
              p={p}
              update={update}
              toast={toast}
              group={collection}
              clear={() => queue([])}
              close={close}
            />
          </>
        )}
        {scan && !busy && !ocr && (
          <div>
            <button
              type="button"
              className="secondary"
              onClick={() =>
                run(async (signal) => {
                  const { transcribe } = await import("./ocr");
                  signal.throwIfAborted();
                  const result = await transcribe(scan, signal, progress);
                  signal.throwIfAborted();
                  loaded(result);
                  name(result.title);
                  reviewScan(true);
                })
              }
            >
              Recognize scanned PDF
            </button>
            <small>
              English · up to 20 pages. Processed locally. Save a reviewed
              transcript only. Keep the original separately.
            </small>
          </div>
        )}
        {ocr && file?.pages && (
          <div>
            <p>
              Check each page against the original before adding the transcript.
            </p>
            {file.pages.map((value, n) => (
              <label key={n}>
                Transcript page {n + 1}
                <textarea
                  rows={5}
                  value={value}
                  maxLength={100000}
                  onChange={(e) => {
                    const pages = file.pages!.slice();
                    pages[n] = e.target.value;
                    loaded({ ...file, pages });
                  }}
                />
              </label>
            ))}
          </div>
        )}
        <button className="row" type="button" onClick={csv}>
          Import CSV in Data lab
        </button>
        {file?.pages && (
          <small>
            {file.pages.length} pages read ·{" "}
            {file.pages.filter((s) => !s).length} without text
          </small>
        )}
      </>
    );
  if (isRef)
    fields = (
      <>
        <label>
          URL or DOI
          <input
            data-first
            required
            maxLength={2048}
            disabled={!!busy}
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              record(undefined);
              warn("");
              fail("");
            }}
            placeholder="https://… or 10.…"
          />
        </label>
        {doi && (
          <>
            <button
              className="secondary"
              type="button"
              disabled={!!busy}
              onClick={() =>
                run(async (s) => {
                  const entry = await crossref(doi, s);
                  s.throwIfAborted();
                  const m = citationFields(entry.entry);
                  record(entry);
                  name(m.title);
                  by(m.author);
                  date(m.year);
                })
              }
            >
              <BookOpen />
              Look up in Crossref
            </button>
            <small>
              Sends only the DOI to Crossref and fills in the title, author and
              year. Saving keeps the citation metadata and original contributor
              list.
            </small>
            {lookup?.notice && <p role="alert">{lookup.notice}</p>}
          </>
        )}
      </>
    );
  const locked = i?.kind === "reference" && !i.pages;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        commit();
      }}
    >
      {isNote && draft && (
        <div className="recovery">
          <strong>Unfinished note</strong>
          <p>
            {draft.title} · {draft.body.slice(0, 160)}
          </p>
          {draft.base !== i?.updated && (
            <p>The saved note changed. Compare before resuming.</p>
          )}
          <button
            type="button"
            className="primary"
            onClick={() => {
              name(draft.title);
              write(draft.body);
              tag(draft.tags);
              move(
                p.groups.some((g) => g.id === draft.collection)
                  ? draft.collection
                  : "",
              );
              restoreNote(undefined);
            }}
          >
            Resume draft
          </button>
          <button
            type="button"
            className="bare"
            onClick={() => restoreNote(undefined)}
          >
            Discard draft
          </button>
        </div>
      )}
      {fields}
      {busy && <p role="status">{busy}</p>}
      {error && <p role="alert">{error}</p>}
      {(!isFile || file) && !(isNote && draft) && (
        <>
          <Title
            value={title}
            set={name}
            label={i?.kind === "question" ? "Question" : "Title"}
          />
          {(isRef || i?.kind === "reference" || file?.kind === "reference") && (
            <div className="hrow">
              <label className="grow">
                Author
                <input
                  value={author}
                  maxLength={800}
                  onChange={(e) => by(e.target.value)}
                />
              </label>
              <label style={{ width: 90 }}>
                Year
                <input
                  maxLength={30}
                  value={year}
                  onChange={(e) => date(e.target.value)}
                />
              </label>
            </div>
          )}
          {i?.kind === "reference" && (
            <>
              <label>
                Citation title
                <input
                  placeholder="Use the item title"
                  value={citationTitle}
                  maxLength={400}
                  onChange={(e) => titleForCite(e.target.value)}
                />
              </label>
              <label>
                Source URL
                <input
                  type="url"
                  disabled={!!i.doi}
                  value={url}
                  maxLength={2048}
                  onChange={(e) => setUrl(e.target.value)}
                />
              </label>
              <label>
                Local comment
                <textarea
                  value={comment}
                  maxLength={10000}
                  rows={3}
                  onChange={(e) => commentOn(e.target.value)}
                />
                <small>
                  Saved in this project. Excluded from CSL-JSON and provider
                  requests.
                </small>
              </label>
              <label>
                Usage rights
                <input
                  value={rights}
                  maxLength={500}
                  onChange={(e) => license(e.target.value)}
                />
              </label>
              <small>
                Metadata edits appear in this source’s history. Existing
                references use the updated details.
              </small>
            </>
          )}
          {isNote && !locked && <NoteEditor body={body} write={write} />}
          {i?.kind !== "question" && !locked && !isNote && (
            <label>
              {isRef
                ? "Source excerpt (optional)"
                : "Description or interpretation"}
              <textarea
                rows={3}
                value={body}
                maxLength={2_500_000}
                onChange={(e) => write(e.target.value)}
                placeholder={
                  isRef
                    ? "Paste permitted text. Saved excerpts stay fixed."
                    : "Write here…"
                }
              />
            </label>
          )}
          {locked && (
            <small>
              The original excerpt stays fixed so highlights remain accurate.
            </small>
          )}
          <label>
            Collection
            <select value={collection} onChange={(e) => move(e.target.value)}>
              <option value="">Unfiled</option>
              {p.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Tags
            <input
              value={tags}
              maxLength={500}
              placeholder="Separate with commas"
              onChange={(e) => tag(e.target.value)}
            />
          </label>
        </>
      )}
      {isNote && draft && i && (
        <details>
          <summary>Saved note</summary>
          <p>{i.title}</p>
          <p>{i.body}</p>
        </details>
      )}
      {draftState && <small role="status">{draftState}</small>}
      {dup && <p role="alert">{dup}</p>}
      <Footer
        close={close}
        disabled={
          (ocr && !file?.pages?.some((v) => v.trim())) ||
          !!(isNote && draft) ||
          !!busy ||
          !title.trim() ||
          (isFile && !file)
        }
        label={
          dup
            ? "Keep both"
            : i
              ? "Save changes"
              : isNote
                ? "Save note"
                : "Add to project"
        }
      />
    </form>
  );
}
export function RestoreForm({
  destination,
  commit,
  close,
}: {
  destination?: { name: string; owner: string };
  commit: (p: Project) => void;
  close: End;
}) {
  const [error, fail] = useState(""),
    [p, set] = useState<Project>();
  const [busy, progress] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (p) commit(p);
      }}
    >
      <label className="drop">
        <RotateCcw />
        Open a NOESIS project backup
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            controller.current?.abort();
            progress("");
            set(undefined);
            fail("");
            if (!file) return;
            const request = new AbortController();
            controller.current = request;
            progress("Checking backup…");
            try {
              const project = await readBackup(file, request.signal, progress);
              if (!request.signal.aborted) set(project);
            } catch {
              if (!request.signal.aborted)
                fail(
                  "Cannot verify this backup. Check the JSON file, geographic records, notebook inputs, dataset revisions, PDF contents and 128 MiB limit.",
                );
            } finally {
              if (!request.signal.aborted) progress("");
            }
          }}
        />
      </label>
      {busy && <p role="status">{busy}</p>}
      {p && (
        <p>
          A separate project will be created with {p.items.length} items and{" "}
          {p.links.length} connections.
        </p>
      )}
      {p && destination && (
        <div className="copySheet">
          <strong>{p.title}</strong>
          <p>
            All members of <strong>{destination.name}</strong> (owned by{" "}
            {destination.owner}) can read and export this copy. It includes the
            brief, notes, metadata history,{" "}
            {p.items.filter((i) => i.site).length} map records,{" "}
            {p.items.filter((i) => i.book).length} notebooks including code and
            logs, {p.items.filter((i) => i.sheet).length} dataset revisions with
            raw files, {p.items.filter((i) => i.pdf).length} PDFs and{" "}
            {p.items.filter((i) => i.image).length} images.
          </p>
          <details>
            <summary>Review included material</summary>
            <ul>
              {p.items.map((i) => (
                <li key={i.id}>
                  {i.title}
                  {i.file ? " · " + i.file : ""}
                </li>
              ))}
            </ul>
          </details>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <Footer label="Restore as new project" disabled={!p} close={close} />
    </form>
  );
}
export function EditionForm({
  i,
  p,
  add,
  close,
}: {
  i: Item;
  p: Project;
  add: (entry: Item, base: Project) => void;
  close: End;
}) {
  const [busy, progress] = useState(""),
    [error, fail] = useState(""),
    [file, set] = useState<Item>();
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => () => ctrl.current?.abort(), []);
  const family = i.family || i.id;
  const edition =
    1 +
    Math.max(
      ...p.items
        .filter((s) => (s.family || s.id) === family)
        .map((s) => s.edition || 1),
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!file) return;
        const next = {
          ...file,
          family,
          edition,
          group: i.group,
          author: i.author,
          title: file.title.slice(0, 380) + " · Ed. " + edition,
        };
        add(next, {
          ...p,
          links: [
            ...p.links,
            connect(next.id, i.id, "Derived from", "Revised PDF"),
          ],
        });
      }}
    >
      <p>
        Attach edition {edition} of <strong>{i.title}</strong>. Earlier
        citations will still open the edition they quote.
      </p>
      <label className="drop">
        Choose a revised PDF you can use
        <input
          type="file"
          accept=".pdf"
          onChange={async (e) => {
            ctrl.current?.abort();
            const f = e.target.files?.[0],
              request = new AbortController();
            ctrl.current = request;
            set(undefined);
            fail("");
            progress("");
            if (!f) return;
            progress("Checking edition…");
            try {
              if (!/\.pdf$/i.test(f.name)) throw Error("Choose a PDF.");
              if (pdfBytes(p) + f.size > pdfLimit)
                throw Error("Project PDF limit is 60 MiB.");
              const x = await parseFile(f, request.signal, progress);
              request.signal.throwIfAborted();
              if (duplicate(x, p.items))
                throw Error(
                  "This PDF is already in the project. Choose a revised file.",
                );
              set(x);
            } catch (e) {
              if (!request.signal.aborted)
                fail(e instanceof Error ? e.message : "Cannot load file.");
            } finally {
              if (!request.signal.aborted) progress("");
            }
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      {busy && <p role="status">{busy}</p>}
      {file && (
        <p>
          {file.file} · {file.pages!.length} pages
        </p>
      )}
      <Footer close={close} disabled={!file} label="Add edition" />
    </form>
  );
}
