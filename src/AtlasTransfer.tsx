import { useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, Table2, ChevronDown } from "lucide-react";
import { Button } from "./interaction";
import { area, when, periodLabel, monthCount, type Site } from "./atlasModel";
import { atlasTable } from "./atlasTable";
import { type AtlasSlice } from "./tableModel";
import { item, uid } from "./domain";
import { execute } from "./tableJobs";
import type { GeoProps } from "./GeoActions";

export function AtlasTransfer({
  ctx,
  site,
  minimum,
  count,
}: {
  ctx: GeoProps;
  site: Site;
  minimum: number;
  count: number;
}) {
  const { p, lab, ready, verify, update, readOnly } = ctx;
  const { code, index, unit } = site;
  const pending = useRef<AbortController | null>(null);
  const [busy, wait] = useState(false),
    [error, fail] = useState("");
  useLayoutEffect(() => {
    wait(false);
    fail("");
    return () => {
      pending.current?.abort();
      pending.current = null;
    };
  }, [p, code, index, unit, minimum, readOnly]);
  async function send(mode: AtlasSlice["mode"]) {
    if (readOnly || !ready || pending.current) return;
    const job = new AbortController();
    pending.current = job;
    wait(true);
    fail("");
    try {
      const slice = {
        code,
        index,
        unit,
        mode,
        minimum: minimum as AtlasSlice["minimum"],
      };
      const sheet = atlasTable(slice, uid());
      const previous = p.items.find(
        (i) =>
          i.sheet?.rev === 1 &&
          i.sheet.atlas?.code === code &&
          i.sheet.atlas.index === index &&
          i.sheet.atlas.minimum === minimum &&
          i.sheet.raw === sheet.raw &&
          i.sheet.credit === sheet.credit,
      );
      if (!previous && p.items.length >= 10000)
        throw Error("Make room in the project before saving.");
      const title =
        (mode === "trend"
          ? area(code)!.name + " · " + periodLabel
          : when(index) +
            " · " +
            count +
            " " +
            (count === 1 ? "county" : "counties")) +
        " · °" +
        unit;
      const row = item("data", title, "Mean daily high · " + sheet.credit, {
        id: sheet.root,
        sheet,
      });
      if (!previous)
        await execute(
          {
            kind: "check",
            items: [...p.items, row]
              .filter((i) => i.sheet || i.figure)
              .map(({ id, sheet, figure }) => ({ id, sheet, figure })),
          },
          job.signal,
        );
      await verify().catch(() => {
        throw Error(
          "Unable to confirm edit access. Check your connection and retry.",
        );
      });
      job.signal.throwIfAborted();
      if (!previous) update({ ...p, items: [...p.items, row] });
      lab(previous?.id ?? row.id);
    } catch (e) {
      if (!job.signal.aborted) fail((e as Error).message);
    } finally {
      if (pending.current === job) {
        pending.current = null;
        wait(false);
      }
    }
  }
  return (
    <details className="atlasTransfer">
      <summary>
        <Table2 />
        Analyze in Data lab
        <ChevronDown />
      </summary>
      <p>
        Save the filtered month or all {monthCount} months for one county.
        Values use the displayed precision in °{unit}. Repeating a selection
        reopens the saved original.
      </p>
      <Button
        variant="outline"
        disabled={busy || !ready}
        onClick={() => send("month")}
      >
        {when(index)} · {count} {count === 1 ? "county" : "counties"}
        <ArrowRight />
      </Button>
      <Button
        variant="outline"
        disabled={busy || !ready}
        onClick={() => send("trend")}
      >
        {area(code)!.name} · {periodLabel}
        <ArrowRight />
      </Button>
      {busy && <p role="status">Checking the table and workspace…</p>}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
