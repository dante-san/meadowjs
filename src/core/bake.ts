import { BufferGeometry, Color, Float32BufferAttribute, Group, Matrix4, Mesh, type MeshStandardMaterial, type Object3D } from "three";

// Every mesh costs the browser one drawing order (two, if it casts a shadow), however small it is.
// So a thing is built from as many simple shapes as we like, and then `bake` joins the shapes that
// never move against each other into one, with their colours stored in the points.

// meshes can only be joined when all of this is the same
const look = (mesh: Mesh) => {
  const m = mesh.material as MeshStandardMaterial;
  return [m.type, m.side, m.flatShading, m.roughness, m.metalness, m.emissive?.getHex(), m.emissiveIntensity, m.transparent, m.opacity].join();
};
const joinable = (o: Object3D): o is Mesh => {
  const m = o as Mesh & { isInstancedMesh?: boolean };
  return m.isMesh && !m.isInstancedMesh && !Array.isArray(m.material) && !(m.material as MeshStandardMaterial).map;
};

function join(meshes: Mesh[], base: Object3D): Mesh {
  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  const toBase = new Matrix4().copy(base.matrixWorld).invert();
  const c = new Color();
  for (const mesh of meshes) {
    const matrix = new Matrix4().multiplyMatrices(toBase, mesh.matrixWorld);
    const flat = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    flat.applyMatrix4(matrix);
    const material = mesh.material as MeshStandardMaterial;
    const own = material.vertexColors ? flat.attributes.color : null;
    const mirrored = matrix.determinant() < 0; // then the corners go round the other way
    const { position: p, normal: n } = flat.attributes;
    for (let i = 0; i < p.count; i++) {
      const j = mirrored ? i + [0, 1, -1][i % 3] : i;
      position.push(p.getX(j), p.getY(j), p.getZ(j));
      normal.push(n.getX(j), n.getY(j), n.getZ(j));
      c.copy(material.color);
      if (own) c.setRGB(c.r * own.getX(j), c.g * own.getY(j), c.b * own.getZ(j));
      color.push(c.r, c.g, c.b);
    }
    flat.dispose();
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(color, 3));
  const material = (meshes[0].material as MeshStandardMaterial).clone();
  material.color.set("#ffffff");
  material.vertexColors = true;
  const joined = new Mesh(geometry, material);
  joined.castShadow = meshes.some((m) => m.castShadow);
  joined.receiveShadow = meshes.some((m) => m.receiveShadow);
  return joined;
}

/**
 * Joins the shapes of a thing. `moving` lists the groups or meshes that are turned or moved later:
 * each keeps its own shapes and stays free to move. Looks the same as before,
 * except that small details without a shadow of their own share the shadow of what they sit on.
 */
export function bake<T extends Object3D>(thing: T, moving: Object3D[] = []): T {
  // work in the thing's own space, wherever it stands and however big it is
  const holder = new Group();
  const { parent } = thing;
  holder.add(thing);
  holder.updateMatrixWorld(true);
  const free = new Set<Object3D>(moving);
  const parts = new Map<Object3D, Map<string, Mesh[]>>();
  const walk = (o: Object3D, base: Object3D) => {
    if (free.has(o)) base = o;
    if (joinable(o) && o !== base) {
      const looks = parts.get(base) ?? new Map<string, Mesh[]>();
      parts.set(base, looks);
      looks.set(look(o), [...(looks.get(look(o)) ?? []), o]);
    }
    o.children.forEach((child) => walk(child, base));
  };
  walk(thing, thing);
  parts.forEach((looks, base) =>
    looks.forEach((meshes) => {
      if (meshes.length < 2 || meshes.some((m) => m.children.length)) return;
      const joined = join(meshes, base);
      meshes.forEach((m) => m.removeFromParent());
      base.add(joined);
    }),
  );
  // groups left with nothing in them
  const empty: Object3D[] = [];
  thing.traverse((o) => {
    if ((o as Group).isGroup && o !== thing && !free.has(o) && !o.children.length) empty.push(o);
  });
  empty.forEach((o) => o.removeFromParent());
  holder.remove(thing);
  parent?.add(thing);
  return thing;
}
