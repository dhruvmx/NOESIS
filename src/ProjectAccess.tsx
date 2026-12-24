import { Release } from "./Release";
import { BookOpen } from "lucide-react";
import { useEffect, useState } from "react";
import { History, RefreshCw, UserPlus } from "lucide-react";
import {
  api,
  message,
  type Account,
  type Overview,
  type Summary,
} from "./remote";
import { Button } from "./interaction";
import "./access.css";

type Activity = {
  version: number;
  guests: Overview["members"];
  history: { actor: string; time: number; summary: string }[];
};
export function ProjectAccess({
  account,
  info,
  project,
  refresh,
}: {
  account: Account;
  info: Overview;
  project: Summary;
  refresh: () => Promise<void>;
}) {
  const [publishing, show] = useState(false);
  const owner = info.role === "owner";
  const [data, set] = useState<Activity>(),
    [username, type] = useState(""),
    [role, select] = useState("viewer"),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [note, tell] = useState(""),
    [reload, again] = useState(0);
  const url = (route: string) =>
    "spaces/" + info.id + "/" + route + "/" + project.id;
  useEffect(() => {
    let live = true;
    fail("");
    set(undefined);
    api<Activity>(url("activity"), account.binding)
      .then((result) => {
        if (live) set(result);
      })
      .catch((e) => {
        if (live) fail(message(e));
      });
    return () => {
      live = false;
    };
  }, [info.id, project.id, account.binding, reload, info.version]);
  async function apply(name: string, role: string, change = false) {
    if (!data || busy) return;
    wait(true);
    fail("");
    tell("");
    try {
      await api(url("grants"), account.binding, {
        name,
        role,
        change,
        version: data.version,
      });
      tell(
        role === "remove"
          ? "Access revoked for " + name + "."
          : "Access updated for " + name + ".",
      );
      type("");
      select("viewer");
      again((n) => n + 1);
      await refresh();
    } catch (e) {
      fail(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <section
      className="projectAccess"
      aria-label={"Access and history for " + project.title}
    >
      {owner && (
        <div>
          <h2>
            <UserPlus /> Share this project
          </h2>
          <p>
            Use an account on this machine. Guests can read and export this
            project, including files and comments. Editors can change the brief,
            library and canvas.
          </p>
          {info.members.length > 0 && (
            <p>
              Already shared through the workspace with{" "}
              {info.members.map((m) => m.name + " (" + m.role + ")").join(", ")}
              .
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void apply(username.trim(), role);
            }}
          >
            <label>
              Local username
              <input
                required
                autoComplete="off"
                maxLength={32}
                placeholder="Username"
                value={username}
                onChange={(e) => type(e.target.value)}
              />
            </label>
            <label>
              Project role
              <select value={role} onChange={(e) => select(e.target.value)}>
                <option value="viewer">Viewer</option>
                <option value="editor">Editor</option>
              </select>
            </label>
            <Button disabled={busy || !data || !username.trim()} type="submit">
              Share project
            </Button>
          </form>
          {data?.guests.map((m) => (
            <div className="guestLine" key={m.name}>
              <strong>{m.name}</strong>
              <select
                disabled={busy}
                aria-label={"Project role for " + m.name}
                value={m.role}
                onChange={(e) => void apply(m.name, e.target.value, true)}
              >
                <option value="viewer">Viewer</option>
                <option value="editor">Editor</option>
              </select>
              <Button
                variant="ghost"
                disabled={busy}
                aria-label={"Revoke project access for " + m.name}
                onClick={() => void apply(m.name, "remove", true)}
              >
                Revoke
              </Button>
            </div>
          ))}
          {data && !data.guests.length && <p>No individual guests.</p>}
          {note && <p role="status">{note}</p>}
        </div>
      )}
      <div>
        <h2>
          <History />
          Project history{" "}
          <Button
            variant="icon"
            disabled={busy}
            aria-label="Refresh project history"
            onClick={() => {
              tell("");
              again((n) => n + 1);
            }}
          >
            <RefreshCw />
          </Button>
        </h2>
        {error && <p role="alert">{error}</p>}
        {!data && !error && <p role="status">Reading history…</p>}
        {data?.history.length === 0 && (
          <p>New saves and changes to project access will appear here.</p>
        )}
        {!!data?.history.length && (
          <ol aria-label="Recent changes" tabIndex={0}>
            {data.history.map((entry, i) => (
              <li key={i}>
                <div>
                  <strong>{entry.actor}</strong>
                  <time dateTime={new Date(entry.time).toISOString()}>
                    {new Date(entry.time).toLocaleString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </time>
                </div>
                {entry.summary}
              </li>
            ))}
          </ol>
        )}
      </div>
      {owner && (
        <Button
          className="releaseToggle"
          variant="outline"
          aria-expanded={publishing}
          onClick={() => show((v) => !v)}
        >
          <BookOpen />
          {publishing ? "Close reader review" : "Reader page"}
        </Button>
      )}
      {owner && publishing && (
        <Release
          path={url("release")}
          binding={account.binding}
          changed={() => again((n) => n + 1)}
        />
      )}
    </section>
  );
}
