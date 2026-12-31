import { Group, IcosahedronGeometry, Mesh, SphereGeometry } from "three";
import { mat, shadowy } from "../core/env";
import { LEAF_GREENS } from "./leaves";
import type { TreeKind } from "../registry";

// A small round bush, some with pink flowers
export const bush: TreeKind = {
  small: true,
  make: (scale, seed) => {
    const tree = new Group();
    const crown = new Group();
    [
      [0, 0.16, 0, 0.18],
      [0.15, 0.11, 0.04, 0.13],
      [-0.14, 0.12, -0.03, 0.14],
    ].forEach(([x, y, z, r], i) => {
      const leaf = shadowy(new Mesh(new IcosahedronGeometry(r, 0), mat(LEAF_GREENS[(i + seed) % LEAF_GREENS.length])));
      leaf.position.set(x, y, z);
      leaf.rotation.set(seed, i, 0);
      crown.add(leaf);
    });
    if (seed % 2) {
      for (let i = 0; i < 6; i++) {
        const bloom = new Mesh(new SphereGeometry(0.03, 5, 4), mat("#e0559a"));
        const a = i * 1.1 + seed;
        bloom.position.set(Math.cos(a) * 0.16, 0.14 + (i % 3) * 0.06, Math.sin(a) * 0.1 + 0.08);
        crown.add(bloom);
      }
    }
    tree.add(crown);
    tree.scale.setScalar(scale);
    return { tree, crown };
  },
};
