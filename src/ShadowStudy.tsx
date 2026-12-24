import { useState, memo } from "react";
import {
  ArrowLeft,
  Box,
  ChevronDown,
  Compass,
  DraftingCompass,
  Grid2x2,
  RotateCcw,
  Sun,
} from "lucide-react";
import { Button, Segments } from "./interaction";
import { GeoActions, type GeoProps } from "./GeoActions";
import {
  when,
  formatTemp,
  resultsFor,
  siteTitle,
  type Site,
} from "./atlasModel";
import {
  initialScenario,
  assumptions,
  solarMethod,
  pct,
  solarReference,
  timeLabel,
  type Scenario,
} from "./shadowModel";
import { ShadowScene } from "./ShadowScene";
import "./shadow.css";

function Control({
  name,
  value,
  min,
  max,
  step,
  label,
  change,
}: {
  name: string;
  value: number;
  min: number;
  max: number;
  step: number;
  label: string;
  change: (v: number) => void;
}) {
  return (
    <label className="studyControl">
      <span>{name}</span>
      <strong>{label}</strong>
      <input
        type="range"
        aria-label={name}
        aria-valuetext={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => change(+e.target.value)}
        style={{
          backgroundSize:
            (100 * (value - min)) / (max - min) + "% 4px, 100% 4px",
        }}
      />
    </label>
  );
}

