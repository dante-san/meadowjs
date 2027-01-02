import type { Object3D } from "three";
import type { Now } from "../animals/walk";
import { bake } from "../core/bake";
import { kit } from "../core/kit";
import { type Part, type Spot, type Thing, type World, depthOf, groundOf } from "../core/world";
import { type TreeKind, made, trees } from "../registry";

interface Standing {
  thing: Thing;
  crown?: Object3D;
  step?: (now: Now) => void;
  n: number;
}

const same = (a: Spot | null, b: Spot | null) => Boolean(a && b && a.across === b.across && a.back === b.back);

/** The nearest place to (x, z) where `ok` holds, on the land; (x, z) itself if there is none. */
export function nearest(w: World, x: number, z: number, ok: (x: number, z: number) => boolean) {
  if (ok(x, z)) return { x, z };
  for (let d = 0.1; d < 6; d += 0.1) {
    for (let k = 0; k < 16; k++) {
      const px = x + Math.cos((k * Math.PI) / 8) * d;
      const pz = z + Math.sin((k * Math.PI) / 8) * d;
      if (Math.abs(px) < w.viewW / 2 && pz > -3.05 && pz < w.zAt(0.88) && ok(px, pz)) return { x: px, z: pz };
    }
  }
  return { x, z };
}

// What people put in the scene themselves (see find.ts): trees, things they built, and our own
// standing things they gave another place. It is laid out before the animals and the other trees,
// which then keep out of the way.
export function own(w: World): Part & { add: (kind: string | TreeKind, names: string[], since: number, n: number) => void } {
  let all: Standing[] = [];

  const place = (t: Thing, x: number, z: number) => {
    t.object.position.set(x, 0, z);
    w.taken.push({ x, z, r: t.r * t.size, spot: t.spot });
  };

  // across the river at x, square to the water
  const bridge = (t: Thing, x: number) => {
    let best = { x: 0, z: 0, dx: 1, dz: 0 };
    let least = Infinity;
    const half = 0.75 * t.size;
    for (let d = 0.3; d < w.lens[w.toGhat - 1] - 0.3; d += 0.1) {
      const at = w.riverAt(d, 0);
      // both ends on dry land, so not where the river turns
      const wet = [half, -half].filter((e) => w.inRiver(at.x - at.dz * e, at.z + at.dx * e, 0)).length;
      const off = Math.abs(at.x - x) + wet * 4 + w.taken.filter((q) => Math.hypot(q.x - at.x, q.z - at.z) < 1.2).length * 2; // not on another bridge
      if (off < least) [least, best] = [off, at];
    }
    place(t, best.x, best.z);
    t.object.rotation.y = Math.atan2(-best.dx, -best.dz) + Math.PI;
  };

  return {
    add: (name, names, since, n) => {
      const kind = typeof name === "string" ? (made[name] ?? trees[name]) : name;
      const { overRiver } = kind;
      const { tree, crown, moving, step } = kind.make(1, n, kit);
      if (moving || crown) bake(tree, [...(moving ?? []), ...(crown ? [crown] : [])]);
      const r = typeof name === "string" && !made[name] ? 0.25 : groundOf(tree); // a tree is only its trunk
      all.push({ thing: w.put(names, tree, { since, stands: true, r, overRiver }), crown, step, n: all.length });
    },
    layout: () => {
      w.taken = [];
      all = all.filter(({ thing }) => !thing.gone);
      let standing = w.things.filter((t) => t.stands && !t.gone && (t.spot || t.since));
      const from = Math.max(w.meadowFrom + 0.4, 0.5 - w.viewW / 2);
      const singing = (x: number, z: number) => w.walk !== null && Math.abs(z - w.zAt(0.42)) < 0.5 && x > w.walk.min - 0.8 && x < w.walk.max + 0.8;
      const anyAcross = (i: number) => from + ((i * 0.618 + 0.37) % 1) * (w.viewW / 2 - 0.5 - from);
      // bridges go where the river is
      const bridges = w.line.length ? standing.filter((t) => t.overRiver && !t.spot?.anywhere) : [];
      bridges.forEach((t, i) => bridge(t, t.spot?.across === undefined ? anyAcross(i) : w.xAt(t.spot.across)));
      standing = standing.filter((t) => !bridges.includes(t));
      // first the ones with a place of their own; the others then find a free one
      standing.forEach((t, i) => {
        if (!t.spot) return;
        const r = t.r * t.size;
        const { about } = t.spot;
        // keep all of it in the picture, if it was only said in words
        const side = Math.max(0, w.viewW / 2 - r);
        const wanted = t.spot.across === undefined ? anyAcross(i) : w.xAt(t.spot.across);
        const x = about ? Math.min(side, Math.max(-side, wanted)) : wanted;
        const z = w.zAt(depthOf(t.spot.back ?? 0.4));
        const near = about ? w.taken : w.taken.filter((q) => same(q.spot, t.spot)); // several put in one place stand around it
        const free = (px: number, pz: number) => !w.inRiver(px, pz, r) && !w.inSand(px, pz) && !near.some((q) => Math.hypot(px - q.x, pz - q.z) < q.r + r);
        const at = t.spot.anywhere ? { x, z } : nearest(w, x, z, free);
        place(t, at.x, at.z);
      });
      standing.forEach((t, i) => {
        if (t.spot) return;
        const r = t.r * t.size;
        const x = anyAcross(i);
        const z = w.zAt(depthOf(0.15 + ((i * 0.7549 + 0.3) % 1) * 0.55));
        const at = nearest(w, x, z, (px, pz) => px > w.meadowFrom && !w.inRiver(px, pz, r) && !w.inSand(px, pz) && !w.blocked(px, pz, r) && !singing(px, pz));
        place(t, at.x, at.z);
      });
    },
    step: (dt, t) => {
      const now: Now = { dt, t, wind: w.wind, rand: w.rand };
      for (const { crown, step, n, thing } of all) {
        if (thing.gone) continue;
        step?.(now);
        crown?.rotation.set(Math.sin(t * 1.7 + n * 2) * 0.012 * w.wind, 0, -w.wind * 0.07 + Math.sin(t * 2.3 + n) * 0.02 * (0.3 + w.wind));
      }
    },
  };
}
