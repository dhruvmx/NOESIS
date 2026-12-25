import { useState, useMemo } from "react";
import { Mountain, ChevronDown } from "lucide-react";
import terrain from "../data/terrain.json";
import { area } from "./atlasModel";

export function Terrain({ code }: { code: string }) {
  const grid = terrain.find((t) => t.code === code);
  const [open, expand] = useState(false);
  if (!grid) return null;
  return (
    <details className="relief" onToggle={(e) => expand(e.currentTarget.open)}>
      <summary>
        <Mountain />
        Terrain near the {area(code)?.name} map label
        <ChevronDown />
      </summary>
      {open && <Relief grid={grid} />}
    </details>
  );
}
function Relief({ grid }: { grid: (typeof terrain)[number] }) {
  const { values, spacing, lat, lon } = grid,
    n = values.length - 1;
  const [row, select] = useState(n / 2),
    [factor, exaggerate] = useState(3);
  const low = Math.min(...values.flat()),
    high = Math.max(...values.flat());
  const point = (x: number, y: number) =>
    [
      36 + x * 16 + y * 5,
      165 + y * 7 - ((values[y][x] - low) * 16 * factor) / spacing,
    ].join(",");
  const mesh = useMemo(
    () =>
      values.slice(1).map((line, y) =>
        line.slice(1).map((h, x) => {
          const shade = Math.round(
            82 -
              (33 * (h - low)) / Math.max(1, high - low) +
              Math.min(8, Math.max(-8, (values[y][x] - h) / 10)),
          );
          const color =
            "hsl(" +
            (175 + Math.round((68 * (h - low)) / Math.max(1, high - low))) +
            " 37% " +
            shade +
            "%)";
          return (
            <polygon
              key={x + "-" + y}
              fill={color}
              stroke={color}
              strokeWidth=".8"
              points={[
                point(x, y),
                point(x + 1, y),
                point(x + 1, y + 1),
                point(x, y + 1),
              ].join(" ")}
            />
          );
        }),
      ),
    [grid, factor],
  );
  const distance = (row - n / 2) * spacing;
  return (
    <div className="terrainBody">
      <p>
        {((n * spacing) / 1000).toFixed(1)} km square around {lat}° N,{" "}
        {Math.abs(lon)}° W · Sampled heights {low} to {high} m
      </p>
      <svg
        viewBox="0 -55 744 485"
        role="img"
        aria-label={
          "Elevation grid. North at the back. Selected west to east row " +
          (row + 1)
        }
      >
        {mesh}
        <polyline
          points={values[row].map((_, x) => point(x, row)).join(" ")}
          fill="none"
          stroke="white"
          strokeWidth="7"
        />
        <polyline
          points={values[row].map((_, x) => point(x, row)).join(" ")}
          fill="none"
          stroke="#442599"
          strokeWidth="4"
        />
      </svg>
      <label>
        Vertical scale
        <select value={factor} onChange={(e) => exaggerate(+e.target.value)}>
          {[1, 2, 3].map((k) => (
            <option key={k} value={k}>
              {k}×
            </option>
          ))}
        </select>
      </label>
      <label>
        Cross section ·{" "}
        {distance
          ? Math.round(Math.abs(distance)) +
            " m " +
            (distance > 0 ? "south" : "north")
          : "centre"}
        <input
          type="range"
          min="0"
          max={n}
          value={row}
          onChange={(e) => select(+e.target.value)}
        />
      </label>
      <p aria-live="polite">
        Along this line · {Math.min(...values[row])} to{" "}
        {Math.max(...values[row])} m
      </p>
      <details>
        <summary>West to east samples</summary>
        <table>
          <thead>
            <tr>
              <th>Distance from west edge</th>
              <th>Height</th>
            </tr>
          </thead>
          <tbody>
            {values[row].map((v, x) => (
              <tr key={x}>
                <td>{Math.round(x * spacing)} m</td>
                <td>{v} m</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <p>
        <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">
          Mapzen terrain sources
        </a>{" "}
        · USGS 3DEP, SRTM and GMTED2010. Historical terrain sampled about every{" "}
        {Math.round(spacing)} m. The square can cross county boundaries. The
        street shadow study uses a separate flat site.
      </p>
    </div>
  );
}
