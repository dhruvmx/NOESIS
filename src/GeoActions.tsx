import type { Scenario } from "./shadowModel";
import { useLayoutEffect, useRef, useState } from "react";
import { BookOpen, LayoutDashboard } from "lucide-react";
import { Button } from "./interaction";
import { item, newBox, type Project } from "./domain";
import type { Shared } from "./ui";
import { siteTitle, siteClaim, type Site } from "./atlasModel";
export type GeoProps = Shared & {
  ready: boolean;
  initial: string;
  lab: (id: string) => void;
  verify: () => Promise<void>;
  reveal: (box?: string) => void;
};

export function savePlace(
  p: Project,
  site: Site,
  brief: boolean,
  study?: Scenario,
) {
  const existing = p.items.find(
    (i) =>
      i.site &&
      i.site.code === site.code &&
      i.site.index === site.index &&
      i.site.unit === site.unit &&
      JSON.stringify(i.study) === JSON.stringify(study),
  );
  const record =
    existing ??
    item("data", siteTitle(site, study), siteClaim(site, study), {
      site,
      study,
    });
  const items = existing ? p.items : [...p.items, record];
  if (items.length > 10000)
    throw Error("Make room in the project before saving.");
  if (brief) {
    const token = "[[cite:" + record.id + "]]";
    const text = p.brief.includes(token)
      ? p.brief
      : p.brief + "\n\n" + record.body + " " + token;
    if (text.length > 2500000)
      throw Error("Shorten the brief before adding another citation.");
    return { next: { ...p, items, brief: text }, box: undefined };
  }
  const placed = p.boxes.find((b) => b.item === record.id);
  if (placed) return { next: p, box: placed.id };
  if (p.boxes.length >= 10000)
    throw Error("Remove a placement before adding another.");
  const box = newBox(record, p.boxes);
  return { next: { ...p, items, boxes: [...p.boxes, box] }, box: box.id };
}
export function GeoActions({
  ctx,
  site,
  study,
}: {
  ctx: GeoProps;
  site: Site;
  study?: Scenario;
}) {
  const { p, ready, readOnly, reveal, update, verify } = ctx;
  const [busy, wait] = useState(false),
    [error, fail] = useState("");
  const token = useRef(0);
  const key = JSON.stringify([site, study]);
  useLayoutEffect(() => {
    wait(false);
    fail("");
    return () => {
      token.current++;
    };
  }, [p, key]);
  if (readOnly)
    return <small>View only. Editors can save and cite results.</small>;
  async function save(brief: boolean) {
    if (!ready || busy || readOnly) return;
    const id = ++token.current;
    wait(true);
    fail("");
    try {
      await verify().catch(() => {
        throw Error(
          "Unable to confirm edit access. Check the workspace and retry.",
        );
      });
      if (id !== token.current) return;
      const { next, box } = savePlace(p, site, brief, study);
      if (next !== p) update(next);
      reveal(box);
    } catch (e) {
      if (id === token.current) fail((e as Error).message);
    } finally {
      if (id === token.current) wait(false);
    }
  }
  return (
    <div className="geoButtons">
      <Button
        variant="outline"
        disabled={!ready || busy}
        onClick={() => save(false)}
      >
        <LayoutDashboard />
        Save to canvas
      </Button>
      <Button disabled={!ready || busy} onClick={() => save(true)}>
        <BookOpen />
        Cite in brief
      </Button>
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
