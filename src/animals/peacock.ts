import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, InstancedMesh, Mesh, Object3D, SphereGeometry } from "three";
import { bake } from "../core/bake";
import { mat, shadowy } from "../core/env";
import type { AnimalKind } from "../registry";
import { heading, newTarget, turnTo } from "./walk";

// A blue body and neck, a crest, and a long train that opens into a fan of eyed feathers
const make = (n: number) => {
  const bird = new Group();
  const blue = mat("#1e4fa8");
  const body = shadowy(new Mesh(new SphereGeometry(0.065, 8, 6), blue));
  body.scale.set(1.4, 1, 1);
  body.position.y = 0.16;
  bird.add(body);
  const neck = shadowy(new Mesh(new CylinderGeometry(0.02, 0.03, 0.13, 6), blue));
  neck.position.set(0.07, 0.24, 0);
  neck.rotation.z = -0.35;
  bird.add(neck);
  const head = new Group();
  head.position.set(0.1, 0.31, 0);
  head.add(new Mesh(new SphereGeometry(0.028, 7, 5), blue));
  const beak = new Mesh(new ConeGeometry(0.008, 0.03, 4), mat("#c9b08a"));
  beak.position.x = 0.035;
  beak.rotation.z = -Math.PI / 2;
  head.add(beak);
  for (let i = 0; i < 3; i++) {
    const quill = new Mesh(new CylinderGeometry(0.002, 0.002, 0.045, 3), blue);
    quill.position.set(-0.005, 0.045, (i - 1) * 0.008);
    quill.rotation.z = 0.2;
    const tip = new Mesh(new SphereGeometry(0.007, 4, 3), blue);
    tip.position.set(-0.01, 0.07, (i - 1) * 0.008);
    head.add(quill, tip);
  }
  bird.add(head);
  const legs = [0.025, -0.025].map((z, i) => {
    const hip = new Group();
    const leg = new Mesh(new CylinderGeometry(0.006, 0.006, 0.11, 4), mat("#9a8a74"));
    leg.position.y = -0.055;
    hip.add(leg);
    hip.position.set(0, 0.11, z);
    bird.add(hip);
    return { hip, phase: i * Math.PI };
  });
  const featherMat = mat("#2f7d4a");
  const eyeMat = mat("#1d3f8f");
  const ringMat = mat("#d4a017");
  // one feather, drawn 13 times
  const vane = new Mesh(new BoxGeometry(0.03, 0.36, 0.004), featherMat);
  vane.position.y = 0.18;
  const ring = new Mesh(new SphereGeometry(0.03, 6, 4), ringMat);
  ring.scale.z = 0.25;
  ring.position.y = 0.34;
  const eye = new Mesh(new SphereGeometry(0.018, 6, 4), eyeMat);
  eye.scale.z = 0.3;
  eye.position.set(0, 0.34, 0.006);
  const feather = bake(new Group().add(vane, ring, eye)).children[0] as Mesh;
  const FEATHERS = 13;
  const fan = new InstancedMesh(feather.geometry, feather.material, FEATHERS);
  fan.position.set(-0.08, 0.17, 0);
  fan.frustumCulled = false; // it grows a lot when it opens
  bird.add(fan);
  const at = new Object3D();
  // open: 0 folded behind … 1 a full fan
  const spread = (open: number, shiver: number) => {
    for (let i = 0; i < FEATHERS; i++) {
      at.rotation.set((-1.35 + (i / (FEATHERS - 1)) * 2.7) * open + shiver, 0, Math.PI / 2 + 0.15 + (0.3 - Math.PI / 2 - 0.15) * open);
      at.updateMatrix();
      fan.setMatrixAt(i, at.matrix);
    }
    fan.instanceMatrix.needsUpdate = true;
  };
  bird.scale.setScalar(1.35);
  return { object: bird, moving: [head, ...legs.map((l) => l.hip)], head, legs, spread, wait: 1.5 + n * 3, open: 0, show: 0 };
};

// Peacocks walk a little, peck, and now and then turn to face us and open the fan, with a shiver of
// the feathers, then fold it and walk on
export const peacocks: AnimalKind<ReturnType<typeof make>> = {
  many: { calm: 1, lively: 2, most: 3 },
  at: [0.76, 0.72, 0.68],
  make,
  room: (w, _, from, to) => [w.walk && w.walk.max + 0.6 < to - 1.5 ? w.walk.max + 0.6 : from, to],
  move: (p, { dt, t, rand }) => {
    const dx = p.target - p.x;
    let want = heading(dx);
    if (p.wait > 0) {
      p.wait -= dt;
      p.go = Math.max(0, p.go - dt * 3);
      if (p.show > 0) {
        p.show -= dt;
        want = -Math.PI / 2; // face us to show the fan
      }
      if (p.wait <= 0) p.target = newTarget(p, rand, 0.4);
    } else if (Math.abs(dx) < 0.02) {
      p.wait = 3 + rand() * 5;
      if (rand() < 0.45) p.show = p.wait - 0.8;
    } else if (Math.abs(want - p.yaw) < 0.3) {
      p.x += Math.sign(dx) * Math.min(Math.abs(dx), 0.07 * dt);
      p.step += dt * 9;
      p.go = Math.min(1, p.go + dt * 3);
    }
    p.yaw = turnTo(p.yaw, want, dt * 3);
    p.open += ((p.show > 0 ? 1 : 0) - p.open) * Math.min(1, dt * 2.5);
    p.spread(p.open, p.open > 0.9 ? Math.sin(t * 40) * 0.02 : 0);
    const swing = Math.sin(p.step) * 0.5 * p.go;
    p.legs.forEach(({ hip, phase }) => (hip.rotation.z = phase ? -swing : swing));
    const peck = (1 - p.go) * (1 - p.open) * Math.max(0, Math.sin(t * 2.2 + p.n * 3)) ** 3;
    p.head.position.y = 0.31 - peck * 0.12;
    p.head.position.x = 0.1 + peck * 0.05;
  },
};
