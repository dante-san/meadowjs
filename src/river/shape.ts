import { BufferGeometry, Float32BufferAttribute, Vector2 } from "three";

export const RIVER_W = 0.62; // the river's usual width; it swells and narrows a little along the way
export const RIVER_NEAR = -0.45; // its bends swing between here (nearest us; the kirtan walks in front of it)
export const RIVER_FAR = -2.55; // … and here, far back: its far bank stays on the land, short of the hills' foot
// How sharply the river turns at each point of its middle line, per unit along it: > 0 turning
// towards its left-hand side (the +normal side below), smoothed over a few points
export function riverBends(line: Vector2[]) {
  const raw = line.map((p, i) => {
    if (i === 0 || i === line.length - 1) return 0;
    const a = line[i - 1];
    const b = line[i + 1];
    const d1x = p.x - a.x;
    const d1z = p.y - a.y;
    const d2x = b.x - p.x;
    const d2z = b.y - p.y;
    const turn = Math.atan2(d1x * d2z - d1z * d2x, d1x * d2x + d1z * d2z);
    return turn / ((Math.hypot(d1x, d1z) + Math.hypot(d2x, d2z)) / 2 || 1);
  });
  return raw.map((_, i) => {
    let sum = 0;
    let n = 0;
    for (let j = Math.max(0, i - 3); j <= Math.min(raw.length - 1, i + 3); j++, n++) sum += raw[j];
    return sum / n;
  });
}

// The river's width at each point, and how far its middle is pushed sideways: it swells and narrows
// slowly, and in the bends it widens on the outside (the current cuts the outer bank). It keeps its
// usual width at point `calm` (the ghat's steps) so they reach the water.
export function riverShape(line: Vector2[], calm: number, bends: number[], width = RIVER_W) {
  const s = [0];
  for (let i = 1; i < line.length; i++) s.push(s[i - 1] + line[i].distanceTo(line[i - 1]));
  const at = s[Math.min(calm, s.length - 1)] ?? 0;
  const widths: number[] = [];
  const shift: number[] = [];
  s.forEach((d, i) => {
    const settle = Math.min(1, Math.abs(d - at) / 1.5);
    const swell = settle * Math.min(0.16, Math.abs(bends[i]) * 0.13);
    widths.push(width + settle * (0.03 * Math.sin(d * 0.83) + 0.02 * Math.sin(d * 2.1 + 1.3)) + swell);
    shift.push(-Math.sign(bends[i]) * swell * 0.5);
  });
  return { widths, shift };
}

// the unit normal (left-hand side) of a line at point i
export const lineNormal = (line: Vector2[], i: number) => {
  const a = line[Math.max(0, i - 1)];
  const b = line[Math.min(line.length - 1, i + 1)];
  const n = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return new Vector2(-(b.y - a.y) / n, (b.x - a.x) / n);
};

// The river as a flat ribbon along its middle line (points are Vector2 x, z; widths and sideways
// shifts one per point)
export function riverGeometry(line: Vector2[], widths: number[], shift: number[]) {
  const pos: number[] = [];
  const index: number[] = [];
  line.forEach((p, i) => {
    const n = lineNormal(line, i);
    const cx = p.x + n.x * shift[i];
    const cz = p.y + n.y * shift[i];
    const h = widths[i] / 2;
    pos.push(cx + n.x * h, 0.012, cz + n.y * h, cx - n.x * h, 0.012, cz - n.y * h);
    if (i) index.push((i - 1) * 2, i * 2, (i - 1) * 2 + 1, (i - 1) * 2 + 1, i * 2, i * 2 + 1);
  });
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

// Pale sandbanks on the inside of the river's bigger bends (between points from and to), where
// slow water drops its sand: crescents, widest at the bend. Also returns round spots covering them,
// so grass and trees can keep off.
export function sandGeometry(line: Vector2[], widths: number[], shift: number[], bends: number[], from: number, to: number) {
  const pos: number[] = [];
  const index: number[] = [];
  const spots: { x: number; z: number; r: number }[] = [];
  const ds = line[1] ? line[1].distanceTo(line[0]) : 0.2;
  const half = Math.round(1.1 / ds); // points either side of the bend's tip
  let last = -1e9;
  for (let m = from + 1; m < to - 1; m++) {
    const k = Math.abs(bends[m]);
    if (k < 0.35 || k < Math.abs(bends[m - 1]) || k < Math.abs(bends[m + 1]) || m - last < half * 2) continue;
    last = m;
    const side = Math.sign(bends[m]); // the inside of the bend
    const reach = Math.min(0.42, 0.18 + k * 0.2);
    const base = pos.length / 3;
    let count = 0;
    for (let i = Math.max(0, m - half); i <= Math.min(line.length - 1, m + half); i++, count++) {
      const t = (i - (m - half)) / (2 * half);
      const n = lineNormal(line, i);
      const cx = line[i].x + n.x * shift[i];
      const cz = line[i].y + n.y * shift[i];
      const inner = widths[i] / 2 - 0.06;
      const outer = widths[i] / 2 + reach * Math.pow(Math.sin(Math.PI * t), 1.4);
      pos.push(cx + n.x * side * inner, 0.006, cz + n.y * side * inner, cx + n.x * side * outer, 0.006, cz + n.y * side * outer);
      const mid = (inner + outer) / 2;
      spots.push({ x: cx + n.x * side * mid, z: cz + n.y * side * mid, r: (outer - inner) / 2 + 0.04 });
    }
    for (let j = 1; j < count; j++) {
      const a = base + (j - 1) * 2;
      const b = base + j * 2;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return { geo, spots };
}
