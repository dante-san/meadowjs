import { addAnimal, addTree, fail, named } from "./add";
import { type Build, type Making, animalOf, thingOf, treeOf } from "./core/shapes";
import { animals, free, made, names, trees } from "./registry";

/**
 * Builds something of your own from simple shapes. Every shape stands on the ground until you lift it.
 *
 * meadow.make("hut", (hut) => {
 *   hut.box(0.6, 0.4, 0.5).color("#c98b5a");
 *   hut.roof(0.8, 0.3, 0.6).color("#8a5a2b").up(0.4);
 * });
 * scene.add("hut", { across: 0.7 });
 */
export function make(name: string, build: Build, how: Making = {}) {
  const { as, back } = how;
  named(name);
  if (typeof build !== "function") fail(`"${name}" needs a function that builds it: (thing) => { thing.box(1, 1, 1); }.`);
  if (as !== undefined && as !== "tree" && as !== "animal") fail(`"${name}" can be built as "tree" or "animal", or as neither.`);
  if (back && (!Array.isArray(back) || !back.length)) fail(`"${name}" needs to know how far back it walks: back: [0.1, 0.5].`);
  free(name);
  if (!Object.hasOwn(as === "tree" ? trees : as ? animals : made, name) && names().includes(name)) fail(`there is already something called "${name}". Choose another name.`);
  if (as === "animal") addAnimal(name, animalOf(build, how));
  else if (as === "tree") addTree(name, treeOf(build, how));
  else made[name] = thingOf(build, how);
}
