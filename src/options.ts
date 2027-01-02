import type { MoodColors, MOODS } from "./land/moods";
import { counted, moods, scenes, trees } from "./registry";
import { type Said, tell } from "./say";

// a word we know, or one that was added (see add.ts); editors still suggest ours
type Added = string & {};

export type Preset = "meadow" | "riverside" | "banner" | "vrindavan" | Added;
export type Mood = keyof typeof MOODS | Added;
export type Tree = "kadamba" | "palm" | "banana" | "mango" | "ashoka" | "bush" | "pine" | Added;

/** The few words that describe a scene. Any of them can be left out; the preset fills it in. */
export interface Options {
  /** A ready-made scene. Default "meadow". */
  preset?: Preset;
  /** Time of day. Default "dawn". Changing it later fades softly. */
  mood?: Mood;
  /** A river: "gentle" or "winding" (true means "winding"), or false for none. */
  river?: boolean | "gentle" | "winding";
  /** The temple with its steps and devotees. */
  temple?: boolean;
  /** How many trees, or false for none. */
  trees?: false | "few" | "some" | "many";
  /** Animals, birds and people: "calm", "lively" or false for none. */
  life?: false | "calm" | "lively";
  /** 0 (still) to 1 (strong). Default 0.5. */
  wind?: number;
  /** A small pause button in the corner, for pages without their own. Give the words in your language if you like. */
  button?: boolean | { pause: string; play: string };
  /** More things in it, in plain words: "a red house on the left, 3 sheep, a windmill". */
  add?: string;
  /** Fine details. Most sites never need this. */
  tune?: Tune;
}

/** Fine details: exact numbers and sizes. Phones and older computers show about half as many. */
export interface Tune {
  cows?: number;
  deer?: number;
  peacocks?: number;
  sheep?: number;
  rabbits?: number;
  egrets?: number;
  ducks?: number;
  butterflies?: number;
  birds?: number;
  /** Singing devotees (0–4). */
  singers?: number;
  /** Small lamps floating on the river. */
  diyas?: number;
  /** Groups of lotus flowers by the banks. */
  lotus?: number;
  boat?: boolean;
  /** Exact number of trees. */
  trees?: number;
  /** Only these kinds of tree. */
  kinds?: Tree[];
  mountains?: boolean;
  /** 1 is the usual width. */
  riverWidth?: number;
  /** Where the temple stands across the box, 0.04 (left) to 0.4. */
  templeAt?: number;
  /** 1 is the usual size. */
  templeSize?: number;
  /** Your own sky colours instead of a mood. */
  colors?: MoodColors;
  /** false leaves the sky see-through, so your page's own background shows. */
  sky?: boolean;
  /** Any whole number: another number gives another arrangement of movement. */
  seed?: number;
  /** "auto" picks for the device. */
  quality?: "auto" | "lite" | "full";
  /** Draw one picture instead of moving: true, or how many seconds in. */
  still?: boolean | number;
}

export interface Settings {
  mood: MoodColors;
  river: false | "gentle" | "winding";
  temple: boolean;
  trees: number; // share of the usual number
  wind: number;
  treeCount?: number;
  kinds?: Tree[];
  mountains: boolean;
  sky: boolean;
  riverWidth: number;
  templeAt: number;
  templeSize: number;
  seed: number;
  boat: boolean;
  quality: "auto" | "lite" | "full";
  still: number | null; // seconds in, for one picture that doesn't move
  button: boolean | { pause: string; play: string };
  counts: Counts;
  things: Said[]; // what `add` asks for
}
/** How many of each thing, by name. */
export type Counts = Record<string, number>;

const TREES = { few: 0.35, some: 0.65, many: 1 };

// what each word may be, for a helpful message when one is mistyped
const ALLOWED: Record<string, () => unknown[]> = {
  preset: () => Object.keys(scenes),
  mood: () => Object.keys(moods),
  river: () => [true, false, "gentle", "winding"],
  temple: () => [true, false],
  trees: () => [false, "few", "some", "many"],
  life: () => [false, "calm", "lively"],
};
const WORDS = [...Object.keys(ALLOWED), "wind", "button", "add", "tune"];

const isNumber = (v: unknown) => typeof v === "number" && Number.isFinite(v);
const isYesNo = (v: unknown) => typeof v === "boolean";
const isText = (v: unknown) => typeof v === "string";
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
export const isColors = (v: unknown): v is MoodColors => isObject(v) && Array.isArray(v.sky) && v.sky.length === 3 && v.sky.every(isText) && isText(v.sun);
export const COLORS_LOOK = '{ sky: ["#a9d8f5", "#cdeaf6", "#f2f7e8"], sun: "#fff3b8" }';

