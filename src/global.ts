// The one-file version for a normal <script> tag, with three.js inside. It gives the page one name,
// `meadow`, and starts every scene written in the page: <div data-meadow="riverside" data-mood="dusk">
// and <meadow-scene>.
import { addAnimal, addMood, addPart, addScene, addTree } from "./add";
import { kit } from "./core/kit";
import { defineElement } from "./element";
import { make } from "./make";
import { meadow } from "./meadow";
import { wordsOn } from "./words";

const started = new WeakSet<Element>();

/** Starts the scene written on one box. */
function open(box: HTMLElement) {
  if (started.has(box)) return;
  started.add(box);
  const preset = box.getAttribute("data-meadow");
  meadow(box, { ...(preset ? { preset } : {}), ...wordsOn(box, "data-") });
}

/** Starts the scenes written in the page, or in part of it. Call it after adding some later. */
function scan(root: ParentNode = document) {
  const found = [...root.querySelectorAll<HTMLElement>("[data-meadow]")];
  if (root instanceof HTMLElement && root.hasAttribute("data-meadow")) found.unshift(root);
  found.forEach(open);
}

// meadow("#header") in a script of the page's own, before the page has been read: the words written
// on that box count too
const start: typeof meadow = (target, options) => {
  const box = typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
  if (box?.hasAttribute("data-meadow")) open(box);
  return meadow(box ?? target, options);
};

const api = Object.assign(start, { meadow: start, scan, make, addTree, addAnimal, addPart, addScene, addMood, kit });

// a page may load this file twice (a theme and a plugin, say): the first one stays in charge
const first = (globalThis as { meadow?: Partial<typeof api> }).meadow;
const again = typeof first === "function" && "scan" in first;

if (!again && typeof document !== "undefined") {
  // wait until the page has been read, so scripts after this one can add their own things first
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    defineElement();
    scan();
  };
  if (document.readyState === "complete") go();
  else {
    document.addEventListener("DOMContentLoaded", go);
    addEventListener("load", go);
  }
}

export default (again ? first : api) as typeof api;
