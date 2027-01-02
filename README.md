# MeadowJS

A living landscape for any website: hills, trees, animals, a winding river and a changing sky, in soft 3D. One line to add. Works in a thin header strip, a big hero, a small card or behind the whole page.

**[See it move](https://dante-san.github.io/meadowjs/)** · **[Make your own scene in the playground](https://dante-san.github.io/meadowjs/playground.html)**, then copy the code

[![A river at dusk, with trees, deer and a rowing boat](tests/shots/riverside-dusk-hero.png)](https://dante-san.github.io/meadowjs/)

## Add it

```html
<script src="https://dante-san.github.io/meadowjs/meadow.min.js" defer></script>

<div data-meadow style="height: 300px">Your words stay on top.</div>
```

That's all. It is a normal script, so it works in any page and any CMS. The address above always gives the newest version; for a live site, [download the file](https://dante-san.github.io/meadowjs/meadow.min.js) and keep it with your own.

Step-by-step guides: [WordPress](docs/wordpress.md) · [Magento](docs/magento.md) · [Drupal](docs/drupal.md) · [Laravel](docs/laravel.md) · [React](docs/react.md)

**With a build step:**

```bash
npm install github:dante-san/meadowjs three
```

```js
import { meadow } from "meadowjs";

meadow("#header"); // or meadow("body") for the whole page
```

The scene goes behind whatever is already in the box. Your words and links stay on top and keep working.

## Change it

Pick a ready-made scene, or use a few plain words:

```html
<div data-meadow="riverside" data-mood="dusk"></div>
```

```js
meadow("#header", "riverside");
meadow("#header", { mood: "night", life: "calm" });
```

| Word     | You can say                                  | If you leave it out |
| -------- | -------------------------------------------- | ------------------- |
| `preset` | `meadow`, `riverside`, `banner`, `vrindavan` | `meadow`            |
| `mood`   | `dawn`, `day`, `dusk`, `night`               | `dawn`              |
| `river`  | `winding`, `gentle`, `false`                 | from the preset     |
| `temple` | `true`, `false`                              | from the preset     |
| `trees`  | `many`, `some`, `few`, `false`               | from the preset     |
| `life`   | `lively`, `calm`, `false`                    | from the preset     |
| `wind`   | `0` to `1`                                   | `0.5`               |
| `button` | `true` for a small pause button              | none                |
| `add`    | `a red house on the left, 3 sheep`           | nothing more        |

### Say what you want to see

```html
<div data-meadow="riverside" data-add="a big red house on the left, 3 sheep, a windmill far right"></div>
```

Plain words, with commas between. There is a house, a hut, a windmill, a bridge, a fence, a well, rocks, and every tree and animal. All the words: [Say what you want to see](docs/plain-words.md).

![A red house on the left, sheep, a bridge over the river and a windmill on the right](docs/plain-words.png)

### In HTML

The preset goes in `data-meadow` and the others get `data-` in front: `data-mood="night"`. There is a tag too: `<meadow-scene preset="riverside" mood="dusk"></meadow-scene>`.

| `meadow` | `riverside` |
| --- | --- |
| ![A meadow by day](tests/shots/meadow-day-hero.png) | ![A river by day](tests/shots/riverside-day-hero.png) |

| `banner` | `vrindavan` |
| --- | --- |
| ![A calm scene with a gentle river](tests/shots/banner-dawn-hero.png) | ![A temple by the river, with people singing](tests/shots/vrindavan-dawn-hero.png) |

## Control it

```js
const scene = meadow("#header");

scene.set({ mood: "night" }); // change any word; moods fade softly
scene.progress(0.4);          // row the boat along the river, 0 to 1
scene.pause();
scene.play();
scene.destroy();              // take it away, page as before
```

Calling `meadow("#header")` again gives you the scene that is already there. `progress` is handy for showing how far someone has read. Until you use it, the boat rows up and down by itself.

If you add boxes to the page later, call `meadow.scan()` to start them.

## Change anything in it

Find something, change it, add to it. No 3D knowledge needed:

```js
scene.add("a small blue hut on the right");
scene.find("cows").size("big").color("white");
scene.find("deer").on("click", (deer) => deer.jump());
```

Build your own from simple shapes:

```js
meadow.make("tent", (tent) => {
  tent.roof(0.8, 0.6, 0.7).color("#e0b04a");
  tent.box(0.2, 0.3, 0.02).color("#5b3a22").front(0.34);
});
scene.add("two red tents on the left");
```

`as: "tree"` or `as: "animal"` makes it grow or walk among the others. All of it: [Change anything](docs/change-anything.md), with a whole [working example](examples/change-anything.html).

## Fine details

Most sites never need this. `tune` sets exact numbers:

```js
meadow("#header", {
  tune: { cows: 4, deer: 0, ducks: 8, kinds: ["palm", "banana"], riverWidth: 1.3 },
});
```

- **How many:** `cows`, `deer`, `peacocks`, `egrets`, `ducks`, `butterflies`, `birds`, `singers`, `diyas`, `lotus`, `sheep`, `rabbits`, `trees`. Phones show about half.
- **Which:** `kinds` (`palm`, `banana`, `mango`, `kadamba`, `ashoka`, `bush`, `pine`), `boat`, `mountains`
- **Size and place:** `riverWidth`, `templeSize` (1 is usual), `templeAt` (0.04 left to 0.4)
- **Sky:** `colors: { sky: [top, middle, low], sun, night }` for your own colours, or `sky: false` to let your page's background show through
- **Other:** `seed` (another number, another arrangement of movement), `quality` (`auto`, `lite`, `full`), `still` (one picture, no movement)

A wrong word never breaks your page: it is left out, and the browser console says what you can use.

## For people who know three.js

`scene.find("cows").each((object) => …)` gives you the real objects. Whole trees, animals, scenes, skies and parts of your own can be added with `addTree`, `addAnimal`, `addScene`, `addMood` and `addPart`, without changing MeadowJS itself. See [Add your own things](docs/add-ons.md), with a whole [working example](examples/add-ons.html).

## It is a good guest

- **Small:** about 43 KB, plus three.js. A site that already uses three.js doesn't load it twice. The one-file version has it inside, about 170 KB.
- **Light:** the 3D starts only when the box comes near the screen, and stops drawing when it is scrolled away, in a hidden tab or paused. Slow computers get a lighter version, and a still picture if even that is too much (your page gets a `meadow:slow` event).
- **Kind:** people who ask for less motion get a still picture. Screen readers skip it. Moving things should have a way to stop them, so please use `button: true` or put `scene.pause()` on your own button.
- **Safe:** no 3D in the browser? A small drawn picture shows instead. No tracking, no files loaded from elsewhere, works under a strict security policy.

## Help out

New trees, animals and buildings are welcome: each one is a single file. See [CONTRIBUTING.md](CONTRIBUTING.md).

MIT licence.
