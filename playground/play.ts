import steps from "virtual:first-steps";
import meadow from "../src/global";
import type { MeadowScene, Options, Tree, Tune } from "../src/index";
import { checked, resolve } from "../src/options";
import { animals, counted, moods, scenes, trees } from "../src/registry";
import { tell } from "../src/say";
import { type Made, asHtml, asReact, asScript, shortest } from "./code";
import { copy, copyButtons, group } from "./page";

const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const make = (html: string) => {
  const t = document.createElement("template");
  t.innerHTML = html;
  return t.content.firstElementChild as HTMLElement;
};
const title = (name: string) => name[0].toUpperCase() + name.slice(1).replace(/[A-Z]/g, (c) => ` ${c.toLowerCase()}`);

// --- What is being made -----------------------------------------------------------------------------
const FRESH: Made = { options: { preset: "riverside", mood: "day" }, height: 360, page: false };
const fresh = () => structuredClone(FRESH);
const HASH = "#scene=";

// the address remembers the scene: #scene={…}, or just #vrindavan for a ready-made one
function fromAddress(): Made {
  try {
    const text = decodeURIComponent(location.hash);
    if (text.slice(1) in scenes) return { ...fresh(), options: { preset: text.slice(1), mood: "day" } };
    if (!text.startsWith(HASH)) return fresh();
    const { o, h, p } = JSON.parse(text.slice(HASH.length)) as { o?: Options; h?: number; p?: boolean };
    return { options: checked(o ?? {}), height: Math.min(900, Math.max(60, Number(h) || FRESH.height)), page: p === true };
  } catch {
    return fresh();
  }
}
let made = fromAddress();
const settings = () => resolve(made.options);
const tune = () => made.options.tune ?? {};

// --- The scene ---------------------------------------------------------------------------------------
const box = $("#scene");
const frame = $("#frame");
const stage = $("#stage");
let held = matchMedia("(prefers-reduced-motion: reduce)").matches;
let shown = shortest(made.options); // what the scene shows now: just what people will copy
let scene: MeadowScene = meadow(box, shown);

function show() {
  const next = shortest(made.options);
  const has = (all: object = {}, some: object = {}) => Object.keys(some).every((k) => k in all);
  // words can be changed in a running scene, but not taken back: then it starts anew
  const same = next.preset === shown.preset && has({ ...next, mood: 1, wind: 1, button: 1, add: 1, tune: 1 }, shown) && has(next.tune, shown.tune);
  if (JSON.stringify(next) === JSON.stringify(shown)) return;
  if (same) scene.set({ mood: "dawn", wind: 0.5, button: false, add: "", ...next });
  else {
    scene.destroy();
    scene = meadow(box, next);
    if (held) scene.pause();
  }
  shown = next;
}
let waiting: ReturnType<typeof setTimeout> | undefined;
const showSoon = () => (waiting ??= setTimeout(() => ((waiting = undefined), show()), 60)); // sliders say a lot at once

// --- Changing it, and going back --------------------------------------------------------------------
const before: string[] = [];
let kept = JSON.stringify(made);
let keeping: ReturnType<typeof setTimeout> | undefined;
const keep = () => {
  clearTimeout(keeping);
  const text = JSON.stringify(made);
  if (text === kept) return;
  before.push(kept);
  kept = text;
  $<HTMLButtonElement>("#undo").disabled = false;
  remember();
};
const address = () => `${HASH}${encodeURIComponent(JSON.stringify({ o: shortest(made.options), h: made.height, ...(made.page && { p: true }) }))}`;
const remember = () => history.replaceState(null, "", address());

function change(options: Partial<Options>, fine: Partial<Tune> = {}) {
  made.options = JSON.parse(JSON.stringify({ ...made.options, ...options, tune: { ...tune(), ...fine } })) as Options; // drops what is undefined
  changed();
}
function changed() {
  clearTimeout(keeping);
  keeping = setTimeout(keep, 400); // one slide of a slider is one step back
  refresh();
  showSoon();
}

// --- The settings ------------------------------------------------------------------------------------
const panel = $("#panel");
const marks: (() => void)[] = [];
let part!: HTMLElement;

