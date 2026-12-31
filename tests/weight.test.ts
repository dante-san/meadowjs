import { beforeAll, expect, it, vi } from "vitest";
import { type InstancedMesh, type Mesh, BoxGeometry, Group, Mesh as M, MeshStandardMaterial, Vector3 } from "three";
import { bake } from "../src/core/bake";
import { resolve, type Options } from "../src/options";
import { createScene } from "../src/scene";

// How much the browser has to draw for one picture. Every mesh is one order, and one more when it
// casts a shadow; phones and older computers feel each of them.
beforeAll(() => {
  const pen = new Proxy({}, { get: () => () => ({ addColorStop: () => {}, width: 10 }), set: () => true });
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => pen, width: 0, height: 0 }) });
});

function orders(o: Options, w: number, h: number, lite: boolean) {
  const s = createScene(resolve(o), lite);
  s.layout(w, h);
  let n = 0;
  s.scene.traverseVisible((t) => {
    const m = t as Mesh & { isSprite?: boolean; isPoints?: boolean };
    if ((m as unknown as InstancedMesh).isInstancedMesh && !(m as unknown as InstancedMesh).count) return;
    if (m.isMesh || m.isSprite || m.isPoints) n += m.castShadow ? 2 : 1;
  });
  return n;
}

it.each([
  ["vrindavan", 1440, 600, false, 300],
  ["riverside", 1440, 600, false, 300],
  ["meadow", 1440, 600, false, 150],
  ["vrindavan", 390, 600, true, 220],
  ["meadow", 390, 600, true, 130],
] as const)("%s at %i × %i (lite: %s) takes at most %i drawing orders", (preset, w, h, lite, most) => {
  const n = orders({ preset }, w, h, lite);
  expect(n).toBeLessThanOrEqual(most);
});

it("joins shapes that don't move and leaves the moving ones free", () => {
  const box = (color: string, x: number) => {
    const m = new M(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ color }));
    m.position.x = x;
    return m;
  };
  const thing = new Group();
  const arm = new Group();
  arm.position.x = 5;
  arm.add(box("red", 1), box("blue", 2));
  const mirrored = new Group();
  mirrored.scale.z = -1;
  mirrored.add(box("green", -3));
  thing.add(box("red", 0), box("blue", 1), mirrored, arm);
  thing.position.x = 100; // where it stands must not matter
  thing.scale.setScalar(2);
  bake(thing, [arm]);
  const meshes: Mesh[] = [];
  thing.traverse((o) => (o as Mesh).isMesh && meshes.push(o as Mesh));
  expect(meshes).toHaveLength(2);
  expect(arm.children).toHaveLength(1);
  const [body, onArm] = [meshes.find((m) => m.parent === thing)!, meshes.find((m) => m.parent === arm)!];
  body.geometry.computeBoundingBox();
  onArm.geometry.computeBoundingBox();
  expect(body.geometry.boundingBox!.min.x).toBeCloseTo(-3.5);
  expect(onArm.geometry.boundingBox!.max.x).toBeCloseTo(2.5);
  // every side still faces out, the mirrored box too
  const p = body.geometry.attributes.position;
  const n = body.geometry.attributes.normal;
  const at = (i: number) => new Vector3().fromBufferAttribute(p, i);
  for (let i = 0; i < p.count; i += 3) {
    const face = at(i + 1).sub(at(i)).cross(at(i + 2).sub(at(i)));
    expect(face.dot(new Vector3().fromBufferAttribute(n, i))).toBeGreaterThan(0);
  }
});
