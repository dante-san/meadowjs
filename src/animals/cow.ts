import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, Mesh } from "three";
import { mat, shadowy } from "../core/env";
import type { AnimalKind } from "../registry";
import { stroll } from "./walk";

const HIDES = ["#f5efe2", "#d9b38c", "#8a5a3c", "#efe3cf"];

const make = (n: number) => {
  const cow = new Group();
  const hide = mat(HIDES[n]);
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
  return { object: cow, moving: [head, tail, ...legs.map((l) => l.hip)], head, tail, legs, wait: 1 + n * 3 };
};

// Simple blocky cows, the white one in front; they walk, stop to graze, walk on
export const cows: AnimalKind<ReturnType<typeof make>> = {
  many: { calm: 1, lively: 2, most: 4, sameOnPhones: true },
  at: [0.45, -0.55, -1.0, 0.2],
  make,
  // the white one keeps past where the singers walk
  room: (w, n, from, to) => [n || !w.walk ? from : Math.min(w.walk.max + 0.9, to - 1.5), to],
  move: (c, now) => {
    stroll(c, now, { speed: [0.16, 0.16], pace: 4.16, rest: [4, 6], hop: 0.8, turn: 2.5, stop: 2.5 });
    const swing = Math.sin(c.step) * 0.35 * c.go;
    c.legs.forEach(({ hip, phase }) => (hip.rotation.z = phase ? -swing : swing));
    const graze = (1 - c.go) * Math.max(0, Math.sin(now.t * 0.6 + c.n * 2));
    c.head.rotation.z = -0.5 - graze * 0.5 + c.go * 0.35; // head down to graze, up to walk
    c.tail.rotation.x = Math.sin(now.t * 2 + c.n) * 0.4;
  },
};
