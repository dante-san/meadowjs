import { type Object3D, PCFShadowMap, SRGBColorSpace, WebGLRenderer } from "three";
import { drawnScene } from "./fallback";
import { type Palette, mix, palette, skyCss } from "./land/mood";
import { type Adding, type Things, finder } from "./find";
import { hit, onPage } from "./core/hit";
import type { Kit } from "./core/kit";
import type { Thing } from "./core/world";
import { type Options, type Preset, checked, resolve } from "./options";
import { tell } from "./say";
import { type LivingScene, createScene } from "./scene";

/** A running scene. */
export interface MeadowScene {
  /** Change any of the words, e.g. `set({ mood: "night" })`. The rest stays as it is. */
  set(options: Preset | Options): void;
  /** Some of the things in it, to change them: `find("cows").size(1.5)`, `find("palm, mango").hide()`. */
  find(names: string): Things;
  /** Puts one more tree, animal or thing you built in it: `add("palm", { across: 0.3, back: 0.5 })`. */
  add(what: string | ((kit: Kit, n: number) => Object3D), how?: Adding): Things;
  /** Row the boat to a place along the river, 0 to 1: reading progress, scroll, anything. */
  progress(p: number): void;
  pause(): void;
  play(): void;
  /** Take the scene away and leave the page as it was. */
  destroy(): void;
}

const FADE = 1.2; // seconds for one mood to turn into another
const LEAST_HEIGHT = 140; // an empty box gets this height, so the scene can be seen
const NEAR = 300; // the 3D starts when the box is this many pixels from being seen
const MOST_AWAKE = 12; // browsers allow about 16 3D canvases at once; the page may have its own

const scenes = new WeakMap<HTMLElement, MeadowScene>();
const awake = new Set<{ seen: () => boolean; sleep: () => void }>();

// Phones and older computers get the lighter version of the scene
const weakDevice = () => {
  const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  return matchMedia("(pointer: coarse)").matches || (navigator.hardwareConcurrency || 4) <= 4 || memory <= 4;
};

/**
 * Puts a living landscape behind whatever is in `target`.
 *
 * meadow("#header")                     // a plain meadow
 * meadow("#header", "riverside")        // another ready-made scene
 * meadow("#header", { mood: "night" })  // a few plain words
 * meadow("body")                        // behind the whole page
 *
 * Calling it again on the same box changes the scene that is already there.
 */
export function meadow(target: string | HTMLElement, options: Preset | Options = {}): MeadowScene {
  const host = typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
  if (!host) throw new Error(`meadow: nothing on the page matches "${target}".`);
  const already = scenes.get(host);
  if (already) {
    already.set(options);
    return already;
  }
  const scene = start(host, wordsOf(options));
  scenes.set(host, scene);
  return scene;
}

const wordsOf = (options: Preset | Options) => checked(typeof options === "string" ? { preset: options } : options);

