import meadow from "../src/global";
import { copyButtons, now } from "./page";

copyButtons();
document.documentElement.dataset.mood = now;
document.querySelector<HTMLElement>("[data-meadow]")!.dataset.mood = now;

// the page about adding your own things runs its own code: the scene at its top is the farm it explains
if (document.body.dataset.guide === "add-ons") {
  const code = [...document.querySelectorAll('pre[data-lang="js"]')].map((pre) => pre.textContent).join("\n");
  new Function("meadow", code)(meadow);
}
