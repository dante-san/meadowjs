import { Color, DoubleSide, InstancedMesh, MeshLambertMaterial, Object3D } from "three";
import { yAt } from "../core/env";
import type { Part, World } from "../core/world";
import type { Counts } from "../options";
import { flowerGeometry, grassGeometry, leafGeometry, makeButterfly, makeLeafClump } from "../things/ground";

interface Leaf {
  x: number;
  y: number;
  z: number;
  near: number;
  fall: number;
  phase: number;
  spin: number;
  fresh: boolean;
}

export function plants(w: World, counts: Counts): Part {
  // Leafy plants along the bottom edge
  const clumps = [0, 1, 2, 3, 4, 5].map((i) => {
    const c = makeLeafClump(i);
    w.put("plants", c.clump);
    return c;
  });

  // Leaves drifting down on the wind (one shape drawn many times)
  const FALLING = 30;
  const falling = new InstancedMesh(leafGeometry(0.08, 0.032), new MeshLambertMaterial({ side: DoubleSide }), FALLING);
  const leafColors = ["#6ea845", "#c9a227", "#d97706", "#4f8f3f", "#a3b84a"];
  const drift: Leaf[] = [];
  for (let i = 0; i < FALLING; i++) {
    falling.setColorAt(i, new Color(leafColors[i % leafColors.length]));
    drift.push({ x: 0, y: 0, z: 0, near: 1.1 + ((i * 7) % 9) / 10, fall: 0.22 + ((i * 5) % 7) / 40, phase: i * 1.37, spin: 0.8 + (i % 4) * 0.5, fresh: true });
  }
  let leafSize = 1;
  w.put("leaves", falling, { no: ["on"], resize: (k) => (leafSize = k) });

  // Grass tufts that bend in the wind, in waves that roll across the field (one shape drawn many times)
  const GRASS = 320;
  const grass = new InstancedMesh(grassGeometry(), new MeshLambertMaterial({ side: DoubleSide }), GRASS);
  const tufts: { f: number; x: number; z: number; home: number; size: number; turn: number; wet: boolean }[] = [];
  for (let i = 0; i < GRASS; i++) {
    const f = (i * 0.6180339 + 0.31) % 1;
    const z = -1.9 + ((i * 37) % 100) / 100 * 3.7;
    tufts.push({ f, x: 0, z: 0, home: z, size: 0.75 + ((i * 13) % 10) / 20, turn: (i * 2.39) % Math.PI, wet: false });
    grass.setColorAt(i, new Color(["#5f9a3c", "#6fae45", "#4e8a34", "#7cb84f"][i % 4]));
  }
  grass.receiveShadow = true;
  let grassSize = 1;
  w.put("grass", grass, { no: ["on"], resize: (k) => (grassSize = k) });
  const tuftDummy = new Object3D();
  const sway = (t: number) => {
    for (let i = 0; i < grass.count; i++) {
      const g = tufts[i];
      tuftDummy.position.set(g.x, 0, g.z);
      tuftDummy.rotation.set(0, 0, -w.wind * 0.3 - Math.sin(t * 2.4 - g.x * 0.7) * 0.2 * w.wind);
      tuftDummy.scale.setScalar(g.wet ? 0 : g.size * grassSize);
      tuftDummy.updateMatrix();
      grass.setMatrixAt(i, tuftDummy.matrix);
    }
    grass.instanceMatrix.needsUpdate = true;
  };

  // A meadow of flowers in the grass (one shape drawn many times); they nod in the wind
  const FLOWERS = 170;
  const flowers = new InstancedMesh(flowerGeometry(), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), FLOWERS);
  const blooms: { x: number; y: number; z: number; size: number; phase: number; turn: number; wet: boolean }[] = [];
  const bloomColors = ["#fb923c", "#f472b6", "#ffffff", "#fde047", "#c084fc", "#f43f5e", "#fbbf24"];
  for (let i = 0; i < FLOWERS; i++) {
    flowers.setColorAt(i, new Color(bloomColors[i % bloomColors.length]));
    blooms.push({ x: 0, y: 0, z: 0, size: 1.25 + ((i * 7) % 10) / 12, phase: i * 2.1, turn: i * 1.7, wet: false });
  }
  let bloomSize = 1;
  w.put("flowers", flowers, { no: ["on"], resize: (k) => (bloomSize = k) });
  const bloomDummy = new Object3D();
  const nod = (t: number) => {
    for (let i = 0; i < flowers.count; i++) {
      const b = blooms[i];
      bloomDummy.position.set(b.x, b.y, b.z);
      // tipped a little towards us so the faces show, and swaying with the wind
      bloomDummy.rotation.set(0.45 + Math.sin(t * 1.9 + b.phase) * 0.08 * w.wind, b.turn, -w.wind * 0.25 + Math.sin(t * 2.3 + b.phase) * 0.1 * w.wind);
      bloomDummy.scale.setScalar(b.wet ? 0 : b.size * bloomSize);
      bloomDummy.updateMatrix();
      flowers.setMatrixAt(i, bloomDummy.matrix);
    }
    flowers.instanceMatrix.needsUpdate = true;
  };

  // Butterflies wandering over the meadow
  const colors = ["#f59e0b", "#f472b6", "#60a5fa", "#fde047", "#fb923c", "#a78bfa"];
  const butterflies = Array.from({ length: counts.butterflies }, (_, i) => {
    const b = makeButterfly(colors[i % colors.length]);
    w.put("butterflies", b.fly);
    return { ...b, home: 0, z0: 0.35 + ((i * 3) % 5) * 0.28, y0: 0.18 + (i % 3) * 0.09, speed: 0.8 + (i % 4) * 0.15, phase: i * 1.9, last: null as { x: number; z: number } | null };
  });
  const flutter = (t: number) => {
    butterflies.forEach((b) => {
      if (!b.fly.visible) return;
      const s = b.speed;
      const p = b.phase;
      const x = b.home + 0.9 * Math.sin(t * 0.21 * s + p) + 0.35 * Math.sin(t * 0.67 * s + p * 2);
      const z = w.zAt(b.z0) + 0.32 * Math.sin(t * 0.33 * s + p * 3);
      const y = b.y0 + 0.1 * Math.sin(t * 0.9 * s + p) + 0.025 * Math.sin(t * 11 + p);
      if (b.last) {
        const dx = x - b.last.x;
        const dz = z - b.last.z;
        if (Math.abs(dx) + Math.abs(dz) > 1e-5) b.fly.rotation.y = Math.atan2(-dz, dx);
      }
      b.last = { x, z };
      b.fly.position.set(x, y, z);
      const flap = 0.25 + 1.0 * Math.abs(Math.sin(t * 12 * s + p));
      b.wings[0].rotation.x = -flap;
      b.wings[1].rotation.x = flap;
    });
  };

  const dummy = new Object3D();
  const placeLeaf = (d: Leaf, i: number, t: number) => {
    dummy.position.set(d.x, d.y, d.z);
    dummy.rotation.set(t * d.spin + d.phase, t * d.spin * 0.7 + d.phase * 2, Math.sin(t * 1.5 + d.phase) * 1.2);
    dummy.scale.setScalar(leafSize);
    dummy.updateMatrix();
    falling.setMatrixAt(i, dummy.matrix);
  };
  const resetLeaf = (d: Leaf, anywhere: boolean) => {
    d.y = anywhere ? yAt(w.bottom + w.rand() * w.viewH, d.z) : yAt(w.top + 0.1 + w.rand() * 0.4, d.z);
    d.x = -w.viewW / 2 - 0.8 + w.rand() * (w.viewW + 0.8);
  };

  const layout = () => {
    const deeper = 1 + w.extra / 4.08; // more land in a taller box: more grass and flowers
    // leaf clumps: the corners, and a few in between on wide screens
    const spots = w.wide > 5 ? [0.0, 0.33, 0.57, 0.8, 1.0] : w.extra ? [0.0, 1.0] : [0.0, 0.62, 1.0];
    clumps.forEach(({ clump }, i) => {
      clump.visible = i < spots.length;
      if (clump.visible) clump.position.set(w.xAt(spots[i]) + (i % 2 ? 0.2 : -0.1), yAt(w.bottom - 0.15, 2.1 + w.extra), 2.1 + w.extra);
    });

    drift.forEach((d) => (d.z = d.near + w.extra));
    falling.count = Math.min(FALLING, Math.max(6, Math.round(w.wide * (w.lite ? 1.3 : 2.6))));
    grass.count = Math.min(GRASS, Math.max(40, Math.round(w.wide * (w.lite ? 15 : 30) * deeper)));
    tufts.forEach((g) => {
      g.x = w.xAt(g.f);
      g.z = w.zAt(g.home);
      g.wet = w.inRiver(g.x, g.z) || w.inSand(g.x, g.z);
    });
    sway(0);

    // flowers across the meadow in front, none in the water
    flowers.count = Math.min(FLOWERS, Math.max(30, Math.round(w.wide * (w.lite ? 8 : 18) * deeper)));
    blooms.forEach((b, i) => {
      b.x = w.xAt((i * 0.6180339 + 0.13) % 1);
      b.z = w.zAt(0.2 + ((i * 7) % 18) / 10.5 - (i % 4 === 3 ? 1.3 : 0));
      b.y = 0.03;
      b.wet = w.inRiver(b.x, b.z) || w.inSand(b.x, b.z);
    });
    nod(0);

    // butterflies: spread over the meadow, fewer on small screens and in lite mode
    const flying = Math.min(butterflies.length, Math.max(2, Math.round(w.wide * 0.6)));
    butterflies.forEach((b, i) => {
      b.fly.visible = i < flying;
      b.home = w.xAt(0.12 + ((i + 0.5) / flying) * 0.86);
      b.last = null;
    });
    flutter(0);
  };

  const step = (dt: number, t: number) => {
    sway(t);
    nod(t);
    flutter(t);
    clumps.forEach(({ halves }) => halves.forEach(({ half, phase }) => (half.rotation.z = -w.wind * 0.14 + Math.sin(t * 2.1 + phase) * 0.06 * w.wind)));
    for (let i = 0; i < falling.count; i++) {
      const d = drift[i];
      if (d.fresh) {
        resetLeaf(d, true);
        d.fresh = false;
      }
      d.y -= d.fall * dt;
      d.x += (0.1 + w.wind * 0.5 + Math.sin(t * 0.8 + d.phase) * 0.15) * dt;
      if (d.y < yAt(w.bottom - 0.1, d.z) || d.x > w.viewW / 2 + 0.6) resetLeaf(d, false);
      placeLeaf(d, i, t);
    }
    falling.instanceMatrix.needsUpdate = true;
  };

  return { layout, step };
}
