import { Terrain } from "./Terrain";
import { AtlasTransfer } from "./AtlasTransfer";
import { useEffect, useState } from "react";
import {
  Box,
  ChevronDown,
  Compass,
  Database,
  MapPin,
  Maximize2,
  ZoomIn,
} from "lucide-react";
import {
  area,
  atlasSource as src,
  firstYear,
  years,
  monthCount,
  initialCounty,
  initialMonth,
  releaseDate,
  band,
  counties,
  formatTemp,
  historic,
  joinLayer,
  months,
  observation,
  retryDelay,
  shapeDigest,
  stops,
  toUnit,
  when,
  type Shapes,
  type Site,
} from "./atlasModel";
import { GeoActions, type GeoProps } from "./GeoActions";
import { ShadowStudy } from "./ShadowStudy";
import { Segments, Button } from "./interaction";
import "./geo.css";

let blockedUntil = 0;
function useBoundaries() {
  const [shapes, set] = useState<Shapes>(),
    [error, fail] = useState(""),
    [attempt, retry] = useState(0);
  const [delay, tick] = useState(0);
  useEffect(() => {
    const a = new AbortController();
    async function read() {
      fail("");
      try {
        if (Date.now() >= blockedUntil) {
          const response = await fetch("/bay.json", {
            cache: "no-store",
            credentials: "omit",
            redirect: "error",
            signal: AbortSignal.any([a.signal, AbortSignal.timeout(6000)]),
          });
          if (response.status === 429)
            blockedUntil =
              Date.now() +
              1000 * retryDelay(response.headers.get("Retry-After"));
          else {
            if (!response.ok) throw Error();
            const data = await response.arrayBuffer();
            const bytes = new Uint8Array(
              await crypto.subtle.digest("SHA-256", data),
            );
            if (
              Array.from(bytes, (x) => x.toString(16).padStart(2, "0")).join(
                "",
              ) !== shapeDigest
            )
              throw Error();
            const layer = JSON.parse(new TextDecoder().decode(data));
            if (layer.version !== src.map) throw Error();
            if (!a.signal.aborted) set(layer.shapes);
            return;
          }
        }
        if (!a.signal.aborted) {
          tick(Math.max(1, Math.ceil((blockedUntil - Date.now()) / 1000)));
          fail("Map request limited.");
        }
      } catch {
        if (!a.signal.aborted)
          fail("County boundaries unavailable or changed.");
      }
    }
    void read();
    return () => a.abort();
  }, [attempt]);
  useEffect(() => {
    if (!delay) return;
    const t = setTimeout(
      () => tick(Math.max(0, Math.ceil((blockedUntil - Date.now()) / 1000))),
      1000,
    );
    return () => clearTimeout(t);
  }, [delay]);
  return { shapes, error, delay, again: () => retry(attempt + 1) };
}

const palette = [
  "#c3e0ed",
  "#83cfc9",
  "#b3dca1",
  "#f3cf80",
  "#f4985f",
  "#d9604f",
];
const paint = (value: number) => palette[band(value)];

