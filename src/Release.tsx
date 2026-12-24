import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  FileCheck2,
  RefreshCw,
} from "lucide-react";
import { api, message } from "./remote";
import { Button } from "./interaction";
import "./release.css";

type Candidate = {
  index: number;
  text: string;
  reason: string;
  refs: { kind: string; label: string; quote?: string }[];
};
type Audit = {
  version: number;
  choices: Candidate[];
  remaining: number;
  excluded: number;
  slug?: string;
};
type Proof = { html: string; fingerprint: string };
type Props = { path: string; binding: string; changed: () => void };
export function Release({ path, binding, changed }: Props) {
  const [audit, receive] = useState<Audit>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [note, tell] = useState("");
  const [include, choose] = useState<number[]>([]),
    [title, name] = useState(""),
    [proof, preview] = useState<Proof>(),
    [confirmed, setConfirmed] = useState(false),
    [update, refresh] = useState(0);
  function invalidate() {
    preview(undefined);
    setConfirmed(false);
  }
  useEffect(() => {
    let active = true;
    fail("");
    receive(undefined);
    choose([]);
    invalidate();
    api<Audit>(path, binding)
      .then((data) => {
        if (active) receive(data);
      })
      .catch((e) => {
        if (active) fail(message(e));
      });
    return () => {
      active = false;
    };
  }, [path, binding, update]);
  async function act(action: "preview" | "release" | "withdraw") {
    if (!audit || busy) return;
    wait(true);
    fail("");
    tell("");
    try {
      const body = { action, title, include, version: audit.version };
      if (action === "preview") {
        const next = await api<Proof>(path, binding, body);
        preview(next);
        setConfirmed(false);
      } else {
        await api(
          path,
          binding,
          action === "release"
            ? { ...body, confirmed, fingerprint: proof?.fingerprint }
            : { action, slug: audit.slug },
        );
        tell(
          action === "release"
            ? "Reader page available on this machine."
            : "Page withdrawn. Saved copies may still exist.",
        );
        name("");
        refresh((n) => n + 1);
        changed();
      }
    } catch (e) {
      fail(message(e));
      invalidate();
    } finally {
      wait(false);
    }
  }
  return (
    <section className="release" aria-label="Reader page">
      <div className="releaseTitle">
        <h2>
          <FileCheck2 />
          Reader page
        </h2>
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() => {
            tell("");
            refresh((n) => n + 1);
          }}
        >
          <RefreshCw />
          Reload review
        </Button>
      </div>
      {note && <p role="status">{note}</p>}
      {error && <p role="alert">{error}</p>}
      {!audit && !error && <p role="status">Checking the saved brief…</p>}
      {audit?.slug ? (
        <>
          <p>
            Anyone using this local service can open the snapshot without
            signing in. Later edits stay private. To replace this page, withdraw
            it and review a new version.
          </p>
          <div className="releaseActions">
            <a
              className="secondary"
              href={"/preview/report/" + audit.slug}

              rel="noreferrer"
            >
              Open reader page <ArrowUpRight />
            </a>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => act("withdraw")}
            >
              Withdraw page
            </Button>
          </div>
        </>
      ) : (
        audit && (
          <>
            <p>
              Choose the paragraphs to include. The reader sees only the
              reviewed text and its cleared sources. Files, images, charts, raw
              tables and notebooks stay private.
            </p>
            <small>
              {audit.excluded} excluded items ·{" "}
              {audit.choices.filter((x) => !!x.reason).length} blocked
              paragraphs
              {audit.remaining > 0
                ? " · " + audit.remaining + " beyond the 200-paragraph limit"
                : ""}
            </small>
            {!audit.choices.length ? (
              <p>Write and save a brief in this project to start a review.</p>
            ) : (
              <>
                <label className="readerTitle">
                  Reader page title
                  <input
                    placeholder="Give the public version its own title"
                    value={title}
                    disabled={busy}
                    minLength={5}
                    maxLength={110}
                    onChange={(e) => {
                      name(e.target.value);
                      invalidate();
                    }}
                  />
                </label>
                <fieldset disabled={busy} className="reviewList">
                  <legend>Paragraphs · {include.length} of 25 selected</legend>
                  {audit.choices.map((c) => (
                    <div key={c.index} className="reviewLine">
                      <label>
                        <input
                          type="checkbox"
                          disabled={
                            !!c.reason ||
                            (!include.includes(c.index) && include.length >= 25)
                          }
                          checked={include.includes(c.index)}
                          onChange={(e) => {
                            choose(
                              e.target.checked
                                ? [...include, c.index]
                                : include.filter((n) => n !== c.index),
                            );
                            invalidate();
                          }}
                        />
                        <span>{c.text}</span>
                      </label>
                      {c.reason ? (
                        <small className="blocked">Excluded · {c.reason}</small>
                      ) : (
                        <>
                          {c.refs.length === 0 && (
                            <small>
                              Text only · Check authorship and permissions.
                            </small>
                          )}
                          {c.refs.map((r, i) => (
                            <details key={i}>
                              <summary>
                                Source {i + 1} ·{" "}
                                {r.kind === "Atlas"
                                  ? "Public data"
                                  : "Verify excerpt rights"}
                              </summary>
                              {r.quote && <blockquote>{r.quote}</blockquote>}
                              <p>{r.label}</p>
                            </details>
                          ))}
                        </>
                      )}
                    </div>
                  ))}
                </fieldset>
                {!proof ? (
                  <Button
                    disabled={
                      busy || !include.length || title.trim().length < 5
                    }
                    onClick={() => act("preview")}
                  >
                    {busy ? "Checking…" : "Preview as reader"}
                  </Button>
                ) : (
                  <div className="proof">
                    <h3>Reader preview</h3>
                    <iframe
                      sandbox=""
                      title="Anonymous reader preview"
                      srcDoc={proof.html}
                    />
                    <label>
                      <input
                        type="checkbox"
                        checked={confirmed}
                        disabled={busy}
                        onChange={(e) => setConfirmed(e.target.checked)}
                      />
                      I checked every paragraph, excerpt and source. I have
                      permission to share them and removed personal and private
                      information.
                    </label>
                    <p>
                      Anyone using this local service can read or download the
                      page and find it in the local sitemap. This sends nothing
                      to the internet.
                    </p>
                    <div className="releaseActions">
                      <Button
                        disabled={!confirmed || busy}
                        onClick={() => act("release")}
                      >
                        <CheckCircle2 />
                        Release locally
                      </Button>
                      <Button
                        variant="outline"
                        disabled={busy}
                        onClick={invalidate}
                      >
                        Back to selection
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )
      )}
    </section>
  );
}
