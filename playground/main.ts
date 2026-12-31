import meadow from "../src/global";
import { copyButtons, group, now } from "./page";
import pine from "./pine.js?raw";

const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const MOODS = ["dawn", "day", "dusk", "night"];
const CARDS: Record<string, [string, string]> = {
  meadow: ["Meadow", "Trees, flowers and animals on open grass."],
  riverside: ["Riverside", "The same meadow, with a winding river and a boat."],
  banner: ["Banner", "Calm and simple, for a thin strip at the top."],
  vrindavan: ["Vrindavan", "A temple by the river, with people singing."],
};

$("#cards").innerHTML = Object.entries(CARDS)
  .map(([name, [title, line]]) => `<article><div data-meadow="${name}"></div><div><div><h3>${title}</h3><p>${line}</p></div><a class="button" href="./playground.html#${name}">Change it</a></div></article>`)
  .join("");
copyButtons();

// the pine wood: the code people see is the code that runs
$("#pine").textContent = pine.trim();
new Function("meadow", pine)(meadow);

// the page starts at the visitor's own time of day
let mood = now;
document.querySelectorAll<HTMLElement>("[data-meadow]").forEach((el) => (el.dataset.mood = mood));
const everywhere = () => [...document.querySelectorAll<HTMLElement>("[data-meadow], #wood")].map((el) => meadow(el, { mood }));
const light = () => {
  document.documentElement.dataset.mood = mood;
  everywhere();
  mark();
};
const mark = group($("#mood"), "page-mood", MOODS.map((m) => [m, m]), () => mood, (m) => ((mood = m), light()));
light();

let held = matchMedia("(prefers-reduced-motion: reduce)").matches; // is everything on the page paused?
const hold = $("#hold");
const sayHold = () => (hold.textContent = held ? "Play" : "Pause");
hold.addEventListener("click", () => {
  held = !held;
  everywhere().forEach((s) => (held ? s.pause() : s.play()));
  sayHold();
});
sayHold();
