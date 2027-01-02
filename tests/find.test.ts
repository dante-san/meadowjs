import { Color, type Mesh, type Object3D } from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { finder } from "../src/find";
import { type Options, checked, resolve } from "../src/options";
import { createScene } from "../src/scene";

// Changing a scene with find() and add(), as described in docs/change-anything.md
beforeAll(() => {
  const pen = new Proxy({}, { get: () => () => ({ addColorStop: () => {}, width: 10 }), set: () => true });
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => pen, width: 0, height: 0 }) });
});
afterEach(() => vi.restoreAllMocks());

const BOXES: [number, number][] = [[1920, 136], [1440, 136], [1440, 72], [390, 88], [1440, 600], [400, 300], [390, 600]];

// a page with a scene on it, whose 3D can be switched on and off
function page(words: Options = {}, [w, h]: [number, number] = [1440, 400]) {
  let live: ReturnType<typeof createScene> | null = null;
  let moving = true;
  const set = vi.fn((more: Options) => void (words = { ...words, ...more, tune: { ...words.tune, ...more.tune } }));
  const things = finder({ live: () => live, moving: () => moving, settings: () => resolve(checked(words)), set, show: (again) => again && live?.layout(), listen: () => {} });
  things.write(resolve(checked(words)).things);
  const on = () => {
    live = createScene(resolve(checked(words)), false);
    things.again(live);
    live.layout(w, h);
    return live;
  };
  return {
    ...things, on, set,
    still: () => (moving = false),
    off: () => void (live = null),
    world: () => live!.world,
    step: (s: number) => { for (let t = 0; t < s; t += 0.05) live!.step(0.05); },
    get: (name: string) => live!.world.things.filter((t) => t.names.includes(name)),
  };
}
const colors = (o: Object3D) => {
  const found = new Set<string>();
  o.traverse((m) => {
    const { geometry, material } = m as Mesh & { material: { color: Color; vertexColors: boolean } };
    if (!(m as Mesh).isMesh) return;
    const points = material.vertexColors && geometry.attributes.color;
    if (!points) found.add(material.color.getHexString());
    else for (let i = 0; i < points.count; i++) found.add(new Color(points.getX(i), points.getY(i), points.getZ(i)).getHexString());
  });
  return found;
};

describe("find", () => {
  it("changes what it finds, now and after the scene is built again", () => {
    const p = page();
    p.find("cows").size(2); // the 3D hasn't started yet
    p.on();
    expect(p.get("cows").map((t) => t.object.scale.x)).toEqual([2, 2]);
    p.find("cow").at(0).size(3);
    p.find("cows").at(-1).hide();
    for (let again = 0; again < 2; again++) {
      expect(p.get("cows").map((t) => [t.object.scale.x, t.seat.visible])).toEqual([[3, true], [2, false]]);
      p.off();
      p.on();
    }
    p.find("cows").size(1).show(); // the last word counts, for all of them
    p.off();
    p.on();
    expect(p.get("cows").map((t) => [t.object.scale.x, t.seat.visible])).toEqual([[1, true], [1, true]]);
  });

  it("knows names written a little differently, groups, and several at once", () => {
    const p = page({ preset: "riverside" });
    p.on();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const count = (name: string) => {
      let n = 0;
      p.find(name).each(() => n++);
      return n;
    };
    expect(count("palms")).toBe(p.get("palm").length);
    expect(count("bushes")).toBe(p.get("bush").length);
    expect(count("cow, deer")).toBe(5);
    expect(count("animals")).toBe(p.get("cows").length + p.get("deer").length + p.get("peacocks").length);
    expect(count("trees")).toBeGreaterThan(20);
    expect(warn).not.toHaveBeenCalled();
  });

  it("explains what is wrong, once, and never breaks the page", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const p = page();
    p.on();
    const wrong: [() => unknown, string][] = [
      [() => p.find("unicorns").size(2).color("red").remove(), 'nothing called "unicorns"'],
      [() => p.find("cows").size("quick"), "must be a number"],
      [() => p.find("cows").size(NaN), "must be a number"],
      [() => p.find("cows").turn(90), "can't be turned"],
      [() => p.find("cows").place({} as never), "written like"],
      [() => p.find("sun").color("red"), "from the mood"],
      [() => p.find("clouds").place({ across: 1 }), "somewhere else"],
      [() => p.find("cows").on("press" as never, () => {}), 'no "press"'],
      [() => p.find("cows").place("upstairs" as never), 'the word "upstairs"'],
      [() => p.add("sun"), "has it already"],
      [() => p.add("unicorn").size(2), "You can add"],
    ];
    for (const [act, says] of wrong) {
      warn.mockClear();
      act();
      act();
      expect(warn, says).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toContain(says);
    }
    expect(p.get("cows").map((t) => t.object.scale.x)).toEqual([1, 1]);
  });

  it("can be asked the same thing on every scroll without growing", () => {
    const p = page();
    let made = 0;
    for (let i = 0; i < 1000; i++) p.find("cows").size(1 + i / 1000).color("red");
    const set = Map.prototype.forEach;
    vi.spyOn(Map.prototype, "forEach").mockImplementation(function (this: Map<unknown, unknown>, ...a) {
      if ([...this.values()].some((v) => (v as { what?: string })?.what)) made = this.size;
      return set.apply(this, a);
    });
    p.on();
    expect(made).toBe(2);
  });

  it("gives the temple, the river and the boat to the words", () => {
    const p = page({ preset: "vrindavan" });
    p.find("temple").size(0.8).place({ across: 0.2 });
    p.find("river").size(1.3);
    p.find("boat").remove();
    expect(resolve(p.set.mock.calls.reduce((all, [o]) => ({ ...all, ...o, tune: { ...all.tune, ...o.tune } }), { preset: "vrindavan" } as Options)))
      .toMatchObject({ templeSize: 0.8, templeAt: 0.2, riverWidth: 1.3, boat: false });
    p.find("temple").remove();
    expect(p.set).toHaveBeenLastCalledWith({ temple: false });
  });

  it("can take anything away, and it stays away", () => {
    const p = page({ preset: "vrindavan" });
    p.on();
    p.find("cows, flowers, sun, peacocks").remove();
    p.find("deer").at(1).remove();
    p.step(1);
    for (let again = 0; again < 2; again++) {
      expect(["cows", "flowers", "sun", "peacocks"].flatMap((n) => p.get(n).map((t) => t.seat.visible))).not.toContain(true);
      expect(p.get("deer").map((t) => t.seat.visible)).toEqual([true, false, true]);
      p.off();
      p.on();
    }
  });
});

