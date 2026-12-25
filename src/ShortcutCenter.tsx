import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "./interaction";
import {
  shortcutActions,
  type Bindings,
  type ShortcutId,
} from "./shortcutModel";

export function ShortcutCenter({
  bindings,
  assign,
  run,
  readOnly,
  reset,
}: {
  bindings: Bindings;
  assign: (id: ShortcutId, key: string) => void;
  run: (id: ShortcutId) => void;
  readOnly: boolean;
  reset: () => void;
}) {
  const [query, search] = useState("");
  const actions = shortcutActions.filter(
    (action) =>
      (!("edit" in action) || !readOnly) &&
      (action.label + " " + action.group)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <div className="shortcutCenter">
      <p>
        Run a command or choose a personal keyboard shortcut. Your choices stay
        in this browser on this device.
      </p>
      <label>
        Find a command
        <input
          data-first
          type="search"
          value={query}
          onChange={(e) => search(e.target.value)}
          placeholder="Search commands…"
        />
      </label>
      <p className="shortcutHelp">
        Custom shortcuts use Alt + Shift and a letter key (Option + Shift on
        Mac). They work outside text fields when no task page is open. Some
        browser or system shortcuts may take priority.
      </p>
      {Object.keys(bindings).length > 0 && (
        <Button variant="ghost" size="compact" onClick={reset}>
          Clear custom shortcuts
        </Button>
      )}
      <div className="shortcutList">
        {actions.map((action) => (
          <div className="shortcutRow" key={action.id}>
            <div>
              <strong>{action.label}</strong>
              <small>{action.group}</small>
            </div>
            <label>
              <span className="srOnly">Shortcut for {action.label}</span>
              <select
                aria-label={"Shortcut for " + action.label}
                value={bindings[action.id] || ""}
                onChange={(e) => assign(action.id, e.target.value)}
              >
                <option value="">Unassigned</option>
                {"abcdefghijklmnopqrstuvwxyz".split("").map((k) => (
                  <option
                    key={k}
                    value={k}
                    disabled={Object.entries(bindings).some(
                      ([id, v]) => id !== action.id && v === k,
                    )}
                  >
                    Alt + Shift + {k.toUpperCase()}
                  </option>
                ))}
              </select>
            </label>
            <Button
              variant="outline"
              size="compact"
              onClick={() => run(action.id)}
              aria-label={"Run " + action.label}
            >
              Run <ArrowRight />
            </Button>
          </div>
        ))}
      </div>
      {!actions.length && (
        <p role="status">No commands match. Try another search.</p>
      )}
      <details>
        <summary>Built-in keyboard controls</summary>
        <ul>
          <li>
            Ctrl or ⌘ + K searches the workspace. N creates a note outside text
            fields.
          </li>
          <li>
            On the canvas, V selects, H pans and 0 fits the view. Scroll to
            zoom.
          </li>
          <li>
            Arrow keys move a focused canvas item. Alt + arrows resize it.
          </li>
          <li>
            Ctrl or ⌘ + Z undoes. Add Shift to redo. Escape goes back or closes
            a task.
          </li>
        </ul>
      </details>
    </div>
  );
}
