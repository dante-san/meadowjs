import { type Object3D, Vector2 } from "three";
import type { Now } from "../animals/walk";
import { bake } from "../core/bake";
import { kit } from "../core/kit";
import type { Part, Thing, World } from "../core/world";
import { treeMix, trees as treeKinds } from "../registry";
import { TEMPLE_TURN } from "./temple";

interface Standing {
  tree: Object3D;
  crown?: Object3D;
  step?: (now: Now) => void;
  thing: Thing;
  slot: number;
}

export function woods(w: World): Part {
  const make = (kind: string, size: number, seed: number) => {
    const made = treeKinds[kind].make(size, seed, kit);
    bake(made.tree, [...(made.crown ? [made.crown] : []), ...(made.moving ?? [])]);
    return { ...made, thing: w.put([kind, "trees"], made.tree, { stands: true }) };
  };
  // the meadow's trees, of many kinds and sizes (fewer in lite mode)
  const { treeCount, kinds, trees: density } = w.settings;
  const mix = treeMix(kinds);
  const usual = kinds ? mix.filter(([kind]) => kinds.includes(kind)) : mix;
  const wanted = treeCount ?? (density ? mix.length : 0);
  const trees = Array.from({ length: w.lite ? Math.ceil(wanted / 2) : wanted }, (_, slot) => {
    const [kind, size] = usual[slot % usual.length];
    return { ...make(kind, size, slot), small: treeKinds[kind].small, slot };
  });
  // a few small trees on the temple's side of the river, low and to the sides (half in lite mode)
  const groveKinds = kinds ?? ["banana", "kadamba", "banana", "bush"];
  const grove = Array.from({ length: w.settings.temple ? (w.lite ? 2 : 4) : 0 }, (_, i) => ({ ...make(groveKinds[i % groveKinds.length], i % 2 ? 0.6 : 0.95, i + 3), slot: 14 + i }));

  const layout = () => {
    // trees: many, of all kinds and sizes, spread across the meadow from past the river's last bend
    // (so none stands under the sun). Most stand behind, each on whichever bank is nearest its
    // spot, never in the water, on the sand or on an animal's way; a few bushes and banana plants
    // stand in front, out of the kirtan's way.
    const deeper = 1 + w.extra / 4.08; // more land in a taller box: more trees
    const fits = Math.max(7, Math.round(w.wide * (w.lite ? 0.9 : 1.8) * deeper));
    const shown = Math.min(trees.length, treeCount === undefined ? Math.round(fits * density) : trees.length);
    const from = w.temple ? Math.max(0.24, (w.meadowFrom + w.viewW / 2) / w.viewW + 0.03) : 0.02;
    const onLane = (x: number, z: number) => w.lanes.some((l) => x > l.min - 0.35 && x < l.max + 0.35 && Math.abs(z - l.z) < 0.3);
    const dry = (x: number, z: number) => z >= -3.05 && z <= w.zAt(-0.95) && !w.inRiver(x, z, 0.25) && !w.inSand(x, z) && !onLane(x, z) && !w.blocked(x, z, 0.2);
    const order = trees.map((t, i) => i).sort((p, q) => ((p * 0.618) % 1) - ((q * 0.618) % 1)); // kinds mixed along the way
    trees.forEach(({ tree, slot, small, thing }) => {
      tree.visible = slot < shown || Boolean(thing.spot);
      tree.rotation.y = slot;
      if (thing.spot) return; // someone chose its place
      const at = order.filter((i) => i < shown).indexOf(slot);
      const f = from + (Math.max(0, at) / Math.max(1, shown - 1)) * (0.98 - from) + ((slot * 13) % 7) / 160;
      let x = w.xAt(f);
      if (!w.temple && Math.abs(x - w.sunX) < 0.9) x = w.sunX + (x < w.sunX ? -0.9 : 0.9); // keep the sun clear
      const front = small && slot % 3 === 0 && (!w.walk || x < w.walk.min - 0.8 || x > w.walk.max + 0.8) && !w.blocked(x, w.zAt(0.6), 0.2);
      let z = w.zAt(0.6);
      if (!front) {
        const home = w.zAt(-1.0 - ((slot * 0.618) % 1) * 2.0);
        z = -3.05; // past the river's farthest bend: always dry
        for (let d = 0; d <= 2.1 * deeper; d += 0.05) {
          if (dry(x, home - d)) z = home - d;
          else if (dry(x, home + d)) z = home + d;
          else continue;
          break;
        }
      }
      tree.position.set(x, 0, z);
    });
    // the grove: a few small trees on the temple's side of the river (cut off by the bend), low
    // down and off to the sides: none behind the tower or under the sun. Kept clear of the water,
    // of the temple and its ghat, and of the ground in front of them. Spots come from an even
    // scatter, so they spread out but never line up.
    if (!w.temple) return;
    const { x: templeX, z: templeZ, scale, landing } = w.temple;
    const meadow = [...w.line, new Vector2(w.viewW / 2 + 1, 3 + w.extra), new Vector2(w.viewW / 2 + 1, -3.5), new Vector2(w.line[0]?.x ?? 0, -3.5)];
    const onMeadow = (x: number, z: number) => {
      if (!w.line.length) return x > w.meadowFrom;
      let inside = false;
      for (let i = 0, j = meadow.length - 1; i < meadow.length; j = i++) {
        const a = meadow[i];
        const b = meadow[j];
        if (a.y > z !== b.y > z && x < ((b.x - a.x) * (z - a.y)) / (b.y - a.y) + a.x) inside = !inside;
      }
      return inside;
    };
    const turnC = Math.cos(TEMPLE_TURN);
    const turnS = Math.sin(TEMPLE_TURN);
    const nearTemple = (x: number, z: number) => {
      // in the ghat's own directions: lx along the temple towards the steps, lz towards its front
      const dx = x - templeX;
      const dz = z - templeZ;
      const lx = dx * turnC - dz * turnS;
      const lz = dx * turnS + dz * turnC;
      return lx > -1.12 * scale - 0.4 && lx < landing + 0.7 && lz > -0.95 * scale - 0.35;
    };
    const groveX0 = -w.viewW / 2 + 0.1;
    const groveX1 = w.meadowFrom - 0.3;
    const spotsTaken: Vector2[] = [];
    for (let k = 0; k < 400 && spotsTaken.length < grove.length; k++) {
      const x = groveX0 + ((k * 0.7548777 + 0.31) % 1) * (groveX1 - groveX0);
      const z = w.zAt(-1.9 + ((k * 0.5698403 + 0.17) % 1) * 2.4);
      if (x > templeX - 0.9 && x < templeX + 3.0) continue; // the tower, and the sun just right of it
      if (w.blocked(x, z, 0.2) || onMeadow(x, z) || w.inRiver(x, z, 0.25) || w.inSand(x, z) || nearTemple(x, z)) continue;
      if (spotsTaken.some((q) => Math.hypot(q.x - x, q.y - z) < 0.55)) continue;
      spotsTaken.push(new Vector2(x, z));
    }
    grove.forEach(({ tree, slot, thing }, i) => {
      tree.rotation.y = slot * 1.7;
      tree.visible = i < spotsTaken.length || Boolean(thing.spot);
      if (thing.spot) return;
      if (tree.visible) tree.position.set(spotsTaken[i].x, 0, spotsTaken[i].y);
    });
  };

  const lean = (now: Now) => ({ crown, slot, step }: Standing) => {
    const { t } = now;
    step?.(now);
    if (!crown) return;
    crown.rotation.z = -w.wind * 0.07 + Math.sin(t * 2.3 + slot) * 0.02 * (0.3 + w.wind);
    crown.rotation.x = Math.sin(t * 1.7 + slot * 2) * 0.012 * w.wind;
  };
  return {
    layout,
    step: (dt, t) => {
      const now: Now = { dt, t, wind: w.wind, rand: w.rand };
      trees.forEach(lean(now));
      grove.forEach(lean(now));
    },
  };
}
