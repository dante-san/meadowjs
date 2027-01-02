# Add your own things

> Most people don't need this page. `meadow.make()` builds trees, animals and anything else from simple shapes in a few lines: see [Change anything](change-anything.md). This page is for people who know three.js and want to decide everything.

You can add trees, animals, scenes, skies and anything else without changing MeadowJS. Add them before the scene starts, then use them by name like the ones that come with it.

With the one-file script, everything hangs on `meadow`: `meadow.addTree(…)`. With npm, import it: `import { addTree } from "meadowjs"`.

```html
<script src="meadow.min.js" defer></script>
<script src="my-things.js" defer></script>
<div data-meadow="farm" style="height: 400px"></div>
```

The whole of this page as one working file: [examples/add-ons.html](../examples/add-ons.html).

## The kit

Everything you make gets a `kit`: the simple shapes of three.js (`Group`, `Mesh`, `BoxGeometry`, `SphereGeometry`, `ConeGeometry`, `CylinderGeometry` and more) and a few helpers. Use these rather than your own copy of three.js.

- `kit.mat(color)`: the plain matt colour everything here has
- `kit.shadowy(mesh)`: lets a shape throw a shadow and have shadows fall on it

Sizes: a cow is about 0.5 long, a palm about 2 high. `y` is up, and 0 is the ground.

Use as many small shapes as you like. The ones that don't move are joined into one before drawing.

## A tree

```js
meadow.addTree("pine", (size, seed, kit) => {
  const tree = new kit.Group();
  const trunk = kit.shadowy(new kit.Mesh(new kit.CylinderGeometry(0.04, 0.06, 0.4, 6), kit.mat("#5b3a22")));
  trunk.position.y = 0.2;

  const crown = new kit.Group(); // this part sways in the wind
  for (let i = 0; i < 3; i++) {
    const tier = kit.shadowy(new kit.Mesh(new kit.ConeGeometry(0.34 - i * 0.08, 0.5, 7), kit.mat("#2c5f30")));
    tier.position.y = 0.55 + i * 0.28;
    tier.rotation.y = seed + i; // a little different for each tree
    crown.add(tier);
  }

  tree.add(trunk, crown);
  tree.scale.setScalar(size);
  return { tree, crown };
});
```

It is now mixed in with the other trees. To see only yours: `tune: { kinds: ["pine"] }`. For something low, like a bush, that may stand in front: `addTree("fern", { small: true, make: (size, seed, kit) => … })`.

## An animal

The name is also the word for how many: `tune: { rabbits: 5 }`.

```js
meadow.addAnimal("rabbits", {
  many: { calm: 1, lively: 3, most: 6 }, // for life: "calm", for "lively", and at most
  at: [0.5, -0.4, -1.3], // how far back each one walks: 1 near, -2.4 far

  // build it looking towards +x, feet on the ground
  make: (n, kit) => {
    const fur = kit.mat(n % 2 ? "#b9a48c" : "#e9e2d6");
    const object = new kit.Group();
    const body = kit.shadowy(new kit.Mesh(new kit.SphereGeometry(0.07, 8, 6), fur));
    body.scale.x = 1.4;
    body.position.y = 0.07;
    const head = new kit.Group();
    head.position.set(0.09, 0.12, 0);
    head.add(kit.shadowy(new kit.Mesh(new kit.SphereGeometry(0.04, 7, 5), fur)));
    for (const z of [0.015, -0.015]) {
      const ear = new kit.Mesh(new kit.ConeGeometry(0.012, 0.09, 5), fur);
      ear.position.set(-0.01, 0.07, z);
      head.add(ear);
    }
    object.add(body, head);
    return { object, moving: [head], head }; // list the parts you move yourself
  },

  // optional: how it moves. Leave this out for a plain walk with stops
  move: (rabbit, now) => {
    meadow.kit.stroll(rabbit, now); // walks it about
    rabbit.object.position.y = Math.abs(Math.sin(rabbit.step)) * 0.08 * rabbit.go;
    rabbit.head.rotation.z = (1 - rabbit.go) * Math.sin(now.t * 3 + rabbit.n) * 0.2;
  },
});
```

`meadow.kit.stroll` chooses a spot on dry land, turns, walks there and rests. You can set its pace: `meadow.kit.stroll(rabbit, now, { speed: [0.1, 0.4], pace: 9, rest: [2, 5] })`.

Useful things on every animal: `go` (0 standing, 1 at full pace), `step` (swing legs by its sine), `n` (its number). `now` has `dt`, `t`, `wind` and `rand()`. Use `now.rand()`, never `Math.random()`, so a scene is the same every time.

## A scene

Any of the usual words. What you leave out comes from the plain meadow.

```js
meadow.addScene("farm", { river: "gentle", trees: "few", life: "lively", tune: { cows: 4, rabbits: 5, kinds: ["pine", "mango"] } });
```

## A sky

```js
meadow.addMood("storm", { sky: ["#5b6675", "#7d8894", "#a9b0b5"], sun: "#d9dde0" });
```

Top, middle, and near the hills. Add `night: true` for stars and a moon.

## Anything else

```js
meadow.addPart("fireflies", {
  many: { calm: 8, lively: 20, most: 60 }, // leave this out for something there is just one of
  make: (world, count, kit) => {
    const flies = Array.from({ length: count }, (_, i) => {
      const fly = new kit.Mesh(new kit.SphereGeometry(0.012, 5, 4), new kit.MeshBasicMaterial({ color: "#ffe98a" }));
      world.scene.add(fly);
      return { fly, x: 0, z: 0, i };
    });
    return {
      // the box has a new size: find everyone a place
      layout: () => flies.forEach((f) => {
        f.x = world.xAt((f.i * 0.618) % 1); // 0 to 1 across the box
        f.z = world.zAt(0.8 - ((f.i * 0.37) % 1) * 2.5); // fits tall boxes too
      }),
      // every picture
      step: (dt, t) => flies.forEach((f) => {
        f.fly.position.set(f.x + Math.sin(t * 0.5 + f.i) * 0.3, 0.25 + Math.sin(t * 0.9 + f.i * 2) * 0.12, f.z);
      }),
    };
  },
});
```

`world.inRiver(x, z)` tells you if a spot is in the water. A part may also have `mood(colours)` and `progress(p)`.

`tune: { fireflies: 0 }` leaves it out.

## With TypeScript

Tell it about your new words in `tune`:

```ts
declare module "meadowjs" {
  interface Tune {
    rabbits?: number;
  }
}
```

## Share it

Made something others would like? Put it in a file of its own that calls `meadow.addTree(…)`, or send it to us as part of MeadowJS: see [CONTRIBUTING.md](../CONTRIBUTING.md).
