import { Color, type ColorRepresentation, type InstancedMesh, type Material, type Mesh, type Object3D, SRGBColorSpace, Vector3 } from "three";

// Gives a finished thing another colour. Its shapes may have been joined (see bake.ts), with their
// colours in the points, so this looks for the colour that covers most of it, and changes that one
// and the ones close to it, each as much lighter or darker as it was. Horns, trunks and doors stay.

const CLOSE = 0.15; // how far apart two colours of one family may be
type Plain = Material & { color?: Color; emissive?: Color; vertexColors: boolean };
const plain = (mesh: Mesh) => mesh.material as Plain;
const inPoints = (mesh: Mesh) => plain(mesh).vertexColors && Boolean(mesh.geometry.attributes.color);

const light = (c: Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b + 0.001;
const a = { r: 0, g: 0, b: 0 };
const b = { r: 0, g: 0, b: 0 };
const far = (p: Color, q: Color) => {
  p.getRGB(a, SRGBColorSpace); // as people see them
  q.getRGB(b, SRGBColorSpace);
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
};

function meshesOf(thing: Object3D) {
  const all: Mesh[] = [];
  thing.traverse((o) => {
    const mesh = o as Mesh;
    if (mesh.isMesh && !Array.isArray(mesh.material) && plain(mesh).color) all.push(mesh);
  });
  return all;
}

// The colour a mesh came with, at each point if they differ
const firstPoints = (mesh: Mesh): Float32Array => (mesh.geometry.userData.colors ??= Float32Array.from(mesh.geometry.attributes.color.array));
const firstColor = (mesh: Mesh): Color => (plain(mesh).userData.color ??= plain(mesh).color!.clone());

function mainColor(meshes: Mesh[]) {
  const covers = new Map<string, number>();
  const [p, q, r] = [new Vector3(), new Vector3(), new Vector3()];
  for (const mesh of meshes) {
    mesh.updateWorldMatrix(true, false);
    const { index, attributes } = mesh.geometry;
    const at = (v: Vector3, i: number) => v.fromBufferAttribute(attributes.position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
    const points = inPoints(mesh) ? firstPoints(mesh) : null;
    const own = "#" + firstColor(mesh).getHexString();
    for (let i = 0; i + 2 < (index ?? attributes.position).count; i += 3) {
      const j = (index ? index.getX(i) : i) * 3;
      const color = points ? "#" + new Color(points[j], points[j + 1], points[j + 2]).getHexString() : own;
      const area = at(q, i + 1).sub(at(p, i)).cross(at(r, i + 2).sub(p)).length();
      covers.set(color, (covers.get(color) ?? 0) + area);
    }
  }
  const [most] = [...covers].sort((x, y) => y[1] - x[1])[0] ?? ["#ffffff"];
  return new Color(most);
}

export function paint(thing: Object3D, color: ColorRepresentation) {
  const meshes = meshesOf(thing);
  const wanted = new Color(color);
  const many = meshes.filter((m): m is InstancedMesh => (m as InstancedMesh).isInstancedMesh && Boolean((m as InstancedMesh).instanceColor));
  // one shape drawn many times: each keeps its own shade
  for (const mesh of many) {
    const colors = mesh.instanceColor!;
    const first: Float32Array = (mesh.userData.colors ??= Float32Array.from(colors.array));
    const c = new Color();
    let usual = 0;
    for (let i = 0; i < mesh.instanceMatrix.count; i++) usual += light(c.fromArray(first, i * 3)) / mesh.instanceMatrix.count;
    for (let i = 0; i < mesh.instanceMatrix.count; i++) shade(wanted, Math.sqrt(light(c.fromArray(first, i * 3)) / usual), c).toArray(colors.array, i * 3);
    colors.needsUpdate = true;
  }
  const rest = meshes.filter((m) => !many.includes(m as InstancedMesh));
  if (!rest.length) return;
  const main: Color = (thing.userData.mainColor ??= mainColor(rest));
  const fresh = new Map<Material, Material>(); // some shapes share a material with other things: take copies
  for (const mesh of rest) {
    if (inPoints(mesh)) {
      const { color: points } = mesh.geometry.attributes;
      const first = firstPoints(mesh);
      const c = new Color();
      for (let i = 0; i < points.count; i++) {
        c.fromArray(first, i * 3);
        if (far(c, main) < CLOSE) shade(wanted, light(c) / light(main), c);
        points.setXYZ(i, c.r, c.g, c.b);
      }
      points.needsUpdate = true;
      continue;
    }
    const first = firstColor(mesh);
    if (far(first, main) >= CLOSE) continue;
    const old = plain(mesh);
    if (old.userData.of !== thing.uuid) {
      const copy = fresh.get(old) ?? old.clone();
      copy.userData = { of: thing.uuid, color: first };
      fresh.set(old, copy);
      mesh.material = copy;
    }
    shade(wanted, light(first) / light(main), plain(mesh).color!);
  }
}

const shade = (color: Color, by: number, into: Color) => into.setRGB(Math.min(1, color.r * by), Math.min(1, color.g * by), Math.min(1, color.b * by));
