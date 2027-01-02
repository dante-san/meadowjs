import type { ColorRepresentation, Object3D } from "three";
import type { Now } from "./animals/walk";
import { paint } from "./core/paint";
import { type Kit, kit } from "./core/kit";
import type { Place, Spot, Thing, World } from "./core/world";
import type { Options, Settings } from "./options";
import { type TreeKind, animals, made, nameOf, names as allNames } from "./registry";
import { type Said, type Told, kindOf, placeOf, sizeOf, tell } from "./say";
import type { LivingScene } from "./scene";

/**
 * Some things in the scene: what `scene.find()` and `scene.add()` give you. Everything you ask of
 * it works for all of them, and can be written one after another.
 */
export interface Things {
  /** Only number `n`, from 0; -1 is the last. */
  at(n: number): Things;
  /** "tiny", "small", "big", "huge", or a number: 1 is the usual size. With `seconds` it grows or shrinks softly. */
  size(size: Size | number, seconds?: number): Things;
  /** Its main colour. Small details keep theirs. */
  color(color: ColorRepresentation): Things;
  /** Turns it, in degrees. */
  turn(degrees: number): Things;
  /** Puts it somewhere: "far left", "right front", or exactly: `{ across: 0 to 1, back: 0 to 1 }`. With `seconds` it glides there. */
  place(spot: string | Spot, seconds?: number): Things;
  hide(): Things;
  show(): Things;
  /** Takes it away for good. */
  remove(): Things;
  /** A little jump. */
  jump(): Things;
  /** When someone clicks or taps it, or the mouse comes onto it or leaves it. */
  on(event: "click" | "hover" | "leave", act: (thing: Things, event: Event) => void): Things;
  /** Every picture, for your own movement. It gets the three.js object. */
  on(event: "frame", act: (object: Object3D, now: Now) => void): Things;
  /** Stops listening: to one event, or to all. */
  off(event?: Happening): Things;
  /** For people who know three.js: the objects themselves, now and whenever the scene is built again. */
  each(act: (object: Object3D, n: number, kit: Kit) => void): Things;
}

export type Size = "tiny" | "small" | "big" | "huge" | (string & {});

/** What `scene.add()` can be told. */
export interface Adding extends Spot {
  size?: Size | number;
  color?: ColorRepresentation;
  turn?: number;
  /** How many. They stand near each other if you say where. */
  many?: number;
  /** A name of your own, to find it by. */
  name?: string;
}

export type Happening = "click" | "hover" | "leave" | "frame";
const HAPPENINGS: unknown[] = ["click", "hover", "leave", "frame"];

interface Pick {
  names: string[];
  at: number | null;
}
type What = "size" | "color" | "turn" | "spot" | "hidden" | "gone" | "each";
interface Change {
  pick: Pick;
  what: What;
  value: any;
  since: number; // when it was asked for: things added later stay as they are
}
interface Added {
  kind: string | TreeKind;
  names: string[];
  many: number;
  since: number;
}
interface Listener {
  pick: Pick;
  event: Happening;
  act: (...given: any[]) => void;
  since: number;
}

interface Host {
  live: () => LivingScene | null;
  moving: () => boolean;
  settings: () => Settings;
  set: (words: Options) => void;
  /** Shows what changed, soon; `again` lays the scene out again first. */
  show: (again: boolean) => void;
  /** Someone wants to know about clicks or the mouse. */
  listen: () => void;
}

const MOST = 100; // things one page may add
// The temple, the river and the boat shape the rest of the scene, so these go through its words
const WORDS: Record<string, Partial<Record<What, (value: any) => Options>>> = {
  temple: { size: (k) => ({ tune: { templeSize: k } }), spot: ({ across }: Spot) => (across === undefined ? {} : { tune: { templeAt: across } }), gone: () => ({ temple: false }) },
  river: { size: (k) => ({ tune: { riverWidth: k } }), gone: () => ({ river: false }) },
  boat: { gone: () => ({ tune: { boat: false } }) },
};
const SAID: Record<string, string> = { size: "can't change size", color: "gets its colour from the mood", turn: "can't be turned", spot: "can't be put somewhere else", jump: "can't jump", on: "can't be clicked" };

