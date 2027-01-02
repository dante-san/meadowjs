import type { Animal, Now } from "../animals/walk";
import { stroll } from "../animals/walk";
import { bake } from "../core/bake";
import { kit } from "../core/kit";
import type { Part, World } from "../core/world";
import type { Counts } from "../options";
import { type AnimalKind, animals as kinds } from "../registry";

// The animals of the meadow, of every kind: each walks to and fro along its own depth, on dry land
export function animals(w: World, counts: Counts): Part {
  const all = Object.entries(kinds).flatMap(([name, kind]) =>
    Array.from({ length: counts[name] ?? 0 }, (_, n) => {
      const made = kind.make(n, kit);
      if (made.moving) bake(made.object, made.moving);
      w.put([name, "animals"], made.object, { walks: true });
      const animal: Animal = { x: 0, min: 0, max: 1, depth: 0, target: 0, wait: 1 + n * 2, yaw: -0.35, go: 0, step: 0, ...made, n };
      return { kind: kind as AnimalKind, animal, placed: false };
    }),
  );

  // the longest stretch of dry land at depth z between x = lo and hi
  const dryStretch = (z: number, lo: number, hi: number) => {
    let best = [lo, lo];
    let run: number | null = null;
    for (let x = lo; x <= hi + 1e-9; x += 0.1) {
      const ok = !w.inRiver(x, z, 0.35) && !w.inSand(x, z);
      if (ok && run === null) run = x;
      if (run !== null && (!ok || x + 0.1 > hi)) {
        const end = ok ? x : x - 0.1;
        if (end - run > best[1] - best[0]) best = [run, end];
        run = null;
      }
    }
    return best;
  };

  const layout = () => {
    w.lanes = [];
    const from = w.meadowFrom + 0.5;
    const to = w.viewW / 2 - 0.4;
    all.forEach((one) => {
      const { kind, animal: a } = one;
      const z = w.zAt(kind.at[a.n % kind.at.length]);
      a.depth = z;
      [a.min, a.max] = dryStretch(z, ...(kind.room?.(w, a.n, from, to) ?? [from, to]));
      if (!one.placed || a.x < a.min || a.x > a.max) {
        a.x = a.min + (a.max - a.min) * (0.25 + ((a.n * 0.37) % 0.5));
        a.target = a.x;
        one.placed = true;
      }
      w.lanes.push({ z, min: a.min, max: a.max });
    });
  };

  const step = (dt: number, t: number) => {
    const now: Now = { dt, t, wind: w.wind, rand: w.rand };
    all.forEach(({ kind, animal: a }) => {
      if (kind.move) kind.move(a, now);
      else stroll(a, now);
      a.object.position.x = a.x;
      a.object.position.z = a.depth;
      a.object.rotation.y = a.yaw;
    });
  };

  return { layout, step };
}
