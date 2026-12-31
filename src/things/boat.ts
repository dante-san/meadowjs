import { BoxGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, Object3D, SphereGeometry, TorusGeometry } from "three";
import { bake } from "../core/bake";
import { mat, shadowy } from "../core/env";

// --- The boat: an old wooden country boat with a straw canopy; one man rows it ---------------------
// Bow towards +x. Oars and the rower's arms swing on pivots; the rowing is done in rowBoat.
export function makeBoat() {
  const boat = new Group();
  const L = 0.62;
  const H = 0.08;
  const W = 0.2;
  const geo = new BoxGeometry(L, H, W, 10, 2, 2);
  const pos = geo.attributes.position;
  const colors = [];
  const dark = new Color("#5b3a22");
  const rim = new Color("#9a6b3f");
  const c = new Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const u = x / (L / 2);
    const narrow = 1 - 0.88 * u * u; // pointed at both ends
    const up = y > 0 ? 0.07 * u ** 4 : 0.035 * u ** 4; // bow and stern rise
    pos.setXYZ(i, x, y + up, z * narrow * (y < 0 ? 0.62 : 1));
    c.copy(dark).lerp(rim, y > 0 ? 1 : 0);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const hull = shadowy(new Mesh(geo, mat("#ffffff", { vertexColors: true })));
  hull.position.y = 0.025;
  boat.add(hull);

  // curved straw canopy in the middle
  const canopy = new Mesh(new CylinderGeometry(0.075, 0.075, 0.17, 10, 1, true, 0, Math.PI), mat("#c9a25e", { side: DoubleSide }));
  canopy.rotation.z = Math.PI / 2;
  canopy.position.set(0.06, 0.07, 0);
  canopy.castShadow = true;
  boat.add(canopy);

  // the boatman at the back: white kurta, a red cloth tied round his head
  const man = new Group();
  const kurta = shadowy(new Mesh(new CylinderGeometry(0.032, 0.042, 0.11, 6), mat("#f3efe6")));
  kurta.position.y = 0.04;
  const head = shadowy(new Mesh(new SphereGeometry(0.028, 8, 6), mat("#7a4a2a")));
  head.position.y = 0.12;
  const gamcha = new Mesh(new TorusGeometry(0.026, 0.009, 4, 10), mat("#b91c1c"));
  gamcha.rotation.x = Math.PI / 2;
  gamcha.position.y = 0.133;
  man.add(kurta, head, gamcha);
  man.position.set(-0.2, 0.07, 0);
  boat.add(man);

  // two long oars resting in the rowlocks, and the arms that pull them
  const shaft = new CylinderGeometry(0.006, 0.006, 0.42, 4);
  shaft.rotateX(Math.PI / 2);
  shaft.translate(0, 0, 0.15);
  const blade = new BoxGeometry(0.035, 0.005, 0.08);
  blade.translate(0, 0, 0.34);
  const wood = mat("#8a6136");
  const oars = [1, -1].map((side) => {
    const pivot = new Group();
    const oar = new Group();
    oar.add(new Mesh(shaft, wood), new Mesh(blade, wood));
    oar.scale.z = side; // the right oar points the other way
    oar.children.forEach((m) => (m.castShadow = true));
    pivot.add(oar);
    pivot.position.set(-0.09, 0.085, side * 0.085);
    boat.add(pivot);
    return { pivot, side };
  });
  const arms = [1, -1].map((side) => {
    const arm = new Group();
    const m = new Mesh(new CylinderGeometry(0.01, 0.009, 0.1, 4), mat("#7a4a2a"));
    m.rotation.x = Math.PI / 2;
    m.position.z = side * 0.05;
    arm.add(m);
    arm.position.set(0, 0.08, side * 0.025);
    man.add(arm);
    return arm;
  });
  // the tip of each oar, for the ripples
  const tips = oars.map(({ pivot, side }) => {
    const tip = new Object3D();
    tip.position.set(0, 0, side * 0.34);
    pivot.add(tip);
    return tip;
  });
  bake(boat, [man, ...arms, ...oars.map((o) => o.pivot)]);
  return { boat, man, oars, arms, tips };
}