function section(name: string, open = false) {
  const details = make(`<details${open ? " open" : ""}><summary>${name}</summary><div></div></details>`);
  panel.append(details);
  part = details.lastElementChild as HTMLElement;
}
function choose<T>(name: string, choices: [T, string][], chosen: () => T, pick: (v: T) => void) {
  const set = make(`<fieldset><legend>${name}</legend></fieldset>`);
  part.append(set);
  marks.push(group(set, name, choices, chosen, pick));
  return set;
}
interface Slider {
  from: number;
  to: number;
  step?: number;
  get: () => number;
  set: (v: number) => void;
  say?: (v: number) => string;
  /** Why it can't be used now, or nothing. */
  off?: () => string | false;
}
function slide(name: string, { from, to, step = 1, get, set, say = String, off = () => false }: Slider) {
  const label = make(`<label class="slide"><span></span><small></small><input type="range" min="${from}" max="${to}" step="${step}" /></label>`);
  const [text, out, input] = label.children as unknown as [HTMLElement, HTMLElement, HTMLInputElement];
  text.textContent = name;
  input.setAttribute("aria-label", name);
  input.addEventListener("input", () => set(Number(input.value)));
  part.append(label);
  marks.push(() => {
    const why = off();
    input.disabled = Boolean(why);
    if (Number(input.value) !== get()) input.value = String(get());
    out.textContent = why || say(get());
    input.setAttribute("aria-valuetext", out.textContent);
  });
}
function tick(name: string, get: () => boolean, set: (on: boolean) => void, off: () => boolean = () => false, at = part) {
  const label = make(`<label class="tick"><input type="checkbox" /><span></span></label>`);
  const input = label.firstElementChild as HTMLInputElement;
  label.lastElementChild!.textContent = name;
  input.addEventListener("change", () => set(input.checked));
  at.append(label);
  marks.push(() => {
    input.checked = get();
    input.disabled = off();
  });
}
function hint(text: string) {
  part.append(Object.assign(document.createElement("p"), { className: "hint", textContent: text }));
}
const times = (v: number) => (v === 1 ? "usual" : `${v} times`);
const share = (v: number) => `${Math.round(v * 100)}%`;

section("Say what you want to see", true);
const said = make('<label class="text"><span>In your own words, with commas between</span><input type="text" maxlength="400" placeholder="a big red house on the left, 3 sheep" /></label>');
const saying = said.lastElementChild as HTMLInputElement;
const unsure = make('<p class="hint" role="status"></p>');
const say = (words: string) => change({ add: words.trim() || undefined });
let typing: ReturnType<typeof setTimeout> | undefined;
saying.addEventListener("input", () => {
  clearTimeout(typing);
  typing = setTimeout(() => say(saying.value), 500); // not at every letter
});
saying.addEventListener("keydown", (e) => e.key === "Enter" && e.preventDefault()); // it would send the form
const ideas = make('<div class="ideas" role="group" aria-label="Add one of these"></div>');
for (const idea of ["a house", "a hut", "a windmill", "a bridge", "a fence", "a well", "rocks", "a pine", "a sheep", "a rabbit"]) {
  const button = make(`<button type="button">${idea}</button>`);
  button.addEventListener("click", () => {
    clearTimeout(typing);
    saying.value = [saying.value.trim().replace(/,$/, ""), idea].filter(Boolean).join(", ");
    say(saying.value);
  });
  ideas.append(button);
}
part.append(said, unsure, ideas);
marks.push(() => {
  const now = made.options.add ?? "";
  if (document.activeElement !== saying) saying.value = now;
  unsure.textContent = tell(now).wrong[0] ?? "";
  unsure.hidden = !unsure.textContent;
});

section("Scene and sky", true);
choose("Start from", Object.keys(scenes).map((s) => [s, title(s)]), () => made.options.preset ?? "meadow", (preset) => {
  // a ready-made scene brings its own land and animals; the sky and the wind stay
  const { mood, wind, button, add } = made.options;
  const { colors } = tune();
  made.options = { preset, mood, wind, button, add, ...(colors && { tune: { colors } }) };
  change({});
});
const OWN = "own";
choose("Time of day", [...Object.keys(moods).map((m): [string, string] => [m, title(m)]), [OWN, "My own colours"]], () => (tune().colors ? OWN : (made.options.mood ?? "dawn")), (mood) => {
  if (mood === OWN) change({}, { colors: structuredClone(settings().mood) });
  else change({ mood }, { colors: undefined });
});
const paints = make('<div class="paints"></div>');
part.append(paints);
["Top of the sky", "Middle", "Near the hills", "Sun or moon"].forEach((name, i) => {
  const label = make(`<label><input type="color" /><span>${name}</span></label>`);
  const input = label.firstElementChild as HTMLInputElement;
  input.addEventListener("input", () => {
    const colors = structuredClone(settings().mood);
    if (i < 3) colors.sky[i] = input.value;
    else colors.sun = input.value;
    change({}, { colors });
  });
  paints.append(label);
  marks.push(() => (input.value = i < 3 ? settings().mood.sky[i] : settings().mood.sun));
});
tick("Night, with stars and a moon", () => Boolean(settings().mood.night), (night) => change({}, { colors: { ...settings().mood, night } }), () => false, paints);
marks.push(() => (paints.hidden = !tune().colors));
tick("Mountains", () => settings().mountains, (mountains) => change({}, { mountains }));
tick("See-through sky, so your page's own background shows", () => !settings().sky, (clear) => change({}, { sky: !clear }));