function CountyMap({
  site,
  select,
  shown,
}: {
  site: Site;
  select: (s: string) => void;
  shown: string[];
}) {
  const { shapes, error, delay, again } = useBoundaries();
  const [zoom, magnify] = useState(false);
  const active = area(site.code)!;
  if (!shapes)
    return (
      <div className="mapMissing" role="status">
        <Compass />
        {error ? (
          <>
            <strong>{error}</strong>Use the county table to continue.
            <button className="secondary" disabled={!!delay} onClick={again}>
              {delay ? "Retry in " + delay + " s" : "Retry map"}
            </button>
          </>
        ) : (
          "Loading local boundaries…"
        )}
      </div>
    );
  const { unmatched, missing } = joinLayer(
    shapes,
    counties,
    site.index,
    "tenths °F",
  );
  return (
    <>
      <div className="geoMap">
        <svg
          className="countyMap"
          viewBox="-65 0 818 826"
          role="group"
          aria-label={"Bay Area counties, " + when(site.index)}
        >
          <defs>
            <pattern
              id="bayGrid"
              width="145"
              height="184"
              x="95"
              y="0"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M145 0H0V184"
                fill="none"
                stroke="currentColor"
                opacity=".14"
                strokeDasharray="3 5"
              />
            </pattern>
          </defs>
          <g
            className="bayZoom"
            style={{
              transform: zoom
                ? "translate(" +
                  (344 - active.x * 1.7) +
                  "px," +
                  (413 - active.y * 1.7) +
                  "px) scale(1.7)"
                : "none",
            }}
          >
            {shapes.map(
              ([id, path]) =>
                !area(id) && (
                  <path
                    className="nearby"
                    d={path}
                    key={id}
                    fillRule="evenodd"
                  />
                ),
            )}
            <rect
              x="-500"
              y="-600"
              width="2000"
              height="2000"
              fill="url(#bayGrid)"
              pointerEvents="none"
            />
            <text
              className="ocean"
              x="60"
              y="586"
              transform="rotate(30 60 586)"
            >
              Pacific Ocean
            </text>
            {shapes.map(([id, path]) => {
              const c = area(id),
                v = c?.tenths[site.index];
              if (!c) return null;
              const enabled = shown.includes(id) && v != null;
              return (
                <path
                  key={id}
                  d={path}
                  fillRule="evenodd"
                  data-code={id}
                  fill={enabled ? paint(v) : "var(--geo-muted)"}
                  className="geoRegion"
                  role="button"
                  aria-label={
                    c.name +
                    " · " +
                    (v != null ? formatTemp(v, site.unit) : "No data")
                  }
                  aria-pressed={enabled && id === site.code}
                  tabIndex={enabled ? 0 : -1}
                  aria-disabled={!enabled}
                  onFocus={() => {
                    if (zoom && id !== site.code) magnify(false);
                  }}
                  onKeyDown={(e) => {
                    if (enabled && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      select(id);
                    }
                  }}
                  onClick={() => {
                    if (enabled) select(id);
                  }}
                />
              );
            })}
            {shown.includes(site.code) && (
              <path
                className="selectedOutline"
                d={shapes.find((s) => s[0] === site.code)?.[1]}
                fill="none"
                fillRule="evenodd"
              />
            )}
            {counties.map((c) => {
              const v = c.tenths[site.index];
              if (!shown.includes(c.code) || v == null) return null;
              const sf = c.code === "06075",
                sm = c.code === "06081",
                x = sf ? 162 : sm ? 202 : c.x,
                y = sf ? 455 : sm ? 557 : c.y;
              return (
                <g key={c.code} className="geoLabel" aria-hidden>
                  {(sf || sm) && (
                    <>
                      <path
                        d={
                          "M" +
                          (x + 24) +
                          " " +
                          (y + 17) +
                          "H" +
                          (c.x - 40) +
                          "L" +
                          c.x +
                          " " +
                          c.y
                        }
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={1.8}
                      />
                      <circle cx={c.x} cy={c.y} r={4} />
                    </>
                  )}
                  <g
                    transform={
                      "translate(" +
                      x +
                      " " +
                      y +
                      ") scale(" +
                      (zoom ? 0.76 : 1) +
                      ")"
                    }
                  >
                    <text y="-6">{c.name}</text>
                    <text className="mapValue" y="17">
                      {toUnit(v, site.unit).toFixed(1)}°
                    </text>
                  </g>
                </g>
              );
            })}
          </g>
        </svg>
        <button
          className="geoZoom"
          onClick={() => magnify(!zoom)}
          aria-label={zoom ? "Show all counties" : "Zoom to county"}
          disabled={!shown.length}
        >
          {zoom ? <Maximize2 /> : <ZoomIn />}
        </button>
        <div className="geoNorth" aria-hidden>
          <b>N</b>
          <svg viewBox="0 0 20 22">
            <path d="M10 0L2 21L10 16L18 21Z" fill="currentColor" />
          </svg>
        </div>
        <small className="geoCredit">US Census Bureau via GodsEyeView</small>
      </div>
      {(!shown.length || !!unmatched.length || !!missing.length) && (
        <div className="geoWarning" role="status">
          {!shown.length
            ? "No counties match this filter."
            : "Check missing geography or values for " +
              [...unmatched, ...missing].join(", ")}
        </div>
      )}
    </>
  );
}

