import { Color } from "three";
import type { Place } from "./core/world";
import type { Tune } from "./options";
import { animals, counted, made, nameOf, names, trees } from "./registry";

// Reads "a big red house on the left, 3 sheep": how many, how big, which colour, what and where. It
// only knows the words below, and says so when it meets another one.

export interface Said {
  kind: string;
  many: number;
  size?: number;
  color?: string;
  spot?: Place;
}
export interface Told {
  things: Said[];
  /** Parts of the scene itself that were asked for. */
  on: { river?: boolean; temple?: boolean; boat?: boolean };
  /** Something in it lives on the water. */
  water: boolean;
  tune: Tune & Record<string, unknown>;
  wrong: string[];
}

const table = <T>(of: [string, T][]) => new Map(of.flatMap(([words, value]) => words.split(" ").map((w): [string, T] => [w, value])));
const NUMBERS = table([["a an one", 1], ["two couple pair", 2], ["three some few", 3], ["four", 4], ["five several", 5], ["six", 6], ["seven", 7], ["eight many", 8], ["nine", 9], ["ten", 10], ["dozen twelve", 12]]);
const SIZES = table([["tiny", 0.45], ["small little baby", 0.7], ["big large tall", 1.5], ["huge giant", 2.2]]);
const PLACES = table<Place>([
  ["left", { across: 0.2 }], ["middle center centre", { across: 0.5 }], ["right", { across: 0.8 }],
  ["front foreground", { back: 0.08 }], ["back behind background distance horizon hills", { back: 0.8 }],
]);
const SKIP = new Set("the on in at to of by over across beside from side near close very and with is are there away corner edge end please add put".split(" "));
// other words for what we have
const SAME = table([
  ["cottage home farmhouse building houses", "house"], ["mill mills", "windmill"], ["stone stones boulder boulders", "rocks"],
  ["bunny bunnies hare hares", "rabbits"], ["lamb lambs", "sheep"], ["cattle", "cows"], ["doe stag fawn", "deer"],
  ["fir firs conifer", "pine"], ["shrub shrubs", "bush"], ["heron herons", "egrets"], ["stream", "river"], ["rowboat", "boat"],
]);
const COLORS: Record<string, unknown> = Color.NAMES;
// the plainest names are very loud on a screen: a red house is not #ff0000
const SOFT: Record<string, string> = { red: "#c4473a", blue: "#4a7fb5", yellow: "#eec654", green: "#5f9e4f", orange: "#e08a3c", purple: "#8661a8", pink: "#e9a3b4", brown: "#8a5a3c" };

/** Everything that can be added one by one. */
export const addable = () => [...Object.keys(made), ...Object.keys(trees), ...Object.keys(animals)];
/** Needs a river to be in. */
const wet = (kind: string) => Boolean(kind === "boat" || made[kind]?.overRiver || counted()[kind]?.needsRiver);
/** "cows" are more than one, but "sheep" and "a fern called cypress" may not be. */
const manyOf = (word: string, kind: string) => word === "trees" ? 3 : (/[^su]s$/.test(word) && kind !== "rocks" && !(word === kind.toLowerCase() && !Object.hasOwn(counted(), kind)) ? 3 : 1);

/** A place in words, such as "far left"; what is not understood goes in `wrong`. */
export function placeOf(text: string): { spot?: Place; wrong: string[] } {
  const { spot, wrong } = item(text, false);
  return { spot, wrong };
}
export const sizeOf = (word: string): number | undefined => SIZES.get(word.trim().toLowerCase());

/** The name of something, with how many that is if nothing else is said. */
export function kindOf(word: string): { kind: string; many: number; water: boolean } | undefined {
  const kind = nameOf(word, addable());
  return kind ? { kind, many: manyOf(word.trim().toLowerCase(), kind), water: wet(kind) } : undefined;
}