// what each fine detail may be: a test, and how to say it
type Rule = readonly [(v: unknown) => boolean, string];
const NUMBER: Rule = [isNumber, "a number"];
const YES_NO: Rule = [isYesNo, "true or false"];
const FINE: Record<string, Rule> = {
  trees: NUMBER,
  riverWidth: NUMBER,
  templeAt: NUMBER,
  templeSize: NUMBER,
  seed: NUMBER,
  boat: YES_NO,
  mountains: YES_NO,
  sky: YES_NO,
  colors: [isColors, `like ${COLORS_LOOK}`],
  quality: [(v) => v === "auto" || v === "lite" || v === "full", "auto, lite or full"],
  still: [(v) => isYesNo(v) || isNumber(v), "true, false or a number of seconds"],
};
const COUNT: Rule = [(v) => isYesNo(v) || isNumber(v), "a number"];
const fine = (): Record<string, Rule> => ({
  ...Object.fromEntries(Object.keys(counted()).map((name) => [name, COUNT])),
  ...FINE,
  kinds: [(v) => Array.isArray(v) && v.length > 0 && v.every((k) => Object.hasOwn(trees, k)), `a list with any of ${Object.keys(trees).join(", ")}`],
});
/** Words that already mean something in `tune`, so nothing added can be called that. */
export const TAKEN = [...Object.keys(FINE), "kinds"];

const say = (v: unknown) => (typeof v === "string" ? v : JSON.stringify(v));

function checkedTune(tune: unknown): Tune | undefined {
  if (!isObject(tune)) {
    console.warn(`meadow: "tune" must be written like { cows: 4 }, not ${say(tune)}.`);
    return undefined;
  }
  const rules = fine();
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(tune)) {
    if (value === undefined || value === null) continue;
    if (!Object.hasOwn(rules, key)) console.warn(`meadow: there is no fine detail "${key}". You can use: ${Object.keys(rules).join(", ")}.`);
    else if (!rules[key][0](value)) console.warn(`meadow: "${key}" must be ${rules[key][1]}, not ${say(value)}.`);
    else out[key] = value;
  }
  return out as Tune;
}

/** Drops words or values that don't exist, and says so in the console. */
export function checked(options: Options): Options {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(options)) {
    if (value === undefined || value === null) continue;
    if (!WORDS.includes(key)) console.warn(`meadow: there is no setting "${key}". You can use: ${WORDS.join(", ")}.`);
    else if (key === "tune") out.tune = checkedTune(value);
    else if (key === "add") {
      if (isText(value)) for (const wrong of tell((out.add = value)).wrong) console.warn(`meadow: ${wrong}`);
      else console.warn(`meadow: "add" must be words like "a red house on the left, 3 sheep", not ${say(value)}.`);
    } else if (key === "wind" && !isNumber(value)) console.warn(`meadow: "wind" must be a number from 0 to 1, not ${say(value)}.`);
    else if (key === "button" && !isYesNo(value) && !(isObject(value) && isText(value.pause) && isText(value.play))) console.warn(`meadow: "button" must be true, false or { pause: "…", play: "…" }.`);
    else if (ALLOWED[key] && !ALLOWED[key]().includes(value)) console.warn(`meadow: "${key}" can't be "${value}". You can use: ${ALLOWED[key]().join(", ")}.`);
    else out[key] = value;
  }
  if (out.tune === undefined) delete out.tune;
  return out as Options;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const num = (v: unknown, or: number) => (typeof v === "number" && Number.isFinite(v) ? v : or);

/** Turns the few words into everything the scene needs to know. */
export function resolve(options: Options = {}): Settings {
  const scene = scenes[options.preset ?? "meadow"];
  const words = { ...scenes.meadow, ...scene, ...options };
  // what `add` asks for that is part of the scene itself: ducks bring their river, unless you said no
  const added = tell(words.add);
  const tune: Tune & Record<string, unknown> = { ...scene.tune, ...added.tune, ...options.tune };
  const brings = !words.river && options.river === undefined && (added.on.river ? "winding" : added.water && "gentle");
  const river = brings || (words.river === true ? "winding" : (words.river ?? false));
  const temple = words.temple || Boolean(options.temple === undefined && added.on.temple);
  const counts: Counts = {};
  for (const [name, many] of Object.entries(counted())) {
    const usual = many.withTemple && !temple ? 0 : words.life ? many[words.life] : (many.none ?? 0);
    const asked = tune[name] === false ? 0 : num(tune[name], usual);
    counts[name] = many.needsRiver && !river ? 0 : Math.round(clamp(asked, 0, many.most));
  }
  return {
    mood: tune.colors ?? moods[words.mood ?? "dawn"],
    river,
    temple,
    trees: words.trees ? TREES[words.trees] : 0,
    wind: clamp(num(words.wind, 0.5), 0, 1),
    treeCount: tune.trees === undefined ? undefined : Math.round(clamp(num(tune.trees, 0), 0, 60)),
    kinds: tune.kinds?.length ? tune.kinds : undefined,
    mountains: tune.mountains ?? true,
    sky: tune.sky ?? true,
    riverWidth: clamp(num(tune.riverWidth, 1), 0.5, 1.6),
    templeAt: clamp(num(tune.templeAt, 0.06), 0.04, 0.4),
    templeSize: clamp(num(tune.templeSize, 1), 0.5, 1.15),
    seed: num(tune.seed, 7),
    boat: river ? (tune.boat ?? (added.on.boat || Boolean(words.life))) : false,
    quality: tune.quality ?? "auto",
    still: tune.still === undefined || tune.still === false ? null : tune.still === true ? 4 : clamp(tune.still, 0, 60),
    button: words.button ?? false,
    counts,
    things: added.things,
  };
}

/** Phones and older computers: about half as many, but never none of something that is on. */
export const half = (counts: Counts): Counts => {
  const all = counted();
  return Object.fromEntries(Object.entries(counts).map(([name, n]) => [name, all[name]?.sameOnPhones ? n : Math.ceil(n / 2)]));
};
