import { PCFShadowMap, SRGBColorSpace, WebGLRenderer } from "three";
import { drawnScene } from "./fallback";
import { type Palette, mix, palette, skyCss } from "./land/mood";
import { type Options, type Preset, checked, resolve } from "./options";
import { type LivingScene, createScene } from "./scene";

/** A running scene. */
export interface VrindavanScene {
  /** Change any of the words, e.g. `set({ mood: "night" })`. The rest stays as it is. */
  set(options: Options): void;
  /** Row the boat to a place along the river, 0 to 1: reading progress, scroll, anything. */
  progress(p: number): void;
  pause(): void;
  play(): void;
  /** Take the scene away and leave the page as it was. */
  destroy(): void;
}

const FADE = 1.2; // seconds for one mood to turn into another
const LEAST_HEIGHT = 140; // an empty box gets this height, so the scene can be seen

// Phones and older computers get the lighter version of the scene
const weakDevice = () => {
  const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  return matchMedia("(pointer: coarse)").matches || (navigator.hardwareConcurrency || 4) <= 4 || memory <= 4;
};

/**
 * Puts a living landscape behind whatever is in `target`.
 *
 * vrindavan("#header")                     // everything, good defaults
 * vrindavan("#header", "meadow")           // a ready-made scene
 * vrindavan("#header", { mood: "night" })  // a few plain words
 */
