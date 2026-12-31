import { BoxGeometry, Color, ConeGeometry, CylinderGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial, Object3D, SphereGeometry, Vector3 } from "three";
import { bake } from "../core/bake";
import { mat, shadowy } from "../core/env";

// --- The ghat: a raised stone platform under the temple, with broad steps down into the river -----
export const GHAT_H = 0.15; // the platform's height; the temple stands on it
export const GHAT_STEPS = 6;
export const GHAT_TREAD = 0.1;
// s: the temple's scale; riverW: the river's width, 0 for no river (then no walkway or post). Built in the temple's own directions (it is turned), in scene units.
export function makeGhat(s: number, riverW: number) {
  const ghat = new Group();
  const stone = mat("#e3cfa8");
  const stoneDark = mat("#c9b089");
  const len = (3.55 + 0.45) * s;
  const wid = (1.45 + 0.45) * s;
  const cx = 0.88 * s;
  const cz = -0.05 * s;
  const platform = shadowy(new Mesh(new BoxGeometry(len, GHAT_H, wid), stone));
  platform.position.set(cx, GHAT_H / 2, cz);
  ghat.add(platform);
  const rim = shadowy(new Mesh(new BoxGeometry(len + 0.04, 0.035, wid + 0.04), stoneDark));
  rim.position.set(cx, GHAT_H - 0.0175, cz);
  ghat.add(rim);

  // broad steps from the temple's entrance end down into the water, light and dark in turn
  const xEnd = cx + len / 2;
  const stepW = wid * 0.9;
  const drop = (GHAT_H + 0.05) / GHAT_STEPS;
  for (let i = 0; i < GHAT_STEPS; i++) {
    const top = GHAT_H - (i + 1) * drop;
    const h = top + 0.06;
    const step = shadowy(new Mesh(new BoxGeometry(GHAT_TREAD + 0.002, h, stepW), i % 2 ? stoneDark : stone));
    step.position.set(xEnd + i * GHAT_TREAD + GHAT_TREAD / 2, top - h / 2, cz);
    ghat.add(step);
  }

  // a small shrine on each side of the top step: a base and a little curved tower with a gold top
  const towerGeo = new ConeGeometry(0.07, 0.17, 4);
  const gold = mat("#d4a017", { metalness: 0.45, roughness: 0.35 });
  for (const side of [-1, 1]) {
    const z = cz + side * (stepW / 2 + 0.05);
    const base = shadowy(new Mesh(new BoxGeometry(0.12, 0.11, 0.12), stone));
    base.position.set(xEnd - 0.04, GHAT_H + 0.055, z);
    const tower = shadowy(new Mesh(towerGeo, stoneDark));
    tower.position.set(xEnd - 0.04, GHAT_H + 0.11 + 0.085, z);
    tower.rotation.y = Math.PI / 4;
    const top = new Mesh(new SphereGeometry(0.022, 6, 5), gold);
    top.position.set(xEnd - 0.04, GHAT_H + 0.3, z);
    ghat.add(base, tower, top);
  }

  // small oil lamps along the side that faces us (one shape drawn many times), glowing warm
  const LAMPS = 7;
  const posts = new InstancedMesh(new CylinderGeometry(0.01, 0.014, 0.07, 5), mat("#8a6a3a"), LAMPS);
  const flames = new InstancedMesh(new SphereGeometry(0.016, 6, 5), new MeshBasicMaterial({ color: "#ffcf6b" }), LAMPS);
  const dummy = new Object3D();
  for (let i = 0; i < LAMPS; i++) {
    const x = cx - len / 2 + 0.12 + (i / (LAMPS - 1)) * (len - 0.24);
    const z = cz + wid / 2 - 0.035;
    dummy.position.set(x, GHAT_H + 0.035, z);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, GHAT_H + 0.08, z);
    dummy.updateMatrix();
    flames.setMatrixAt(i, dummy.matrix);
  }
  posts.castShadow = true;
  ghat.add(posts, flames);

  const landingX = xEnd + GHAT_STEPS * GHAT_TREAD;
  const landing = new Vector3(landingX, 0, cz);
  if (!riverW) return { ghat: bake(ghat), landing };

  // a wooden post at the water's edge, where the boat ties up (just upstream of the walkway)
  const moor = shadowy(new Mesh(new CylinderGeometry(0.018, 0.022, 0.2, 6), mat("#6b4a2c")));
  moor.position.set(landingX - 0.02, 0.08, cz - 0.26);
  ghat.add(moor);

  // a bamboo walkway, low over the water, straight on from the middle of the steps (the temple's
  // way) to the far bank: poles laid side by side across it, with gaps where the river shows
  // through, on two long poles, posts in the water and a light handrail
  const wz = cz; // its middle line
  const x0 = xEnd + 2 * GHAT_TREAD; // it rests on the third step from the top
  const x1 = landingX + riverW / 2 + 0.14 + 0.42; // and on the far bank
  const DECK_Y = 0.075;
  const bamboo = new Color("#cfae62");
  const bambooDark = new Color("#a9873f");
  const slats: number[] = [];
  for (let x = x0 + 0.02, i = 0; x < x1; x += 0.05, i++) if (i % 9 !== 4 && i % 13 !== 8) slats.push(x); // a few missing
  const deck = new InstancedMesh(new CylinderGeometry(0.019, 0.019, 0.34, 6), mat("#ffffff"), slats.length);
  slats.forEach((x, i) => {
    dummy.position.set(x, DECK_Y, wz);
    dummy.rotation.set(Math.PI / 2, 0, 0);
    dummy.updateMatrix();
    deck.setMatrixAt(i, dummy.matrix);
    deck.setColorAt(i, i % 3 ? bamboo : bambooDark);
  });
  deck.castShadow = true;
  deck.receiveShadow = true;
  ghat.add(deck);
  const pole = mat("#b8954c");
  const longPole = (len: number, r: number) => shadowy(new Mesh(new CylinderGeometry(r, r, len, 6), pole));
  for (const side of [-1, 1]) {
    const under = longPole(x1 - x0, 0.02); // the long poles under the deck
    under.rotation.z = Math.PI / 2;
    under.position.set((x0 + x1) / 2, DECK_Y - 0.035, wz + side * 0.12);
    const rail = longPole(x1 - x0 - 0.2, 0.012); // the handrail
    rail.rotation.z = Math.PI / 2;
    rail.position.set((x0 + x1) / 2 + 0.05, 0.3, wz + side * 0.16);
    ghat.add(under, rail);
    for (const px of [x0 + 0.15, landingX - 0.05, landingX + 0.3, x1 - 0.1]) {
      const post = longPole(0.36, 0.014); // posts, standing in the water or on the bank
      post.position.set(px, 0.14, wz + side * 0.16);
      ghat.add(post);
    }
  }
  return { ghat: bake(ghat), landing };
}
