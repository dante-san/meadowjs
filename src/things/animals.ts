import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, InstancedMesh, Mesh, Object3D, SphereGeometry } from "three";
import { bake } from "../core/bake";
import { mat, shadowy } from "../core/env";

// --- A spotted deer (chital), bow towards +x; legs swing from the hips; a fawn is smaller, no antlers
export function makeDeer(fawn) {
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
  bake(deer, [body, head, ...legs.map((l) => l.hip)]);
  return { deer, body, head, legs };
}

// --- A peacock, bow towards +x: a blue body and neck, a crest, and a long train that opens into
// a fan of eyed feathers
export function makePeacock() {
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
  bake(bird, [head, ...legs.map((l) => l.hip)]);
  return { bird, head, legs, spread };
}

// --- Cows: the simple blocky ones, a white and a brown; they walk, stop to graze, walk on ------------
export function makeCow(color) {
  const cow = new Group();
  const hide = mat(color);
  const body = new Group(); // everything above the legs
  const trunk = shadowy(new Mesh(new BoxGeometry(0.46, 0.22, 0.2), hide));
  trunk.position.y = 0.27;
  body.add(trunk);
  const hump = shadowy(new Mesh(new BoxGeometry(0.1, 0.07, 0.12), hide));
  hump.position.set(0.15, 0.4, 0);
  body.add(hump);
  const head = new Group();
  const face = shadowy(new Mesh(new BoxGeometry(0.15, 0.12, 0.12), hide));
  face.position.set(0.06, 0, 0);
  head.add(face);
  for (const z of [0.045, -0.045]) {
    const horn = new Mesh(new ConeGeometry(0.015, 0.08, 5), mat("#e7d8b8"));
    horn.position.set(0.02, 0.09, z);
    horn.rotation.z = -0.3;
    head.add(horn);
  }
  head.position.set(0.27, 0.32, 0);
  body.add(head);
  const tail = new Mesh(new CylinderGeometry(0.008, 0.008, 0.2, 4), hide);
  tail.position.set(-0.24, 0.24, 0);
  tail.rotation.z = 0.35;
  body.add(tail);
  cow.add(body);
  // legs swing from the top; front-left with back-right, front-right with back-left
  const legs = [
    [0.17, 0.07, 0],
    [0.17, -0.07, Math.PI],
    [-0.17, 0.07, Math.PI],
    [-0.17, -0.07, 0],
  ].map(([x, z, phase]) => {
    const hip = new Group();
    const leg = shadowy(new Mesh(new CylinderGeometry(0.025, 0.022, 0.18, 5), hide));
    leg.position.y = -0.09;
    hip.add(leg);
    hip.position.set(x, 0.18, z);
    cow.add(hip);
    return { hip, phase };
  });
  bake(cow, [body, head, tail, ...legs.map((l) => l.hip)]);
  return { cow, body, head, tail, legs };
}