describe("color", () => {
  it("changes the main colour, keeps the details, and can be changed again", () => {
    const p = page();
    p.on();
    const [cow, other] = p.get("cows");
    const before = colors(other.object);
    const horns = "e7d8b8";
    expect(colors(cow.object)).toContain(horns);
    p.find("cows").at(0).color("#3366cc");
    expect(colors(cow.object)).toContain("3366cc");
    expect(colors(cow.object)).toContain(horns);
    expect(colors(cow.object)).not.toContain("f5efe2");
    p.find("cows").at(0).color("#cc3333");
    expect([...colors(cow.object)].sort()).toEqual(["cc3333", horns].sort());
    expect(colors(other.object)).toEqual(before);
  });
  it("keeps light and dark leaves apart, and leaves the trunk", () => {
    const p = page({ tune: { kinds: ["ashoka"] } });
    p.on();
    p.find("ashoka").color("#aa3322");
    const now = colors(p.get("ashoka")[0].object);
    expect(now).toContain("5a3d24");
    expect(now.size).toBe(3);
  });
  it("works for everything that says it does, and not in another scene", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const [p, other] = [page({ preset: "vrindavan" }), page({ preset: "vrindavan" })];
    p.on();
    other.on();
    const before = other.get("ducks").concat(other.get("palm"), other.get("lotus")).map((t) => [...colors(t.object)]);
    for (const { names } of p.world().things) if (!["sun", "clouds", "stars"].includes(names[0])) p.find(names[0]).color("#123456");
    p.step(0.2);
    expect(warn).not.toHaveBeenCalled();
    expect(other.get("ducks").concat(other.get("palm"), other.get("lotus")).map((t) => [...colors(t.object)])).toEqual(before);
  });
});

