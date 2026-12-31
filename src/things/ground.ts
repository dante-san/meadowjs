import { BoxGeometry, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshLambertMaterial } from "three";
import { bake } from "../core/bake";
import { mat } from "../core/env";

// --- Grass: three thin blades from one spot ------------------------------------------------------
export function grassGeometry() {
  const pos: number[] = [];
  for (const [lean, h] of [
    [-0.035, 0.11],
    [0.0, 0.14],
    [0.04, 0.1],
  ]) {
    pos.push(lean * 0.2 - 0.012, 0, 0, lean * 0.2 + 0.012, 0, 0, lean, h, 0);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

// --- Leaves ----------------------------------------------------------------------------------------
// A pointed leaf with a raised middle vein, standing up along +y
export function leafGeometry(len: number, wid: number) {
  const N = 6;
  const pos: number[] = [];
  const mid = (i: number) => [0, (i / N) * len, wid * 0.22 * Math.sin((Math.PI * i) / N)];
  const edge = (i: number, side: number) => {
    const t = i / N;
    return [side * wid * Math.pow(Math.sin(Math.PI * t), 0.8), t * len + wid * 0.15 * Math.sin(Math.PI * t), 0];
  };
  for (let i = 0; i < N; i++) {
    for (const side of [1, -1]) {
      const m0 = mid(i);
      const m1 = mid(i + 1);
      const e0 = edge(i, side);
      const e1 = edge(i + 1, side);
      pos.push(...m0, ...e0, ...e1, ...m0, ...e1, ...m1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

// A clump of big leaves fanning up from the bottom edge, in two halves that sway a little apart
export function makeLeafClump(seed: number) {
  const clump = new Group();
  const halves = [0, 1].map((k) => ({ half: new Group(), phase: seed * 1.3 + k * 1.4 }));
  clump.add(...halves.map((h) => h.half));
  const count = 7;
  for (let i = 0; i < count; i++) {
    const len = 0.62 + ((i * 37 + seed * 11) % 10) / 24;
    const leaf = new Mesh(
      leafGeometry(len, 0.1 + (i % 3) * 0.015),
      mat(["#2f6b34", "#3f7d3a", "#4c8a3c", "#356f2f"][(i + seed) % 4], { side: DoubleSide }),
    );
    const tilt = -1.05 + (i / (count - 1)) * 2.1 + Math.sin(seed + i) * 0.12;
    leaf.rotation.set(-0.35, Math.sin(seed * 3 + i) * 0.5, tilt);
    leaf.position.set(Math.sin(i * 2.1 + seed) * 0.08, 0, (i % 2) * 0.04);
    leaf.receiveShadow = true;
    halves[i % 2].half.add(leaf);
  }
  bake(clump, halves.map((h) => h.half));
  return { clump, halves };
}

// A small flower facing up: five petals round a centre. The petals take each flower's own colour;
// the centre stays warm yellow.
export function flowerGeometry() {
  const pos: number[] = [];
  const col: number[] = [];
  const add = (x: number, y: number, z: number, c: number[]) => {
    pos.push(x, y, z);
    col.push(...c);
  };
  const petal = [1, 1, 1];
  const centre = [1, 0.78, 0.25];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const side = 0.42;
    const tip = [Math.cos(a) * 0.05, 0.008, Math.sin(a) * 0.05];
    const l = [Math.cos(a - side) * 0.024, 0.003, Math.sin(a - side) * 0.024];
    const r = [Math.cos(a + side) * 0.024, 0.003, Math.sin(a + side) * 0.024];
    add(0, 0, 0, petal);
    add(l[0], l[1], l[2], petal);
    add(tip[0], tip[1], tip[2], petal);
    add(0, 0, 0, petal);
    add(tip[0], tip[1], tip[2], petal);
    add(r[0], r[1], r[2], petal);
  }
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * Math.PI * 2;
    const a1 = ((i + 1) / 6) * Math.PI * 2;
    add(0, 0.012, 0, centre);
    add(Math.cos(a1) * 0.014, 0.01, Math.sin(a1) * 0.014, centre);
    add(Math.cos(a0) * 0.014, 0.01, Math.sin(a0) * 0.014, centre);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

// A butterfly: a thin body along x and two wings that flap about it
export function makeButterfly(color: string) {
  const fly = new Group();
  const wingMat = new MeshLambertMaterial({ color, side: DoubleSide });
  const body = new Mesh(new BoxGeometry(0.07, 0.014, 0.014), mat("#3b2a1a"));
  fly.add(body);
  const wings = [1, -1].map((side) => {
    const shape = new BufferGeometry();
    // a rounded-ish wing: a fan of triangles from the body out
    const pts = [
      [0.03, 0.012],
      [0.05, 0.06],
      [0.01, 0.085],
      [-0.03, 0.07],
      [-0.045, 0.035],
      [-0.03, 0.01],
    ];
    const v: number[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      v.push(0, 0, 0, pts[i][0], 0, pts[i][1] * side, pts[i + 1][0], 0, pts[i + 1][1] * side);
    }
    shape.setAttribute("position", new Float32BufferAttribute(v, 3));
    shape.computeVertexNormals();
    const pivot = new Group();
    pivot.add(new Mesh(shape, wingMat));
    fly.add(pivot);
    return pivot;
  });
  fly.scale.setScalar(2);
  return { fly, wings };
}