export function vrindavan(target: string | HTMLElement, options: Preset | Options = {}): VrindavanScene {
  const host = typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
  if (!host) throw new Error(`vrindavan: nothing on the page matches "${target}".`);

  let words = checked(typeof options === "string" ? { preset: options } : options);
  let settings = resolve(words);

  // The canvas lies behind the box's own content and never takes clicks. Anything changed on the
  // box is put back by destroy().
  const before = { position: host.style.position, isolation: host.style.isolation, minHeight: host.style.minHeight };
  if (getComputedStyle(host).position === "static") host.style.position = "relative";
  host.style.isolation = "isolate";
  if (!host.clientHeight) host.style.minHeight = `${LEAST_HEIGHT}px`;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;display:block";
  host.prepend(canvas);
  const putBack = () => {
    canvas.remove();
    Object.assign(host.style, before);
  };

  let shown: Palette = palette(settings.mood); // the colours now, on their way to `wanted`
  let wanted = shown;
  let fadeFrom = shown;
  let fade = 1;

  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: !light(), powerPreference: "low-power" });
  } catch {
    // no 3D here: a small drawn picture instead, with the same controls
    const draw = () => (canvas.style.background = drawnScene(palette(settings.mood), Boolean(settings.river)));
    draw();
    return {
      set: (more) => {
        words = merge(words, checked(more));
        settings = resolve(words);
        draw();
      },
      progress: () => {},
      pause: () => {},
      play: () => {},
      destroy: putBack,
    };
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.outputColorSpace = SRGBColorSpace;

  function light() {
    const quality = words.tune?.quality ?? "auto";
    return quality === "auto" ? weakDevice() : quality === "lite";
  }
  let lite = light();
  let living: LivingScene;
  let place: number | null = null; // what progress() last said
  let playing = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  let onScreen = true;
  let width = 0;
  let height = 0;
  let frameId = 0;
  let last = 0;
  const lookWanted = { x: 0, y: 0 };
  const lookNow = { x: 0, y: 0 };

  const stillAt = () => {
    const still = words.tune?.still;
    return still === undefined || still === false ? null : still === true ? 4 : Math.min(60, Math.max(0, still));
  };
  const draw = () => width && renderer.render(living.scene, living.camera);
  const paint = () => {
    living.mood(shown);
    canvas.style.background = settings.sky ? skyCss(shown) : "";
  };
  const fit = () => {
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lite ? 1 : 1.5));
    renderer.setSize(width, height, false);
    living.layout(width, height);
  };
  // a picture that doesn't move: run ahead a few seconds first, so everything is in its place
  const settle = () => {
    if (running() || !width) return;
    for (let left = (stillAt() ?? 4) - living.time(); left > 0; left -= 1 / 30) living.step(Math.min(1 / 30, left));
    draw();
  };
  const build = () => {
    living?.dispose();
    living = createScene(settings, lite);
    if (place !== null) living.progress(place);
    paint();
    if (width) fit();
    settle();
  };

  // --- Moving ----------------------------------------------------------------------------------------
  // 60 frames a second, or 30 in lite mode. A speed check after loading has settled steps down to
  // lite mode only if the device is clearly too slow, and to a still picture only if even that is.
  // It uses the middle (median) frame time, so one busy moment is not mistaken for a slow device.
  const check = { gaps: [] as number[], from: performance.now() + 5000, slow: 0 };
  const watch = (now: number, gap: number) => {
    if (now < check.from || gap > 250 || words.tune?.quality === "full") return; // skip loading time and tab switches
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
      lite = true;
      renderer.setPixelRatio(1);
      renderer.setSize(width, height, false);
      living.lighter();
      check.from = now + 1000;
    } else {
      pause();
      host.dispatchEvent(new CustomEvent("vrindavan:slow", { bubbles: true }));
    }
  };
  const frame = (now: number) => {
    frameId = requestAnimationFrame(frame);
    const gap = now - last;
    if (gap < 1000 / (lite ? 30 : 60) - 2) return;
    last = now;
    watch(now, gap);
    const dt = Math.min(0.1, Math.max(0, gap / 1000));
    const ease = 1 - Math.pow(0.97, dt * 60); // same feel at any frame rate
    lookNow.x += (lookWanted.x - lookNow.x) * ease;
    lookNow.y += (lookWanted.y - lookNow.y) * ease;
    living.look(lookNow.x, lookNow.y);
    if (fade < 1) {
      fade = Math.min(1, fade + gap / 1000 / FADE);
      shown = mix(fadeFrom, wanted, fade);
      paint();
    }
    living.step(dt);
    draw();
  };
  const running = () => playing && stillAt() === null;
  // moves only while someone can see it: not off screen, in a hidden tab or paused
  const update = () => {
    const go = running() && onScreen && !document.hidden;
    if (go && !frameId) {
      last = performance.now();
      frameId = requestAnimationFrame(frame);
    } else if (!go && frameId) {
      cancelAnimationFrame(frameId);
      frameId = 0;
    }
  };
  const pause = () => {
    playing = false;
    update();
  };

  // --- Following the page -----------------------------------------------------------------------------
  const measure = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h || (w === width && h === height)) return;
    width = w;
    height = h;
    fit();
    if (running()) draw();
    else settle();
  };
  const sizes = new ResizeObserver(measure);
  const views = new IntersectionObserver((seen) => {
    onScreen = seen[seen.length - 1].isIntersecting;
    update();
  });
  // the sun leans a little towards the mouse (anywhere on the page) or a finger on the box
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" && !host.contains(e.target as Node)) return;
    lookWanted.x = Math.min(0.5, Math.max(-0.5, e.clientX / innerWidth - 0.5));
    lookWanted.y = Math.min(0.5, Math.max(-0.5, 0.5 - e.clientY / innerHeight));
  };

  build();
  measure();
  sizes.observe(host);
  views.observe(host);
  addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("visibilitychange", update);
  update();

  return {
    set: (more) => {
      more = checked(more);
      const old = words;
      words = merge(words, more);
      settings = resolve(words);
      const colours = palette(settings.mood);
      if (skyCss(colours) !== skyCss(wanted)) {
        wanted = colours;
        fadeFrom = shown;
        fade = 0;
      }
      if (!frameId) {
        shown = wanted;
        fade = 1;
      }
      if (onlyColours(old, words)) {
        living.wind(settings.wind);
        if (!frameId) {
          paint();
          draw();
        }
      } else {
        lite = light();
        build();
        if (running()) draw();
      }
      update();
    },
    progress: (p) => {
      place = p;
      living.progress(p);
      if (!frameId) {
        living.step(0);
        draw();
      }
    },
    pause,
    play: () => {
      playing = true;
      update();
    },
    destroy: () => {
      cancelAnimationFrame(frameId);
      sizes.disconnect();
      views.disconnect();
      removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", update);
      living.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // browsers allow only a few 3D canvases at once
      putBack();
    },
  };
}

// new words over the old ones; a new preset starts afresh but keeps the mood, wind and fine details
function merge(old: Options, more: Options): Options {
  const kept = more.preset && more.preset !== old.preset ? { mood: old.mood, wind: old.wind, tune: old.tune } : old;
  return { ...kept, ...more, tune: more.tune ? { ...kept.tune, ...more.tune } : kept.tune };
}

// is the mood, wind or sky all that changed? Then the scene needn't be built again
function onlyColours(a: Options, b: Options): boolean {
  const rest = ({ mood: _m, wind: _w, tune, ...words }: Options) => {
    const { colors: _c, sky: _s, ...fine } = tune ?? {};
    return JSON.stringify([Object.entries(words).sort(), Object.entries(fine).sort()]);
  };
  return rest(a) === rest(b);
}
