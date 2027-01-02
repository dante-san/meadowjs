import { Box3, type Mesh, type Object3D } from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { finder } from "../src/find";
import { make } from "../src/make";
import { type Options, checked, resolve } from "../src/options";
import { createScene } from "../src/scene";

// Building your own things, as described in docs/change-anything.md
beforeAll(() => {
  const pen = new Proxy({}, { get: () => () => ({ addColorStop: () => {}, width: 10 }), set: () => true });
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => pen, width: 0, height: 0 }) });
});
afterEach(() => vi.restoreAllMocks());

const BOXES: [number, number][] = [[1920, 136], [1440, 136], [1440, 72], [390, 88], [1440, 600], [400, 300], [390, 600]];
const page = (words: Options = {}, [w, h]: [number, number] = [1440, 400]) => {
  const live = createScene(resolve(checked(words)), false);
  live.layout(w, h);
  const things = finder({ live: () => live, moving: () => true, settings: () => resolve(checked(words)), set: () => {}, show: (again) => again && live.layout(), listen: () => {} });
  return { ...live, ...things, get: (name: string) => live.world.things.filter((t) => t.names.includes(name)) };
};
const meshes = (o: Object3D) => {
  const all: Mesh[] = [];
  o.traverse((m) => void ((m as Mesh).isMesh && all.push(m as Mesh)));
  return all;
};
const boxOf = (o: Object3D) => new Box3().setFromObject(o, true);

make("hut", (hut) => {
  hut.box(0.6, 0.4, 0.5).color("#c98b5a");
  hut.roof(0.8, 0.3, 0.6).color("#8a5a2b").up(0.4);
  hut.box(0.12, 0.22, 0.02).color("brown").front(0.25);
});
make("windmill", (mill) => {
  mill.cone(0.25, 0.9).color("#efe4d0");
  const sails = mill.group().up(0.85).front(0.2).spin(0.25);
  for (let i = 0; i < 4; i++) sails.box(0.08, 0.5, 0.02).color("#8a5a2b").roll(i * 90);
});

describe("building", () => {
  it("stands every shape on the ground until it is lifted", () => {
    make("shapes", (s, n) => void [s.box(1, 1, 1), s.ball(0.5), s.cone(0.5, 1), s.cylinder(0.5, 1, 0.2), s.roof(1, 1, 1)][n]);
    const p = page();
    p.add("shapes", { many: 5 });
    expect(p.get("shapes")).toHaveLength(5);
    for (const { object } of p.get("shapes")) {
      const b = boxOf(object);
      expect(b.min.y).toBeCloseTo(0);
      expect(b.max.y).toBeCloseTo(1, 1);
      expect(b.max.x - b.min.x).toBeCloseTo(1, 1);
    }
  });
  it("gives a hut its size, its roof on top, and joins it so it draws fast", () => {
    const p = page({ life: false, trees: false });
    p.add("hut", { across: 0.5 });
    const [hut] = p.get("hut");
    const b = boxOf(hut.object);
    expect(b.min.y).toBeCloseTo(0);
    expect(b.max.y).toBeCloseTo(0.7);
    expect(b.max.x - b.min.x).toBeCloseTo(0.8);
    expect(meshes(hut.object)).toHaveLength(1);
  });
  it("keeps what moves free, and moves it", () => {
    const p = page({ life: false, trees: false });
    p.add("windmill", { across: 0.5 });
    const [mill] = p.get("windmill");
    expect(meshes(mill.object)).toHaveLength(2);
    const sails = meshes(mill.object).map((m) => m.parent!).find((o) => o.position.y > 0.5)!;
    for (let i = 0; i < 20; i++) p.step(0.05);
    expect(sails.rotation.z).toBeCloseTo(Math.PI / 2);
  });
  it("sways, bobs and swings where it stands, for an hour", () => {
    make("toy", (toy) => {
      toy.box(0.1, 0.4, 0.1).sway();
      toy.ball(0.1).up(0.5).bob();
      toy.box(0.02, 0.3, 0.02).up(0.2).swing();
      toy.group().swing().box(0.1, 0.1, 0.1).glow().color("red");
    });
    const p = page({ life: false, trees: false });
    p.add("toy", { across: 0.5 });
    const [toy] = p.get("toy");
    for (let i = 0; i < 3600; i++) p.step(1);
    const b = boxOf(toy.object);
    expect(b.max.y).toBeLessThan(0.8);
    expect(b.min.y).toBeGreaterThan(-0.1);
  });
});

