import { Color } from "three";

export interface Palette {
  sky: Color[]; // top, middle, near the horizon
  sun: Color; // its glow
  night: number; // 0 day … 1 night
}
export interface MoodColors {
  sky: [string, string, string];
  sun: string;
  night?: boolean;
}

export const MOODS = {
  dawn: { sky: ["#fde7b0", "#fcd9a4", "#fbd0b0"], sun: "#fde68a" },
  day: { sky: ["#a9d8f5", "#cdeaf6", "#f2f7e8"], sun: "#fff3b8" },
  dusk: { sky: ["#f6b98f", "#f09a86", "#d9829a"], sun: "#fb923c" },
  night: { sky: ["#141a3c", "#232a5a", "#43407c"], sun: "#c7d2fe", night: true },
} satisfies Record<string, MoodColors>;

export const palette = (m: MoodColors): Palette => ({ sky: m.sky.map((c) => new Color(c)), sun: new Color(m.sun), night: m.night ? 1 : 0 });

// the palette a share k (0–1) of the way from a to b
export const mix = (a: Palette, b: Palette, k: number): Palette => ({
  sky: a.sky.map((c, i) => c.clone().lerp(b.sky[i], k)),
  sun: a.sun.clone().lerp(b.sun, k),
  night: a.night + (b.night - a.night) * k,
});

// the sky is the page's own gradient behind the see-through canvas
export const skyCss = (m: Palette) => {
  const [a, b, c] = m.sky.map((x) => `#${x.getHexString()}`);
  return `linear-gradient(180deg, ${a} 0%, ${b} 25%, ${c} 45%)`;
};
