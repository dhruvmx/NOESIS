import { useEffect, useState } from "react";
import { animate, useReducedMotion } from "motion/react";
import { pct, street, type Results } from "./shadowModel";

const steps = (count: number) => Array.from({ length: count }, (_, n) => n);
const { length, width, depth } = street;

// Orthographic camera looking south from above the path. In both views the
// north side stays in front, so the entire measurement strip remains visible.
export function ShadowScene({
  result,
  proposal,
  base,
  gap,
  angle,
  plan,
}: {
  result: Results["proposal"];
  proposal: number;
  base: boolean;
  gap: number;
  angle: number;
  plan: boolean;
}) {
  const [blend, set] = useState(plan ? 1 : 0);
  const reduced = useReducedMotion();
  useEffect(() => {
    const next = plan ? 1 : 0;
    if (reduced) {
      set(next);
      return;
    }
    if (blend === next) return;
    const animation = animate(blend, next, {
      duration: 0.34,
      ease: [0.25, 0.85, 0.35, 1],
      onUpdate: set,
    });
    return () => animation.stop();
  }, [plan, reduced]);
  const [baselineFraction, setFraction] = useState(0);
  useEffect(() => {
    const next = base ? 1 : 0;
    if (reduced) {
      setFraction(next);
      return;
    }
    if (baselineFraction === next) return;
    const animation = animate(baselineFraction, next, {
      duration: 0.24,
      ease: [0.25, 0.8, 0.35, 1],
      onUpdate: setFraction,
    });
    return () => animation.stop();
  }, [base, reduced]);
  const h = proposal + (street.baseline - proposal) * baselineFraction;
  const dx = (result.dx * h) / result.height,
    dy = (result.dy * h) / result.height;
  const a = (angle * (1 - blend) * Math.PI) / 180,
    s = Math.sin(a),
    c = Math.cos(a);
  const tilt = ((38 + 52 * blend) * Math.PI) / 180;
  const u = Math.sin(tilt),
    v = Math.cos(tilt);
  const road = gap + width + 1.2;
  const near = road + 8;
  const top = -(12 * Math.abs(s) + depth * c) * u - Math.max(proposal, 22) * v;
  const bottom = (12 * Math.abs(s) + near * c) * u;
  const scale = Math.min(15.8, 440 / (bottom - top));
  const cx = 380,
    cy = 249 - ((top + bottom) * scale) / 2;
  const project = (x: number, y: number, z = 0) => [
    cx + scale * (-c * x + s * y),
    cy + scale * ((s * x + c * y) * u - z * v),
  ];
  const point = (x: number, y: number, z = 0) => project(x, y, z).join(",");
  const plane = (z: number) =>
    "matrix(" +
    [
      -c * scale,
      s * u * scale,
      s * scale,
      c * u * scale,
      cx,
      cy - scale * v * z,
    ].join(" ") +
    ")";
  const side = s > 0 ? 12 : -12;
  const levels = Math.max(1, Math.round(h / 3.4));
  const floor = h / levels;
  const guide = project(-12, 0, h);
  const foot = project(-12, 0);
  const dimX = Math.max(guide[0], project(-12, -depth)[0]) + 23;
  const streetShape = "M-26 -16H26V" + (near + 3) + "H-26Z";
  const sunlit = "#ffc75e",
    covered = "#6943d2";
  // A solid prism projects to the swept rectangle. All subpaths share winding.
  const hull =
    dy > 0
      ? dx >= 0
        ? [
            [-12, -depth],
            [12, -depth],
            [12 + dx, -depth + dy],
            [12 + dx, dy],
            [-12 + dx, dy],
            [-12, 0],
          ]
        : [
            [-12, -depth],
            [12, -depth],
            [12, 0],
            [12 + dx, dy],
            [-12 + dx, dy],
            [-12 + dx, -depth + dy],
          ]
      : [];
  const shape = hull.map((p) => p.join(",")).join(" ");
  return (
    <svg
      className="shadeScene"
      viewBox="0 0 760 500"
      role="img"
      aria-label={
        (plan ? "Plan" : "Axonometric view") +
        " of the " +
        h +
        " m building. " +
        pct(result.area) +
        " of the path is shaded. North points toward the foreground."
      }
    >
      <defs>
        <linearGradient id="concrete" x1="0" y1="0" x2="0.95" y2="0.4">
          <stop stopColor="#f7f7f4" />
          <stop offset="1" stopColor="#ced3df" />
        </linearGradient>
        <linearGradient id="glazing">
          <stop stopColor="#435273" />
          <stop offset=".53" stopColor="#8998b3" />
          <stop offset="1" stopColor="#637291" />
        </linearGradient>
        <pattern
          id="groundGrid"
          patternUnits="userSpaceOnUse"
          width="2"
          height="2"
        >
          <path d="M2 0H0V2" fill="none" stroke="#929bad" strokeWidth=".047" />
        </pattern>
        <pattern
          id="walkHatch"
          patternUnits="userSpaceOnUse"
          width=".72"
          height=".72"
        >
          <path
            d="M0 0L.72 .72"
            stroke="#fff"
            strokeWidth=".115"
            opacity=".64"
          />
        </pattern>
        <clipPath id="block">
          <path d={streetShape} />
        </clipPath>
        <clipPath id="pathStudy">
          <rect x="-12" y={gap} width={length} height={width} />
        </clipPath>
      </defs>
      <g transform={plane(0)}>
        <rect
          x="-64"
          y="-64"
          width="128"
          height="128"
          fill="url(#groundGrid)"
          opacity=".38"
        />
        <path
          d={streetShape}
          fill="#e2e5ea"
          stroke="#c1c9d6"
          strokeWidth=".1"
        />
        <path d={streetShape} fill="url(#groundGrid)" />
        <rect x="-26" y={road} width="52" height="8" fill="#9da9b9" />
        {[0.36, 7.64].map((y) => (
          <path
            key={y}
            d={"M-26 " + (road + y) + "h52"}
            stroke="#f8f9fa"
            strokeWidth=".095"
          />
        ))}
        <path
          d={"M-26 " + (road + 4) + "h5m5 0h42"}
          stroke="#fff"
          strokeWidth=".16"
          strokeDasharray="2 1.6"
        />
        {steps(8).map((n) => (
          <rect
            key={n}
            x="-20"
            y={road + 0.63 + 0.89 * n}
            width="3.8"
            height=".46"
            fill="#fafafa"
          />
        ))}
        <rect x="-26" y={gap} height={width} width="52" fill="#fff8e8" />
        <path
          d={steps(25)
            .map((n) => "M" + (2 * n - 24) + " " + gap + "v3")
            .join("")}
          stroke="#dad6cb"
          strokeWidth=".055"
        />
        <polygon
          clipPath="url(#block)"
          points={shape}
          fill="#2b3456"
          opacity=".34"
        />
        <rect x="-12" y={gap} width="24" height={width} fill={sunlit} />
        <g clipPath="url(#pathStudy)">
          <polygon points={shape} fill={covered} />
          <polygon points={shape} fill="url(#walkHatch)" />
        </g>
        <rect
          x="-12"
          y={gap}
          width="24"
          height={width}
          fill="none"
          stroke="#fff"
          strokeWidth=".14"
        />
        {[-12, 12].map((x) => (
          <path
            key={x}
            d={"M" + x + " 0v" + gap}
            stroke="#62667d"
            strokeWidth=".1"
            strokeDasharray=".25 .26"
          />
        ))}
      </g>
      {blend < 1 && (
        <g opacity={Math.min(1, v * 8)}>
          <polygon
            points={[
              point(side, 0),
              point(side, -depth),
              point(side, -depth, h),
              point(side, 0, h),
            ].join(" ")}
            fill="#a5afbf"
            stroke="#808da5"
          />
          <polygon
            points={[
              point(-12, 0),
              point(12, 0),
              point(12, 0, h),
              point(-12, 0, h),
            ].join(" ")}
            fill="url(#concrete)"
            stroke="#8e9caf"
          />
          <path
            d={steps(levels)
              .map((n) => {
                const z = (n + 0.24) * floor,
                  t = (n + 0.84) * floor;
                return (
                  "M" +
                  [
                    point(side, -1, z),
                    point(side, -9, z),
                    point(side, -9, t),
                    point(side, -1, t),
                  ].join(" ") +
                  "Z"
                );
              })
              .join("")}
            fill="#45536f"
          />
          <path
            d={steps(levels)
              .map((n) => {
                const z = (n + 0.24) * floor,
                  t = (n + 0.84) * floor;
                return (
                  "M" +
                  [
                    point(-11.5, 0, z),
                    point(11.5, 0, z),
                    point(11.5, 0, t),
                    point(-11.5, 0, t),
                  ].join(" ") +
                  "Z"
                );
              })
              .join("")}
            fill="url(#glazing)"
          />
          <path
            d={steps(levels)
              .map(
                (n) =>
                  "M" +
                  point(-11.5, 0, (n + 0.84) * floor) +
                  "L" +
                  point(11.5, 0, (n + 0.84) * floor),
              )
              .join("")}
            stroke="#313954"
            strokeWidth={scale * 0.15}
          />
          <path
            d={steps(13)
              .map(
                (n) =>
                  "M" +
                  point((n - 6) * 1.75, 0) +
                  "L" +
                  point((n - 6) * 1.75, 0, h),
              )
              .join("")}
            stroke="#e1e5ed"
            strokeWidth={scale * 0.16 * c}
          />
          <path
            d={steps(4)
              .map(
                (n) =>
                  "M" +
                  point(side, -2 - 2 * n) +
                  "L" +
                  point(side, -2 - 2 * n, h),
              )
              .join("")}
            stroke="#9ba8bd"
            strokeWidth={scale * 0.33 * Math.abs(s)}
          />
        </g>
      )}
      <g transform={plane(h)}>
        <rect
          x="-12"
          y="-10"
          width="24"
          height="10"
          fill="#fff"
          stroke="#99a6b8"
          strokeWidth=".085"
        />
        <rect
          x="-11.4"
          y="-9.4"
          width="22.8"
          height="8.8"
          fill="#e7ebf0"
          stroke="#c5ccd6"
          strokeWidth=".1"
        />
        <rect
          x="-11.4"
          y="-9.4"
          width="22.8"
          height="8.8"
          fill="url(#groundGrid)"
          opacity=".6"
        />
        {[-8.6, -4.9].map((x) => (
          <g key={x}>
            <rect
              x={x}
              y="-7.2"
              width="3"
              height="4.4"
              fill="#b8c3d3"
              stroke="#fff"
              strokeWidth=".16"
            />
            {steps(4).map((n) => (
              <path
                key={n}
                d={"M" + (x + 0.25) + " " + (-6.45 + n * 0.94) + "h2.5"}
                stroke="#7989a2"
                strokeWidth=".14"
              />
            ))}
          </g>
        ))}
      </g>
      {!plan && (
        <g className="heightGuide" opacity={1 - blend}>
          <path
            d={
              "M" + guide.join(" ") + "H" + dimX + "V" + foot[1] + "H" + foot[0]
            }
            fill="none"
            stroke="#63728a"
            strokeDasharray="3 3"
          />
          {[foot, guide].map((p, n) => (
            <circle cx={dimX} cy={p[1]} r="3" fill="#334561" key={n} />
          ))}
          <rect
            x={dimX - 27}
            y={(foot[1] + guide[1]) / 2 - 14}
            rx="6"
            width="54"
            height="28"
            fill="#27344e"
          />
          <text
            x={dimX}
            y={(foot[1] + guide[1]) / 2 + 5}
            fill="#fff"
            fontSize="15"
            fontWeight="600"
            textAnchor="middle"
          >
            {h} m
          </text>
        </g>
      )}
      <g transform="translate(50 425)" fill="#334561">
        <circle cx="0" cy="9" r="35" fill="#ffffff" opacity=".92" />
        <g
          transform={"rotate(" + (-Math.atan2(s, c * u) * 180) / Math.PI + ")"}
        >
          <path d="M0 23L-8 -7L0 -2L8 -7Z" />
          <path d="M0 23V-2L8 -7Z" fill="#9aa9c2" />
        </g>
        <text
          textAnchor="middle"
          x={30 * Math.sin(Math.atan2(s, c * u))}
          y={30 * Math.cos(Math.atan2(s, c * u)) + 5}
          fontWeight="700"
          fontSize="15"
        >
          N
        </text>
      </g>
    </svg>
  );
}