const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function pickFrom(w: World, { names, at }: Pick, since = Infinity): Thing[] {
  const all = w.things.filter((t) => t.since < since && t.names.some((n) => names.includes(n)));
  const some = at === null ? all : all.slice(at, at + 1 || undefined);
  return some.filter((t) => !t.gone);
}

// Everything people change in a scene after it was described in words. The 3D is not always there:
// it starts late, is built again when a word changes, and the browser may take it away. So nothing
// is kept in the things themselves: every change is written down here, made at once if the 3D is
// there, and made again whenever it comes back.
export function finder(host: Host) {
  const changes = new Map<string, Change>();
  const own: string[] = []; // names people gave
  let added: Added[] = [];
  let listeners: Listener[] = [];
  let count = 0;
  const warned = new Set<string>();
  const warn = (text: string) => {
    if (!warned.has(text)) console.warn(`meadow: ${text}`);
    warned.add(text);
  };

  const may = (t: Thing, what: string) => {
    const no = t.no?.includes(what) || (what === "turn" && !t.stands) || (what === "spot" && !t.stands && !t.walks);
    if (no) warn(`"${t.names[0]}" ${SAID[what]}.${what === "spot" && t.names[0] === "boat" ? " Use scene.progress() to row it along." : ""}`);
    return !no;
  };

  const make = (scene: LivingScene, { pick, what, value, since }: Change, seconds = 0) => {
    const soon = seconds > 0 && host.moving();
    pickFrom(scene.world, pick, since).forEach((t, n) => {
      if (what === "hidden") t.seat.visible = !value;
      else if (what === "each") value(t.object, n, kit);
      else if (what === "gone") {
        if (t.since && pick.at === null) scene.drop(t);
        t.gone = true;
        t.seat.visible = false;
      } else if (!may(t, what)) return;
      else if (what === "color") (t.recolor ?? ((c) => paint(t.object, c)))(value);
      else if (what === "turn") t.turn = value;
      else if (what === "spot") {
        if (soon) t.glide = { from: t.object.position.clone().add(t.seat.position), left: seconds, over: seconds, fresh: true };
        t.spot = { ...t.spot, ...value };
      } else if (t.resize) t.resize((t.size = value));
      else {
        t.grow = soon ? { from: t.object.scale.x / t.base.x, left: seconds, over: seconds } : undefined;
        t.size = value;
        if (!soon) t.object.scale.copy(t.base).multiplyScalar(value);
      }
    });
  };

  // "number 9" may be another thing later, when one before it was taken away. So one that was added
  // is remembered by its own number.
  const exact = (pick: Pick): Pick => {
    const { world: w } = host.live() ?? {};
    const [t] = w && pick.at !== null ? pickFrom(w, pick) : [];
    return w && t?.since ? { names: [`+${t.since}`], at: w.things.filter((o) => o.since === t.since).indexOf(t) } : pick;
  };

  const change = (pick: Pick, what: What, value: unknown, seconds?: number) => {
    // words for the ones that shape the scene, a change of its own for the others
    const names = pick.names.filter((name) => {
      const words = WORDS[name]?.[what];
      if (words) host.set(words(value));
      return !words;
    });
    if (!names.length) return;
    pick = exact({ ...pick, names });
    const since = ++count;
    const key = [pick.names.join(), pick.at, what, what === "each" ? since : ""].join("/");
    const old = what === "spot" ? changes.get(key)?.value : undefined;
    const now = { pick, what, value: old ? { ...old, ...(value as Spot) } : value, since };
    changes.delete(key); // the newest goes last
    changes.set(key, now);
    const scene = host.live();
    if (scene) make(scene, now, seconds);
    if (what === "gone" && pick.at === null) forget(pick.names, since);
    if (scene) host.show(what === "spot" || what === "turn" || what === "gone" || (what === "size" && pickFrom(scene.world, pick).some((t) => t.spot || t.since)));
  };
  // things that were added and are gone need not be remembered
  const forget = (names: string[], since: number) => {
    const gone = added.filter((a) => a.since < since && a.names.some((n) => names.includes(n)));
    added = added.filter((a) => !gone.includes(a));
    const ids = gone.map(({ since }) => `+${since}`);
    const only = ({ names }: Pick) => names.every((n) => ids.includes(n));
    for (const [key, { pick }] of changes) if (only(pick)) changes.delete(key);
    listeners = listeners.filter(({ pick }) => !only(pick));
  };

  const things = (pick: Pick): Things => {
    const self: Things = {
      at: (n) => things({ ...pick, at: Math.trunc(n) || 0 }),
      size: (k, seconds) => {
        const said = typeof k === "string" ? sizeOf(k) : k;
        if (isNumber(said)) change(pick, "size", Math.min(8, Math.max(0.05, said)), seconds);
        else warn(`a size must be a number, like 1.5, or tiny, small, big or huge, not ${JSON.stringify(k)}.`);
        return self;
      },
      color: (c) => (change(pick, "color", c), self),
      turn: (degrees) => {
        if (isNumber(degrees)) change(pick, "turn", degrees);
        else warn(`turn needs a number of degrees, like 90, not ${JSON.stringify(degrees)}.`);
        return self;
      },
      place: (spot, seconds) => {
        const words = typeof spot === "string" ? placeOf(spot) : undefined;
        const said = words ? words.spot : spotOf(spot as Spot);
        words?.wrong.forEach(warn);
        if (said) change(pick, "spot", words ? said : { ...said, about: undefined }, seconds);
        else if (!words?.wrong.length) warn('a place must be written like "far left", "right front" or { across: 0.5, back: 0.3 }.');
        return self;
      },
      hide: () => (change(pick, "hidden", true), self),
      show: () => (change(pick, "hidden", false), self),
      remove: () => (change(pick, "gone", true), self),
      jump: () => {
        const scene = host.live();
        if (scene && host.moving()) for (const t of pickFrom(scene.world, pick)) if (may(t, "jump")) t.air ??= 0;
        return self;
      },
      on: (event: Happening, act: (...given: any[]) => void) => {
        if (!HAPPENINGS.includes(event)) warn(`there is no "${event}" to listen to. You can use: ${HAPPENINGS.join(", ")}.`);
        else {
          listeners.push({ pick: exact(pick), event, act, since: ++count });
          if (event !== "frame") host.listen();
        }
        return self;
      },
      off: (event) => {
        const same = JSON.stringify(exact(pick));
        listeners = listeners.filter((l) => (event && l.event !== event) || JSON.stringify(l.pick) !== same);
        return self;
      },
      each: (act) => (change(pick, "each", act), self),
    };
    return self;
  };

  const find = (said: string): Things => {
    const known = [...own, ...allNames()];
    const names = String(said).split(",").flatMap((name) => {
      const right = nameOf(name, known);
      if (!right) warn(`there is nothing called "${name.trim()}". You can use: ${known.join(", ")}.`);
      return right ?? [];
    });
    return things({ names, at: null });
  };

  // one sort of thing, and the number it is remembered by
  const put = (said: string | ((kit: Kit, n: number) => Object3D), { size, color, turn, many = 1, name, ...rest }: Adding, words?: Place): string[] => {
    const room = MOST - added.reduce((sum, a) => sum + a.many, 0);
    const wanted = isNumber(many) ? Math.max(1, Math.round(many)) : 1;
    if (wanted > room) warn(`a scene can have ${MOST} added things at most.`);
    if (room < 1) return [];
    const since = ++count;
    const id = `+${since}`;
    const right = typeof said === "string" ? said : undefined;
    const group = !right || Object.hasOwn(made, right) ? [] : [Object.hasOwn(animals, right) ? "animals" : "trees"];
    const kind = right ?? { make: (_: number, n: number) => ({ tree: (said as (kit: Kit, n: number) => Object3D)(kit, n) }) };
    const one: Added = { kind, names: [...(right ? [right] : []), ...group, ...(name ? [name] : []), id], many: Math.min(wanted, room), since };
    if (name && !own.includes(name)) own.push(name);
    added.push(one);
    const scene = host.live();
    if (scene) {
      build(scene, one);
      host.show(true);
    }
    const pick = { names: [id], at: null };
    const self = things(pick);
    const spot = spotOf(rest) ?? words;
    if (spot) change(pick, "spot", spot);
    if (size !== undefined) self.size(size);
    if (color !== undefined) self.color(color);
    if (turn !== undefined) self.turn(turn);
    return [id];
  };
  const putSaid = ({ kind, spot, many, size, color }: Said, how: Adding = {}) => put(kind, { many, size, color, ...how }, spot);

  const add = (said: string | ((kit: Kit, n: number) => Object3D), how: Adding = {}): Things => {
    if (typeof said === "function") return things({ names: put(said, how), at: null });
    const one = kindOf(said);
    const told: Told = one ? { things: [one], on: {}, water: one.water, tune: {}, wrong: [] } : tell(said);
    told.wrong.forEach(warn);
    // a river, a temple or ducks are words of the scene
    const { river, temple } = host.settings();
    const words: Options = {};
    if (!river && (told.on.river || told.water)) words.river = told.on.river ? "winding" : "gentle";
    if (!temple && told.on.temple) words.temple = true;
    if (told.on.boat) told.tune.boat = true;
    if (Object.keys(told.tune).length) words.tune = told.tune;
    if (Object.keys(words).length) host.set(words);
    return things({ names: told.things.flatMap((t) => putSaid(t, how)), at: null });
  };

  // what the word `add` asks for: new words take the place of the old ones
  let written = "[]";
  let ours: string[][] = [];
  const write = (all: Said[]) => {
    const text = JSON.stringify(all);
    if (text === written) return;
    written = text;
    for (const names of ours) if (names.length) things({ names, at: null }).remove();
    ours = all.map((t) => putSaid(t));
  };

  const build = (scene: LivingScene, { kind, names, many, since }: Added) => {
    for (let n = 0; n < many; n++) scene.add(kind, names, since, n);
  };

  // the handle for one thing, for the one who listens
  const handle = (w: World, t: Thing) => {
    const name = t.since ? `+${t.since}` : t.names[0];
    return things({ names: [name], at: w.things.filter((o) => o.names.includes(name)).indexOf(t) });
  };

  return {
    find,
    add,
    write,
    /** The scene was built again: make every change again. */
    again: (scene: LivingScene) => {
      added.forEach((a) => build(scene, a));
      changes.forEach((c) => make(scene, c));
      scene.after((now) => {
        for (const { pick, event, act, since } of listeners) if (event === "frame") pickFrom(scene.world, pick, since).forEach((t) => act(t.object, now));
      });
    },
    /** The things someone listens to. */
    heard: (w: World, ...events: Happening[]) => new Set(listeners.filter((l) => events.includes(l.event)).flatMap((l) => pickFrom(w, l.pick, l.since).filter((t) => may(t, "on")))),
    tell: (w: World, t: Thing, happening: Happening, event: Event) => {
      for (const l of [...listeners]) if (l.event === happening && pickFrom(w, l.pick, l.since).includes(t)) l.act(handle(w, t), event);
    },
    end: () => {
      changes.clear();
      added = [];
      listeners = [];
    },
  };
}

function spotOf(said: Spot): Spot | null {
  const { across, back, anywhere } = said ?? {};
  const spot: Spot = {};
  if (isNumber(across)) spot.across = Math.min(1.2, Math.max(-0.2, across));
  if (isNumber(back)) spot.back = Math.min(1, Math.max(0, back));
  if (!Object.keys(spot).length) return null;
  if (anywhere !== undefined) spot.anywhere = anywhere;
  return spot;
}