function start(host: HTMLElement, words: Options): MeadowScene {
  let settings = resolve(words);
  const wholePage = host === document.body || host === document.documentElement;

  // The canvas lies behind the box's own content and never takes clicks. Anything changed on the
  // box is put back by destroy().
  const before = { position: host.style.position, isolation: host.style.isolation, minHeight: host.style.minHeight, cursor: host.style.cursor };
  if (!wholePage && getComputedStyle(host).position === "static") host.style.position = "relative";
  host.style.isolation = "isolate";
  let canvas = document.createElement("canvas");

  let shown: Palette = palette(settings.mood); // the colours now, on their way to `wanted`
  let wanted = shown;
  let fadeFrom = shown;
  let fade = 1;

  let live: { renderer: WebGLRenderer; scene: LivingScene } | null = null; // null: only the drawn picture
  let gone = false;
  let place: number | null = null; // what progress() last said
  let asked: boolean | null = null; // play() or pause(), once someone has said so
  let slow = false; // this device could not keep up with the full scene
  let tooSlow = false; // ... nor with the light one
  let lite = false;
  let near = false;
  let onScreen = true;
  let width = 0;
  let height = 0;
  let frameId = 0;
  let last = 0;
  let losses = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;
  const lookWanted = { x: 0, y: 0 };
  const lookNow = { x: 0, y: 0 };
  const lessMotion = matchMedia("(prefers-reduced-motion: reduce)");

  const light = () => (settings.quality === "auto" ? slow || weakDevice() : settings.quality === "lite");
  const playing = () => asked ?? (!lessMotion.matches && !tooSlow);
  const moving = () => playing() && settings.still === null;

  const draw = () => live && width && live.renderer.render(live.scene.scene, live.scene.camera);
  const paint = () => {
    live?.scene.mood(shown);
    if (live) canvas.style.background = settings.sky ? skyCss(shown) : "";
    else canvas.style.background = drawnScene(shown, Boolean(settings.river), settings.sky);
  };
  const fit = () => {
    if (!live) return;
    live.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lite ? 1 : 1.5));
    live.renderer.setSize(width, height, false);
    live.scene.layout(width, height);
  };
  // what people change with find() and add(): many changes in a row are shown in one go
  let due: { again: boolean } | null = null;
  const show = (again: boolean) => {
    if (due) {
      due.again ||= again;
      return;
    }
    due = { again };
    queueMicrotask(() => {
      const now = due;
      due = null;
      if (gone || !live || !width) return;
      if (now?.again) live.scene.layout();
      live.scene.mood(shown);
      if (!frameId) draw();
    });
  };
  const things = finder({ live: () => live?.scene ?? null, moving: () => Boolean(frameId), settings: () => settings, set: (o) => set(o), show, listen: () => listen() });
  // a picture that doesn't move: run ahead a few seconds first, so everything is in its place
  const settle = () => {
    if (!live || moving() || !width) return;
    for (let left = (settings.still ?? 4) - live.scene.time(); left > 0; left -= 1 / 30) live.scene.step(Math.min(1 / 30, left));
    draw();
  };
  const build = (renderer: WebGLRenderer) => {
    live?.scene.dispose();
    live = { renderer, scene: createScene(settings, lite) };
    under = null; // the things are new ones
    things.again(live.scene);
    if (place !== null) live.scene.progress(place);
    paint();
    if (width) fit();
    settle();
  };

  things.write(settings.things);

  // --- 3D on and off --------------------------------------------------------------------------------
  // The 3D starts when the box comes near the screen. Until then, and whenever there is no 3D (an old
  // browser, or the browser took it back), a small drawn picture shows.
  const wake = () => {
    if (gone || live) return;
    if (awake.size >= MOST_AWAKE) {
      const unseen = [...awake].find((s) => !s.seen());
      if (!unseen) return;
      unseen.sleep();
    }
    lite = light();
    const antialias = !lite;
    const context = canvas.getContext("webgl2", { alpha: true, antialias, powerPreference: "low-power" });
    if (!context) return;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias, powerPreference: "low-power" });
    } catch {
      return;
    }
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.outputColorSpace = SRGBColorSpace;
    canvas.addEventListener("webglcontextlost", onLost);
    awake.add(self);
    check.from = performance.now() + 5000;
    build(renderer);
    if (moving()) draw();
    update();
  };
  const sleep = () => {
    if (!live) return;
    const { renderer, scene } = live;
    live = null;
    awake.delete(self);
    update();
    canvas.removeEventListener("webglcontextlost", onLost);
    scene.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    // a canvas that has lost its 3D can't get it back, so a new one takes its place
    if (!gone) place3D(document.createElement("canvas"));
  };
  const onLost = () => {
    sleep();
    if (losses++ < 3) retry = setTimeout(() => near && wake(), 1000);
  };
  const self = { seen: () => onScreen, sleep };

  // --- Moving ----------------------------------------------------------------------------------------
  // 60 frames a second, or 30 in lite mode. A speed check after loading has settled steps down to
  // lite mode only if the device is clearly too slow, and to a still picture only if even that is.
  // It uses the middle (median) frame time, so one busy moment is not mistaken for a slow device.
  const check = { gaps: [] as number[], from: 0, slow: 0 };
  const watch = (now: number, gap: number) => {
    if (now < check.from || gap > 250 || settings.quality === "full") return; // skip loading time and tab switches
    check.gaps.push(gap);
    if (check.gaps.length < 120) return;
    const middle = check.gaps.sort((a, b) => a - b)[60];
    check.gaps = [];
    if (middle < (1000 / (lite ? 30 : 60)) * 1.6) {
      check.from = Infinity; // fine: stop checking
      return;
    }
    if (++check.slow < 2) return; // must be slow twice in a row
    check.slow = 0;
    if (!lite) {
      lite = slow = true;
      live?.scene.lighter();
      fit();
      check.from = now + 1000;
    } else {
      check.from = Infinity;
      tooSlow = true;
      asked = null;
      update();
      host.dispatchEvent(new CustomEvent("meadow:slow", { bubbles: true }));
    }
  };
  const frame = (now: number) => {
    frameId = requestAnimationFrame(frame);
    const gap = now - last;
    if (!live || gap < 1000 / (lite ? 30 : 60) - 2) return;
    last = now;
    const dt = Math.min(0.1, Math.max(0, gap / 1000));
    const ease = 1 - Math.pow(0.97, dt * 60); // same feel at any frame rate
    lookNow.x += (lookWanted.x - lookNow.x) * ease;
    lookNow.y += (lookWanted.y - lookNow.y) * ease;
    live.scene.look(lookNow.x, lookNow.y);
    if (fade < 1) {
      fade = Math.min(1, fade + gap / 1000 / FADE);
      shown = mix(fadeFrom, wanted, fade);
      paint();
    }
    live.scene.step(dt);
    draw();
    watch(now, gap);
  };
  // moves only while someone can see it: not off screen, in a hidden tab or paused
  const update = () => {
    const go = Boolean(live) && !gone && moving() && onScreen && !document.hidden;
    if (go && !frameId) {
      last = performance.now();
      frameId = requestAnimationFrame(frame);
    } else if (!go && frameId) {
      cancelAnimationFrame(frameId);
      frameId = 0;
    }
    showButton();
  };

  // --- The pause button, when asked for ---------------------------------------------------------------
  let button: HTMLButtonElement | null = null;
  const showButton = () => {
    const wants = !gone && settings.button && live && settings.still === null;
    if (!wants) {
      button?.remove();
      button = null;
      return;
    }
    if (!button) {
      button = document.createElement("button");
      button.type = "button";
      button.style.cssText =
        `position:${wholePage ? "fixed" : "absolute"};right:8px;bottom:8px;z-index:1;width:36px;height:36px;min-width:0;min-height:0;margin:0;padding:0;border:0;border-radius:50%;` +
        "display:grid;place-items:center;background:#0009;color:#fff;cursor:pointer";
      button.addEventListener("click", () => say(!playing()));
      host.append(button);
    }
    const label = (typeof settings.button === "object" ? settings.button : { pause: "Pause the moving picture", play: "Play the moving picture" })[playing() ? "pause" : "play"];
    if (button.title === label) return;
    button.title = label;
    button.setAttribute("aria-label", label);
    button.innerHTML = `<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="${playing() ? "M3 2h4v12H3zM9 2h4v12H9z" : "M4 2l10 6-10 6z"}"/></svg>`;
  };
  const say = (go: boolean) => {
    if (gone) return;
    asked = go;
    update();
  };

  // --- Following the page -----------------------------------------------------------------------------
  const measure = () => {
    if (gone) return;
    // some page tools rewrite a box's content and take the canvas out with it: put it back
    if (!canvas.isConnected && host.isConnected) host.prepend(canvas);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w && !h && !wholePage) host.style.minHeight = `${LEAST_HEIGHT}px`; // this calls measure() again
    if (!w || !h || (w === width && h === height)) return;
    width = w;
    height = h;
    fit();
    if (moving()) draw();
    else settle();
  };
  const sizes = new ResizeObserver(measure);
  const place3D = (next: HTMLCanvasElement) => {
    sizes.unobserve(canvas);
    canvas.remove();
    canvas = next;
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = `position:${wholePage ? "fixed" : "absolute"};inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;display:block;border-radius:inherit`;
    if (wholePage) canvas.style.height = "100lvh"; // stays put when a phone's address bar slides away
    host.prepend(canvas);
    paint();
    sizes.observe(canvas);
  };
  const views = new IntersectionObserver((seen) => {
    onScreen = seen[seen.length - 1].isIntersecting;
    update();
  });
  const nearby = new IntersectionObserver(
    (seen) => {
      near = seen[seen.length - 1].isIntersecting;
      if (!near) return;
      losses = 0;
      wake();
    },
    { rootMargin: `${NEAR}px` },
  );
  // the sun leans a little towards the mouse (anywhere on the page) or a finger on the box
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" && !host.contains(e.target as Node)) return;
    lookWanted.x = Math.min(0.5, Math.max(-0.5, e.clientX / innerWidth - 0.5));
    lookWanted.y = Math.min(0.5, Math.max(-0.5, 0.5 - e.clientY / innerHeight));
  };

  // --- Clicks and the mouse, once someone asks for them (see find.ts) -----------------------------------
  // The canvas stays behind the page and takes no clicks. The box hears them, and what is not for the
  // page's own links, buttons and words is for the scene.
  let hearing = false;
  let under: Thing | null = null; // the thing the mouse is on
  let mouse: PointerEvent | null = null;
  let looking = 0;
  const ears = wholePage ? document : host;
  const thingAt = (e: MouseEvent, among: Iterable<Thing>) => {
    if (!live || onPage(e.target)) return null;
    const box = canvas.getBoundingClientRect();
    return hit(among, live.scene.camera, e.clientX - box.left, e.clientY - box.top, box.width, box.height);
  };
  const onClick = (e: Event) => {
    if (!live || e.defaultPrevented || getSelection()?.type === "Range") return;
    const { world } = live.scene;
    const t = thingAt(e as MouseEvent, things.heard(world, "click"));
    if (t) things.tell(world, t, "click", e);
  };
  const over = (t: Thing | null, e: Event) => {
    const world = live?.scene.world;
    if (!world || t === under) return;
    const was = under;
    under = t;
    host.style.cursor = t && things.heard(world, "click").has(t) ? "pointer" : before.cursor;
    if (was) things.tell(world, was, "leave", e);
    if (t) things.tell(world, t, "hover", e);
  };
  const onMouse = (e: Event) => {
    if ((e as PointerEvent).pointerType !== "mouse") return;
    mouse = e as PointerEvent;
    looking ||= requestAnimationFrame(() => {
      looking = 0;
      if (live && mouse) over(thingAt(mouse, things.heard(live.scene.world, "click", "hover", "leave")), mouse);
    });
  };
  const onAway = (e: Event) => {
    mouse = null;
    over(null, e);
  };
  const listen = () => {
    if (hearing || gone) return;
    hearing = true;
    ears.addEventListener("click", onClick);
    ears.addEventListener("pointermove", onMouse, { passive: true });
    (wholePage ? document.documentElement : host).addEventListener("pointerleave", onAway);
  };
  const deafen = () => {
    cancelAnimationFrame(looking);
    ears.removeEventListener("click", onClick);
    ears.removeEventListener("pointermove", onMouse);
    (wholePage ? document.documentElement : host).removeEventListener("pointerleave", onAway);
  };

  place3D(canvas);
  if (!canvas.clientHeight && canvas.clientWidth && !wholePage) host.style.minHeight = `${LEAST_HEIGHT}px`;
  measure();
  const box = canvas.getBoundingClientRect();
  near = Boolean(width) && box.top < innerHeight + NEAR && box.bottom > -NEAR;
  if (near) wake();
  views.observe(host);
  nearby.observe(host);
  addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("visibilitychange", update);
  lessMotion.addEventListener("change", update);

  const set = (options: Preset | Options) => {
    if (gone) return;
    const old = words;
    words = merge(words, wordsOf(options));
    settings = resolve(words);
    things.write(settings.things);
    const colours = palette(settings.mood);
    if (skyCss(colours) !== skyCss(wanted) || colours.night !== wanted.night || !colours.sun.equals(wanted.sun)) {
      wanted = colours;
      fadeFrom = shown;
      fade = 0;
    }
    if (!frameId || !moving()) {
      shown = wanted; // nothing will move, so there is no fading either
      fade = 1;
    }
    if (live && !onlyColours(old, words)) {
      lite = light();
      build(live.renderer);
      if (moving()) draw();
    } else {
      live?.scene.wind(settings.wind);
      if (!frameId) {
        paint();
        draw();
      } else if (fade === 1) paint();
    }
    update();
  };
  return {
    set,
    find: things.find,
    add: things.add,
    progress: (p) => {
      if (gone || !Number.isFinite(p)) return;
      place = p;
      live?.scene.progress(p);
      if (live && !frameId) {
        live.scene.step(0);
        draw();
      }
    },
    pause: () => say(false),
    play: () => say(true),
    destroy: () => {
      if (gone) return;
      gone = true;
      things.end();
      deafen();
      scenes.delete(host);
      clearTimeout(retry);
      sleep();
      update();
      sizes.disconnect();
      views.disconnect();
      nearby.disconnect();
      removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", update);
      lessMotion.removeEventListener("change", update);
      canvas.remove();
      Object.assign(host.style, before);
    },
  };
}

// new words over the old ones; a new preset starts afresh but keeps the mood, wind,
// button and fine details
function merge(old: Options, more: Options): Options {
  const kept = more.preset && more.preset !== old.preset ? { mood: old.mood, wind: old.wind, button: old.button, add: old.add, tune: old.tune } : old;
  return { ...kept, ...more, tune: more.tune ? { ...kept.tune, ...more.tune } : kept.tune };
}

// is the mood, wind, sky, button or what was added all that changed? Then the scene needn't be built again
function onlyColours(a: Options, b: Options): boolean {
  const rest = ({ mood: _m, wind: _w, button: _b, add, tune, ...words }: Options) => {
    const { colors: _c, sky: _s, ...fine } = tune ?? {};
    const { on, water, tune: counts } = tell(add); // unless it brings a river, or ducks
    return JSON.stringify([Object.entries(words).sort(), Object.entries(fine).sort(), on, water, counts]);
  };
  return rest(a) === rest(b);
}
