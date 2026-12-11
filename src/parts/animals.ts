import type { Part, World } from "../core/world";
import type { Counts } from "../options";
import { makeCow, makeDeer, makePeacock } from "../things/animals";

export function animals(w: World, counts: Counts): Part {
  // the white cow in front, the brown one behind, on dry land between the river's bends
  const cows = [
    ["#f5efe2", 0.45],
    ["#d9b38c", -0.55],
    ["#8a5a3c", -1.0],
    ["#efe3cf", 0.2],
  ].slice(0, counts.cows).map(([color, z]: [string, number], i) => {
    const c = makeCow(color);
    w.scene.add(c.cow);
    return { ...c, z, x: 0, target: 0, wait: 1 + i * 3, step: 0, walking: 0, yaw: -0.35, min: 0, max: 1, placed: false, depth: 0 };
  });
  // spotted deer that graze, then bound off across the meadow, now and then with a big leap; and
  // peacocks that walk and peck, and now and then turn to us and open their fans
  const herd = [false, false, true, false, true].slice(0, counts.deer).map((fawn, i) => {
    const d = makeDeer(fawn);
    w.scene.add(d.deer);
    const z = [-1.2, -1.75, -1.45, -2.1, -0.85][i];
    return { ...d, z, x: 0, target: 0, wait: 2 + i * 2.5, step: 0, run: 0, hop: 0.06, stride: 0, yaw: -0.35, min: 0, max: 1, placed: false, depth: 0 };
  });
  const peacocks = [0, 1, 2].slice(0, counts.peacocks).map((i) => {
    const p = makePeacock();
    p.bird.scale.setScalar(1.35);
    w.scene.add(p.bird);
    return { ...p, z: 0.76 - i * 0.04, x: 0, target: 0, wait: 1.5 + i * 3, step: 0, walking: 0, open: 0, show: 0, yaw: -0.35, min: 0, max: 1, placed: false, depth: 0 };
  });

  const layout = () => {
    // where the animals go: each walks to and fro along its own depth z, on the longest stretch of
    // dry land it finds there between the river's last bend and the right edge
    const dryStretch = (z, lo, hi) => {
      let best = [lo, lo];
      let run = null;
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
    w.lanes = [];
    const meadowFrom = w.meadowFrom + 0.5;
    const meadowTo = w.viewW / 2 - 0.4;
    const fit = (a, i, lo, hi) => {
      const z = w.zAt(a.z);
      a.depth = z;
      [a.min, a.max] = dryStretch(z, lo, hi);
      if (!a.placed || a.x < a.min || a.x > a.max) {
        a.x = a.min + (a.max - a.min) * (0.25 + ((i * 0.37) % 0.5));
        a.target = a.x;
        a.placed = true;
      }
      w.lanes.push({ z, min: a.min, max: a.max });
    };
    // cows: the white one in front, past where the kirtan walks; the brown one between the bends
    cows.forEach((c, i) => fit(c, i, i || !w.walk ? meadowFrom : Math.min(w.walk.max + 0.9, meadowTo - 1.5), meadowTo));
    herd.forEach((d, i) => fit(d, i, meadowFrom, meadowTo));
    const pfrom = w.walk && w.walk.max + 0.6 < meadowTo - 1.5 ? w.walk.max + 0.6 : meadowFrom;
    peacocks.forEach((p, i) => fit(p, i, pfrom, meadowTo));
  };

  const moveCows = (dt, t) => {
    cows.forEach((c, i) => {
      if (c.wait > 0) {
        c.wait -= dt;
        c.walking = Math.max(0, c.walking - dt * 2.5);
        if (c.wait <= 0) {
          // pick somewhere new to walk to
          const span = c.max - c.min;
          c.target = c.min + w.rand() * span;
          if (Math.abs(c.target - c.x) < 0.5) c.target = c.x < c.min + span / 2 ? c.x + 0.8 : c.x - 0.8;
          c.target = Math.min(c.max, Math.max(c.min, c.target));
        }
      } else {
        const dx = c.target - c.x;
        const want = dx >= 0 ? -0.35 : -Math.PI + 0.35; // three-quarter view, turning through facing us
        c.yaw += (want - c.yaw) * Math.min(1, dt * 2.5);
        if (Math.abs(dx) < 0.03) {
          c.wait = 4 + w.rand() * 6; // stop and graze a while
        } else if (Math.abs(want - c.yaw) < 0.25) {
          const speed = 0.16;
          c.x += Math.sign(dx) * Math.min(Math.abs(dx), speed * dt);
          c.step += speed * dt * 26;
          c.walking = Math.min(1, c.walking + dt * 2.5);
        }
      }
      c.cow.position.set(c.x, 0, c.depth);
      c.cow.rotation.y = c.yaw;
      const swing = Math.sin(c.step) * 0.35 * c.walking;
      c.legs.forEach(({ hip, phase }) => (hip.rotation.z = phase ? -swing : swing));
      const graze = (1 - c.walking) * Math.max(0, Math.sin(t * 0.6 + i * 2));
      c.head.rotation.z = -0.5 - graze * 0.5 + c.walking * 0.35; // head down to graze, up to walk
      c.tail.rotation.x = Math.sin(t * 2 + i) * 0.4;
    });
  };

  // turn smoothly towards a heading (the shortest way round)
  const turnTo = (from, to, k) => {
    let d = to - from;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return from + d * Math.min(1, k);
  };
  // pick a new spot along an animal's stretch, at least `far` away when there is room
  const newTarget = (a, far) => {
    const span = a.max - a.min;
    let x = a.min + w.rand() * span;
    if (Math.abs(x - a.x) < far) x = a.x < a.min + span / 2 ? a.x + far : a.x - far;
    return Math.min(a.max, Math.max(a.min, x));
  };

  // Deer: graze a while, then bound off to somewhere new, in springy strides with now and then a
  // big leap, legs reaching out in the air and gathered on landing
  const moveDeer = (dt, t) => {
    herd.forEach((d, i) => {
      const dx = d.target - d.x;
      if (d.wait > 0) {
        d.wait -= dt;
        d.run = Math.max(0, d.run - dt * 3);
        if (d.wait <= 0) d.target = newTarget(d, 1.5);
      } else {
        const want = dx >= 0 ? -0.35 : -Math.PI + 0.35;
        d.yaw = turnTo(d.yaw, want, dt * 5);
        if (Math.abs(dx) < 0.05) {
          d.wait = 3 + w.rand() * 6;
        } else if (Math.abs(want - d.yaw) < 0.3) {
          const speed = 0.95 * d.run + 0.1;
          d.x += Math.sign(dx) * Math.min(Math.abs(dx), speed * dt);
          d.step += dt * 10;
          d.run = Math.min(1, d.run + dt * 2.5);
        }
      }
      const stride = Math.floor(d.step / Math.PI);
      if (stride !== d.stride) {
        d.stride = stride;
        d.hop = w.rand() < 0.18 ? 0.26 : 0.07; // now and then a big leap
      }
      const air = Math.sin(d.step % Math.PI); // 0 on the ground, 1 at the top of a stride
      d.deer.position.set(d.x, air * d.hop * d.run, d.depth);
      d.deer.rotation.y = d.yaw;
      d.body.rotation.z = Math.cos(d.step % Math.PI) * (d.hop > 0.1 ? 0.22 : 0.1) * d.run;
      const reach = d.run * (-0.3 + 1.05 * air);
      d.legs.forEach(({ hip, front }) => (hip.rotation.z = front * reach));
      const graze = (1 - d.run) * Math.max(0, Math.sin(t * 0.5 + i * 2.3));
      d.head.rotation.z = -graze * 1.1 + d.run * 0.15;
    });
  };

  // Peacocks: walk a little, peck, and now and then turn to face us and open the fan, with a
  // shiver of the feathers, then fold it and walk on
  const movePeacocks = (dt, t) => {
    peacocks.forEach((p, i) => {
      const dx = p.target - p.x;
      let want = dx >= 0 ? -0.35 : -Math.PI + 0.35;
      if (p.wait > 0) {
        p.wait -= dt;
        p.walking = Math.max(0, p.walking - dt * 3);
        if (p.show > 0) {
          p.show -= dt;
          want = -Math.PI / 2; // face us to show the fan
        }
        if (p.wait <= 0) p.target = newTarget(p, 0.4);
      } else if (Math.abs(dx) < 0.02) {
        p.wait = 3 + w.rand() * 5;
        if (w.rand() < 0.45) p.show = p.wait - 0.8;
      } else if (Math.abs(want - p.yaw) < 0.3) {
        p.x += Math.sign(dx) * Math.min(Math.abs(dx), 0.07 * dt);
        p.step += dt * 9;
        p.walking = Math.min(1, p.walking + dt * 3);
      }
      p.yaw = turnTo(p.yaw, want, dt * 3);
      p.open += ((p.show > 0 ? 1 : 0) - p.open) * Math.min(1, dt * 2.5);
      p.bird.position.set(p.x, 0, p.depth);
      p.bird.rotation.y = p.yaw;
      const shiver = p.open > 0.9 ? Math.sin(t * 40) * 0.02 : 0;
      p.feathers.forEach(({ pivot, a }) => {
        pivot.rotation.z = Math.PI / 2 + 0.15 + (0.3 - Math.PI / 2 - 0.15) * p.open;
        pivot.rotation.x = a * p.open + shiver;
      });
      const swing = Math.sin(p.step) * 0.5 * p.walking;
      p.legs.forEach(({ hip, phase }) => (hip.rotation.z = phase ? -swing : swing));
      const peck = (1 - p.walking) * (1 - p.open) * Math.max(0, Math.sin(t * 2.2 + i * 3)) ** 3;
      p.head.position.y = 0.31 - peck * 0.12;
      p.head.position.x = 0.1 + peck * 0.05;
    });
  };

  return {
    layout,
    step: (dt, t) => {
      moveCows(dt, t);
      moveDeer(dt, t);
      movePeacocks(dt, t);
    },
  };
}
