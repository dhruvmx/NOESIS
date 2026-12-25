import { useLayoutEffect, useRef, useState } from "react";
import { Bold, Italic, Code } from "lucide-react";
import { Button } from "./interaction";
import { Prose } from "./ui";

const formats = [
  ["Bold", "**", Bold, "b"],
  ["Italic", "_", Italic, "i"],
  ["Inline code", "`", Code, ""],
] as const;

export function NoteEditor({
  body,
  write,
}: {
  body: string;
  write: (value: string) => void;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [preview, setPreview] = useState(false);
  const [message, notify] = useState("");
  const selection = useRef<[number, number] | null>(null);
  useLayoutEffect(() => {
    if (selection.current) {
      field.current?.setSelectionRange(...selection.current);
      selection.current = null;
    }
  }, [body]);
  function toggle(mark: string) {
    const el = field.current!;
    const { selectionStart: a, selectionEnd: b } = el;
    const before = body.slice(0, a),
      after = body.slice(b);
    const remove = before.endsWith(mark) && after.startsWith(mark);
    const selected = body.slice(a, b);
    const prefix = remove ? before.slice(0, -mark.length) : before + mark;
    const next =
      prefix + selected + (remove ? after.slice(mark.length) : mark + after);
    el.focus();
    if (next.length > el.maxLength) {
      notify("Shorten the note before formatting.");
      return;
    }
    notify("");
    selection.current = [prefix.length, prefix.length + selected.length];
    write(next);
  }
  return (
    <div className="noteEditor">
      <div role="group" aria-label="Note formatting">
        {formats.map(([name, mark, Icon, key]) => (
          <Button
            key={name}
            variant="ghost"
            size="compact"
            aria-label={name}
            aria-keyshortcuts={
              key ? "Control+" + key + " Meta+" + key : undefined
            }
            onClick={() => toggle(mark)}
          >
            <Icon />
            {name}
          </Button>
        ))}
      </div>
      <label>
        Note (Markdown)
        <textarea
          rows={6}
          ref={field}
          value={body}
          maxLength={2_500_000}
          placeholder="Write here…"
          onChange={(e) => {
            notify("");
            write(e.target.value);
          }}
          onKeyDown={(e) => {
            if (
              !(e.metaKey || e.ctrlKey) ||
              e.altKey ||
              e.shiftKey ||
              e.nativeEvent.isComposing
            )
              return;
            const format = formats.find((f) => f[3] === e.key.toLowerCase());
            if (format) {
              e.preventDefault();
              toggle(format[1]);
            }
          }}
        />
      </label>
      {message && <small role="alert">{message}</small>}
      <details onToggle={(e) => setPreview(e.currentTarget.open)}>
        <summary>Preview note</summary>
        {preview && (
          <Prose text={body || "Start writing to preview your note."} />
        )}
      </details>
    </div>
  );
}
