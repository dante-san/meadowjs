import type { Object3D } from "three";
import { ANIMALS } from "./animals/index";
import type { Animal, Now } from "./animals/walk";
import type { Kit } from "./core/kit";
import type { Part, World } from "./core/world";
import type { Options } from "./options";
import { MOODS as OUR_MOODS, type MoodColors } from "./land/moods";
import { READY_ANIMALS, READY_THINGS, READY_TREES } from "./ready";
import { MIX, TREES as OUR_TREES } from "./trees/index";

// Everything a scene can be made of. Our own things and the ones people add (see add.ts) live side
// by side here, and work the same way.

/** How many of something a scene has. */
export interface Many {
  /** With `life: "calm"`. */
  calm: number;
  /** With `life: "lively"`. */
  lively: number;
  /** With `life: false`. Default 0. */
  none?: number;
  /** The most anyone can ask for. */
  most: number;
  /** Never without a river. */
  needsRiver?: boolean;
  /** Only by itself where there is a temple. */
  withTemple?: boolean;
  /** Phones show as many as computers, not half. */
  sameOnPhones?: boolean;
}

/** A kind of tree. */
export interface TreeKind {
  /**
   * Builds one, standing on y = 0, about 1 to 2 high at size 1. `crown` is the part that sways in
   * the wind. `seed` is a small whole number, different for each tree, to vary them.
   */
  make: (size: number, seed: number, kit: Kit) => {
    tree: Object3D;
    crown?: Object3D;
    /** What else you move yourself, in `step`. The rest is joined into one shape so it draws fast. */
    moving?: Object3D[];
    step?: (now: Now) => void;
  };
  /** Low enough to stand in front of everything else. */
  small?: boolean;
  /** Only there when someone asks for it, not mixed in with the others. */
  asked?: boolean;
  /** Stands across the river, like a bridge. */
  overRiver?: boolean;
}

/** A kind of animal that walks about the meadow. */
export interface AnimalKind<Own extends object = object> {
  many: Many;
  /** How far back each one walks: 1 is nearest to us, -2.4 farthest. Used in turn. */
  at: number[];
  /**
   * Builds number `n`, looking towards +x, feet on y = 0. List what you turn or move yourself (legs,
   * head) in `moving`; everything else is joined into one shape so it draws fast.
   */
  make: (n: number, kit: Kit) => Own & { object: Object3D; moving?: Object3D[] } & Partial<Omit<Animal, "object">>;
  /** Moves it. Leave it out for a plain walk with stops. Where it stands and faces is done for you. */
  move?: (animal: Own & Animal, now: Now) => void;
  /** Keeps it to part of the meadow: from x to x. */
  room?: (w: World, n: number, from: number, to: number) => [number, number];
}

/** A part of the scene of any sort: fireflies, a fence, rain. */
export interface PartKind {
  /** Leave it out for something there is just one of. */
  many?: Many;
  make: (world: World, count: number, kit: Kit) => Part;
}

/** A ready-made scene: any of the words. What it leaves out comes from the plain meadow. */
export type SceneWords = Omit<Options, "preset">;

export const trees: Record<string, TreeKind> = { ...OUR_TREES, ...READY_TREES };
export const animals: Record<string, AnimalKind<any>> = { ...ANIMALS, ...READY_ANIMALS };
export const parts: Record<string, PartKind> = {};
/** Things that only stand where they are put: the ready-made ones, and what people build (see make.ts). */
export const made: Record<string, TreeKind> = { ...READY_THINGS };

const ready = new Set(Object.keys({ ...READY_TREES, ...READY_ANIMALS, ...READY_THINGS }));
/** Someone's own "house" or "sheep" takes the place of the ready-made one, whatever sort of thing it is. */
export function free(name: string) {
  if (!ready.delete(name)) return;
  for (const all of [trees, animals, made]) delete all[name];
}
export const moods: Record<string, MoodColors> = { ...OUR_MOODS };
export const scenes: Record<string, SceneWords> = {
  meadow: { river: false, temple: false, trees: "some", life: "lively" },
  riverside: { river: "winding", temple: false, trees: "many", life: "lively" },
  banner: { river: "gentle", temple: false, trees: "few", life: "calm" },
  vrindavan: { river: "winding", temple: true, trees: "many", life: "lively" },
};

// how many there are of the things that are neither an animal kind nor an added part
const OTHERS: Record<string, Many> = {
  egrets: { calm: 1, lively: 3, most: 5, needsRiver: true },
  ducks: { calm: 2, lively: 5, most: 10, needsRiver: true },
  butterflies: { calm: 3, lively: 6, most: 12 },
  birds: { calm: 3, lively: 5, most: 12, sameOnPhones: true },
  singers: { calm: 2, lively: 4, most: 4, withTemple: true },
  diyas: { calm: 8, lively: 16, none: 8, most: 40, needsRiver: true, withTemple: true },
  lotus: { calm: 8, lively: 16, none: 8, most: 24, needsRiver: true },
};
const ONE: Many = { calm: 1, lively: 1, none: 1, most: 1 };

/** Everything that can be counted, by the name people use for it in `tune`. */
export function counted(): Record<string, Many> {
  const all = { ...OTHERS };
  for (const [name, kind] of Object.entries(animals)) all[name] = kind.many;
  for (const [name, kind] of Object.entries(parts)) all[name] = kind.many ?? ONE;
  return all;
}

/** The trees of a meadow in turn, with their sizes: our own list, and every other kind mixed in. */
export function treeMix(kinds: string[] = []): [kind: string, size: number][] {
  const mix = [...MIX];
  const listed = new Set(MIX.map(([kind]) => kind));
  Object.keys(trees)
    .filter((kind) => !listed.has(kind) && (!trees[kind].asked || kinds.includes(kind)))
    .forEach((kind, i) => [1, 0.85, 1.15].forEach((size, k) => mix.splice(1 + i + k * 6, 0, [kind, size])));
  return mix;
}

// the other things in a scene that have a name, for `scene.find()`
const NAMES = ["trees", "animals", "sun", "clouds", "stars", "mountains", "mist", "ground", "river", "sand", "boat", "temple", "tulsi", "singers", "birds", "butterflies", "grass", "flowers", "plants", "leaves", "ducks", "egrets", "lotus", "diyas"];
/** Every name there is. */
export const names = () => [...new Set([...NAMES, ...Object.keys(animals), ...Object.keys(trees), ...Object.keys(made), ...Object.keys(parts)])];
/** The right name for one that may be written a little differently: "cow", "palms". */
export function nameOf(said: string, known = names()): string | undefined {
  const name = said.trim();
  return [name, `${name}s`, name.replace(/s$/, ""), name.replace(/es$/, ""), name.replace(/y$/, "ies")].find((n) => known.includes(n));
}
