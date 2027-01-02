import { AdditiveBlending, Color, DoubleSide, Group, InstancedMesh, Object3D, SphereGeometry, SpriteMaterial } from "three";
import { mat } from "../core/env";
import type { Part, World } from "../core/world";
import { glowTexture } from "../land/sky";
import type { Counts } from "../options";
import { PAD_GEO, PETAL_GEO, makeDiyas, makeDuck, makeEgret } from "../things/water";

interface Spot {
  x: number;
  z: number;
  yaw: number;
}

export function water(w: World, counts: Counts): Part {
  // Life on the water: egrets fishing in the shallows (now and then one flies to a new spot),
  // ducks paddling along the banks, beds of lotus by the banks, and small lamps (diyas) floating
  // slowly downstream, glowing (brighter at night)
  const egrets = [0, 1, 2, 3, 4].slice(0, counts.egrets).map((i) => {
    const e = makeEgret();
    w.put("egrets", e.bird);
    return { ...e, d: 0, side: i % 2 ? 1 : -1, x: 0, z: 0, yaw: 0, wait: 8 + i * 7, flying: false, u: 0, from: null as Spot | null, to: null as Spot | null, placed: false };
  });
  // flocks of three (a duck and her ducklings) and two (a pair) in turn
  const kindsOf = [];
  for (let left = counts.ducks, i = 0; left > 0 && i < 4; i++) {
    const kinds = (i % 2 ? [false, false] : [false, true, true]).slice(0, left);
    kindsOf.push(kinds);
    left -= kinds.length;
  }
  const flocks = kindsOf.map((kinds, i) => {
      const ducks = kinds.map((duckling) => {
        const duck = makeDuck(duckling);
        w.put("ducks", duck);
        return duck;
      });
      return { ducks, d: 0, dir: i % 2 ? -1 : 1, min: 0, max: 1, off: 0, placed: false };
    });
  const PADS = counts.lotus * 5;
  const BLOOMS = Math.ceil(counts.lotus * 1.5);
  const lotusPads = new InstancedMesh(PAD_GEO, mat("#ffffff", { side: DoubleSide }), PADS);
  const lotusPetals = new InstancedMesh(PETAL_GEO, mat("#f6a3c0"), BLOOMS * 8);
  const lotusHearts = new InstancedMesh(new SphereGeometry(0.017, 6, 4), mat("#f5c518"), BLOOMS);
  lotusPads.receiveShadow = true;
  w.put("lotus", new Group().add(lotusPads, lotusPetals, lotusHearts), { no: ["size", "on"], recolor: (c) => lotusPetals.material.color.set(c) });
  const padColors = ["#4f9a42", "#3f8a3a", "#5aa64a"].map((c) => new Color(c));
  const diyaGlow = new SpriteMaterial({ map: glowTexture(), color: "#ffb347", blending: AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 });
  const lamps = makeDiyas(counts.diyas, diyaGlow);
  if (counts.diyas) w.put("diyas", lamps.diyas, { no: ["size", "on"], recolor: (c) => diyaGlow.color.set(c) });
  const diyas = Array.from({ length: counts.diyas }, (_, i) => {
    return { d: 0, off: (((i * 0.618) % 1) - 0.5) * 0.36, spin: (i % 2 ? 1 : -1) * (0.2 + (i % 3) * 0.1) };
  });
  const waterDummy = new Object3D();

  const layout = () => {
    // life on the water (see moveWater): lotus beds by the banks, off the boat's way and clear
    // of the ghat; the egrets' and ducks' spots; the lamps spread along the whole river
    const toSteps = w.lens[w.toGhat - 1];
    let pads = 0;
    let lotuses = 0;
    const beds = Math.min(counts.lotus, Math.max(4, Math.round(toSteps / 2.6)));
    for (let k = 0; k < beds; k++) {
      const d = 0.6 + ((k * 0.618 + 0.13) % 1) * Math.max(0.5, toSteps - 2.0);
      const side = k % 2 ? 1 : -1;
      for (let j = 0; j < 5 && pads < PADS; j++) {
        const along = d + (j - 2) * 0.1 + (((j * 37) % 5) - 2) * 0.012;
        const off = side * (w.riverAt(along, 0).half - 0.095 - ((j * 0.37 + k * 0.11) % 1) * 0.06);
        const q = w.riverAt(along, off);
        waterDummy.position.set(q.x, 0.0135 + j * 0.0003, q.z);
        waterDummy.rotation.set(0, k * 1.7 + j * 2.3, 0);
        waterDummy.scale.setScalar(0.75 + ((j * 0.29 + k * 0.13) % 1) * 0.5);
        waterDummy.updateMatrix();
        lotusPads.setMatrixAt(pads, waterDummy.matrix);
        lotusPads.setColorAt(pads, padColors[(j + k) % 3]);
        pads++;
        if ((j === 1 || (j === 3 && k % 2 === 0)) && lotuses < BLOOMS) {
          waterDummy.scale.setScalar(1);
          waterDummy.position.set(q.x, 0.026, q.z);
          waterDummy.rotation.set(0, 0, 0);
          waterDummy.updateMatrix();
          lotusHearts.setMatrixAt(lotuses, waterDummy.matrix);
          for (let r = 0; r < 8; r++) {
            const inner = r >= 5;
            waterDummy.position.set(q.x, 0.015, q.z);
            waterDummy.rotation.set(inner ? 0.35 : 1.0, (inner ? (r - 5) / 3 + 0.5 : r / 5) * Math.PI * 2 + k, 0, "YXZ");
            waterDummy.scale.setScalar(inner ? 0.8 : 1);
            waterDummy.updateMatrix();
            lotusPetals.setMatrixAt(lotuses * 8 + r, waterDummy.matrix);
          }
          lotuses++;
        }
      }
    }
    lotusPads.count = pads;
    lotusHearts.count = lotuses;
    lotusPetals.count = lotuses * 8;
    [lotusPads, lotusHearts, lotusPetals].forEach((m) => (m.instanceMatrix.needsUpdate = true));
    if (lotusPads.instanceColor) lotusPads.instanceColor.needsUpdate = true;
    egrets.forEach((e, i) => {
      if (e.placed && !e.flying && e.d < toSteps - 1.2) return;
      e.d = toSteps * [0.22, 0.52, 0.8, 0.36, 0.66][i];
      e.flying = false;
      e.placed = true;
    });
    flocks.forEach((f, i) => {
      f.min = toSteps * [0.3, 0.62, 0.08, 0.46][i];
      f.max = Math.min(toSteps - 1.4, f.min + 3.5);
      f.off = (i % 2 ? 1 : -1) * 0.13;
      if (!f.placed || f.d < f.min || f.d > f.max) {
        f.d = (f.min + f.max) / 2;
        f.placed = true;
      }
    });
    diyas.forEach((y, i) => (y.d = (Math.floor(i / 2) / Math.ceil(diyas.length / 2) + (i % 2) * 0.006 + ((i * 0.37) % 1) * 0.02) * w.lens[w.lens.length - 1]));
  };

  // Life on the water: egrets fish and now and then fly off to a new spot; ducks paddle to and fro
  // along a bank, the ducklings in a line behind; the lamps drift downstream, flames flickering
  const egretSpot = (e: { d: number; side: number }): Spot => {
    const q = w.riverAt(e.d, e.side * (w.riverAt(e.d, 0).half - 0.03));
    return { x: q.x, z: q.z, yaw: Math.atan2(-q.dz, q.dx) + e.side * 0.6 };
  };
  const moveWater = (dt: number, t: number) => {
    const total = w.lens[w.lens.length - 1];
    const toSteps = w.lens[Math.max(0, w.toGhat - 1)];
    egrets.forEach((e, i) => {
      e.wait -= dt;
      if (e.flying && e.from && e.to) {
        e.u = Math.min(1, e.u + dt / 2.8);
        const u = e.u * e.u * (3 - 2 * e.u);
        e.bird.position.set(e.from.x + (e.to.x - e.from.x) * u, Math.sin(Math.PI * e.u) * 0.5, e.from.z + (e.to.z - e.from.z) * u);
        e.bird.rotation.y = Math.atan2(-(e.to.z - e.from.z), e.to.x - e.from.x);
        const flap = Math.sin(t * 11 + i);
        e.wings.forEach(({ pivot, side }) => (pivot.rotation.x = side * (0.3 - 0.9 * flap) * (e.u < 0.96 ? 1 : 0)));
        e.legs.rotation.z = 1.2 * Math.sin(Math.PI * e.u);
        e.neck.rotation.z = 0.5 * Math.sin(Math.PI * e.u);
        if (e.u >= 1) {
          e.flying = false;
          e.wait = 12 + w.rand() * 16;
        }
        return;
      }
      const at = egretSpot(e);
      e.bird.position.set(at.x, 0, at.z);
      e.bird.rotation.y = at.yaw;
      e.wings.forEach(({ pivot, side }) => (pivot.rotation.x = side * 1.3));
      e.legs.rotation.z = 0;
      const strike = Math.max(0, Math.sin(t * 0.7 + i * 2.1)) ** 6; // now and then a stab at a fish
      e.neck.rotation.z = -1.1 * strike;
      if (e.wait <= 0 && dt > 0) {
        e.from = at;
        e.d = 0.8 + w.rand() * Math.max(0.5, toSteps - 2.2);
        e.side = w.rand() < 0.5 ? 1 : -1;
        e.to = egretSpot(e);
        e.u = 0;
        e.flying = true;
      }
    });
    flocks.forEach((f) => {
      f.d += f.dir * 0.05 * dt;
      if (f.d > f.max || f.d < f.min) {
        f.dir = -f.dir;
        f.d = Math.min(f.max, Math.max(f.min, f.d));
      }
      f.ducks.forEach((duck, k) => {
        const q = w.riverAt(f.d - f.dir * k * 0.1, f.off);
        duck.position.set(q.x, 0.006 + Math.sin(t * 3 + k * 1.3) * 0.003, q.z);
        duck.rotation.y = Math.atan2(-q.dz * f.dir, q.dx * f.dir);
      });
    });
    diyas.forEach((y, i) => {
      y.d = (y.d + 0.04 * dt) % total;
      const q = w.riverAt(y.d, y.off * (w.riverAt(y.d, 0).half / 0.31));
      const flame = 1 + 0.25 * Math.sin(t * 17 + i * 3) * Math.sin(t * 5.3 + i);
      lamps.put(i, q.x, 0.01 + Math.sin(t * 1.6 + i) * 0.003, q.z, t * y.spin, flame, 0.16 * (1 + 0.1 * Math.sin(t * 13 + i * 2)));
    });
  };

  return { layout, step: moveWater, mood: (m) => void (diyaGlow.opacity = 0.6 + 0.4 * m.night) };
}
