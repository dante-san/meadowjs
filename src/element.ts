import type { Options, Tune } from "./options";
import { type MeadowScene, meadow } from "./meadow";

const WORDS = ["preset", "mood", "river", "temple", "trees", "life", "wind", "button", "tune"] as const;

// HTML says everything in text: river (or river="true"), river="false", wind="0.8", tune='{"cows":4}'
const read = (word: string, text: string): unknown => {
  if (text === "" || text === "true") return true;
  if (text === "false") return false;
  if (word === "wind") return Number(text);
  if (word === "tune" || word === "button") {
    try {
      return JSON.parse(text) as Tune;
    } catch {
      console.warn(`meadow: ${word} must be written like ${word === "tune" ? '{"cows":4}' : '{"pause":"Pause","play":"Play"}'}, not ${text}`);
      return undefined;
    }
  }
  return text;
};

const Base = typeof HTMLElement === "undefined" ? (class {} as typeof HTMLElement) : HTMLElement;

/** `<meadow-scene preset="riverside" mood="dusk">…your content…</meadow-scene>` */
export class MeadowElement extends Base {
  static observedAttributes = WORDS;
  /** The running scene, for progress(), pause() and play(). */
  scene: MeadowScene | null = null;

  private words(): Options {
    const found = WORDS.filter((w) => this.hasAttribute(w)).map((w) => [w, read(w, this.getAttribute(w)!)]);
    return Object.fromEntries(found);
  }
  connectedCallback() {
    if (getComputedStyle(this).display === "inline") this.style.display = "block";
    this.scene = meadow(this, this.words());
  }
  disconnectedCallback() {
    this.scene?.destroy();
    this.scene = null;
  }
  attributeChangedCallback(word: string, old: string | null, now: string | null) {
    if (!this.scene || old === now) return;
    // a word taken away goes back to the preset's, and new fine details replace the old ones: a fresh start
    if (now === null || word === "tune") {
      this.disconnectedCallback();
      this.connectedCallback();
    } else this.scene.set({ [word]: read(word, now) });
  }
}

if (typeof customElements !== "undefined" && !customElements.get("meadow-scene")) customElements.define("meadow-scene", MeadowElement);
