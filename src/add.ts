import type { MoodColors } from "./land/moods";
import { COLORS_LOOK, type Options, TAKEN, checked, isColors } from "./options";
import { type AnimalKind, type Many, type PartKind, type SceneWords, type TreeKind, animals, counted, free, moods, parts, scenes, trees } from "./registry";

// Add your own things. Each needs a name; from then on it works like one of ours, in every scene
// started after that. A name that exists already is replaced.

export const fail = (what: string): never => {
  throw new TypeError(`meadow: ${what}`);
};
export const named = (name: string) => {
  if (!/^[a-z][a-zA-Z0-9]*$/.test(name)) fail(`"${name}" can't be a name. Use letters and numbers, starting with a small letter.`);
};
const isCount = (v: unknown) => typeof v === "number" && v >= 0;
const countable = (name: string, many: Many, others: Record<string, unknown>) => {
  named(name);
  free(name);
  if (TAKEN.includes(name)) fail(`"${name}" already means something else in tune. Choose another name.`);
  if (!Object.hasOwn(others, name) && Object.hasOwn(counted(), name)) fail(`there is already something called "${name}". Choose another name.`);
  if (!many || !isCount(many.calm) || !isCount(many.lively) || !isCount(many.most)) fail(`"${name}" needs to know how many: { calm: 1, lively: 3, most: 6 }.`);
};

/** A new kind of tree. It is mixed in with the others; `tune: { kinds: ["pine"] }` shows only yours. */
export function addTree(name: string, tree: TreeKind | TreeKind["make"]) {
  named(name);
  free(name);
  const kind = typeof tree === "function" ? { make: tree } : tree;
  if (typeof kind?.make !== "function") fail(`the tree "${name}" needs a function that makes it.`);
  trees[name] = kind;
}

/** A new kind of animal. Its name is also the word for how many: `tune: { rabbits: 5 }`. */
export function addAnimal<Own extends object>(name: string, animal: AnimalKind<Own>) {
  countable(name, animal?.many, animals);
  if (typeof animal.make !== "function") fail(`the animal "${name}" needs a make function.`);
  if (!animal.at?.length) fail(`the animal "${name}" needs to know how far back it walks: at: [0.5, -1].`);
  animals[name] = animal;
}

/** Anything else that moves or stands in the scene. `tune: { fireflies: 0 }` leaves it out. */
export function addPart(name: string, part: PartKind | PartKind["make"]) {
  const kind = typeof part === "function" ? { make: part } : part;
  countable(name, kind?.many ?? { calm: 1, lively: 1, most: 1 }, parts);
  if (typeof kind?.make !== "function") fail(`the part "${name}" needs a make function.`);
  parts[name] = kind;
}

/** A new ready-made scene: `meadow("#header", "farm")`. */
export function addScene(name: string, words: SceneWords) {
  named(name);
  const { preset: _, ...rest } = checked(words as Options);
  scenes[name] = rest;
}

/** A new time of day or weather, by its sky colours: `mood: "storm"`. */
export function addMood(name: string, colors: MoodColors) {
  named(name);
  if (!isColors(colors)) fail(`the mood "${name}" must be written like ${COLORS_LOOK}.`);
  moods[name] = colors;
}