section("River, temple and trees", true);
const noRiver = () => !settings().river;
const noTemple = () => !settings().temple;
choose<Options["river"]>("River", [["winding", "Winding"], ["gentle", "Gentle"], [false, "None"]], () => settings().river, (river) => change({ river }));
slide("River width", { from: 0.5, to: 1.6, step: 0.05, get: () => settings().riverWidth, set: (riverWidth) => change({}, { riverWidth }), say: times, off: () => noRiver() && "needs a river" });
tick("Rowing boat", () => settings().boat, (boat) => change({}, { boat }), noRiver);
tick("Temple", () => settings().temple, (temple) => change({ temple }));
slide("Temple size", { from: 0.5, to: 1.15, step: 0.05, get: () => settings().templeSize, set: (templeSize) => change({}, { templeSize }), say: times, off: () => noTemple() && "needs the temple" });
slide("Temple place, from the left", { from: 0.04, to: 0.4, step: 0.01, get: () => settings().templeAt, set: (templeAt) => change({}, { templeAt }), say: share, off: () => noTemple() && "needs the temple" });
choose<Options["trees"]>("Trees", [["many", "Many"], ["some", "Some"], ["few", "Few"], [false, "None"]], () => made.options.trees ?? scenes[made.options.preset ?? "meadow"].trees, (some) => change({ trees: some }, { trees: undefined }));
slide("Exact number of trees", { from: 0, to: 60, get: () => settings().treeCount ?? (settings().trees ? Math.round(settings().trees * 20) : 0), set: (count) => change({}, { trees: count }), say: (n) => (settings().treeCount === undefined && n ? "as many as fit" : String(n)) });
const kinds = make("<fieldset><legend>Kinds of tree</legend></fieldset>");
part.append(kinds);
const KINDS = Object.keys(trees) as Tree[];
const USUAL = KINDS.filter((k) => !trees[k].asked);
for (const kind of KINDS) {
  tick(title(kind), () => (settings().kinds ?? USUAL).includes(kind), (on) => {
    const now = settings().kinds ?? USUAL;
    const next = KINDS.filter((k) => (k === kind ? on : now.includes(k)));
    change({}, { kinds: next.length && next.join() !== USUAL.join() ? next : undefined }); // none ticked: the usual ones
  }, () => false, kinds);
}

section("Animals and people");
choose<Options["life"]>("How lively", [["lively", "Lively"], ["calm", "Calm"], [false, "None"]], () => made.options.life ?? scenes[made.options.preset ?? "meadow"].life, (life) => change({ life }, Object.fromEntries(Object.keys(counted()).map((name) => [name, undefined]))));
const NAMES: Record<string, string> = { egrets: "White egrets", singers: "People singing", diyas: "Lamps on the river", lotus: "Lotus flowers" };
const COUNTED = counted();
for (const name of new Set([...Object.keys(animals), ...Object.keys(COUNTED)])) {
  const many = COUNTED[name];
  slide(NAMES[name] ?? title(name), { from: 0, to: many.most, get: () => settings().counts[name], set: (n) => change({}, { [name]: n }), off: () => Boolean(many.needsRiver) && noRiver() && "needs a river" });
}
hint("Phones and older computers show about half of these.");

