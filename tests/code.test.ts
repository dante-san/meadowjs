import { describe, expect, it } from "vitest";
import { type Made, asHtml, asReact, asScript, shortest } from "../playground/code";
import { type Options, resolve } from "../src/options";
import { read } from "../src/words";

// The code the playground writes must make the very scene that was on the screen
const SCENES: Options[] = [
  {},
  { preset: "riverside" },
  { preset: "vrindavan", mood: "night", wind: 0.8, temple: false, tune: { cows: 4, deer: 0, boat: false } },
  { preset: "banner", trees: false, river: false, life: false, tune: { trees: 12, kinds: ["palm", "bush"], sky: false, mountains: false } },
  { preset: "riverside", add: 'a "red" house & a hut <b>, 3 sheep, a bridge', tune: { cows: 1 } },
  { preset: "meadow", mood: "day", button: { pause: "L'arrêt & <stop>", play: '"Jouer"</script>' }, tune: { colors: { sky: ["#010203", "#a1b2c3", "#ffffff"], sun: "#ff0000", night: true }, still: 9, seed: 12, quality: "full" } },
];
const made = (options: Options, page = false): Made => ({ options, height: 320, page });
// run the code with a meadow() that only gives back what it was told
const told = (code: string) => {
  let said: unknown;
  const meadow = (_: unknown, options: unknown = {}) => ((said = typeof options === "string" ? { preset: options } : options), { destroy() {} });
  new Function("meadow", "addEventListener", code.replace(/^import .*$/gm, ""))(meadow, (_: string, go: () => void) => go());
  return said as Options;
};
const unescape = (s: string) => s.replace(/&lt;/g, "<").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const inHtml = (html: string) => {
  const tag = /^<div data-meadow(?:="(\w+)")?(.*) style="height: 320px">/.exec(html)!;
  const words = [...tag[2].matchAll(/ data-(\w+)=(["'])(.*?)\2/g)].map(([, word, , text]) => [word, read(word, unescape(text))]);
  return { ...(tag[1] && { preset: tag[1] }), ...Object.fromEntries(words) } as Options;
};

describe("the code the playground writes", () => {
  it.each(SCENES)("makes the same scene: %j", (options) => {
    const wanted = resolve(options);
    expect(resolve(shortest(options))).toEqual(wanted);
    expect(resolve(inHtml(asHtml(made(options))))).toEqual(wanted);
    expect(resolve(told(asScript(made(options))))).toEqual(wanted);
    const page = asHtml(made(options, true));
    expect(page.match(/<\/script>/g)).toHaveLength(1);
    expect(resolve(told(page.replace(/<\/?script>/g, "")))).toEqual(wanted);
    expect(asReact(made(options))).toContain("scene.destroy()");
  });

  it("says only what differs from the ready-made scene", () => {
    expect(shortest({ preset: "riverside", river: "winding", trees: "many", mood: "dawn", wind: 0.5, tune: { cows: 2, riverWidth: 1, seed: 7 } })).toEqual({ preset: "riverside" });
    expect(asScript(made({ preset: "riverside" }))).toContain('meadow("#header", "riverside");');
    expect(asScript(made({}))).toContain('meadow("#header");');
  });
});
