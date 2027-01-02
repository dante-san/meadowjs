import type { Animal, Now } from "../animals/walk";
import { stroll } from "../animals/walk";
import { bake } from "../core/bake";
import { kit } from "../core/kit";
import { type Part, type Spot, type Thing, type World, depthOf } from "../core/world";
import type { Counts } from "../options";
import { type AnimalKind, animals as kinds } from "../registry";
import { nearest } from "./own";

interface Walking {
  kind: AnimalKind;
  animal: Animal;
  thing: Thing;
  placed: boolean;
  spot: Spot | null; // the place it was last given
}
const ROAM = 1; // how far an animal goes from where someone put it

// The animals of the meadow, of every kind: each walks to and fro along its own depth, on dry land
export function animals(w: World, counts: Counts): Part & { add: (name: string, names: string[], since: number) => void } {
  let all: Walking[] = [];
  const add = (name: string, names = [name, "animals"], since = 0) => {
      const kind: AnimalKind = kinds[name];
      const n = all.filter((one) => one.kind === kind).length % Math.max(1, kind.many.most);
      const made = kind.make(n, kit);
      if (made.moving) bake(made.object, made.moving);
      const thing = w.put(names, made.object, { walks: true, since });
      const animal: Animal = { x: 0, min: 0, max: 1, depth: 0, target: 0, wait: 1 + n * 2, yaw: -0.35, go: 0, step: 0, ...made, n };
      all.push({ kind, animal, thing, placed: false, spot: null });
  };
  for (const name of Object.keys(kinds)) for (let i = 0; i < (counts[name] ?? 0); i++) add(name);

  // the longest stretch of dry land at depth z between x = lo and hi
  const dryStretch = (z: number, lo: number, hi: number) => {
    let best = [lo, lo];
    let run: number | null = null;
    for (let x = lo; x <= hi + 1e-9; x += 0.1) {
      const ok = !w.inRiver(x, z, 0.35) && !w.inSand(x, z) && !w.blocked(x, z, 0.2);
      if (ok && run === null) run = x;
      if (run !== null && (!ok || x + 0.1 > hi)) {
        const end = ok ? x : x - 0.1;
        if (end - run > best[1] - best[0]) best = [run, end];
        run = null;
      }
    }
    return best;
  };

  // ... and the dry land on both sides of x, as far as it may roam
  const dryAround = (z: number, x: number) => {
    const reach = (way: number) => {
      let d = 0;
      while (d < ROAM && !w.inRiver(x + way * (d + 0.1), z, 0.35) && !w.inSand(x + way * (d + 0.1), z) && !w.blocked(x + way * (d + 0.1), z, 0.2)) d += 0.1;
      return x + way * d;
    };
    return [reach(-1), reach(1)];
  };

  // one that was added starts where the others are not, or it would stand inside a cow
  const freest = ({ animal: a }: Walking, others: Walking[]) => {
    let [best, most] = [a.min, -1];
    for (let i = 1; i < 16; i++) {
      const x = a.min + ((a.max - a.min) * i) / 16;
      const room = Math.min(3, ...others.map(({ animal: o }) => Math.hypot(o.x - x, (o.depth - a.depth) * 1.5))) - Math.abs(i - 8) * 0.04; // rather not at the edge
      if (room > most) [best, most] = [x, room];
    }
    return best;
  };

  const layout = () => {
    w.lanes = [];
    all = all.filter(({ thing }) => !thing.gone);
    const from = w.meadowFrom + 0.5;
    const to = w.viewW / 2 - 0.4;
    all.forEach((one) => {
      const { kind, animal: a, thing: { spot } } = one;
      // several told to walk at one depth, or in one place, each get a way of their own
      const beside = spot ? all.slice(0, all.indexOf(one)).filter((o) => o.spot && o.spot.across === spot.across && o.spot.back === spot.back).length : 0;
      let z = w.zAt(spot?.back === undefined ? kind.at[a.n % kind.at.length] : depthOf(Math.min(1, spot.back + beside * 0.06)));
      if (spot?.across === undefined) [a.min, a.max] = dryStretch(z, ...(kind.room?.(w, a.n, from, to) ?? [from, to]));
      else {
        // someone chose its place: it walks about there
        const way = beside % 2 ? 1 : -1;
        const at = { x: w.xAt(spot.across) + way * Math.ceil(beside / 2) * 0.6, z };
        const { x } = spot.anywhere ? at : Object.assign(at, nearest(w, at.x, z, (px, pz) => !w.inRiver(px, pz, 0.4) && !w.inSand(px, pz) && !w.blocked(px, pz, 0.25)));
        z = at.z;
        [a.min, a.max] = spot.anywhere ? [x - ROAM, x + ROAM] : dryAround(z, x);
        if (one.spot !== spot) {
          a.x = a.target = Math.min(a.max, Math.max(a.min, x));
          one.placed = true;
        }
      }
      one.spot = spot;
      a.depth = z;
      if (!one.placed || a.x < a.min || a.x > a.max) {
        a.x = one.thing.since ? freest(one, all.filter((o) => o !== one && o.placed)) : a.min + (a.max - a.min) * (0.25 + ((a.n * 0.37) % 0.5));
        a.target = a.x;
        one.placed = true;
      }
      w.lanes.push({ z, min: a.min, max: a.max });
    });
  };

  const step = (dt: number, t: number) => {
    const now: Now = { dt, t, wind: w.wind, rand: w.rand };
    all.forEach(({ kind, animal: a, thing }) => {
      if (thing.gone) return;
      if (kind.move) kind.move(a, now);
      else stroll(a, now);
      a.object.position.x = a.x;
      a.object.position.z = a.depth;
      a.object.rotation.y = a.yaw;
    });
  };

  return { layout, step, add };
}
