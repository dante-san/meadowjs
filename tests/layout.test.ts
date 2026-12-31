import { beforeAll, describe, expect, it, vi } from "vitest";
import { CircleGeometry } from "three";
import { half, resolve, checked, type Options } from "../src/options";
import { scenes } from "../src/registry";
import { createScene } from "../src/scene";
import { drawnScene } from "../src/fallback";
import { palette } from "../src/land/mood";

// Textures are drawn on small canvases; here a stand-in that draws nothing will do
beforeAll(() => {
  const pen = new Proxy({}, { get: () => () => ({ addColorStop: () => {}, width: 10 }), set: () => true });
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => pen, width: 0, height: 0 }) });
});

const BOXES: [number, number][] = [[1920, 136], [1440, 136], [1440, 72], [390, 88], [1440, 600], [400, 300], [390, 600]];
const SCENES: Options[] = [
  {}, { preset: "vrindavan" }, { preset: "riverside" }, { preset: "banner" }, { preset: "vrindavan", river: false },
  { preset: "vrindavan", tune: { riverWidth: 1.6 } }, { preset: "vrindavan", tune: { templeAt: 0.4 } },
  { preset: "vrindavan", tune: { cows: 4, deer: 5, peacocks: 3, egrets: 5, ducks: 10 } },
];
const built = (o: Options, [w, h]: [number, number], lite = false) => {
  const s = createScene(resolve(o), lite);
  s.layout(w, h);
  return s;
};
const name = (o: Options) => JSON.stringify(o);

describe.each(SCENES)("scene %j", (o) => {
  it.each(BOXES)("fits a box of %i × %i", (w, h) => {
    const { world: s, scene } = built(o, [w, h]);
    const end = s.viewW / 2;
    // the river stays on the land, and reaches across the meadow
    if (resolve(o).river) {
      const meadow = s.line.slice(0, s.toGhat);
      expect(Math.min(...meadow.map((p) => p.y)), name(o)).toBeGreaterThan(-3.0);
      expect(Math.max(...meadow.map((p) => p.x))).toBeGreaterThan(end);
      if (s.temple) expect(meadow.at(-1)!.distanceTo(s.temple.steps)).toBeLessThan(1);
      else expect(Math.min(...meadow.map((p) => p.x))).toBeLessThan(-end);
    } else expect(s.line).toHaveLength(0);
    // animals walk on dry land
    for (const lane of s.lanes) {
      if (lane.max - lane.min < 0.1) continue; // no room: it stands still
      for (let x = lane.min; x <= lane.max; x += 0.1) expect(s.inRiver(x, lane.z, 0), `animal at ${x}, ${lane.z}`).toBe(false);
    }
    // nothing is placed at a spot that isn't a number
    scene.traverse((t) => expect(Number.isFinite(t.position.x + t.position.y + t.position.z)).toBe(true));
  });

  it("keeps going for a minute", () => {
    const s = built(o, [1440, 136]);
    s.progress(0.5);
    for (let i = 0; i < 600; i++) s.step(0.1);
    s.scene.traverse((t) => expect(Number.isFinite(t.position.x + t.rotation.y + t.scale.x)).toBe(true));
    s.dispose();
  });
});

it("gives the same scene for the same seed", () => {
  const spots = (seed: number) => {
    const s = built({ preset: "vrindavan", tune: { seed } }, [1440, 136]);
    for (let i = 0; i < 300; i++) s.step(0.1);
    const out: number[] = [];
    s.scene.traverse((t) => out.push(t.position.x));
    return out;
  };
  expect(spots(3)).toEqual(spots(3));
  expect(spots(3)).not.toEqual(spots(4));
});

it("gives back all its memory, the shadow too", () => {
  const s = built({ preset: "vrindavan" }, [1440, 136]);
  let freed = 0;
  let shadows = 0;
  s.scene.traverse((t) => {
    const { shadow } = t as { shadow?: { dispose: () => void } };
    if (!shadow) return;
    shadows++;
    shadow.dispose = () => void freed++;
  });
  s.dispose();
  expect(shadows).toBe(1);
  expect(freed).toBe(1);
});

