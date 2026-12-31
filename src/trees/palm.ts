import { CylinderGeometry, DoubleSide, Group, Mesh, SphereGeometry } from "three";
import { mat, shadowy } from "../core/env";
import { archedLeaf } from "./leaves";
import type { TreeKind } from "../registry";

const FROND = archedLeaf(0.62, 0.14, 0.42, (t) => 0.11 * Math.sin(Math.PI * Math.min(1, 0.15 + t)), 0.6, 16);
const DEAD_FROND = archedLeaf(0.5, 0.02, 0.45, (t) => 0.08 * Math.sin(Math.PI * Math.min(1, 0.15 + t)), 0.6, 12);

// A coconut palm: a tall slim ringed trunk curving up, a crown of long arching feathery fronds,
// a couple of old brown ones hanging, and a bunch of coconuts
export const palm: TreeKind = {
  make: (scale, seed) => {
    const tree = new Group();
    const barkA = mat("#8a6a45");
    const barkB = mat("#73573a");
    const lean = 0.035 + (seed % 4) * 0.025;
    const side = seed % 2 ? 1 : -1;
    let x = 0;
    let y = 0;
    for (let i = 0; i < 10; i++) {
      const a = lean * i * side;
      const r = 0.045 - i * 0.0017;
      const seg = shadowy(new Mesh(new CylinderGeometry(r * 0.92, i ? r : r * 1.35, 0.17, 7), i % 2 ? barkA : barkB));
      seg.position.set(x + Math.sin(a) * 0.085, y + Math.cos(a) * 0.085, 0);
      seg.rotation.z = -a;
      x += Math.sin(a) * 0.17;
      y += Math.cos(a) * 0.17;
      tree.add(seg);
    }
    const crown = new Group();
    crown.position.set(x, y, 0);
    const greens = [mat("#3f8a3a", { side: DoubleSide }), mat("#4f9a42", { side: DoubleSide })];
    for (let i = 0; i < 11; i++) {
      const frond = shadowy(new Mesh(FROND, greens[i % 2]));
      frond.rotation.set(0, (i / 11) * Math.PI * 2 + seed, 0.35 - (i % 3) * 0.18, "YZX");
      crown.add(frond);
    }
    const dead = mat("#9a7b45", { side: DoubleSide });
    for (let i = 0; i < 2; i++) {
      const frond = new Mesh(DEAD_FROND, dead);
      frond.rotation.set(0, seed * 1.3 + i * 2.6, -0.5, "YZX");
      frond.position.y = -0.04;
      crown.add(frond);
    }
    for (let i = 0; i < 5; i++) {
      const nut = new Mesh(new SphereGeometry(0.038, 7, 5), mat(i % 2 ? "#6b4a2a" : "#6f7a2c"));
      nut.position.set(Math.cos(i * 1.3 + seed) * 0.05, -0.06 - (i % 2) * 0.03, Math.sin(i * 1.3 + seed) * 0.05);
      crown.add(nut);
    }
    tree.add(crown);
    tree.scale.setScalar(scale);
    return { tree, crown };
  },
};