section("Movement");
slide("Wind", { from: 0, to: 1, step: 0.05, get: () => settings().wind, set: (wind) => change({ wind }), say: (v) => (v ? share(v) : "none") });
tick("Pause button in the corner", () => Boolean(settings().button), (on) => change({ button: on }));
const labels = make('<div class="paints"></div>');
part.append(labels);
const WORDS = { pause: "Pause the moving picture", play: "Play the moving picture" };
(["pause", "play"] as const).forEach((which) => {
  const label = make(`<label class="text"><span>Words for “${which}”, in your language</span><input type="text" maxlength="60" /></label>`);
  const input = label.lastElementChild as HTMLInputElement;
  const now = () => (typeof made.options.button === "object" ? made.options.button : WORDS);
  input.addEventListener("input", () => {
    const next = { ...now(), [which]: input.value || WORDS[which] };
    change({ button: next.pause === WORDS.pause && next.play === WORDS.play ? true : next });
  });
  labels.append(label);
  marks.push(() => document.activeElement !== input && (input.value = now()[which]));
});
marks.push(() => (labels.hidden = !settings().button));
tick("Still picture, no movement", () => settings().still !== null, (still) => change({}, { still: still || undefined }));
slide("Which moment", { from: 0, to: 60, get: () => settings().still ?? 4, set: (still) => change({}, { still }), say: (v) => `${v} seconds in`, off: () => settings().still === null && "for a still picture" });
slide("Another way of moving", { from: 1, to: 50, get: () => settings().seed, set: (seed) => change({}, { seed }), say: (v) => `number ${v}` });
choose<Tune["quality"]>("Drawing quality", [["auto", "Best for each device"], ["full", "Always full"], ["lite", "Always light"]], () => settings().quality, (quality) => change({}, { quality }));

section("Where it goes", true);
choose("Place", [[false, "In a box"], [true, "Behind the whole page"]], () => made.page, (page) => ((made.page = page), changed()));
slide("Height of the box", { from: 60, to: 900, step: 10, get: () => made.height, set: (h) => ((made.height = h), changed()), say: (v) => `${v} px`, off: () => made.page && "fills the page" });

// only for looking: these are not part of the code
section("Look at it as");
const LOOKS: Record<string, [string, string]> = {
  plain: ["Nothing on it", ""],
  header: ["Top of a site", "<span>My site</span><span>Home &nbsp; About &nbsp; Contact</span>"],
  hero: ["Welcome words", "<strong>Welcome</strong>Your own words go here"],
  card: ["A card", '<span class="box">A card with words in it</span>'],
};
const look = { words: "hero", width: 0 };
choose("Words on top", Object.entries(LOOKS).map(([k, [name]]) => [k, name]), () => look.words, (v) => ((look.words = v), refresh()));
choose("Screen", [[0, "This one"], [1440, "Computer"], [820, "Tablet"], [390, "Phone"]], () => look.width, (v) => ((look.width = v), refresh()));
let rowed = 0.35;
slide("Row the boat", { from: 0, to: 1, step: 0.01, get: () => rowed, set: (v) => (scene.progress((rowed = v)), refresh()), say: share, off: () => !settings().boat && "needs the boat" });
hint("These don't change your code. To row the boat from your own code, use scene.progress(0.4).");

// --- The code ----------------------------------------------------------------------------------------
const plain = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const block = (text: string, id = "") => `<div class="copyable"><pre${id && ` id="${id}"`}>${plain(text)}</pre><button type="button" data-copy>Copy</button></div>`;
const LINE = '<script src="https://dante-san.github.io/meadowjs/meadow.min.js" defer></script>';
const NPM = `<h3>1. Install it</h3>${block("npm install github:dante-san/meadowjs three")}`;
const SITES: Record<string, { name: string; first: string; where: string; code: (m: Made) => string; guide?: string }> = {
  html: { name: "HTML, or anything else", first: `<h3>1. Load the script</h3><p>Once on the page. For a live site, <a href="./meadow.min.js" download>download the file</a> and keep it with your own.</p>${block(LINE)}`, where: "Paste this where you want the scene:", code: asHtml },
  wordpress: { name: "WordPress", first: steps.wordpress, where: "In the editor, add a <strong>Custom HTML</strong> block and paste this:", code: asHtml, guide: "wordpress" },
  magento: { name: "Magento", first: steps.magento, where: "In a CMS block or page, use an <strong>HTML Code</strong> element and paste this:", code: asHtml, guide: "magento" },
  drupal: { name: "Drupal", first: steps.drupal, where: "In a block or page that uses the <strong>Full HTML</strong> text format, paste this:", code: asHtml, guide: "drupal" },
  laravel: { name: "Laravel", first: steps.laravel, where: "Paste this in your Blade page:", code: asHtml, guide: "laravel" },
  react: { name: "React", first: NPM, where: "Save this as a file of its own, then use <code>&lt;Scene&gt;</code> anywhere:", code: asReact, guide: "react" },
  js: { name: "JavaScript with npm", first: NPM, where: "Run this once your page is there:", code: asScript },
};
let site = "html";
const markSite = group($("#site"), "site", Object.entries(SITES).map(([k, { name }]) => [k, name]), () => site, (v) => ((site = v), sayCode()));
function sayCode() {
  const { first, where, code, guide } = SITES[site];
  $("#steps").innerHTML = `<div>${first}</div><div><h3>2. Put your scene on a page</h3><p>${where}</p>${block(code(made), "made")}${made.page ? "<p>Can't see it? Parts of your page with a background colour of their own cover the scene. Make those see-through.</p>" : ""}${guide ? `<p><a href="./guides/${guide}.html">The whole ${SITES[site].name} guide</a></p>` : ""}</div>`;
  $("#live pre").textContent = code(made);
  markSite();
}

