import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, Mesh } from "three";
import { mat, shadowy } from "../core/env";
import type { AnimalKind } from "../registry";
import { stroll } from "./walk";

const make = (n: number) => {
  const fawn = n === 2 || n === 4; // smaller, no antlers
  const deer = new Group();
  const coat = mat("#b5713a");
  const pale = mat("#f3e6d2");
  const body = new Group();
  const trunk = shadowy(new Mesh(new BoxGeometry(0.34, 0.13, 0.12), coat));
  trunk.position.y = 0.3;
  body.add(trunk);
  const belly = new Mesh(new BoxGeometry(0.28, 0.03, 0.1), pale);
  belly.position.y = 0.235;
  body.add(belly);
  for (let i = 0; i < 8; i++) {
    for (const z of [0.061, -0.061]) {
      const spot = new Mesh(new BoxGeometry(0.022, 0.022, 0.004), pale);
      spot.position.set(-0.13 + i * 0.035, 0.31 + (i % 2) * 0.03, z);
      body.add(spot);
    }
  }
  const tail = new Mesh(new BoxGeometry(0.04, 0.05, 0.03), pale);
  tail.position.set(-0.18, 0.33, 0);
  tail.rotation.z = 0.5;
  body.add(tail);
  const neck = shadowy(new Mesh(new CylinderGeometry(0.028, 0.035, 0.16, 5), coat));
  neck.position.set(0.17, 0.39, 0);
  neck.rotation.z = -0.55;
  body.add(neck);
  const head = new Group();
  head.position.set(0.22, 0.46, 0);
  const face = shadowy(new Mesh(new BoxGeometry(0.11, 0.055, 0.055), coat));
  face.position.x = 0.04;
  head.add(face);
  const nose = new Mesh(new BoxGeometry(0.02, 0.03, 0.04), mat("#3a2a1e"));
  nose.position.x = 0.1;
  head.add(nose);
  for (const z of [0.03, -0.03]) {
    const ear = new Mesh(new ConeGeometry(0.018, 0.06, 4), coat);
    ear.position.set(-0.01, 0.04, z * 1.4);
    ear.rotation.x = z > 0 ? 0.6 : -0.6;
    head.add(ear);
    if (!fawn) {
      const beam = new Mesh(new CylinderGeometry(0.005, 0.007, 0.16, 4), mat("#d8c7a0"));
      beam.position.set(-0.02, 0.1, z);
      beam.rotation.set(z > 0 ? 0.3 : -0.3, 0, 0.35);
      const tine = new Mesh(new CylinderGeometry(0.004, 0.005, 0.06, 4), mat("#d8c7a0"));
      tine.position.set(0.02, 0.07, z * 1.2);
      tine.rotation.z = -0.5;
      head.add(beam, tine);
    }
  }
  body.add(head);
  deer.add(body);
  // the two front legs swing together, and so do the two back legs
  const legs = [1, -1].map((front) => {
    const hip = new Group();
    for (const z of [0.04, -0.04]) {
      const leg = shadowy(new Mesh(new CylinderGeometry(0.014, 0.011, 0.24, 4), coat));
      leg.position.set(0, -0.12, z);
      hip.add(leg);
    }
    hip.position.set(front * 0.13, 0.25, 0);
    body.add(hip);
    return { hip, front };
  });
  if (fawn) deer.scale.setScalar(0.7);
  return { object: deer, moving: [body, head, ...legs.map((l) => l.hip)], body, head, legs, wait: 2 + n * 2.5, hop: 0.06, stride: 0 };
};

// Spotted deer (chital): they graze a while, then bound off to somewhere new, in springy strides
// with now and then a big leap, legs reaching out in the air and gathered on landing
export const deer: AnimalKind<ReturnType<typeof make>> = {
  many: { calm: 1, lively: 3, most: 5 },
  at: [-1.2, -1.75, -1.45, -2.1, -0.85],
  make,
  move: (d, now) => {
    stroll(d, now, { speed: [0.1, 1.05], pace: 10, far: 1.5, hop: 1.5, turn: 5, near: 0.05 });
    const stride = Math.floor(d.step / Math.PI);
    if (stride !== d.stride) {
      d.stride = stride;
      d.hop = now.rand() < 0.18 ? 0.26 : 0.07; // now and then a big leap
    }
    const air = Math.sin(d.step % Math.PI); // 0 on the ground, 1 at the top of a stride
    d.object.position.y = air * d.hop * d.go;
    d.body.rotation.z = Math.cos(d.step % Math.PI) * (d.hop > 0.1 ? 0.22 : 0.1) * d.go;
    const reach = d.go * (-0.3 + 1.05 * air);
    d.legs.forEach(({ hip, front }) => (hip.rotation.z = front * reach));
    const graze = (1 - d.go) * Math.max(0, Math.sin(now.t * 0.5 + d.n * 2.3));
    d.head.rotation.z = -graze * 1.1 + d.go * 0.15;
  },
};
