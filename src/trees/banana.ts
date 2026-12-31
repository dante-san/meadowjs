import { ConeGeometry, CylinderGeometry, DoubleSide, Group, Mesh } from "three";
import { mat, shadowy } from "../core/env";
import { archedLeaf } from "./leaves";
import type { TreeKind } from "../registry";

const BANANA_LEAF = archedLeaf(0.5, 0.2, 0.22, (t) => 0.14 * Math.pow(Math.sin(Math.PI * t), 0.6), 0, 10);
const TORN_LEAF = archedLeaf(0.46, 0.16, 0.26, (t) => 0.13 * Math.pow(Math.sin(Math.PI * t), 0.6), 0.35, 10);

// A clump of banana plants: soft green stems, big paddle leaves arching out (one or two torn or
// yellowing), and on the biggest a hanging bunch of green bananas with its purple flower
export const banana: TreeKind = {
  small: true,
  make: (scale, seed) => {
    const tree = new Group();
    const crown = new Group(); // the whole clump sways a little, from the ground
    const stemMat = mat("#8a9a3e");
    const leafMats = [mat("#7cb342", { side: DoubleSide }), mat("#8bc34a", { side: DoubleSide }), mat("#b5b348", { side: DoubleSide })];
    const plants = [
      [0, 0, 1],
      [0.16, 0.08, 0.72],
      [-0.12, -0.1, 0.6],
    ].slice(0, 2 + (seed % 2));
    plants.forEach(([px, pz, size], k) => {
      const plant = new Group();
      plant.position.set(px, 0, pz);
      plant.scale.setScalar(size);
      plant.rotation.y = seed + k * 2;
      const stem = shadowy(new Mesh(new CylinderGeometry(0.04, 0.06, 0.46, 7), stemMat));
      stem.position.y = 0.23;
      plant.add(stem);
      for (let i = 0; i < 7; i++) {
        const old = i === 6;
        const leaf = shadowy(new Mesh(i % 3 === 2 ? TORN_LEAF : BANANA_LEAF, leafMats[old ? 2 : i % 2]));
        leaf.position.y = 0.44;
        leaf.rotation.set(0, (i / 7) * Math.PI * 2 + k, old ? -0.4 : 0.55 - (i % 3) * 0.2, "YZX");
        plant.add(leaf);
      }
      if (k === 0) {
        // the bunch, hanging from a bent stalk, and the purple flower at its tip
        const stalk = new Mesh(new CylinderGeometry(0.01, 0.01, 0.18, 4), stemMat);
        stalk.position.set(0.07, 0.38, 0);
        stalk.rotation.z = -0.9;
        plant.add(stalk);
        const fruit = mat("#a8b83a");
        for (let i = 0; i < 9; i++) {
          const finger = new Mesh(new CylinderGeometry(0.011, 0.009, 0.06, 4), fruit);
          const a = (i % 3) * 2.1;
          finger.position.set(0.13 + Math.cos(a) * 0.025, 0.31 - Math.floor(i / 3) * 0.035, Math.sin(a) * 0.025);
          finger.rotation.z = 0.4;
          plant.add(finger);
        }
        const bud = new Mesh(new ConeGeometry(0.022, 0.06, 6), mat("#6d2448"));
        bud.position.set(0.14, 0.2, 0);
        bud.rotation.z = Math.PI;
        plant.add(bud);
      }
      crown.add(plant);
    });
    tree.add(crown);
    tree.scale.setScalar(scale);
    return { tree, crown };
  },
};
