import { type MeadowScene, meadow } from "./meadow";
import { WORDS, read, wordsOn } from "./words";

const Base = typeof HTMLElement === "undefined" ? (class {} as typeof HTMLElement) : HTMLElement;

/** `<meadow-scene preset="riverside" mood="dusk">…your content…</meadow-scene>` */
export class MeadowElement extends Base {
  static observedAttributes = WORDS;
  /** The running scene, for progress(), pause() and play(). */
  scene: MeadowScene | null = null;

  connectedCallback() {
    if (getComputedStyle(this).display === "inline") this.style.display = "block";
    this.scene = meadow(this, wordsOn(this));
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

/** Makes the tag work. Safe to call more than once. */
export function defineElement() {
  if (typeof customElements !== "undefined" && !customElements.get("meadow-scene")) customElements.define("meadow-scene", MeadowElement);
}
