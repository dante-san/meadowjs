# Vrindavan.js

A living landscape for your website: a winding river, trees, animals, a temple by the water and devotees singing in the meadow. One line to add. Works in a thin header strip, a big hero or a small card.

![A temple by a winding river, with trees, deer and a rowing boat](tests/shots/vrindavan-dawn-hero.png)

Don't need the temple? Use the plain meadow, or the river on its own.

## Add it

**With one tag**, no build step:

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/vrindavan"></script>

<vrindavan-scene style="height: 300px"></vrindavan-scene>
```

**With npm:**

```bash
npm install vrindavan three
```

```js
import { vrindavan } from "vrindavan";

vrindavan("#header");
```

The scene goes behind whatever is already in the box. Your words and links stay on top and keep working.

## Change it

Pick a ready-made scene, or use a few plain words:

```js
vrindavan("#header", "meadow");
vrindavan("#header", { mood: "night", life: "calm" });
```

```html
<vrindavan-scene preset="meadow" mood="dusk"></vrindavan-scene>
```

| Word     | You can say                                    | If you leave it out |
| -------- | ---------------------------------------------- | ------------------- |
| `preset` | `vrindavan`, `meadow`, `riverside`, `banner`   | `vrindavan`         |
| `mood`   | `dawn`, `day`, `dusk`, `night`                 | `dawn`              |
| `river`  | `winding`, `gentle`, `false`                   | from the preset     |
| `temple` | `true`, `false`                                | from the preset     |
| `trees`  | `many`, `some`, `few`, `false`                 | from the preset     |
| `life`   | `lively`, `calm`, `false`                      | from the preset     |
| `wind`   | `0` to `1`                                     | `0.5`               |

That is all you need to remember. Run `npm run dev` to try them all in the playground and copy your line.

| `meadow` | `riverside` |
| --- | --- |
| ![A meadow by day](tests/shots/meadow-day-hero.png) | ![A river at dusk](tests/shots/riverside-dusk-hero.png) |

| `banner` | `mood: "night"` |
| --- | --- |
| ![A calm scene with a gentle river](tests/shots/banner-dawn-hero.png) | ![Night, with lamps on the river](tests/shots/vrindavan-night-hero.png) |

## Control it

```js
const scene = vrindavan("#header");

scene.set({ mood: "night" }); // change any word; moods fade softly
scene.progress(0.4);          // row the boat along the river, 0 to 1
scene.pause();
scene.play();
scene.destroy();              // take it away, page as before
```

`progress` is handy for showing how far someone has read or scrolled. Until you use it, the boat rows up and down by itself.

With the tag, the same controls are on `document.querySelector("vrindavan-scene").scene`.

## Fine details

Most sites never need this. `tune` sets exact numbers:

```js
vrindavan("#header", {
  tune: { cows: 4, deer: 0, ducks: 8, kinds: ["palm", "banana"], riverWidth: 1.3, templeAt: 0.2 },
});
```

- **How many:** `cows`, `deer`, `peacocks`, `egrets`, `ducks`, `butterflies`, `birds`, `singers`, `diyas`, `lotus`, `trees`. Phones show about half.
- **Which:** `kinds` (`palm`, `banana`, `mango`, `kadamba`, `ashoka`, `bush`), `boat`, `mountains`
- **Size and place:** `riverWidth`, `templeSize` (1 is usual), `templeAt` (0.04 left to 0.4)
- **Sky:** `colors: { sky: [top, middle, low], sun, night }` for your own colours, or `sky: false` to let your page's background show through
- **Other:** `seed` (another number, another arrangement of movement), `quality` (`auto`, `lite`, `full`), `still` (one picture, no movement)

## With React

```jsx
import { useEffect, useRef } from "react";
import { vrindavan } from "vrindavan";

export function Scene({ mood, children }) {
  const box = useRef(null);
  const scene = useRef(null);
  useEffect(() => {
    scene.current = vrindavan(box.current);
    return () => scene.current.destroy();
  }, []);
  useEffect(() => scene.current.set({ mood }), [mood]);
  return <div ref={box} style={{ height: 300 }}>{children}</div>;
}
```

## It is a good guest

- **Small:** about 27 KB, plus three.js. A site that already uses three.js doesn't load it twice. The one-file version has it inside, about 170 KB.
- **Light:** it stops drawing when scrolled away, in a hidden tab or paused. Slow computers get a lighter version, and a still picture if even that is too much (your page gets a `vrindavan:slow` event).
- **Kind:** people who ask for less motion get a still picture. Screen readers skip it. Moving things should have a way to stop them, so please put `scene.pause()` on a button.
- **Safe:** no 3D in the browser? A small drawn picture shows instead. No tracking, no files loaded from elsewhere.

## Help out

See [CONTRIBUTING.md](CONTRIBUTING.md). New trees, animals and buildings are welcome.

MIT licence.
