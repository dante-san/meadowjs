import { type Options, type VrindavanScene, vrindavan } from "../src/index";
import { PRESETS } from "../src/options";

const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const box = $("#scene");
const frame = $("#frame");
const words = $(".words");

const CHOICES: Record<string, unknown[]> = {
  preset: Object.keys(PRESETS),
  mood: ["dawn", "day", "dusk", "night"],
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
let scene: VrindavanScene = vrindavan(box, options);
const full = () => ({ mood: "dawn", ...PRESETS[options.preset ?? "vrindavan"], preset: options.preset ?? "vrindavan", ...options }) as Record<string, unknown>;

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
  const preset = options.preset ?? "vrindavan";
  const usual = { mood: "dawn", wind: 0.5, ...PRESETS[preset] } as Record<string, unknown>;
  const said = Object.entries(options).filter(([k, v]) => k !== "preset" && v !== undefined && v !== usual[k]);
  return { ...(preset === "vrindavan" ? {} : { preset }), ...Object.fromEntries(said) };
}
function sayIt() {
  const o = shortest();
  const keys = Object.keys(o);
  const arg = !keys.length ? "" : keys.length === 1 && o.preset ? `, "${o.preset}"` : `, { ${Object.entries(o).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(", ")} }`;
  $("#js").textContent = `vrindavan("#header"${arg});`;
  $("#html").textContent = `<vrindavan-scene${Object.entries(o).map(([k, v]) => ` ${k}="${v}"`).join("")}></vrindavan-scene>`;
  box.dataset.mood = String(full().mood);
}

const marks = Object.entries(CHOICES).map(([word, values]) =>
  group($(`[data-word="${word}"]`), word, values, () => full()[word], (v) => {
    // a new scene brings its own river, temple, trees and life
    options = word === "preset" ? { preset: v as Options["preset"], mood: options.mood, wind: options.wind } : { ...options, [word]: v };
    if (word === "preset") {
      scene.destroy();
      scene = vrindavan(box, options);
    } else scene.set({ [word]: v });
    refresh();
  }),
);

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
let paused = false;
$("#pause").addEventListener("click", (e) => {
  paused = !paused;
  if (paused) scene.pause();
  else scene.play();
  (e.target as HTMLElement).textContent = paused ? "Play" : "Pause";
});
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
