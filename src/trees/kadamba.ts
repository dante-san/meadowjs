import { CylinderGeometry, Group, IcosahedronGeometry, Mesh, SphereGeometry } from "three";
import { mat, shadowy } from "../core/env";
import { LEAF_GREENS } from "./leaves";
import type { TreeKind } from "../registry";

// A kadamba: a round leafy crown with a few round yellow flowers
export const kadamba: TreeKind = {
  make: (scale, seed) => {
    const tree = new Group();
    const trunk = shadowy(new Mesh(new CylinderGeometry(0.05, 0.08, 0.6, 6), mat("#6b4226")));
    trunk.position.y = 0.3;
    tree.add(trunk);
    const crown = new Group();
    const blobs = [
      [0, 0.85, 0, 0.42],
      [0.28, 0.75, 0.05, 0.3],
      [-0.27, 0.78, -0.05, 0.32],
      [0.05, 1.12, 0, 0.3],
    ];
    blobs.forEach(([x, y, z, r], i) => {
      const leaf = shadowy(new Mesh(new IcosahedronGeometry(r, 0), mat(LEAF_GREENS[(i + seed) % LEAF_GREENS.length])));
      leaf.position.set(x, y, z);
      leaf.rotation.set(seed, i, seed * 0.5);
      crown.add(leaf);
    });
    // a few round yellow kadamba flowers
    for (let i = 0; i < 4; i++) {
      const bloom = new Mesh(new SphereGeometry(0.045, 6, 5), mat("#f5c518", { emissive: "#6b4f00", emissiveIntensity: 0.15 }));
      const a = seed * 2 + i * 1.7;
      bloom.position.set(Math.cos(a) * 0.36, 0.8 + (i % 2) * 0.25, Math.sin(a) * 0.2 + 0.25);
      crown.add(bloom);
    }
    tree.add(crown);
    tree.scale.setScalar(scale);
    return { tree, crown };
  },
};