it("does not build what is switched off", () => {
  const size = (o: Options) => {
    let n = 0;
    built(o, [1440, 136]).scene.traverse(() => n++);
    return n;
  };
  expect(size({ trees: false, life: false })).toBeLessThan(size({ preset: "vrindavan" }) / 3);
});

it("shares its shapes safely between two scenes", () => {
  const a = built({ preset: "vrindavan" }, [1440, 136]);
  const b = built({ preset: "vrindavan" }, [390, 88], true);
  a.dispose();
  expect(() => b.step(0.1)).not.toThrow();
  expect(new CircleGeometry(1).attributes.position.count).toBeGreaterThan(0);
});

describe("words", () => {
  it("fills in from the preset", () => {
    for (const [preset, words] of Object.entries(scenes)) {
      const s = resolve({ preset: preset as Options["preset"] });
      expect(s.temple).toBe(words.temple);
      expect(Boolean(s.river)).toBe(Boolean(words.river));
    }
    expect(resolve({ river: true }).river).toBe("winding");
  });
  it("starts from a plain meadow, with a temple only in vrindavan", () => {
    expect(resolve({})).toEqual(resolve({ preset: "meadow" }));
    expect(Object.keys(scenes).filter((p) => resolve({ preset: p as Options["preset"] }).temple)).toEqual(["vrindavan"]);
  });
  it("has no water life without water, and no devotees without a temple", () => {
    expect(resolve({ preset: "meadow" }).counts).toMatchObject({ ducks: 0, egrets: 0, lotus: 0, singers: 0, diyas: 0 });
    expect(resolve({ preset: "meadow", tune: { ducks: 5 } }).counts.ducks).toBe(0);
  });
  it("explains a wrong word and carries on", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(checked({ mood: "noon", rivers: true, wind: 0.2 } as unknown as Options)).toEqual({ wind: 0.2 });
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls[0][0]).toContain("dawn, day, dusk, night");
    warn.mockRestore();
  });
  it("explains wrong fine details, and never breaks the page over them", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const wrong: [unknown, string][] = [
      [{ cow: 4 }, 'no fine detail "cow"'],
      [{ kinds: ["oak"] }, "kadamba, palm"],
      [{ kinds: [] }, "kadamba, palm"],
      [{ colors: { sun: "#fff" } }, "sky: ["],
      [{ colors: { sky: ["red", "blue"], sun: "#fff" } }, "sky: ["],
      [{ cows: "many" }, "a number"],
      [{ constructor: 1 }, 'no fine detail "constructor"'],
      ["cows", "written like"],
      [[1], "written like"],
    ];
    for (const [tune, says] of wrong) {
      warn.mockClear();
      const words = checked({ tune } as Options);
      expect(warn, JSON.stringify(tune)).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toContain(says);
      expect(words.tune ?? {}).toEqual({});
      expect(() => built(words, [1440, 136]).step(0.1)).not.toThrow();
    }
    expect(checked({ wind: "strong" } as unknown as Options)).toEqual({});
    warn.mockRestore();
  });
  it("lets right fine details through without a word", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const o: Options = { button: true, tune: { cows: 1, kinds: ["palm"], colors: { sky: ["#111", "#222", "#333"], sun: "#fff", night: true }, still: 3, boat: false, quality: "lite", seed: 3 } };
    expect(checked(o)).toEqual(o);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
  it("keeps numbers within reason", () => {
    const s = resolve({ wind: 9, tune: { cows: 999, deer: -3, templeAt: 2, riverWidth: NaN } });
    expect([s.wind, s.counts.cows, s.counts.deer, s.templeAt, s.riverWidth]).toEqual([1, 4, 0, 0.4, 1]);
  });
  it("shows about half on weak devices, but not nothing", () => {
    expect(half(resolve({ preset: "vrindavan" }).counts)).toMatchObject({ cows: 2, deer: 2, peacocks: 1, singers: 2, diyas: 8 });
    expect(half(resolve({ preset: "banner" }).counts).deer).toBe(1);
  });
});

it("draws a small picture for browsers without 3D", () => {
  const css = drawnScene(palette(resolve({}).mood), true);
  expect(css).toContain("data:image/svg+xml");
  expect(css).toContain("linear-gradient");
});
