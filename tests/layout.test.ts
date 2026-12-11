import { beforeAll, describe, expect, it, vi } from "vitest";
import { CircleGeometry } from "three";
import { half, resolve, checked, PRESETS, type Options } from "../src/options";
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
  {}, { preset: "meadow" }, { preset: "riverside" }, { preset: "banner" },
  { river: false }, { tune: { riverWidth: 1.6 } }, { tune: { templeAt: 0.4 } }, { tune: { cows: 4, deer: 5, peacocks: 3, egrets: 5, ducks: 10 } },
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
    const s = built({ tune: { seed } }, [1440, 136]);
    for (let i = 0; i < 300; i++) s.step(0.1);
    const out: number[] = [];
    s.scene.traverse((t) => out.push(t.position.x));
    return out;
  };
  expect(spots(3)).toEqual(spots(3));
  expect(spots(3)).not.toEqual(spots(4));
});

it("does not build what is switched off", () => {
  const size = (o: Options) => {
    let n = 0;
    built(o, [1440, 136]).scene.traverse(() => n++);
    return n;
  };
  expect(size({ river: false, temple: false, trees: false, life: false })).toBeLessThan(size({}) / 4);
});

it("shares its shapes safely between two scenes", () => {
  const a = built({}, [1440, 136]);
  const b = built({}, [390, 88], true);
  a.dispose();
  expect(() => b.step(0.1)).not.toThrow();
  expect(new CircleGeometry(1).attributes.position.count).toBeGreaterThan(0);
});

describe("words", () => {
  it("fills in from the preset", () => {
    for (const [preset, words] of Object.entries(PRESETS)) {
      const s = resolve({ preset: preset as Options["preset"] });
      expect(s.temple).toBe(words.temple);
      expect(Boolean(s.river)).toBe(Boolean(words.river));
    }
    expect(resolve({ river: true }).river).toBe("winding");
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
  it("keeps numbers within reason", () => {
    const s = resolve({ wind: 9, tune: { cows: 999, deer: -3, templeAt: 2, riverWidth: NaN } });
    expect([s.wind, s.counts.cows, s.counts.deer, s.templeAt, s.riverWidth]).toEqual([1, 4, 0, 0.4, 1]);
  });
  it("shows about half on weak devices, but not nothing", () => {
    expect(half(resolve({}).counts)).toMatchObject({ cows: 2, deer: 2, peacocks: 1, singers: 2, diyas: 8 });
    expect(half(resolve({ preset: "banner" }).counts).deer).toBe(1);
  });
});

it("draws a small picture for browsers without 3D", () => {
  const css = drawnScene(palette(resolve({}).mood), true);
  expect(css).toContain("data:image/svg+xml");
  expect(css).toContain("linear-gradient");
});
