import { type Palette, skyCss } from "./land/mood";

// A small drawn picture for when there is no 3D: sky, sun, hills, meadow and (if wanted) a river
export function drawnScene(m: Palette, river: boolean, sky = true): string {
  const dark = m.night > 0.5;
  const [hill, land, water] = dark ? ["#3a4468", "#2f4a35", "#33557a"] : ["#8fa3b5", "#86b55a", "#5aa7c8"];
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 100" preserveAspectRatio="none">` +
    `<circle cx="70" cy="22" r="7" fill="#${m.sun.getHexString()}"/>` +
    `<path d="M0 44Q50 18 110 38T220 30T320 34T400 26V60H0Z" fill="${hill}"/><path d="M0 43H400V100H0Z" fill="${land}"/>` +
    (river ? `<path d="M400 58C330 46 300 84 220 74S110 50 60 66S10 90 0 88" fill="none" stroke="${water}" stroke-width="9"/>` : "") +
    `</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") center / 100% 100% no-repeat${sky ? `, ${skyCss(m)}` : ""}`;
}