export default function Atlas(ctx: GeoProps) {
  const record = ctx.p.items.find((i) => i.id === ctx.initial);
  const slice = record?.sheet?.atlas;
  const start = record?.site ?? slice;
  const [studying, study] = useState(
    !!record?.study || ctx.initial === "shadows",
  );
  const [code, pick] = useState(start?.code ?? initialCounty),
    [index, choose] = useState(start?.index ?? initialMonth);
  const [unit, units] = useState<Site["unit"]>(start?.unit ?? "F"),
    [minimum, limit] = useState<number>(slice?.minimum ?? -500);
  const [sort, sortBy] = useState<"high" | "low" | "az" | "za">("high");
  const rows = counties
    .filter((c) => (c.tenths[index] ?? -1000) >= minimum)
    .sort((a, b) => b.tenths[index]! - a.tenths[index]!);
  const displayRows =
    sort === "high"
      ? rows
      : [...rows].sort((a, b) =>
          sort === "low"
            ? a.tenths[index]! - b.tenths[index]!
            : (sort === "az" ? 1 : -1) * a.name.localeCompare(b.name),
        );
  const selected = rows.find((c) => c.code === code) ?? rows[0];
  const site = observation(selected?.code ?? code, index, unit);
  if (studying)
    return (
      <ShadowStudy
        ctx={ctx}
        site={site}
        saved={record?.study}
        back={() => study(false)}
      />
    );
  const year = firstYear + Math.floor(index / 12);
  const value = (v: number) => formatTemp(v, unit);
  return (
    <div className="geoPage">
      <div className="geoBody">
        <div className="geoHeading">
          <div>
            <h2>Bay Area heat</h2>
            <p>Mean daily high across {counties.length} counties</p>
          </div>
          <div className="geoTools">
            <select
              aria-label="Minimum temperature"
              value={minimum}
              onChange={(e) => limit(+e.target.value)}
            >
              {[-500, 700, 800, 900, 950].map((v) => (
                <option value={v} key={v}>
                  {v === -500 ? "All counties" : value(v) + " or higher"}
                </option>
              ))}
            </select>
            <Segments label="Temperature unit" value={unit}>
              {(["F", "C"] as const).map((u) => (
                <button
                  key={u}
                  data-value={u}
                  className={unit === u ? "chosen" : ""}
                  aria-pressed={unit === u}
                  onClick={() => units(u)}
                >
                  °{u}
                </button>
              ))}
            </Segments>
          </div>
        </div>
        <div className="atlasGrid">
          <section className="mapPane" aria-label="Heat atlas">
            <div className="mapDate">
              <strong>{when(index)}</strong>
              <label>
                Year
                <select
                  aria-label="Observation year"
                  value={year}
                  onChange={(e) =>
                    choose((+e.target.value - firstYear) * 12 + (index % 12))
                  }
                >
                  {years.map((y) => (
                    <option key={y}>{y}</option>
                  ))}
                </select>
              </label>
            </div>
            <CountyMap
              site={site}
              select={pick}
              shown={rows.map((c) => c.code)}
            />
            <div
              className="geoLegend"
              aria-label={"Mean daily high in °" + unit}
            >
              {palette.map((color, k) => (
                <span key={color} style={{ background: color }}>
                  {k !== 0 && (
                    <small>
                      {Number(toUnit(stops[k - 1], unit).toFixed(1))}°
                    </small>
                  )}
                </span>
              ))}
            </div>
            <div
              className="geoMonths"
              role="group"
              aria-label="Observation month"
            >
              {months.map((m, k) => (
                <button
                  key={m}
                  title={m}
                  aria-pressed={index % 12 === k}
                  onClick={() => choose((year - firstYear) * 12 + k)}
                >
                  {m.slice(0, 3)}
                </button>
              ))}
            </div>
          </section>
          <section className="countyPanel" aria-label="County observations">
            {selected ? (
              <>
                <div className="geoReadout" aria-live="polite">
                  <h3>
                    <MapPin />
                    {selected.name}
                  </h3>
                  <div>
                    <strong>{value(site.tenths)}</strong>
                    <small>
                      {when(index)}
                      <br />
                      FIPS {site.code}
                    </small>
                  </div>
                </div>
                <GeoActions ctx={ctx} site={site} />
                <Button
                  className="openStudy"
                  variant="outline"
                  onClick={() => study(true)}
                >
                  <Box />
                  Study shadows
                </Button>
              </>
            ) : (
              <div className="noResults">
                <strong>No counties found</strong>
                <p>Try another month or lower the minimum.</p>
                <button className="secondary" onClick={() => limit(-500)}>
                  Clear filter
                </button>
              </div>
            )}
            <table className="countyTable">
              <caption className="sr">Mean daily high in {when(index)}</caption>
              <thead>
                <tr>
                  <th
                    aria-sort={
                      sort === "az"
                        ? "ascending"
                        : sort === "za"
                          ? "descending"
                          : undefined
                    }
                  >
                    <button onClick={() => sortBy(sort === "az" ? "za" : "az")}>
                      County {sort === "az" ? "↑" : sort === "za" ? "↓" : "↕"}
                    </button>
                  </th>
                  <th
                    aria-sort={
                      sort === "high"
                        ? "descending"
                        : sort === "low"
                          ? "ascending"
                          : undefined
                    }
                  >
                    <button
                      onClick={() => sortBy(sort === "high" ? "low" : "high")}
                    >
                      High (°{unit}){" "}
                      {sort === "high" ? "↓" : sort === "low" ? "↑" : "↕"}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {displayRows.map((c) => (
                  <tr key={c.code} data-picked={selected === c}>
                    <th scope="row">
                      <button
                        aria-pressed={selected === c}
                        onClick={() => pick(c.code)}
                      >
                        <i style={{ background: paint(c.tenths[index]!) }} />
                        {c.name}
                      </button>
                    </th>
                    <td>{toUnit(c.tenths[index]!, unit).toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {selected && !ctx.readOnly && (
              <AtlasTransfer
                ctx={ctx}
                site={site}
                minimum={minimum}
                count={rows.length}
              />
            )}
          </section>
        </div>
        {selected && <Terrain code={site.code} />}
        <details className="geoMethod" open={!!start}>
          <summary>
            <Database /> Sources and method <ChevronDown />
          </summary>
          <p>
            {src.method} NOAA climate code 04 maps to Census state 06. The final
            three digits identify the county. The legend uses fixed thresholds
            in Fahrenheit. Values in Celsius are rounded after conversion.
          </p>
          <p>
            <strong>Temperature</strong> · NOAA NCEI nClimDiv, {when(0)} through{" "}
            {when(monthCount - 1)}. Release {releaseDate}.{" "}
            <a href={src.url} target="_blank" rel="noreferrer">
              {src.climate}
            </a>
          </p>
          <p>
            <strong>Boundaries</strong> ·{" "}
            <a
              href={
                "https://github.com/bilawalsidhu/gods-eye-view/tree/" +
                src.pack +
                "/src/data/local_data/us_census_counties"
              }
              target="_blank"
              rel="noreferrer"
            >
              GodsEyeView {src.pack.slice(0, 10)}
            </a>{" "}
            · US Census Bureau {src.map}. Generalized outlines omit some small
            islands. Grey land is outside the study or filtered out.
          </p>
          <p>
            {src.rights}. These estimates describe a whole county. They cannot
            establish the temperature, shade or pedestrian comfort on one
            street.
          </p>
        </details>
        <small className="sourceLine">
          {historic(index) ? "Historical snapshot · " : ""}NOAA NCEI ·{" "}
          {releaseDate} release · Public domain · Values may be revised
        </small>
      </div>
    </div>
  );
}
