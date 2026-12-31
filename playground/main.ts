import meadow from "../src/global";
import type { MeadowScene, Options } from "../src/index";
import { scenes } from "../src/registry";
import pine from "./pine.js?raw";

const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const box = $("#scene");
const frame = $("#frame");
const words = $(".words");

const MOODS = ["dawn", "day", "dusk", "night"];
const CARDS: Record<string, [string, string]> = {
  meadow: ["Meadow", "Trees, flowers and animals on open grass."],
  riverside: ["Riverside", "The same meadow, with a winding river and a boat."],
  banner: ["Banner", "Calm and simple, for a thin strip at the top."],
  vrindavan: ["Vrindavan", "A temple by the river, with people singing."],
};
const CHOICES: Record<string, unknown[]> = {
  preset: Object.keys(scenes),
  mood: MOODS,
  river: ["winding", "gentle", false],
  temple: [true, false],
  trees: ["many", "some", "few", false],
  life: ["lively", "calm", false],
};
const SAY: Record<string, string> = { true: "yes", false: "none" };
const LOOKS: Record<string, string> = {
  plain: "",
  header: "<span>My site</span><span>Home &nbsp; About &nbsp; Contact</span>",
  hero: "<strong>Welcome</strong>Your own words go here",
  card: '<span class="box">A card with words in it</span>',
  "dark page": "",
};

let options: Options = {};
let held = matchMedia("(prefers-reduced-motion: reduce)").matches; // is everything on the page paused?
let scene: MeadowScene = meadow(box, options);
const full = () => ({ mood: "dawn", ...scenes[options.preset ?? "meadow"], preset: options.preset ?? "meadow", ...options }) as Record<string, unknown>;

// one group of choices, as radio buttons
function group(at: HTMLElement, name: string, values: unknown[], chosen: () => unknown, pick: (v: unknown) => void) {
  values.forEach((v) => {
    const label = document.createElement("label");
    label.className = "pick";
    const input = Object.assign(document.createElement("input"), { type: "radio", name, value: String(v) });
    input.addEventListener("change", () => pick(v));
    label.append(input, name === "temple" && v === false ? "no" : (SAY[String(v)] ?? String(v)));
    at.append(label);
  });
  return () => at.querySelectorAll("input").forEach((i) => (i.checked = i.value === String(chosen())));
}

// only what differs from the preset needs saying
function shortest(): Options {
  const preset = options.preset ?? "meadow";
  const usual = { mood: "dawn", wind: 0.5, ...scenes[preset] } as Record<string, unknown>;
  const said = Object.entries(options).filter(([k, v]) => k !== "preset" && v !== undefined && v !== usual[k]);
  return { ...(preset === "meadow" ? {} : { preset }), ...Object.fromEntries(said) };
}
function sayIt() {
  const o = shortest();
  const keys = Object.keys(o);
  const arg = !keys.length ? "" : keys.length === 1 && o.preset ? `, "${o.preset}"` : `, { ${Object.entries(o).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(", ")} }`;
  $("#js").textContent = `meadow("#header"${arg});`;
  $("#html").textContent = `<div data-meadow${o.preset ? `="${o.preset}"` : ""}${Object.entries(o).filter(([k]) => k !== "preset").map(([k, v]) => ` data-${k}="${v}"`).join("")}></div>`;
  box.dataset.mood = String(full().mood);
}

const marks = Object.entries(CHOICES).map(([word, values]) =>
  group($(`[data-word="${word}"]`), word, values, () => full()[word], (v) => {
    if (word === "preset") return choose(v as Options["preset"]);
    options = { ...options, [word]: v };
    scene.set({ [word]: v });
    refresh();
  }),
);
// a new scene brings its own river, temple, trees and life
function choose(preset: Options["preset"]) {
  options = { preset, mood: options.mood, wind: options.wind };
  scene.destroy();
  scene = meadow(box, options);
  if (held) scene.pause();
  refresh();
}

const size = { look: "plain", width: "full", height: "300" };
const fit = () => {
  frame.className = size.look === "dark page" ? "dark" : "";
  frame.style.width = size.width === "full" ? "100%" : `${size.width}px`;
  box.style.height = `${size.height}px`;
  box.dataset.look = size.look;
  words.innerHTML = LOOKS[size.look];
};
marks.push(
  group($("#look"), "look", Object.keys(LOOKS), () => size.look, (v) => ((size.look = String(v)), fit())),
  group($("#width"), "width", ["full", 390, 800, 1440, 1920], () => size.width, (v) => ((size.width = String(v)), fit())),
  group($("#height"), "height", [72, 136, 300, 600], () => size.height, (v) => ((size.height = String(v)), fit())),
);
function refresh() {
  marks.forEach((m) => m());
  sayIt();
}

$<HTMLInputElement>("#wind").addEventListener("input", (e) => {
  options = { ...options, wind: Number((e.target as HTMLInputElement).value) };
  scene.set({ wind: options.wind });
  sayIt();
});
$<HTMLInputElement>("#progress").addEventListener("input", (e) => scene.progress(Number((e.target as HTMLInputElement).value)));
document.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((b) =>
  b.addEventListener("click", async () => {
    await navigator.clipboard.writeText($(`#${b.dataset.copy}`).textContent!);
    const was = b.textContent;
    b.textContent = "Copied";
    setTimeout(() => (b.textContent = was), 1500);
  }),
);

// page speed, measured over each second
let frames = 0;
let since = performance.now();
const count = (now: number) => {
  frames++;
  if (now - since >= 1000) {
    $("#stats").textContent = `${Math.round((frames * 1000) / (now - since))} frames a second · ${box.clientWidth} × ${box.clientHeight}`;
    frames = 0;
    since = now;
  }
  requestAnimationFrame(count);
};
requestAnimationFrame(count);

fit();
refresh();

// --- The rest of the page ---------------------------------------------------------------------------
$("#cards").innerHTML = Object.entries(CARDS)
  .map(([name, [title, line]]) => `<article><div data-meadow="${name}"></div><div><div><h3>${title}</h3><p>${line}</p></div><button type="button" data-try="${name}">Try it</button></div></article>`)
  .join("");
document.querySelectorAll<HTMLButtonElement>("[data-try]").forEach((b) =>
  b.addEventListener("click", () => {
    choose(b.dataset.try as Options["preset"]);
    $("#try").scrollIntoView();
  }),
);

// the pine wood: the code people see is the code that runs
$("#pine").textContent = pine.trim();
new Function("meadow", pine)(meadow);

// the page starts at the visitor's own time of day
const hour = new Date().getHours();
let mood = hour < 5 || hour >= 20 ? "night" : hour < 9 ? "dawn" : hour < 17 ? "day" : "dusk";
document.querySelectorAll<HTMLElement>("[data-meadow]").forEach((el) => (el.dataset.mood = mood));
const everywhere = () => [...document.querySelectorAll<HTMLElement>("[data-meadow], #wood")].map((el) => meadow(el, { mood }));
const light = () => {
  document.documentElement.dataset.mood = mood;
  everywhere();
  marksOfDay();
};
const marksOfDay = group($("#mood"), "page-mood", MOODS, () => mood, (v) => ((mood = String(v)), light()));
light();

const hold = $("#hold");
const sayHold = () => (hold.textContent = held ? "Play" : "Pause");
hold.addEventListener("click", () => {
  held = !held;
  [...everywhere(), scene].forEach((s) => (held ? s.pause() : s.play()));
  sayHold();
});
sayHold();
