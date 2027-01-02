import { type Build, animalOf, thingOf, treeOf } from "./core/shapes";

// Ready-made things: `scene.add("a red house on the left")`. They are only there when someone asks
// for them. Each is built the way anyone can build their own (see docs/change-anything.md). The colour
// people give goes to what covers most of it, so the walls of a house, not its roof.

const house: Build = (all, n) => {
  const house = all.group().turn(n % 2 ? 24 : -24);
  house.box(0.8, 0.5, 0.64).color("#ecdcb8");
  house.roof(0.96, 0.4, 0.74).up(0.48).color("#a4552f");
  house.box(0.1, 0.34, 0.1).right(0.24).front(-0.16).up(0.56).color("#8d5a44");
  house.box(0.15, 0.29, 0.03).front(0.32).color("#6b4226");
  for (const x of [0.26, -0.26]) {
    house.box(0.15, 0.15, 0.03).right(x).up(0.2).front(0.32).color("#fdf6e3");
    house.box(0.11, 0.11, 0.04).right(x).up(0.22).front(0.32).color("#7fb2c9");
    house.box(0.03, 0.14, 0.16).right(x * 1.54).up(0.2).color("#7fb2c9");
  }
};

const hut: Build = (hut) => {
  hut.cylinder(0.3, 0.36).color("#c99a63");
  hut.cone(0.44, 0.36).up(0.32).color("#b58f3f");
  hut.cone(0.2, 0.2).up(0.53).color("#9c7a33");
  hut.box(0.15, 0.25, 0.05).front(0.28).color("#4a2f1c");
};

const windmill: Build = (all, n) => {
  const mill = all.group().turn(-16);
  mill.cylinder(0.24, 0.95, 0.14).color("#efe4d0");
  mill.cone(0.18, 0.2).up(0.94).color("#a4552f");
  mill.box(0.13, 0.24, 0.05).front(0.22).color("#6b4226");
  mill.box(0.08, 0.1, 0.05).front(0.18).up(0.5).color("#7fb2c9");
  const sails = mill.group().up(0.92).front(0.24).roll(n * 40 + 20).spin(0.08);
  for (let i = 0; i < 4; i++) {
    const sail = sails.group().roll(i * 90);
    sail.box(0.025, 0.56, 0.02).color("#6b4226");
    sail.box(0.12, 0.4, 0.01).up(0.14).right(0.05).color("#fdf6e3");
  }
};

const bridge: Build = (bridge) => {
  const PLANKS = 11;
  for (let i = 0; i < PLANKS; i++) {
    const x = (i / (PLANKS - 1)) * 2 - 1; // -1 to 1, with the highest plank in the middle
    bridge.box(0.17, 0.04, 0.4).right(x * 0.74).up(0.27 * (1 - x * x)).roll(-x * 36).color(i % 2 ? "#a8703f" : "#9b6637");
    for (const z of [0.19, -0.19]) {
      if (i % 2 === 0) bridge.box(0.03, 0.2, 0.03).right(x * 0.74).up(0.27 * (1 - x * x)).front(z).color("#6b4226");
      bridge.box(0.17, 0.025, 0.035).right(x * 0.74).up(0.27 * (1 - x * x) + 0.19).roll(-x * 36).front(z).color("#6b4226");
    }
  }
};

const fence: Build = (fence) => {
  for (let i = 0; i < 6; i++) {
    fence.box(0.05, 0.24, 0.03).right(i * 0.22 - 0.55).color("#f4ead6");
    fence.cone(0.034, 0.05).right(i * 0.22 - 0.55).up(0.24).color("#f4ead6");
  }
  for (const y of [0.07, 0.17]) fence.box(1.24, 0.035, 0.02).up(y).front(-0.02).color("#f4ead6");
};

const well: Build = (well) => {
  well.cylinder(0.19, 0.2).color("#9a948a");
  well.cylinder(0.21, 0.04).up(0.19).color("#8a847b");
  well.cylinder(0.15, 0.01).up(0.226).color("#2c4a58");
  for (const x of [0.17, -0.17]) well.box(0.03, 0.36, 0.03).right(x).up(0.2).color("#6b4226");
  well.box(0.34, 0.025, 0.025).up(0.44).color("#6b4226");
  well.cylinder(0.035, 0.07, 0.045).up(0.3).color("#8a5a2b");
  well.roof(0.32, 0.15, 0.5).up(0.54).turn(90).color("#a4552f");
};

const rocks: Build = (rocks, n) => {
  const heap = rocks.group().turn(n * 70);
  heap.ball(0.16).up(-0.1).turn(20).color("#9a948a");
  heap.ball(0.1).up(-0.05).right(0.19).front(0.06).color("#a8a297");
  heap.ball(0.07).up(-0.03).right(-0.16).front(0.1).color("#8f897f");
};

const pine: Build = (pine, n) => {
  pine.cylinder(0.05, 0.4).color("#5b3a22");
  const crown = pine.group().sway();
  for (let i = 0; i < 4; i++) crown.cone(0.36 - i * 0.075, 0.46).up(0.28 + i * 0.25).turn(n * 50 + i * 30).color(i % 2 ? "#2c5f30" : "#336b38");
};

const sheep: Build = (sheep, n) => {
  const face = n % 4 === 3 ? "#f1e7d8" : "#3a3230";
  sheep.ball(0.12).up(0.09).right(-0.04).color("#f6f1e6");
  sheep.ball(0.11).up(0.1).right(0.05).color("#f6f1e6");
  sheep.ball(0.055).up(0.18).right(0.17).color(face);
  for (const z of [0.045, -0.045]) sheep.box(0.02, 0.02, 0.05).up(0.24).right(0.15).front(z).color(face);
  for (const x of [0.07, -0.07]) for (const z of [0.05, -0.05]) sheep.cylinder(0.014, 0.14).right(x).front(z).color(face).swing();
};

const rabbit: Build = (rabbit, n) => {
  const fur = ["#b9a48c", "#e9e2d6", "#8d7a66"][n % 3];
  rabbit.ball(0.075).right(-0.03).color(fur);
  rabbit.ball(0.06).up(0.01).right(0.03).color(fur);
  rabbit.ball(0.045).up(0.085).right(0.085).color(fur);
  rabbit.ball(0.025).up(0.05).right(-0.1).color("#fffaf0");
  for (const z of [0.018, -0.018]) rabbit.cone(0.014, 0.1).up(0.155).right(0.075).front(z).roll(12).color(fur);
};

const NONE = { calm: 0, lively: 0, most: 6 }; // none by themselves, and up to this many with `tune`

export const READY_THINGS = { house: thingOf(house), hut: thingOf(hut), windmill: thingOf(windmill), bridge: thingOf(bridge, { overRiver: true }), fence: thingOf(fence), well: thingOf(well), rocks: thingOf(rocks) };
export const READY_TREES = { pine: { ...treeOf(pine), asked: true } };
export const READY_ANIMALS = { sheep: animalOf(sheep, { many: NONE, speed: 1.4 }), rabbits: animalOf(rabbit, { many: NONE, speed: 2.2, hop: 0.09 }) };