describe("in the scene", () => {
  it.each(["meadow", "riverside", "vrindavan"])("stands on dry land in every box of %s, and animals and trees keep clear of it", (preset) => {
      for (const box of BOXES) {
        const p = page({ preset }, box);
        p.add("hut", { across: 0.7, back: 0.45 });
        p.add("hut");
        expect(p.get("hut")).toHaveLength(2);
        for (const { object: { position: q }, r } of p.get("hut")) {
          const say = `${preset} ${box} at ${q.x.toFixed(2)}, ${q.z.toFixed(2)}`;
          expect(p.world.inRiver(q.x, q.z, 0), say).toBe(false);
          for (const lane of p.world.lanes) if (Math.abs(lane.z - q.z) < r && lane.max - lane.min > 0.1) expect(lane.min > q.x + r || lane.max < q.x - r, `${say}, animals`).toBe(true);
          for (const t of p.get("trees")) if (t.object.visible && !t.since) expect(Math.hypot(t.object.position.x - q.x, t.object.position.z - q.z), `${say}, ${t.names[0]}`).toBeGreaterThan(r);
        }
      }
  });
  it("is only there when it is added", () => expect(page().get("hut")).toHaveLength(0));
  it("can be a tree, mixed in with the others", () => {
    make("fir", (fir, n) => {
      fir.cylinder(0.05, 0.4).color("#5b3a22");
      for (let i = 0; i < 3; i++) fir.cone(0.34 - i * 0.08, 0.5).color("#2c5f30").up(0.3 + i * 0.28).turn(n * 50);
    }, { as: "tree" });
    const p = page({ tune: { kinds: ["fir"] } });
    expect(p.get("fir").length).toBeGreaterThan(5);
    expect(meshes(p.get("fir")[0].object)).toHaveLength(1);
    p.step(1);
    p.add("fir", { across: 0.5 }).size(2);
  });
  it("can be an animal: it walks, hops and swings its legs", () => {
    make("sheep", (sheep) => {
      sheep.ball(0.12).up(0.1).color("white");
      for (const [x, z] of [[0.06, 0.05], [0.06, -0.05], [-0.06, 0.05], [-0.06, -0.05]]) sheep.cylinder(0.012, 0.14).right(x).front(z).swing();
    }, { as: "animal", hop: 0.1, speed: 2, many: { calm: 1, lively: 3, most: 5 } });
    const p = page();
    const [one] = p.get("sheep");
    expect(p.get("sheep")).toHaveLength(3);
    expect(boxOf(one.object).min.y).toBeCloseTo(0);
    const from = one.object.position.x;
    let [far, high] = [0, 0];
    for (let i = 0; i < 1500; i++) {
      p.step(0.05);
      far = Math.max(far, Math.abs(one.object.position.x - from));
      high = Math.max(high, one.object.children[0].position.y);
    }
    expect(far).toBeGreaterThan(0.3);
    expect(high).toBeGreaterThan(0.08);
    expect(resolve(checked({ tune: { sheep: 5 } as Options["tune"] })).counts.sheep).toBe(5);
  });
  it("says what is wrong", () => {
    const build = () => {};
    expect(() => make("My Hut", build)).toThrow("can't be a name");
    expect(() => make("barn", undefined as never)).toThrow("needs a function that builds it");
    expect(() => make("cows", build)).toThrow("already something called");
    expect(() => make("river", build, { as: "tree" })).toThrow("already something called");
    expect(() => make("barn", build, { as: "house" as never })).toThrow('"tree" or "animal"');
    expect(() => make("goat", build, { as: "animal", back: [] })).toThrow("how far back");
    expect(() => make("hut", (h) => void h.box(1, 1, 1))).not.toThrow(); // another one of the same name takes its place
  });
});
