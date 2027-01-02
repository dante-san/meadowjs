import { readFileSync } from "node:fs";
import { Box3, Color } from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { addTree } from "../src/add";
import { finder } from "../src/find";
import { make } from "../src/make";
import { type Options, checked, resolve } from "../src/options";
import { READY_ANIMALS, READY_THINGS, READY_TREES } from "../src/ready";
import { addable, tell } from "../src/say";
import { animals, made, trees } from "../src/registry";
import { createScene } from "../src/scene";

// Saying what you want to see, as described in docs/plain-words.md
beforeAll(() => {
  const pen = new Proxy({}, { get: () => () => ({ addColorStop: () => {}, width: 10 }), set: () => true });
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => pen, width: 0, height: 0 }) });
});
afterEach(() => vi.restoreAllMocks());

const BOXES: [number, number][] = [[1920, 136], [1440, 136], [1440, 72], [390, 88], [1440, 600], [400, 300], [390, 600]];
const page = (words: Options = {}, [w, h]: [number, number] = [1440, 400]) => {
  let live: ReturnType<typeof createScene>;
  const settings = () => resolve(checked(words));
  const set = (more: Options) => {
    words = { ...words, ...more, tune: { ...words.tune, ...more.tune } };
    things.write(settings().things);
    start();
  };
  const things = finder({ live: () => live ?? null, moving: () => true, settings, set, show: (again) => again && live?.world.viewW && live.layout(), listen: () => {} });
  const start = () => {
    live = createScene(settings(), false);
    things.again(live);
    live.layout(w, h);
  };
  things.write(settings().things);
  start();
  return { ...things, set, settings, world: () => live.world, step: (s: number) => { for (let t = 0; t < s; t += 0.05) live.step(0.05); }, get: (name: string) => live.world.things.filter((t) => t.names.includes(name)) };
};

describe("reading plain words", () => {
  const first = (text: string) => tell(text).things[0];
  it("understands what, how many, how big, which colour and where", () => {
    expect(tell("a big light blue house on the left, 3 sheep and a windmill far right")).toEqual({
      things: [
        { kind: "house", many: 1, size: 1.5, color: "lightblue", spot: { across: 0.2, about: true } },
        { kind: "sheep", many: 3 },
        { kind: "windmill", many: 1, spot: { across: 0.93, about: true } },
      ],
      on: {}, water: false, tune: {}, wrong: [],
    });
  });

  it.each([
    ["a cow", "cows", 1], ["cows", "cows", 3], ["sheep", "sheep", 1], ["A Pine Tree.", "pine", 1], ["two dozen rabbits", "rabbits", 24], ["a few bunnies", "rabbits", 3],
    ["the cottage", "house", 1], ["2 bushes", "bush", 2], ["some stones", "rocks", 3], ["banana trees", "banana", 3], ["a bridge over the river", "bridge", 1],
  ])("%s", (text, kind, many) => {
    expect(tell(text)).toMatchObject({ things: [{ kind, many }], wrong: [] });
  });

  it("knows places", () => {
    expect(first("a hut far away").spot).toEqual({ back: 0.92, about: true });
    expect(first("a hut in the right front corner").spot).toEqual({ across: 0.8, back: 0.08, about: true });
    expect(first("a hut").spot).toBeUndefined();
  });

  it("gives the loud colours a softer shade, and keeps the exact ones", () => {
    expect(new Color(first("a red hut").color).getHexString()).not.toBe("ff0000");
    expect(first("a #ff0000 hut").color).toBe("#ff0000");
  });

  it("explains what it doesn't know, and does the rest", () => {
    expect(tell("3 dragons, a hut")).toMatchObject({ things: [{ kind: "hut" }], wrong: [expect.stringContaining('the word "dragons" in "3 dragons". You can add: house')] });
    expect(tell("a wooden hut")).toMatchObject({ things: [{ kind: "hut" }], wrong: [expect.stringContaining('"wooden"')] });
    expect(tell("a hut by the temple").wrong).toEqual([expect.stringContaining("names two things")]);
    expect(tell("on the left").wrong).toEqual([expect.stringContaining("names nothing")]);
    expect(tell("the sun").wrong).toEqual([expect.stringContaining("has it already")]);
    for (const nothing of ["", " , ,", "0 sheep"]) expect(tell(nothing)).toMatchObject({ things: [], wrong: [] });
  });

  it("knows every word its guide lists", () => {
    const guide = readFileSync("docs/plain-words.md", "utf8");
    const rows = [...guide.matchAll(/^\| \*\*(.+?)\*\* \| (.+) \|$/gm)];
    expect(rows).toHaveLength(9);
    for (const [, about, words] of rows) {
      const things = ["Buildings", "Animals", "Trees and stones", "Water"].includes(about);
      for (const [, word] of words.matchAll(/`(.+?)`/g)) expect(tell(things ? word : `${word} hut`).wrong, word).toEqual([]);
    }
  });
});