// --- The preview's size ------------------------------------------------------------------------------
// shown at its real size, or smaller if that doesn't fit
function fit() {
  const room = stage.clientWidth;
  const width = look.width || (made.page ? innerWidth : room);
  const height = made.page ? { 0: innerHeight, 1440: 900, 820: 1180, 390: 844 }[look.width]! : made.height;
  const most = Math.max(200, innerHeight * (innerWidth < 900 ? 0.38 : 0.66));
  const scale = Math.min(1, room / width, most / height);
  Object.assign(frame.style, { width: `${width}px`, transform: `scale(${scale})`, marginLeft: `${(room - width * scale) / 2}px` });
  box.style.height = `${height}px`;
  stage.style.height = `${height * scale}px`;
  $("#stats").textContent = `${width} × ${height} px${scale < 1 ? `, shown at ${Math.round(scale * 100)}%` : ""}`;
}

function refresh() {
  marks.forEach((m) => m());
  const { mood } = made.options;
  document.documentElement.dataset.mood = tune().colors ? (tune().colors!.night ? "night" : "day") : (mood ?? "dawn");
  box.dataset.mood = settings().mood.night ? "night" : "";
  box.dataset.look = look.words;
  $(".words").innerHTML = LOOKS[look.words][1];
  fit();
  sayCode();
}

// --- The buttons -------------------------------------------------------------------------------------
const put = (next: Made) => {
  made = next;
  refresh();
  showSoon();
};
$("#undo").addEventListener("click", () => {
  keep();
  const last = before.pop();
  if (!last) return;
  kept = last;
  put(JSON.parse(last) as Made);
  $<HTMLButtonElement>("#undo").disabled = !before.length;
  remember();
});
$("#again").addEventListener("click", () => (put(fresh()), keep()));
$("#surprise").addEventListener("click", () => {
  const any = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
  const river = any(["winding", "winding", "gentle", false] as const);
  const some = KINDS.filter(() => Math.random() < 0.6);
  const numbers = Object.entries(counted()).filter(() => Math.random() < 0.4).map(([name, { most }]) => [name, Math.floor(Math.random() * (most + 1))]);
  put({
    ...made,
    options: {
      preset: "meadow",
      mood: any(Object.keys(moods)),
      river,
      temple: river !== false && Math.random() < 0.35,
      trees: any(["many", "some", "few"] as const),
      life: any(["lively", "calm"] as const),
      wind: Math.round(Math.random() * 20) / 20,
      tune: { ...Object.fromEntries(numbers), ...(some.length && { kinds: some }), seed: 1 + Math.floor(Math.random() * 50), riverWidth: any([0.8, 1, 1.3]) },
    },
  });
  keep();
});
const hold = $("#hold");
const sayHold = () => (hold.textContent = held ? "Play" : "Pause");
hold.addEventListener("click", () => {
  held = !held;
  if (held) scene.pause();
  else scene.play();
  sayHold();
});
$("#share").addEventListener("click", (e) => {
  keep();
  void copy(e.currentTarget as HTMLElement, location.href.split("#")[0] + address());
});
addEventListener("hashchange", () => {
  if (location.hash === "#code" || location.hash === address()) return;
  put(fromAddress());
  keep();
});
// jump without losing the scene in the address
$('a[href="#code"]').addEventListener("click", (e) => {
  e.preventDefault();
  $("#code").scrollIntoView();
});

copyButtons();
sayHold();
refresh();
new ResizeObserver(() => requestAnimationFrame(fit)).observe(stage.parentElement!);
