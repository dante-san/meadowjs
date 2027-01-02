import { type BufferGeometry, type Material, OrthographicCamera, Scene, type Texture } from "three";
import { CAM_DIST, CAM_TILT, TARGET, VIEW_H } from "./core/env";
import { seeded } from "./core/random";
import { kit } from "./core/kit";
import { type Part, type World, seated, thing } from "./core/world";
import type { Palette } from "./land/mood";
import { type Settings, half } from "./options";
import { animals } from "./parts/animals";
import { boatman } from "./parts/boat";
import { devotees } from "./parts/devotees";
import { plants } from "./parts/plants";
import { river } from "./parts/river";
import { sky } from "./parts/sky";
import { templeOnGhat, templeX, tulsiPots } from "./parts/temple";
import { woods } from "./parts/trees";
import { water } from "./parts/water";
import { parts as added } from "./registry";

const HORIZON = 0.24; // the screen height where the land meets the hills
const NARROWEST = 13; // the scene shows at least this many units across, so there is room for it all
const TALLEST = 12; // … but never more than this many up and down, so things don't get tiny
const LAND = 4.08; // how deep the land is in a strip, from the hills' foot to the bottom edge

// The scene itself: which parts it has, laid out for a box of any shape, and moved step by step
export function createScene(settings: Settings, lite: boolean) {
  const w: World = {
    scene: new Scene(),
    settings,
    lite,
    rand: seeded(settings.seed),
    viewW: 1,
    viewH: VIEW_H,
    top: VIEW_H / 2,
    bottom: -VIEW_H / 2,
    wide: 1,
    extra: 0,
    wind: settings.wind,
    look: { x: 0, y: 0 },
    xAt: (f) => -w.viewW / 2 + f * w.viewW,
    zAt: (z) => (w.extra ? -3.2 + ((z + 3.2) * (LAND + w.extra)) / LAND : z),
    high: (sy) => HORIZON + ((sy - HORIZON) * w.viewH) / VIEW_H,
    temple: null,
    sunX: 0,
    line: [],
    lens: [0],
    toGhat: 0,
    riverAt: () => ({ x: 0, z: 0, dx: 1, dz: 0, half: 0 }),
    inRiver: () => false,
    inSand: () => false,
    meadowFrom: 0,
    walk: null,
    lanes: [],
    things: [],
    put: (names, object, more) => {
      const t = seated(thing(names, object, more));
      w.scene.add(t.seat);
      w.things.push(t);
      return t;
    },
    taken: [],
    blocked: (x, z, margin = 0) => w.taken.some((q) => Math.hypot(x - q.x, z - q.z) < q.r + margin),
  };
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  camera.position.set(TARGET.x, TARGET.y + CAM_DIST * Math.sin(CAM_TILT), TARGET.z + CAM_DIST * Math.cos(CAM_TILT));
  camera.lookAt(TARGET);

  // The parts, in the order they are laid out: each may need what the ones before it found (the
  // river needs the temple's steps, the trees need to know where the water and the animals are)
  const counts = lite ? half(settings.counts) : settings.counts;
  const parts: Part[] = [sky(w, counts)];
  if (settings.temple) parts.push(templeOnGhat(w));
  if (settings.river) parts.push(river(w));
  parts.push({
    layout: () => {
      if (!counts.singers) return;
      const min = w.meadowFrom + 0.6;
      w.walk = { min, max: Math.max(min + 0.5, Math.min(w.viewW / 2 - 1, min + 5)) };
    },
  });
  parts.push(animals(w, counts), woods(w));
  if (settings.temple) parts.push(tulsiPots(w));
  if (settings.river) parts.push(water(w, counts));
  if (settings.boat) parts.push(boatman(w));
  if (counts.singers) parts.push(devotees(w, counts));
  parts.push(plants(w, counts));
  for (const [name, kind] of Object.entries(added)) {
    if (!counts[name]) continue;
    const before = new Set(w.scene.children);
    parts.push(kind.make(w, counts[name], kit));
    // what it put in the scene itself gets its name, but no seat: it may want to take it out again
    for (const o of w.scene.children) if (!before.has(o)) w.things.push(thing(name, o, { stands: true }));
  }

  let width = 0;
  let height = 0;
  let time = 0;

  const step = (dt: number) => {
    time += dt;
    const t = time;
    // Wind: a steady breeze from the left with slow gusts; everything leans and moves with it
    const gust = Math.min(1, Math.max(0.15, 0.55 + 0.25 * Math.sin(t * 0.23) + 0.2 * Math.sin(t * 0.61 + 1.3)));
    w.wind = gust * Math.min(1.6, settings.wind * 2);
    parts.forEach((p) => p.step?.(dt, t));
  };

  const layout = (newWidth = width, newHeight = height) => {
    width = newWidth;
    height = newHeight;
    const aspect = width / height;
    // A strip is VIEW_H units high. Boxes that are not so wide show more land and sky, with the
    // horizon at the same share of the height.
    w.viewH = Math.max(VIEW_H, Math.min(TALLEST, NARROWEST / aspect));
    w.viewW = w.viewH * aspect;
    w.wide = w.viewW / VIEW_H;
    w.top = HORIZON + ((VIEW_H / 2 - HORIZON) * w.viewH) / VIEW_H;
    w.bottom = w.top - w.viewH;
    w.extra = (-VIEW_H / 2 - w.bottom) / Math.sin(CAM_TILT);
    camera.left = -w.viewW / 2;
    camera.right = w.viewW / 2;
    camera.top = w.top;
    camera.bottom = w.bottom;
    camera.updateProjectionMatrix();
    w.sunX = settings.temple ? templeX(w) + 1.3 : w.xAt(0.135); // between the clouds, as they start
    w.meadowFrom = -w.viewW / 2 - 0.1;
    parts.forEach((p) => p.layout?.());
    step(0);
  };

  return {
    scene: w.scene,
    camera,
    layout,
    step,
    mood: (m: Palette) => parts.forEach((p) => p.mood?.(m)),
    look: (x: number, y: number) => {
      w.look.x = x;
      w.look.y = y;
    },
    wind: (v: number) => (settings.wind = v),
    progress: (p: number) => parts.forEach((part) => part.progress?.(p)),
    lighter: () => {
      w.lite = true;
      layout();
    },
    time: () => time,
    dispose: () =>
      w.scene.traverse((o) => {
        const { geometry, material } = o as { geometry?: BufferGeometry; material?: Material | Material[] };
        (o as { dispose?: () => void }).dispose?.(); // the light's shadow, and shapes drawn many times
        geometry?.dispose();
        (Array.isArray(material) ? material : material ? [material] : []).forEach((m) => {
          (m as { map?: Texture }).map?.dispose();
          m.dispose();
        });
      }),
    /** for the tests: what the parts worked out */
    world: w,
  };
}
export type LivingScene = ReturnType<typeof createScene>;