describe("add and place", () => {
  it("puts it where you say, in every shape of box", () => {
    for (const box of BOXES) {
      const p = page({}, box);
      p.on();
      p.add("palm", { across: 0.3, back: 0.5, size: 1.4, turn: 90, name: "mine" });
      const [palm] = p.get("mine");
      expect(palm.object.position.x).toBeCloseTo(p.world().xAt(0.3));
      expect(palm.object.scale.x).toBeCloseTo(1.4);
      expect(palm.object.rotation.y).toBeCloseTo(Math.PI / 2);
      expect(palm.object.position.z).toBeGreaterThan(-3.1);
    }
  });
  it.each(["meadow", "riverside", "vrindavan"])("keeps to dry land and finds free places by itself in %s", (preset) => {
      for (const box of BOXES) {
        const p = page({ preset }, box);
        p.on();
        p.add("mango", { many: 4 });
        p.add("mango", { across: 0.7, back: 0.5, many: 3 });
        p.add("deer", { across: 0.6, back: 0.6, many: 2 });
        p.step(3);
        const w = p.world();
        const added = w.things.filter((t) => t.since);
        expect(added).toHaveLength(9);
        for (const { object: { position: q } } of added) expect(w.inRiver(q.x, q.z, 0), `${preset} ${box} ${q.x} ${q.z}`).toBe(false);
        const spots = added.filter((t) => t.stands).map((t) => t.object.position);
        if (box[1] >= 300) spots.forEach((a, i) => spots.slice(i + 1).forEach((b) => expect(a.distanceTo(b)).toBeGreaterThan(0.3)));
      }
  });
  it("goes into the water only when told to", () => {
    const p = page({ preset: "riverside" });
    p.on();
    const q = p.world().riverAt(6, 0);
    const spot = { across: (q.x + p.world().viewW / 2) / p.world().viewW, back: 0.5 };
    while (!p.world().inRiver(q.x, p.world().zAt(0.8 - 3.85 * spot.back), 0)) spot.back += 0.01;
    p.add("palm", { ...spot, name: "dry" });
    p.add("palm", { ...spot, anywhere: true, name: "wet" });
    const wet = (name: string) => p.world().inRiver(p.get(name)[0].object.position.x, p.get(name)[0].object.position.z, 0);
    expect([wet("dry"), wet("wet")]).toEqual([false, true]);
  });
  it("moves our own trees and animals too; an animal walks about there", () => {
    const p = page();
    p.on();
    p.find("palm").at(0).place({ across: 0.9, back: 0.2 });
    p.find("cows").at(0).place({ across: 0.2, back: 0.3 });
    expect(p.get("palm")[0].object.position.x).toBeCloseTo(p.world().xAt(0.9));
    for (let i = 0; i < 40; i++) {
      p.step(1);
      expect(Math.abs(p.get("cows")[0].object.position.x - p.world().xAt(0.2))).toBeLessThan(1.2);
    }
  });
  it("glides, grows and jumps, and is at its end at once in a still picture", () => {
    const p = page();
    p.on();
    const palm = p.add("palm", { across: 0.2, back: 0.3, name: "mine" });
    const x = () => p.get("mine")[0].object.position.x + p.get("mine")[0].seat.position.x;
    palm.place({ across: 0.8 }, 2).size(2, 2);
    expect(x()).toBeCloseTo(p.world().xAt(0.2));
    p.step(1);
    expect(Math.abs(x() - p.world().xAt(0.5))).toBeLessThan(0.3);
    expect(p.get("mine")[0].object.scale.x).toBeGreaterThan(1.3);
    p.step(1.2);
    expect(x()).toBeCloseTo(p.world().xAt(0.8));
    expect(p.get("mine")[0].object.scale.x).toBeCloseTo(2);
    palm.jump();
    p.step(0.25);
    expect(p.get("mine")[0].seat.position.y).toBeGreaterThan(0.2);
    p.step(0.5);
    expect(p.get("mine")[0].seat.position.y).toBe(0);
    p.still();
    palm.place({ across: 0.1 }, 2);
    expect(x()).toBeCloseTo(p.world().xAt(0.1));
  });
  it("leaves what is added later as it is, as on a web page", () => {
    const p = page({ trees: false });
    p.on();
    p.add("palm");
    p.find("palm").size(2);
    p.add("palm");
    for (let again = 0; again < 2; again++) {
      expect(p.get("palm").map((t) => t.object.scale.x)).toEqual([2, 1]);
      p.off();
      p.on();
    }
    p.find("palm").remove();
    p.add("palm");
    expect(p.get("palm")).toHaveLength(1);
    p.off();
    p.on();
    expect(p.get("palm")).toHaveLength(1);
  });
  it("remembers the right one when others are taken away", () => {
    const p = page({ trees: false });
    p.on();
    const first = p.add("palm");
    p.add("palm", { name: "second" });
    p.find("palm").at(1).size(3);
    first.remove();
    p.off();
    p.on();
    expect(p.get("second")[0].object.scale.x).toBe(3);
  });
  it("adds and takes away for hours without filling up", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const p = page();
    p.on();
    const usual = p.world().things.length;
    for (let i = 0; i < 300; i++) p.add(i % 2 ? "bush" : "deer").color("red").remove();
    expect(warn).not.toHaveBeenCalled();
    expect(p.world().things).toHaveLength(usual);
    p.add("bush", { many: 1000 });
    expect(p.world().things).toHaveLength(usual + 100);
    expect(warn).toHaveBeenCalledTimes(1);
  });
  it("adds as many cows as you like, each a proper one", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const p = page();
    p.on();
    p.add("cow", { many: 9 });
    p.step(1);
    expect(p.get("cows")).toHaveLength(11);
    expect(warn).not.toHaveBeenCalled();
  });
  it("takes a three.js object, for people who make their own", () => {
    const p = page();
    p.on();
    const ball = p.add((kit, n) => new kit.Mesh(new kit.SphereGeometry(0.1 + n / 10), kit.mat("red")), { across: 0.5, many: 2 });
    let seen = 0;
    ball.each((o) => void (o.name = `ball ${seen++}`)).on("frame", (o, now) => void (o.rotation.y = now.t));
    p.off();
    p.on();
    p.step(1);
    const [one] = p.world().things.filter((t) => t.since);
    expect(one.object.name).toMatch("ball");
    expect(one.object.rotation.y).toBeGreaterThan(0.9);
  });
});
