# Changes

## Not released yet

- Say what you want to see, in plain words: `data-add="a big red house on the left, 3 sheep"` in HTML, or `scene.add("a windmill far right")`. In the playground too.
- Ready-made things to add: house, hut, windmill, bridge, fence, well, rocks, pine, sheep and rabbits.
- `.size("big")` and `.place("far left")` as well as numbers.
- Change anything in a scene without knowing 3D: `scene.find("cows").size(1.5).color("white")`, `scene.add("palm", { across: 0.3 })`, `.place()`, `.remove()`, `.on("click", …)` and more.
- Build your own things, trees and animals from simple shapes with `meadow.make()`.
- `meadow("#box")` in a script of your own uses the words written on that box straight away.
- A new mood and a still picture, asked for together, no longer stop halfway through the fade.
- About 12 KB bigger.
- The pause button stays round on sites that give all buttons a smallest size.
- The guides are pages on the website.
- A playground with every setting, which writes the code for your kind of site.

## 0.2.0

- New name: MeadowJS. The usual scene is now a plain meadow; the temple scene is `vrindavan`.
- One normal script tag starts every `<div data-meadow>` in the page.
- Add your own trees, animals, parts, scenes and skies.
- Behind the whole page with `meadow("body")`.
- A small pause button with `button: true`.
- About a quarter of the drawing work.
- The 3D starts only when the box comes near the screen, comes back if the browser takes it away, and many scenes on one page share the browser's limit.
- Wrong fine details are explained and left out, and no longer break the page.

## 0.1.0

First version: the river, temple, trees, animals, people, boat and lamps; four ready-made scenes; four times of day; a tag.
