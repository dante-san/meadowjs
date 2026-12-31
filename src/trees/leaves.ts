import { BufferGeometry, Float32BufferAttribute } from "three";

export const LEAF_GREENS = ["#3f7d3a", "#4f8f3f", "#2f6b34", "#5c9a44"];

// A long leaf or frond as one bent strip along +x: it rises from its base, arches over and droops
// (rise, droop); its half width at t (0 base … 1 tip) comes from w; comb (0–1) cuts its edges into
// leaflets. The edges hang a little below the midrib, as real leaves do.
export function archedLeaf(len: number, rise: number, droop: number, w: (t: number) => number, comb = 0, steps = 12) {
  const pos: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = len * t;
    const y = rise * Math.sin(Math.PI * t * 0.7) - droop * t * t;
    const hw = w(t) * (comb && i % 2 ? 1 - comb : 1);
    pos.push(x, y, 0, x, y - hw * 0.35, hw, x, y - hw * 0.35, -hw);
    if (i) {
      const a = (i - 1) * 3;
      const b = i * 3;
      index.push(a, b, a + 1, a + 1, b, b + 1, a, a + 2, b, b, a + 2, b + 2);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
