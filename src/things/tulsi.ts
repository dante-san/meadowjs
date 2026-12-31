import { BoxGeometry, Group, IcosahedronGeometry, Mesh } from "three";
import { bake } from "../core/bake";
import { mat, shadowy } from "../core/env";

// A holy basil plant in a clay pot
export function makeTulsi() {
  const g = new Group();
  const pot = shadowy(new Mesh(new BoxGeometry(0.2, 0.18, 0.2), mat("#c2410c")));
  pot.position.y = 0.09;
  g.add(pot);
  const bush = shadowy(new Mesh(new IcosahedronGeometry(0.14, 0), mat("#2f6b34")));
  bush.position.y = 0.28;
  bush.scale.y = 1.3;
  g.add(bush);
  return bake(g);
}
