import { useEffect, useState } from "react";
import { readBackup } from "./backups";
import type { Project } from "./domain";
import { BookOpen } from "lucide-react";
export function Example({ open }: { open: (p: Project) => void }) {
  const [project, ready] = useState<Project>(),
    [error, fail] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    async function prepare() {
      const { default: data } = await import("./field-study.json");
      const file = new File([JSON.stringify(data)], "study.noesis.json");
      const p = await readBackup(file, ctrl.signal, () => {});
      if (!ctrl.signal.aborted)
        ready({ ...p, title: "Shade along the west curb" });
    }
    prepare().catch(() => {
      if (!ctrl.signal.aborted) fail(true);
    });
    return () => ctrl.abort();
  }, []);
  return (
    <>
      <p>
        Two editions of the same field notes disagree about where the shade
        ends. Check citation <strong>[1]</strong> in the original, then{" "}
        <strong>[3]</strong> in the revision.
      </p>
      <p>
        This creates a separate local project with two fictional PDFs. Your
        other projects stay in place.
      </p>
      {error ? (
        <p role="alert">
          The example could not be verified. Close and reopen it from Settings.
        </p>
      ) : (
        <button
          className="primary"
          disabled={!project}
          onClick={() => project && open(project)}
        >
          <BookOpen />
          {project ? "Open PDF example" : "Checking PDFs…"}
        </button>
      )}
    </>
  );
}
