import { MOODS, type MoodColors } from "./land/moods";

export type Preset = "vrindavan" | "meadow" | "riverside" | "banner";
export type Mood = keyof typeof MOODS;
export type TreeKind = "kadamba" | "palm" | "banana" | "mango" | "ashoka" | "bush";

/** The few words that describe a scene. Any of them can be left out; the preset fills it in. */
export interface Options {
  /** A ready-made scene. Default "vrindavan". */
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
  /** Fine details. Most sites never need this. */
  tune?: Tune;
}

/** Fine details: exact numbers and sizes. Phones and older computers show about half as many. */
export interface Tune {
  cows?: number;
  deer?: number;
  peacocks?: number;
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
  kinds?: TreeKind[];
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
  kinds?: TreeKind[];
  mountains: boolean;
  sky: boolean;
  riverWidth: number;
  templeAt: number;
  templeSize: number;
  seed: number;
  boat: boolean;
  counts: Counts;
}
export interface Counts {
  cows: number;
  deer: number;
  peacocks: number;
  egrets: number;
  ducks: number;
  butterflies: number;
  birds: number;
  singers: number;
  diyas: number;
  lotus: number;
}

type Words = Required<Pick<Options, "river" | "temple" | "trees" | "life">>;
export const PRESETS: Record<Preset, Words> = {
  vrindavan: { river: "winding", temple: true, trees: "many", life: "lively" },
  meadow: { river: false, temple: false, trees: "some", life: "lively" },
  riverside: { river: "winding", temple: false, trees: "many", life: "lively" },
  banner: { river: "gentle", temple: true, trees: "few", life: "calm" },
};

const TREES = { few: 0.35, some: 0.65, many: 1 };
const LIVELY: Counts = { cows: 2, deer: 3, peacocks: 2, egrets: 3, ducks: 5, butterflies: 6, birds: 5, singers: 4, diyas: 16, lotus: 16 };
const CALM: Counts = { cows: 1, deer: 1, peacocks: 1, egrets: 1, ducks: 2, butterflies: 3, birds: 3, singers: 2, diyas: 8, lotus: 8 };
const NONE: Counts = { cows: 0, deer: 0, peacocks: 0, egrets: 0, ducks: 0, butterflies: 0, birds: 0, singers: 0, diyas: 8, lotus: 8 };
const MOST: Counts = { cows: 4, deer: 5, peacocks: 3, egrets: 5, ducks: 10, butterflies: 12, birds: 12, singers: 4, diyas: 40, lotus: 24 };

// what each word may be, for a helpful message when one is mistyped
const ALLOWED: Record<string, unknown[]> = {
  preset: Object.keys(PRESETS),
  mood: Object.keys(MOODS),
  river: [true, false, "gentle", "winding"],
  temple: [true, false],
  trees: [false, "few", "some", "many"],
  life: [false, "calm", "lively"],
};
const WORDS = [...Object.keys(ALLOWED), "wind", "button", "tune"];

const isNumber = (v: unknown) => typeof v === "number" && Number.isFinite(v);
const isYesNo = (v: unknown) => typeof v === "boolean";
const isText = (v: unknown) => typeof v === "string";
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const KINDS: TreeKind[] = ["kadamba", "palm", "banana", "mango", "ashoka", "bush"];

// what each fine detail may be: a test, and how to say it
const NUMBER = [isNumber, "a number"] as const;
const YES_NO = [isYesNo, "true or false"] as const;
const FINE: Record<string, readonly [(v: unknown) => boolean, string]> = {
  ...Object.fromEntries(["cows", "deer", "peacocks", "egrets", "ducks", "butterflies", "birds", "singers", "diyas", "lotus", "trees", "riverWidth", "templeAt", "templeSize", "seed"].map((k) => [k, NUMBER])),
  boat: YES_NO,
  mountains: YES_NO,
  sky: YES_NO,
  kinds: [(v) => Array.isArray(v) && v.length > 0 && v.every((k) => KINDS.includes(k)), `a list with any of ${KINDS.join(", ")}`],
  colors: [(v) => isObject(v) && Array.isArray(v.sky) && v.sky.length === 3 && v.sky.every(isText) && isText(v.sun), 'like { sky: ["#a9d8f5", "#cdeaf6", "#f2f7e8"], sun: "#fff3b8" }'],
  quality: [(v) => v === "auto" || v === "lite" || v === "full", "auto, lite or full"],
  still: [(v) => isYesNo(v) || isNumber(v), "true, false or a number of seconds"],
};

