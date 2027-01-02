import type { Options } from "./options";

export const WORDS = ["preset", "mood", "river", "temple", "trees", "life", "wind", "button", "add", "tune"] as const;

// HTML says everything in text: river (or river="true"), river="false", wind="0.8", tune='{"cows":4}'
export function read(word: string, text: string): unknown {
  if (word === "add") return text;
  if (text === "" || text === "true") return true;
  if (text === "false") return false;
  if (word === "wind") return Number(text);
  if (word === "tune" || word === "button") {
    try {
      return JSON.parse(text);
    } catch {
      console.warn(`meadow: ${word} must be written like ${word === "tune" ? '{"cows":4}' : '{"pause":"Pause","play":"Play"}'}, not ${text}`);
      return undefined;
    }
  }
  return text;
}

/** The words written on a tag, each as `prefix` + word. */
export function wordsOn(tag: Element, prefix = ""): Options {
  const found = WORDS.filter((w) => tag.hasAttribute(prefix + w)).map((w) => [w, read(w, tag.getAttribute(prefix + w)!)]);
  return Object.fromEntries(found);
}