function item(text: string, things = true) {
  const words = text.toLowerCase().split(/\s+/).map((w) => w.replace(/^["'(]+|["')!?.:]+$/g, "")).filter(Boolean);
  const known = new Map(things ? [...names(), ...addable()].map((n) => [n.toLowerCase(), n]) : []);
  const wrong: string[] = [];
  let kind: string | undefined;
  let word = "";
  let many: number | undefined;
  let size: number | undefined;
  let color: string | undefined;
  let spot: Place | undefined;
  let far = false;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const two = w + (words[i + 1] ?? "");
    const place = PLACES.get(w);
    const number = /^\d+$/.test(w) ? Number(w) : NUMBERS.get(w);
    const named = known.get(nameOf(w, [...known.keys()]) ?? "") ?? (things ? (/^trees?$/.test(w) ? "trees" : SAME.get(w)) : undefined);
    if (place) spot = { ...spot, ...place };
    else if (w === "far") far = true;
    else if (SKIP.has(w)) continue;
    else if (number !== undefined && !(many && number === 1)) many = many && w === "dozen" ? many * 12 : number; // "a few", "two dozen"
    else if (number !== undefined) continue;
    else if (SIZES.has(w)) size = SIZES.get(w);
    else if (Object.hasOwn(COLORS, two) && words[i + 1]) {
      color = two; // "light blue"
      i++;
    } else if (named && !kind) [kind, word] = [named, w];
    else if (/^(trees?|plants?)$/.test(w)) {
      if (/s$/.test(w)) word = w; // "a pine tree" is a pine, "pine trees" are more
    } else if (named === "river" && wet(kind!)) {
      // "a bridge over the river": it brings one
    } else if (named) {
      wrong.push(`"${text.trim()}" names two things. Put a comma between them; places are words like left, right, middle, front and back.`);
      spot = undefined;
      break;
    } else if (Object.hasOwn(COLORS, w) || /^#([0-9a-f]{3}){1,2}$/.test(w)) color = w;
    else wrong.push(`I don't know the word "${w}"${things ? ` in "${text.trim()}"` : ""}.`);
  }
  if (far) {
    const side = spot?.across;
    if (side !== undefined && side !== 0.5) spot!.across = side < 0.5 ? 0.07 : 0.93;
    else spot = { ...spot, back: 0.92 };
  }
  if (spot) spot.about = true;
  if (color && Object.hasOwn(SOFT, color)) color = SOFT[color];
  return { kind, word, many, size, color, spot, wrong };
}

export function tell(text = ""): Told {
  const told: Told = { things: [], on: {}, water: false, tune: {}, wrong: [] };
  const counts = counted();
  for (const part of text.split(/[,;\n]|\band\b|\.(?:\s|$)/i)) {
    if (!part.trim()) continue;
    const { kind, word, many: asked, size, color, spot, wrong } = item(part);
    told.wrong.push(...wrong.slice(0, kind ? undefined : 1));
    if (!kind) {
      told.wrong.push(`${wrong.length ? told.wrong.pop() : `"${part.trim()}" names nothing to add.`} You can add: ${addable().join(", ")}, river, temple, boat, ${Object.keys(counts).filter((n) => !addable().includes(n)).join(", ")}.`);
      continue;
    }
    const many = asked ?? (kind === "trees" || kind === "animals" ? (word.endsWith("s") ? 3 : 1) : manyOf(word, kind));
    const look = { ...(size && { size }), ...(color && { color }), ...(spot && { spot }) };
    if (!many) continue;
    told.water ||= wet(kind);
    if (addable().includes(kind)) told.things.push({ kind, many, ...look });
    else if (kind === "trees" || kind === "animals") {
      // one of each in turn
      const all = kind === "trees" ? ["mango", "kadamba", "palm", "ashoka", "banana"] : ["cows", "deer", "peacocks"];
      for (let i = 0; i < Math.min(many, 100); i++) told.things.push({ kind: all[i % all.length], many: 1, ...look });
    } else {
      if (kind === "river" || kind === "temple" || kind === "boat") told.on[kind] = true;
      else if (Object.hasOwn(counts, kind)) told.tune[kind] = many;
      else {
        told.wrong.push(`"${word}" can't be added: the scene has it already, or it comes with something else.`);
        continue;
      }
      if (Object.keys(look).length) told.wrong.push(`"${part.trim()}": the scene chooses the size, colour and place of "${kind}" itself.`);
    }
  }
  return told;
}
