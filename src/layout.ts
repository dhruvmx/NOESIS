// Input contains only indices. No private titles, quotes, tags or notes are copied to the worker.
export type LayoutInput = {
  size: number;
  edges: [number, number][];
  groups: number[];
};
export type Point = { x: number; y: number };
const turn = Math.PI * 2;
export function layout({ size: n, edges, groups }: LayoutInput): Point[] {
  if (n === 0) return [];
  if (n === 1) return [{ x: 0, y: 0 }];
  const degree = new Float64Array(n);
  for (const [a, b] of edges) {
    degree[a]++;
    degree[b]++;
  }
  const order = Array.from({ length: n }, (_, i) => i).sort(
    (a, b) => degree[b] - degree[a] || a - b,
  );
  const points = new Array<Point>(n),
    count = new Set(groups).size;
  const extent = Math.sqrt(n) * 55;
  const centers = new Map<number, number>();
  const clustered = n > 30 && count > 1;
  order.forEach((i, j) => {
    if (!centers.has(groups[i])) centers.set(groups[i], centers.size);
    const a = (turn * (centers.get(groups[i])! + 0.1)) / count;
    const radius = clustered ? extent * 0.64 : 0;
    const r = Math.sqrt(j + 0.2) * 64 * (clustered ? 0.5 : 1);
    points[i] = {
      x: radius * Math.cos(a) + r * Math.cos(j * 2.39996),
      y: radius * Math.sin(a) + r * Math.sin(j * 2.39996),
    };
  });
  const dx = new Float64Array(n),
    dy = new Float64Array(n);
  const steps = n < 420 ? 155 : n < 1500 ? 95 : 48;
  const all = n < 420;
  let seed = 733;
  function repel(i: number, j: number, weight = 1) {
    if (i === j) return;
    const x = points[i].x - points[j].x,
      y = points[i].y - points[j].y;
    const f = (weight * 2500) / (x * x + y * y + 4);
    dx[i] += x * f;
    dy[i] += y * f;
    dx[j] -= x * f;
    dy[j] -= y * f;
  }
  for (let k = 0; k < steps; k++) {
    dx.fill(0);
    dy.fill(0);
    if (all) {
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) repel(i, j);
    } else {
      // Local collision checks plus deterministic samples for distant repulsion.
      const bins = new Map<number, number[]>();
      for (let i = 0; i < n; i++) {
        const key =
          Math.floor(points[i].x / 72) + 65536 * Math.floor(points[i].y / 72);
        for (let y = -1; y < 2; y++)
          for (let x = -1; x < 2; x++) {
            const near = bins.get(key + y * 65536 + x);
            if (near)
              for (let a = 0; a < Math.min(near.length, 24); a++)
                repel(i, near[a]);
          }
        const bin = bins.get(key);
        if (bin) bin.push(i);
        else bins.set(key, [i]);
        for (let m = 0; m < 10; m++) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          repel(i, seed % n, Math.sqrt(n) / 6);
        }
      }
    }
    for (const [i, j] of edges) {
      const x = points[i].x - points[j].x,
        y = points[i].y - points[j].y;
      const f =
        (1 - (n < 16 ? 122 : 64) / Math.sqrt(x * x + y * y + 1)) *
        (all ? 0.69 : 0.27);
      dx[i] -= x * f;
      dy[i] -= y * f;
      dx[j] += x * f;
      dy[j] += y * f;
    }
    const speed = (n > 420 ? 85 : 38) * (1 - k / steps) ** 1.5;
    for (let i = 0; i < n; i++) {
      const pt = points[i];
      const gravity = all ? 0.25 : 0.047;
      const x = dx[i] - pt.x * gravity,
        y = dy[i] - pt.y * gravity;
      const f = Math.min(0.46, speed / Math.sqrt(x * x + y * y + 1));
      pt.x += x * f;
      pt.y += y * f;
    }
  }
  return points;
}
