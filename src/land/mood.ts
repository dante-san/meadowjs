import { Color } from "three";
import type { MoodColors } from "./moods";

export interface Palette {
  sky: Color[]; // top, middle, near the horizon
  sun: Color; // its glow
  night: number; // 0 day … 1 night
}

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
