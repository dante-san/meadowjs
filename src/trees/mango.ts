import { CylinderGeometry, Group, IcosahedronGeometry, Mesh } from "three";
import { mat, shadowy } from "../core/env";
import type { TreeKind } from "../registry";

// A big old mango tree: a thick trunk and a broad, dark, rounded crown
export const mango: TreeKind = {
  make: (scale, seed) => {
    const tree = new Group();
    const trunk = shadowy(new Mesh(new CylinderGeometry(0.07, 0.11, 0.55, 6), mat("#5b3a22")));
    trunk.position.y = 0.27;
    tree.add(trunk);
    const crown = new Group();
    const greens = ["#2f6b34", "#3a7a3a", "#285f2e"];
    [
      [0, 0.85, 0, 0.42],
      [0.38, 0.72, 0.08, 0.34],
      [-0.38, 0.74, -0.06, 0.35],
      [0.18, 1.05, -0.1, 0.32],
      [-0.16, 1.02, 0.12, 0.3],
      [0, 0.7, 0.28, 0.3],
    ].forEach(([x, y, z, r], i) => {
      const leaf = shadowy(new Mesh(new IcosahedronGeometry(r, 0), mat(greens[(i + seed) % greens.length])));
      leaf.position.set(x, y, z);
      leaf.scale.y = 0.8;
      leaf.rotation.set(seed, i, 0);
      crown.add(leaf);
    });
    tree.add(crown);
    tree.scale.setScalar(scale);
    return { tree, crown };
  },
};
