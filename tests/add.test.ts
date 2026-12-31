import { type Object3D } from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { addAnimal, addMood, addPart, addScene, addTree } from "../src/add";
import { checked, resolve, type Options } from "../src/options";
import { createScene } from "../src/scene";

// People adding their own things, as described in docs/add-ons.md
beforeAll(() => {
  const pen = new Proxy({}, { get: () => () => ({ addColorStop: () => {}, width: 10 }), set: () => true });
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => pen, width: 0, height: 0 }) });
});
afterEach(() => vi.restoreAllMocks());

const built = (o: Options, w = 1440, h = 300) => {
  const s = createScene(resolve(checked(o)), false);
  s.layout(w, h);
  return s;
};
const named = (s: ReturnType<typeof built>, name: string) => {
  const found: Object3D[] = [];
  s.scene.traverseVisible((o) => o.name === name && found.push(o));
  return found;
};

describe("a tree of your own", () => {
  addTree("pine", (size, seed, kit) => {
    const tree = new kit.Group();
    tree.name = "pine";
    const crown = new kit.Group();
    for (let i = 0; i < 3; i++) {
      const tier = kit.shadowy(new kit.Mesh(new kit.ConeGeometry(0.3 - i * 0.07, 0.4, 7), kit.mat("#2c5f30")));
      tier.position.y = 0.4 + i * 0.25;
      tier.rotation.y = seed;
      crown.add(tier);
    }
    tree.add(kit.shadowy(new kit.Mesh(new kit.CylinderGeometry(0.04, 0.06, 0.4, 6), kit.mat("#5b3a22"))), crown);
    tree.scale.setScalar(size);
    return { tree, crown };
  });
  it("is mixed in with ours, and joined so it draws fast", () => {
    const pines = named(built({ preset: "riverside" }), "pine");
    expect(pines.length).toBeGreaterThan(0);
    let meshes = 0;
    pines[0].traverse((o) => void ((o as { isMesh?: boolean }).isMesh && meshes++));
    expect(meshes).toBe(2); // trunk and crown
  });
  it("can be the only kind, and stands on dry land", () => {
    const s = built({ preset: "riverside", tune: { kinds: ["pine"] } });
    const pines = named(s, "pine");
    expect(pines.length).toBeGreaterThan(6);
    for (const p of pines) expect(s.world.inRiver(p.position.x, p.position.z, 0)).toBe(false);
  });
});

describe("an animal of your own", () => {
  let moved = 0;
  addAnimal("rabbits", {
    many: { calm: 1, lively: 3, most: 6 },
    at: [0.5, -0.4, -1.3],
    make: (n, kit) => {
      const object = new kit.Group();
      object.name = "rabbit";
      const head = new kit.Group();
      head.add(new kit.Mesh(new kit.SphereGeometry(0.04, 6, 5), kit.mat("#ddd")));
      object.add(new kit.Mesh(new kit.SphereGeometry(0.07, 6, 5), kit.mat("#ddd")), new kit.Mesh(new kit.SphereGeometry(0.02, 5, 4), kit.mat("#fff")), head);
      return { object, moving: [head], head, wait: n };
    },
    move: (r, now) => {
      moved++;
      r.head.rotation.z = Math.sin(now.t);
    },
  });
  addAnimal("goats", { many: { calm: 0, lively: 1, most: 3 }, at: [0], make: (_, kit) => ({ object: Object.assign(new kit.Group(), { name: "goat" }) }) });

  it("shows up with the others, as many as asked", () => {
    expect(named(built({}), "rabbit")).toHaveLength(3);
    expect(named(built({ life: "calm" }), "rabbit")).toHaveLength(1);
    expect(named(built({ life: false }), "rabbit")).toHaveLength(0);
    expect(named(built({ tune: { rabbits: 99 } as Options["tune"] }), "rabbit")).toHaveLength(6);
    expect(named(built({ tune: { rabbits: false } as unknown as Options["tune"] }), "rabbit")).toHaveLength(0);
  });
  it("walks by itself, on dry land, and is moved by its own code", () => {
    const s = built({ preset: "riverside" });
    const [goat] = named(s, "goat");
    const from = goat.position.x;
    let far = 0;
    for (let i = 0; i < 1200; i++) {
      s.step(0.05);
      far = Math.max(far, Math.abs(goat.position.x - from));
      expect(s.world.inRiver(goat.position.x, goat.position.z, 0)).toBe(false);
    }
    expect(far).toBeGreaterThan(0.3);
    expect(moved).toBeGreaterThan(1000);
  });
});

it("a part of your own is laid out, moved, and can be left out", () => {
  const seen = { layout: 0, step: 0, count: 0 };
  addPart("fireflies", {
    many: { calm: 5, lively: 10, most: 40 },
    make: (w, count, kit) => {
      seen.count = count;
      w.scene.add(Object.assign(new kit.Group(), { name: "fireflies" }));
      return { layout: () => void seen.layout++, step: () => void seen.step++ };
    },
  });
  addPart("fence", (w, _, kit) => (w.scene.add(Object.assign(new kit.Group(), { name: "fence" })), {}));
  const s = built({ tune: { fireflies: 12 } as Options["tune"] });
  s.step(0.1);
  expect(seen).toEqual({ layout: 1, step: 2, count: 12 });
  expect(named(s, "fence")).toHaveLength(1);
  const without = built({ tune: { fireflies: 0, fence: false } as unknown as Options["tune"] });
  expect(named(without, "fireflies")).toHaveLength(0);
  expect(named(without, "fence")).toHaveLength(0);
});

it("a scene and a mood of your own work like ours", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  addMood("storm", { sky: ["#444", "#555", "#666"], sun: "#999" });
  addScene("farm", { river: "gentle", trees: "few", mood: "storm", tune: { cows: 4, seed: 3 } });
  const farm = resolve(checked({ preset: "farm" }));
  expect(farm).toMatchObject({ river: "gentle", temple: false, seed: 3, mood: { sun: "#999" }, counts: { cows: 4 } });
  // words given on the page win
  expect(resolve(checked({ preset: "farm", mood: "day", tune: { cows: 1 } }))).toMatchObject({ seed: 3, counts: { cows: 1 }, mood: { sun: "#fff3b8" } });
  expect(warn).not.toHaveBeenCalled();
});

it("says what is wrong with something added", () => {
  const make = () => ({}) as never;
  const many = { calm: 1, lively: 1, most: 1 };
  expect(() => addTree("Big Tree", make)).toThrow("can't be a name");
  expect(() => addTree("oak", {} as never)).toThrow("needs a function");
  expect(() => addAnimal("seed", { many, at: [0], make })).toThrow("already means something else");
  expect(() => addAnimal("ducks", { many, at: [0], make })).toThrow("already something called");
  expect(() => addAnimal("cats", { at: [0], make } as never)).toThrow("how many");
  expect(() => addAnimal("cats", { many, at: [], make })).toThrow("how far back");
  expect(() => addMood("fog", { sky: ["#fff"], sun: "#fff" } as never)).toThrow("must be written like");
});
