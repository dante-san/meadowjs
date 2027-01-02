import { BufferGeometry, DoubleSide, Mesh, Vector2 } from "three";
import { mat } from "../core/env";
import type { Part, World } from "../core/world";
import { RIVER_FAR, RIVER_NEAR, RIVER_W, riverBends, riverGeometry, riverShape, sandGeometry } from "../river/shape";
import { TEMPLE_TURN } from "./temple";

// How each kind of river winds: how far its heading swings (radians), how long one S-bend is
// (1 = usual), and the depths it swings between
const KINDS = {
  winding: { swing: 1.05, long: 1, near: RIVER_NEAR, far: RIVER_FAR },
  gentle: { swing: 0.7, long: 1.5, near: -0.75, far: -2.0 },
};

// A few long, slow S-bends from x `from` to x `to` (a "sine-generated" curve, the shape real rivers
// wind in: the heading swings to and fro along the water, so the bends are round and even), between
// depths near and far, as points about every 0.2 along
export function meander(from: number, to: number, bend: number, swing: number, near: number, far: number) {
  const span = to - from;
  const loops = Math.max(1, span / bend);
  // walk the curve in unit bends, then stretch it to fit the span and the depth
  const raw = [new Vector2(0, 0)];
  for (let u = 0.004, x = 0, z = 0; u <= loops + 1e-9; u += 0.004) {
    const th = swing * (Math.sin(2 * Math.PI * u) + 0.18 * Math.sin(4 * Math.PI * u + 0.9));
    x += Math.cos(th) * 0.004;
    z -= Math.sin(th) * 0.004; // heading > 0: turning away from us
    raw.push(new Vector2(x, z));
  }
  const rawTop = Math.max(...raw.map((q) => q.y));
  const rawDepth = rawTop - Math.min(...raw.map((q) => q.y));
  const sx = span / raw[raw.length - 1].x;
  const sz = (near - far) / (rawDepth || 1);
  const points: Vector2[] = [];
  raw.forEach((q) => {
    const p = new Vector2(from + q.x * sx, near - (rawTop - q.y) * sz);
    if (!points.length || p.distanceTo(points[points.length - 1]) >= 0.2) points.push(p);
  });
  return points;
}

// The river: in from the right edge, winding across the whole meadow. With a temple it makes one
// last curve round to the ghat's steps, then runs on towards us and out at the bottom; without one
// it runs on to the left edge.
export function river(w: World): Part {
  const width = RIVER_W * w.settings.riverWidth;
  const kind = KINDS[w.settings.river || "winding"];
  const water = new Mesh(new BufferGeometry(), mat("#5aa7c8", { roughness: 0.25, metalness: 0.15, flatShading: false, side: DoubleSide }));
  const sand = new Mesh(new BufferGeometry(), mat("#e6d2a8", { flatShading: false }));
  water.receiveShadow = true;
  sand.receiveShadow = true;
  w.put("river", water, { no: ["size", "on"] });
  w.put("sand", sand, { no: ["size", "on"] });
  let widths: number[] = [];
  let shift: number[] = []; // how far its middle is pushed sideways (towards the outside of a bend)
  let sandSpots: { x: number; z: number; r: number }[] = []; // round spots covering the sandbanks

  w.inSand = (x, z) => sandSpots.some((q) => Math.hypot(x - q.x, z - q.z) < q.r);
  // is (x, z) in the water? (or within `margin` of it)
  w.inRiver = (x, z, margin = 0.06) => {
    for (let i = 1; i < w.line.length; i++) {
      const a = w.line[i - 1];
      const b = w.line[i];
      const off = Math.max(Math.abs(shift[i - 1]), Math.abs(shift[i]));
      const dx = b.x - a.x;
      const dz = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.y) * dz) / (dx * dx + dz * dz || 1)));
      const r = (widths[i - 1] + t * (widths[i] - widths[i - 1])) / 2 + off + margin;
      if (Math.hypot(x - a.x - t * dx, z - a.y - t * dz) < r) return true;
    }
    return false;
  };
  // a spot on the river: distance d along it, off to its left (+) or right (−) of its middle;
  // also its direction there and half its width
  w.riverAt = (d, off) => {
    const last = w.lens.length - 1;
    const dd = Math.min(w.lens[last], Math.max(0, d));
    let lo = 0;
    let hi = last;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (w.lens[m] <= dd) lo = m;
      else hi = m;
    }
    const t = (dd - w.lens[lo]) / (w.lens[hi] - w.lens[lo] || 1);
    const a = w.line[lo];
    const b = w.line[hi];
    const n = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const dx = (b.x - a.x) / n;
    const dz = (b.y - a.y) / n;
    const sh = shift[lo] + t * (shift[hi] - shift[lo]) + off;
    return { x: a.x + (b.x - a.x) * t - dz * sh, z: a.y + (b.y - a.y) * t + dx * sh, dx, dz, half: (widths[lo] + t * (widths[hi] - widths[lo])) / 2 };
  };

  return {
    layout: () => {
      const right = w.viewW / 2 + 0.6; // just past the right edge
      const bend = Math.min(14, Math.max(5.5, w.viewW / 3.4)) * kind.long; // wide boxes get longer bends
      const near = w.zAt(kind.near);
      const far = w.zAt(kind.far);
      let meanderEnd: number;
      if (w.temple) {
        const across = new Vector2(Math.cos(TEMPLE_TURN), -Math.sin(TEMPLE_TURN)); // from the steps into the water
        const flow = new Vector2(-across.y, across.x); // past the steps: towards us, to the left
        const G = w.temple.steps.clone().addScaledVector(across, width / 2 - 0.16);
        // little room beside the temple: a shallower bend
        const reach = Math.min(near - far, (right - G.x - 1.6) * 0.7);
        const line = meander(G.x + 1.6, right, bend, kind.swing, near, near - reach).reverse();
        const B = line[line.length - 1];
        meanderEnd = line.length - 1;
        const outOfB = B.clone().sub(line[line.length - 2]).normalize();
        const c1 = B.clone().addScaledVector(outOfB, 1.0);
        const c2 = G.clone().addScaledVector(flow, -1.0);
        for (let i = 1; i <= 40; i++) {
          const u = i / 40;
          const v = 1 - u;
          line.push(
            new Vector2(
              v * v * v * B.x + 3 * v * v * u * c1.x + 3 * v * u * u * c2.x + u * u * u * G.x,
              v * v * v * B.y + 3 * v * v * u * c1.y + 3 * v * u * u * c2.y + u * u * u * G.y,
            ),
          );
        }
        w.toGhat = line.length;
        for (let d = 0.3; G.y + flow.y * d < 2.2 + w.extra; d += 0.3) line.push(G.clone().addScaledVector(flow, d));
        w.line = line;
        w.meadowFrom = B.x + 0.45;
      } else {
        w.line = meander(-right, right, bend, kind.swing, near, far).reverse();
        w.toGhat = w.line.length;
        meanderEnd = w.line.length - 9;
      }
      const bends = riverBends(w.line);
      ({ widths, shift } = riverShape(w.line, w.temple ? w.toGhat - 1 : Infinity, bends, width));
      water.geometry.dispose();
      water.geometry = riverGeometry(w.line, widths, shift);
      const banks = sandGeometry(w.line, widths, shift, bends, 0, meanderEnd + 8);
      sand.geometry.dispose();
      sand.geometry = banks.geo;
      sandSpots = banks.spots;
      w.lens = [0];
      for (let i = 1; i < w.line.length; i++) w.lens.push(w.lens[i - 1] + w.line[i].distanceTo(w.line[i - 1]));
    },
  };
}
