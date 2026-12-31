import { BoxGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group, InstancedMesh, Mesh, MeshBasicMaterial, Object3D, SphereGeometry, Sprite, type SpriteMaterial } from "three";
import { bake } from "../core/bake";
import { mat, shadowy } from "../core/env";

// --- Life on the water ------------------------------------------------------------------------------
// An egret: white, long legs, an S-shaped neck and a yellow bill; bow towards +x. Its wings fold
// down along its sides and open to fly.
export function makeEgret() {
  const bird = new Group();
  const white = mat("#f8f8f4");
  const body = shadowy(new Mesh(new SphereGeometry(0.05, 8, 6), white));
  body.scale.set(1.6, 0.9, 0.85);
  body.position.y = 0.2;
  body.rotation.z = 0.25;
  bird.add(body);
  const neck = new Group();
  neck.position.set(0.06, 0.22, 0);
  const lower = shadowy(new Mesh(new CylinderGeometry(0.012, 0.016, 0.1, 5), white));
  lower.position.set(0.012, 0.05, 0);
  lower.rotation.z = -0.3;
  const upper = shadowy(new Mesh(new CylinderGeometry(0.011, 0.012, 0.08, 5), white));
  upper.position.set(0.008, 0.12, 0);
  upper.rotation.z = 0.35;
  const head = new Group();
  head.position.set(0.0, 0.165, 0);
  head.add(new Mesh(new SphereGeometry(0.02, 7, 5), white));
  const bill = new Mesh(new ConeGeometry(0.006, 0.07, 4), mat("#e8b923"));
  bill.position.x = 0.045;
  bill.rotation.z = -Math.PI / 2;
  head.add(bill);
  neck.add(lower, upper, head);
  bird.add(neck);
  const legs = new Group();
  for (const z of [0.015, -0.015]) {
    const leg = new Mesh(new CylinderGeometry(0.005, 0.005, 0.17, 4), mat("#2a2a2a"));
    leg.position.set(-0.01, 0.085, z);
    legs.add(leg);
  }
  bird.add(legs);
  const wings = [1, -1].map((side) => {
    const pivot = new Group();
    pivot.position.set(0, 0.225, side * 0.035);
    const wing = shadowy(new Mesh(new BoxGeometry(0.13, 0.006, 0.12), white));
    wing.position.set(-0.01, 0, side * 0.06);
    pivot.add(wing);
    bird.add(pivot);
    return { pivot, side };
  });
  bake(bird, [neck, legs, ...wings.map((w) => w.pivot)]);
  return { bird, neck, legs, wings };
}

// A duck swimming, bow towards +x; a duckling is smaller and yellow
export function makeDuck(duckling: boolean) {
  const duck = new Group();
  const body = shadowy(new Mesh(new SphereGeometry(0.035, 8, 6), mat(duckling ? "#e3c85a" : "#7a6650")));
  body.scale.set(1.6, 0.75, 1);
  body.position.y = 0.02;
  duck.add(body);
  const tail = new Mesh(new ConeGeometry(0.018, 0.04, 5), mat(duckling ? "#e3c85a" : "#5f4d3a"));
  tail.position.set(-0.055, 0.035, 0);
  tail.rotation.z = 2.0;
  duck.add(tail);
  const head = shadowy(new Mesh(new SphereGeometry(0.021, 7, 5), mat(duckling ? "#ecd56c" : "#3f5a3a")));
  head.position.set(0.045, 0.058, 0);
  duck.add(head);
  const bill = new Mesh(new BoxGeometry(0.026, 0.008, 0.015), mat("#e08a2a"));
  bill.position.set(0.069, 0.052, 0);
  duck.add(bill);
  duck.scale.setScalar(duckling ? 0.8 : 1.35);
  return bake(duck);
}

// Small clay lamps (diyas) floating on leaves, their flames glowing: one shape drawn many times.
// `put` says where lamp i is, how far it has turned, and how big its flame and glow are now.
export function makeDiyas(count: number, glowMat: SpriteMaterial) {
  const diyas = new Group();
  const plates = new InstancedMesh(new CircleGeometry(0.045, 8).rotateX(-Math.PI / 2).translate(0, 0.003, 0), mat("#3f7a34", { side: DoubleSide }), count);
  const bowls = new InstancedMesh(new CylinderGeometry(0.026, 0.017, 0.016, 8).translate(0, 0.011, 0), mat("#b5532a"), count);
  const flames = new InstancedMesh(new ConeGeometry(0.007, 0.024, 5), new MeshBasicMaterial({ color: "#ffd27a" }), count);
  const shapes = [plates, bowls, flames];
  shapes.forEach((m) => (m.frustumCulled = false)); // they drift all over the river
  const glows = Array.from({ length: count }, () => new Sprite(glowMat));
  diyas.add(...shapes, ...glows);
  const at = new Object3D();
  const put = (i: number, x: number, y: number, z: number, turn: number, flame: number, glow: number) => {
    at.position.set(x, y, z);
    at.rotation.y = turn;
    at.scale.y = 1;
    at.updateMatrix();
    plates.setMatrixAt(i, at.matrix);
    bowls.setMatrixAt(i, at.matrix);
    at.position.y = y + 0.03;
    at.scale.y = flame;
    at.updateMatrix();
    flames.setMatrixAt(i, at.matrix);
    glows[i].position.set(x, y + 0.032, z);
    glows[i].scale.setScalar(glow);
    shapes.forEach((m) => (m.instanceMatrix.needsUpdate = true));
  };
  return { diyas, put };
}

// Lotus leaves (flat, with a notch) and lotus flowers (petals and a golden heart), many drawn at once
export const PAD_GEO = new CircleGeometry(0.075, 12, 0.35, Math.PI * 2 - 0.35).rotateX(-Math.PI / 2);
export const PETAL_GEO = new SphereGeometry(0.028, 6, 4).scale(0.5, 1.5, 0.25).translate(0, 0.038, 0);