const StudyHeading = memo(function StudyHeading({
  view,
  setView,
  site,
  back,
}: {
  view: string;
  setView: (v: string) => void;
  site: Site;
  back: () => void;
}) {
  return (
    <>
      {" "}
      <div className="studyLink">
        <Button variant="ghost" aria-label="Back to Atlas" onClick={back}>
          <ArrowLeft />
          Atlas
        </Button>
        <span>{siteTitle(site)}</span>
        <small>
          NOAA mean daily high · {formatTemp(site.tenths, site.unit)}
        </small>
      </div>
      <div className="geoHeading">
        <div>
          <h2>Street shadow study</h2>
          <p>How much of a 24 m path would be in shade?</p>
        </div>
        <div className="geoTools">
          <Segments value={view} label="Projection">
            {["3D", "Plan"].map((v) => (
              <button
                key={v}
                data-value={v}
                className={view === v ? "chosen" : ""}
                aria-pressed={view === v}
                onClick={() => setView(v)}
              >
                {v === "3D" ? <Box /> : <Grid2x2 />}
                {v}
              </button>
            ))}
          </Segments>
        </div>
      </div>
    </>
  );
});
export function ShadowStudy({
  ctx,
  site,
  saved,
  back,
}: {
  ctx: GeoProps;
  site: Site;
  saved?: Scenario;
  back: () => void;
}) {
  const [s, change] = useState(saved ?? initialScenario);
  const [view, setView] = useState("3D");
  const [angle, rotate] = useState(32);
  const [base, compare] = useState(false);
  const r = resultsFor(site, s),
    visible = base ? r.base : r.proposal;
  const diff = r.proposal.area - r.base.area;
  const adjust = (input: Partial<Scenario>) => {
    change({ ...s, ...input });
    compare(false);
  };
  return (
    <div className="geoPage shadowPage">
      <div className="geoBody">
        <StudyHeading view={view} setView={setView} site={site} back={back} />
        <div className="atlasGrid">
          <section className="sceneBox" aria-label="Building and path">
            <div className="sceneTop">
              <div>
                <strong>
                  {base ? "Baseline" : "Proposal"} · {visible.height} m
                </strong>
                <small>
                  15 {when(site.index)} · {timeLabel(s.minutes)} solar
                </small>
              </div>
              <span title="Solar elevation">
                <Sun />
                <span className="sr">Solar elevation</span>
                {r.sun.elevation.toFixed(1)}°
              </span>
            </div>
            <div className="projection">
              <ShadowScene
                result={visible}
                proposal={s.height}
                base={base}
                gap={s.gap}
                angle={angle}
                plan={view === "Plan"}
              />
            </div>
            <div className="sceneKey">
              <span>Sunlit path</span>
              <span>Shaded path</span>
              <span>Cast shadow</span>
            </div>
            <div className="sceneBar">
              <div className="sceneCompare">
                <button aria-pressed={base} onClick={() => compare(true)}>
                  Baseline
                </button>
                <button aria-pressed={!base} onClick={() => compare(false)}>
                  Proposal
                </button>
              </div>
              {view === "3D" ? (
                <label className="orbit">
                  <Compass />
                  <input
                    aria-label="Camera angle"
                    type="range"
                    min="-65"
                    max="65"
                    value={angle}
                    onChange={(e) => rotate(+e.target.value)}
                    aria-valuetext={
                      Math.abs(angle) +
                      " degrees " +
                      (angle >= 0 ? "east" : "west") +
                      " of north"
                    }
                  />
                  <span>{angle}°</span>
                </label>
              ) : (
                <span>Top view · north ↓</span>
              )}
            </div>
          </section>
          <section
            className="countyPanel studyPanel"
            aria-label="Assumed geometry"
          >
            <div className="panelHead">
              <h3>Path in shade</h3>
              <Button
                variant="icon"
                aria-label="Reset study"
                title="Reset study"
                onClick={() => {
                  change(saved ?? initialScenario);
                  compare(false);
                  rotate(32);
                  setView("3D");
                }}
              >
                <RotateCcw />
              </Button>
            </div>
            <div className="shadeReadout" aria-live="polite">
              <strong>{pct(visible.area)}</strong>
              <span>{visible.area.toFixed(1)} of 72 m²</span>
              <div className="extent">
                <div style={{ width: pct(visible.area) }} />
              </div>
              <small>
                {base
                  ? "Baseline · 12 m building"
                  : Math.abs(diff) < 0.05
                    ? "Same area as the 12 m baseline"
                    : Math.abs(diff).toFixed(1) +
                      " m² " +
                      (diff > 0 ? "more" : "less") +
                      " than the 12 m baseline"}
              </small>
            </div>
            <div className="controlSet">
              <Control
                name="Proposed height"
                min={4}
                max={36}
                step={1}
                value={s.height}
                label={s.height + " m"}
                change={(height) => adjust({ height })}
              />
              <Control
                name="Path setback"
                min={1}
                max={12}
                step={0.5}
                value={s.gap}
                label={s.gap + " m"}
                change={(gap) => adjust({ gap })}
              />
              <Control
                name="Solar time"
                min={540}
                max={900}
                step={15}
                value={s.minutes}
                label={timeLabel(s.minutes)}
                change={(minutes) => adjust({ minutes })}
              />
            </div>
            <small className="studyNote">
              Assumed geometry · Both heights are compared. Shading alone cannot
              predict street temperature or walking behavior.
            </small>
            <GeoActions ctx={ctx} site={site} study={s} />
          </section>
        </div>
        <section className="studyReport" aria-label="Height sensitivity">
          <h3>Height comparison</h3>
          <p>
            Only height varies. North reach is measured from the wall. Sunlight
            can pass around either end.
          </p>
          <table className="countyTable studyTable">
            <caption className="sr">
              Simulated shade with {s.gap} m setback at {timeLabel(s.minutes)}{" "}
              solar time
            </caption>
            <thead>
              <tr>
                <th>Design</th>
                <th>Height</th>
                <th>North reach</th>
                <th>Shaded area</th>
                <th>Path shade</th>
              </tr>
            </thead>
            <tbody>
              {[r.base, r.proposal, r.lower, r.upper].map((v, i) => (
                <tr key={i} data-picked={visible === v}>
                  <th scope="row">
                    {["Baseline", "Proposal", "−1 m", "+1 m"][i]}
                  </th>
                  <td>{v.height} m</td>
                  <td>{v.reach.toFixed(2)} m</td>
                  <td>{v.area.toFixed(1)} m²</td>
                  <td>{pct(v.area)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <details className="geoMethod" open={!!saved}>
          <summary>
            <DraftingCompass />
            Assumptions and method
            <ChevronDown />
          </summary>
          <p>
            {assumptions} The setback runs from the north wall to the near side
            of the path. The last two rows test a one metre change to the
            proposed height.
          </p>
          <p>
            {solarMethod} The date is {r.date}, at {r.latitude}° N,
            approximately the county’s main polygon centroid. Solar noon is when
            the sun crosses the local meridian. Clock time can differ.{" "}
            <a href={solarReference} target="_blank" rel="noreferrer">
              NOAA solar equations
            </a>
          </p>
          <p>
            Atlas provides latitude, month and historical climate context. The
            building and path are illustrative. The model ignores clouds,
            reflected light, refraction, surface materials and terrain. A
            temperature estimate needs measured microclimate data. Walking
            effects require pedestrian counts and comparison sites.
          </p>
        </details>
        <small className="sourceLine">
          Model {s.model} · {r.latitude}° N · Approximate county latitude · US
          Census Bureau via GodsEyeView
        </small>
      </div>
    </div>
  );
}