const say = (v: unknown) => (typeof v === "string" ? v : JSON.stringify(v));

function checkedTune(tune: unknown): Tune | undefined {
  if (!isObject(tune)) {
    console.warn(`vrindavan: "tune" must be written like { cows: 4 }, not ${say(tune)}.`);
    return undefined;
  }
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(tune)) {
    if (value === undefined || value === null) continue;
    if (!Object.hasOwn(FINE, key)) console.warn(`vrindavan: there is no fine detail "${key}". You can use: ${Object.keys(FINE).join(", ")}.`);
    else if (!FINE[key][0](value)) console.warn(`vrindavan: "${key}" must be ${FINE[key][1]}, not ${say(value)}.`);
    else out[key] = value;
  }
  return out as Tune;
}

/** Drops words or values that don't exist, and says so in the console. */
export function checked(options: Options): Options {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(options)) {
    if (value === undefined || value === null) continue;
    if (!WORDS.includes(key)) console.warn(`vrindavan: there is no setting "${key}". You can use: ${WORDS.join(", ")}.`);
    else if (key === "tune") out.tune = checkedTune(value);
    else if (key === "wind" && !isNumber(value)) console.warn(`vrindavan: "wind" must be a number from 0 to 1, not ${say(value)}.`);
    else if (key === "button" && !isYesNo(value) && !(isObject(value) && isText(value.pause) && isText(value.play))) console.warn(`vrindavan: "button" must be true, false or { pause: "…", play: "…" }.`);
    else if (ALLOWED[key] && !ALLOWED[key].includes(value)) console.warn(`vrindavan: "${key}" can't be "${value}". You can use: ${ALLOWED[key].join(", ")}.`);
    else out[key] = value;
  }
  if (out.tune === undefined) delete out.tune;
  return out as Options;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const num = (v: unknown, or: number) => (typeof v === "number" && Number.isFinite(v) ? v : or);

/** Turns the few words into everything the scene needs to know. */
export function resolve(options: Options = {}): Settings {
  const words = { ...PRESETS[options.preset ?? "vrindavan"], ...options };
  const tune = options.tune ?? {};
  const river = words.river === true ? "winding" : words.river;
  const temple = words.temple;
  const base = words.life === "lively" ? LIVELY : words.life === "calm" ? CALM : NONE;
  const counts = {} as Counts;
  for (const key of Object.keys(base) as (keyof Counts)[]) {
    const onWater = key === "egrets" || key === "ducks" || key === "diyas" || key === "lotus";
    const devotional = key === "singers" || key === "diyas";
    const usual = devotional && !temple ? 0 : base[key];
    counts[key] = onWater && !river ? 0 : Math.round(clamp(num(tune[key], usual), 0, MOST[key]));
  }
  return {
    mood: tune.colors ?? MOODS[options.mood ?? "dawn"],
    river,
    temple,
    trees: words.trees ? TREES[words.trees] : 0,
    wind: clamp(num(options.wind, 0.5), 0, 1),
    treeCount: tune.trees === undefined ? undefined : Math.round(clamp(num(tune.trees, 0), 0, 60)),
    kinds: tune.kinds?.length ? tune.kinds : undefined,
    mountains: tune.mountains ?? true,
    sky: tune.sky ?? true,
    riverWidth: clamp(num(tune.riverWidth, 1), 0.5, 1.6),
    templeAt: clamp(num(tune.templeAt, 0.06), 0.04, 0.4),
    templeSize: clamp(num(tune.templeSize, 1), 0.5, 1.15),
    seed: num(tune.seed, 7),
    boat: river ? (tune.boat ?? Boolean(words.life)) : false,
    counts,
  };
}

/** Phones and older computers: about half as many, but never none of something that is on. */
export const half = (c: Counts): Counts =>
  Object.fromEntries(Object.entries(c).map(([k, v]) => [k, k === "cows" || k === "birds" ? v : Math.ceil(v / 2)])) as unknown as Counts;
