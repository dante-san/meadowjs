import { ConeGeometry, CylinderGeometry, Group, Mesh } from "three";
import { mat, shadowy } from "../core/env";
import type { TreeKind } from "../registry";

// A tall slim ashoka (the mast tree): a column of drooping dark green tiers
export const ashoka: TreeKind = {
  make: (scale, seed) => {
    const tree = new Group();
    const trunk = shadowy(new Mesh(new CylinderGeometry(0.025, 0.04, 0.3, 5), mat("#5a3d24")));
    trunk.position.y = 0.15;
    tree.add(trunk);
    const crown = new Group();
    for (let i = 0; i < 6; i++) {
      const tier = shadowy(new Mesh(new ConeGeometry(0.2 - i * 0.022, 0.32, 7), mat(i % 2 ? "#2c5f30" : "#356b36")));
      tier.position.y = 0.32 + i * 0.19;
      tier.rotation.y = seed + i;
      crown.add(tier);
    }
    tree.add(crown);
    tree.scale.setScalar(scale);
    return { tree, crown };
  },
};