describe("a scene in plain words", () => {
  it("has what was asked for", () => {
    const p = page({ preset: "riverside", add: "a big red house on the left, 3 sheep" });
    expect(p.get("house")).toHaveLength(1);
    expect(p.get("house")[0].object.position.x).toBeLessThan(0);
    expect(p.get("house")[0].size).toBe(1.5);
    expect(p.get("sheep")).toHaveLength(3);
  });

  it("new words take the place of the old ones, and leave what was added in code", () => {
    const p = page({ add: "a hut, 2 sheep" });
    p.add("a well");
    p.set({ add: "a windmill" });
    expect(["hut", "sheep", "well", "windmill"].map((n) => p.get(n).length)).toEqual([0, 0, 1, 1]);
    p.set({ add: "" });
    expect(["well", "windmill"].map((n) => p.get(n).length)).toEqual([1, 0]);
  });

  it("brings the river for what needs one, unless there must be none", () => {
    const river = (o: Options) => resolve(checked(o)).river;
    expect(river({ add: "3 ducks" })).toBe("gentle");
    expect(river({ add: "a bridge" })).toBe("gentle");
    expect(river({ preset: "riverside", add: "a bridge" })).toBe("winding");
    expect(river({ river: false, add: "a bridge" })).toBe(false);
    expect(river({ add: "a hut" })).toBe(false);
    expect(resolve({ add: "3 ducks, a temple, a boat" })).toMatchObject({ temple: true, boat: true, counts: { ducks: 3 } });
    const p = page();
    p.add("a bridge");
    expect(p.settings().river).toBe("gentle");
    p.add("a temple and 4 ducks");
    expect(p.settings()).toMatchObject({ river: "gentle", temple: true, counts: { ducks: 4 } });
  });

  it("gives one chain for everything it added", () => {
    const p = page();
    p.add("a hut, 2 sheep").size("huge");
    expect([...p.get("hut"), ...p.get("sheep")].map((t) => t.size)).toEqual([2.2, 2.2, 2.2]);
    p.find("hut").place("far left");
    expect(p.get("hut")[0].object.position.x).toBeLessThan(-p.world().viewW * 0.3);
    p.add("a hut", { size: 3, name: "mine" }); // what is said exactly wins
    expect(p.get("mine")[0].size).toBe(3);
  });

  it.each(BOXES)("keeps things in the picture, dry and apart in a box of %i × %i", (w, h) => {
    const p = page({ preset: "riverside", add: "a house on the left, a hut on the left, a well far right, a fence, rocks" }, [w, h]);
    const world = p.world();
    const all = ["house", "hut", "well", "fence", "rocks"].map((n) => p.get(n)[0].object.position);
    for (const at of all) {
      expect(world.inRiver(at.x, at.z, 0)).toBe(false);
      expect(Math.abs(at.x)).toBeLessThanOrEqual(world.viewW / 2);
    }
    expect(all[0].distanceTo(all[1])).toBeGreaterThan(0.4);
  });

  it.each(BOXES)("puts a bridge across the river in a box of %i × %i", (w, h) => {
    const p = page({ preset: "riverside", add: "a bridge" }, [w, h]);
    const [{ object }] = p.get("bridge");
    object.updateWorldMatrix(true, true);
    const ends = [-0.75, 0, 0.75].map((x) => object.localToWorld(object.position.clone().set(x, 0, 0)));
    expect(ends.map((at) => p.world().inRiver(at.x, at.z, 0))).toEqual([false, true, false]);
  });

  it("added animals don't start inside others", () => {
    const p = page({ add: "4 sheep, 2 cows, 3 rabbits on the left" });
    p.step(0.1);
    const all = p.get("animals").filter((t) => t.since).map((t) => t.object.position);
    for (const a of all) for (const b of all) if (a !== b) expect(a.distanceTo(b)).toBeGreaterThan(0.3);
  });
});

describe("ready-made things", () => {
  const ready = Object.keys({ ...READY_THINGS, ...READY_TREES, ...READY_ANIMALS });
  it("are there only when asked for", () => {
    expect(addable()).toEqual(expect.arrayContaining(ready));
    for (const preset of ["meadow", "riverside", "banner", "vrindavan"]) for (const name of ready) expect(page({ preset }).get(name), name).toHaveLength(0);
    expect(page({ tune: { sheep: 2, kinds: ["pine"] } }).get("sheep")).toHaveLength(2);
    expect(page({ tune: { kinds: ["pine"] } }).get("pine").length).toBeGreaterThan(2);
  });

  it.each(ready)("%s stands on the ground and is a sensible size", (name) => {
    const p = page({ river: "winding", add: `a ${name}` });
    const box = new Box3().setFromObject(p.get(name)[0].object, true);
    const size = box.getSize(box.min.clone());
    if (name !== "rocks") expect(box.min.y).toBeGreaterThan(-0.2);
    expect(box.min.y).toBeLessThan(0.1);
    for (const long of [size.x, size.y]) expect(long).toBeGreaterThan(0.1);
    for (const long of [size.x, size.y, size.z]) expect(long).toBeLessThan(2.2);
  });

  it("understand things people build, in words", () => {
    make("tent", (tent) => void tent.roof(0.8, 0.6, 0.7).color("#e0b04a"));
    expect(tell("two red tents on the left")).toMatchObject({ things: [{ kind: "tent", many: 2, spot: { across: 0.2 } }], wrong: [] });
  });

  it("make room for someone's own, of whatever sort", () => {
    make("sheep", (sheep) => void sheep.box(1, 1, 1)); // a statue
    expect([Object.hasOwn(animals, "sheep"), Object.hasOwn(made, "sheep")]).toEqual([false, true]);
    addTree("house", (_size, _n, { Group }) => ({ tree: new Group() }));
    expect([Object.hasOwn(made, "house"), Object.hasOwn(trees, "house")]).toEqual([false, true]);
    expect(() => make("sheep", () => {}, { as: "tree" })).toThrow("already something called");
  });
});
