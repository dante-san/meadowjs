# Change anything

`meadow()` gives you the scene. Find something in it, change it, add to it, build your own. You don't need to know any 3D.

```js
const scene = meadow("#header", "riverside");

scene.add("a red house on the left, 3 sheep");
scene.find("cows").size("big").color("white");
scene.find("deer").on("click", (deer) => deer.jump());
```

Only want to put things in, without code? See [Say what you want to see](plain-words.md).

It works with a scene written in the page too: `meadow("#header")` gives you the one that is there. The whole of this page as one working file: [examples/change-anything.html](../examples/change-anything.html).

You can do all this straight away. If the 3D hasn't started yet, or is started again later, your changes are made then.

## Find

`scene.find("cows")` gives you all of them. Several at once: `scene.find("palm, mango")`. Only one: `scene.find("cows").at(0)` is the first, `.at(-1)` the last.

- **Animals:** `cows`, `deer`, `peacocks`, `sheep`, `rabbits`, or all `animals`; `birds`, `butterflies`, `ducks`, `egrets`
- **Trees:** `palm`, `banana`, `mango`, `kadamba`, `ashoka`, `bush`, `pine`, or all `trees`
- **Land and water:** `ground`, `grass`, `flowers`, `plants`, `leaves`, `river`, `sand`, `lotus`, `mountains`, `mist`
- **Sky:** `sun`, `clouds`, `stars`
- **Buildings and people:** `house`, `hut`, `windmill`, `bridge`, `fence`, `well`, `rocks`, `temple`, `tulsi`, `singers`, `diyas`, `boat`
- **Yours:** everything you built or added, by its name

A wrong name never breaks your page: the browser console says what you can use.

## Change

| Write | What it does |
| --- | --- |
| `.size("big")` or `.size(1.5)` | `tiny`, `small`, `big`, `huge`, or a number: 1 is the usual size |
| `.color("white")` | its main colour; horns, trunks and doors keep theirs |
| `.turn(90)` | turns a tree or something you built, in degrees |
| `.place("far left")` or `.place({ across: 0.3, back: 0.5 })` | puts it somewhere else; an animal walks about there |
| `.hide()` and `.show()` | |
| `.remove()` | takes it away for good |
| `.jump()` | a little jump |

All of them can be written one after another. `.size(2, 1)` and `.place({ across: 0.8 }, 3)` take that many seconds over it.

**Places:** say `"left"`, `"middle"`, `"far right"`, `"right front"` or `"back"`. To be exact, `across` goes from 0 (left) to 1 (right), `back` from 0 (nearest to us) to 1 (the foot of the hills). They fit every shape of box. If a place is in the river, the thing stands on the nearest dry land; `anywhere: true` puts it exactly there.

Some things can't do everything. The sun and clouds get their colours from the mood. The temple moves only across, and the river follows it. Changing the size or place of the temple or the river builds the scene again, so don't do that on every scroll.

## Add

```js
scene.add("a small hut on the right");               // in plain words
scene.add("mango");                                  // finds a free place by itself
scene.add("palm", { across: 0.3, back: 0.5, size: 1.4 });
scene.add("deer", { across: 0.7, many: 3 });         // three, near each other
scene.add("cow", { name: "daisy" }).color("#8a5a3c"); // now scene.find("daisy") works
```

All the words are in [Say what you want to see](plain-words.md). You can add any tree, any animal, any ready-made building and anything you built. Animals and other trees keep out of its way. With `size`, `color`, `turn`, `many`, `name` and `anywhere` you say more.

## Build your own

There is a ready-made `house`, `hut`, `windmill`, `bridge`, `fence`, `well`, `rocks`, `pine`, `sheep` and `rabbits`. For anything else, or to have your own in place of one of ours, build it from simple shapes:

```js
meadow.make("hut", (hut) => {
  hut.box(0.6, 0.4, 0.5).color("#e3c79a");
  hut.roof(0.8, 0.32, 0.62).color("#a4552f").up(0.4);
  hut.box(0.14, 0.24, 0.02).color("#5b3a22").front(0.25);
});

scene.add("hut", { across: 0.7 });
```

With npm: `import { meadow, make } from "meadowjs"`.

**Shapes:** `box(width, height, depth)`, `ball(radius)`, `cone(radius, height)`, `cylinder(radius, height, topRadius)`, `roof(width, height, depth)`. Every shape stands on the ground, in the middle, until you move it. For size: a cow is about 0.5 long, a palm about 2 high.

**Where:** `.up(0.4)`, `.front(0.2)`, `.right(0.1)`. Use less than 0 for the other way.

**Which way:** `.turn(45)` turns it round, `.tilt(20)` leans it towards us, `.roll(20)` leans it to the left.

**Look:** `.color("red")`, `.glow()` to shine at night.

**Movement:** `.spin()`, `.sway()` in the wind, `.bob()` up and down, `.swing()` from its top.

Shapes that move together go in a group:

```js
meadow.make("windmill", (mill) => {
  mill.cylinder(0.2, 0.9, 0.12).color("#efe4d0");
  const sails = mill.group().up(0.85).front(0.2).spin(0.15); // turns in a second
  for (let i = 0; i < 4; i++) sails.box(0.1, 0.5, 0.02).color("#8a5a2b").roll(i * 90);
});
```

Use as many shapes as you like: the ones that don't move are joined into one before drawing.

### A tree

`as: "tree"` mixes it in with the other trees, in every scene. The second word, `n`, is a different number for each one, to vary them.

```js
meadow.make("pine", (pine, n) => {
  pine.cylinder(0.05, 0.4).color("#5b3a22");
  for (let i = 0; i < 3; i++) pine.cone(0.34 - i * 0.08, 0.5).up(0.3 + i * 0.28).turn(n * 50).color("#2c5f30");
}, { as: "tree" });

meadow("#header", { tune: { kinds: ["pine"] } }); // only pines
```

### An animal

`as: "animal"` makes it walk about, in every scene. Build it looking to the right. Parts that `.swing()` are its legs.

```js
meadow.make("sheep", (sheep) => {
  sheep.ball(0.12).up(0.09).color("white");
  sheep.ball(0.06).up(0.17).right(0.13).color("#3a3230");
  for (const x of [0.06, -0.06]) {
    for (const z of [0.05, -0.05]) sheep.cylinder(0.013, 0.14).right(x).front(z).color("#3a3230").swing();
  }
}, { as: "animal", speed: 1.5 });
```

You can also say how high it hops (`hop: 0.1`), how far back each one walks (`back: [0.1, 0.5]`) and how many there are (`many: { calm: 1, lively: 3, most: 6 }`). Then `tune: { sheep: 5 }` works like for ours.

Build trees and animals before the scene starts.

## Clicks and the mouse

```js
scene.find("cows").on("click", (cow) => cow.jump());
scene.find("temple").on("click", () => (location.href = "/visit"));
scene.find("hut").on("hover", (hut) => hut.size(1.1, 0.2)).on("leave", (hut) => hut.size(1, 0.2));
```

Your page comes first: a click on a link, a button or a form is never for the scene. `.off("click")` stops listening. The ground, the grass and other things that are everywhere can't be clicked.

Someone who uses a keyboard or a screen reader can't click a cow. If it leads somewhere, have a normal link on the page as well.

## If you know three.js

`.each((object, n, kit) => …)` gives you the real three.js objects, and runs again whenever the scene is built again. `.on("frame", (object, now) => …)` runs for every picture. `scene.add((kit) => object)` takes an object of your own. For more, see [Add your own things](add-ons.md).
