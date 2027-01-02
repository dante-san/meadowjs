import { BoxGeometry, type BufferGeometry, type ColorRepresentation, ConeGeometry, CylinderGeometry, Group, Mesh, type MeshStandardMaterial, type Object3D, SphereGeometry } from "three";
import { type Animal, type Gait, type Now, stroll } from "./animals/walk";
import { addAnimal, addTree, fail, named } from "./add";
import { mat, shadowy } from "./core/env";
import { depthOf } from "./core/world";
import { type Many, animals, made, names, trees } from "./registry";

// Building your own things without knowing three.js: simple shapes, in plain words.

/** One shape, or a group of them. Everything you ask of it can be written one after another. */
export interface Shape {
  color(color: ColorRepresentation): this;
  /** How far off the ground (or off the group's middle) its foot is. */
  up(distance: number): this;
  /** Towards us; less than 0 is away from us. */
  front(distance: number): this;
  /** To the right; less than 0 is to the left. */
  right(distance: number): this;
  /** Turns it round on its foot, in degrees. */
  turn(degrees: number): this;
  /** Leans it towards us, in degrees. */
  tilt(degrees: number): this;
  /** Leans it to the left, like the hand of a clock going back, in degrees. */
  roll(degrees: number): this;
  /** Shines by itself, at night too. */
  glow(): this;
  /** Goes round and round, so many times a second: like a wheel facing us, or like a "top". */
  spin(speed?: number, way?: "wheel" | "top"): this;
  /** Bends in the wind. */
  sway(): this;
  /** Goes gently up and down. */
  bob(): this;
  /** Swings from its top: a bell, or the leg of something that walks. */
  swing(): this;
}
/** Shapes that belong together, and turn and move as one. */
export interface Shapes extends Shape {
  box(width: number, height: number, depth: number): Shape;
  ball(radius: number): Shape;
  cone(radius: number, height: number): Shape;
  cylinder(radius: number, height: number, topRadius?: number): Shape;
  /** A roof with two slopes. Its triangle faces us; `turn(90)` shows a slope instead. */
  roof(width: number, height: number, depth: number): Shape;
  group(): Shapes;
}

export interface Making {
  /** "tree": mixed in with the other trees. "animal": walks about the meadow. */
  as?: "tree" | "animal";
  /** A tree low enough to stand in front. */
  small?: boolean;
  /** How many animals there are. Default { calm: 1, lively: 2, most: 6 }. */
  many?: Many;
  /** How far back each animal walks, 0 to 1, in turn. */
  back?: number[];
  /** How fast an animal walks; 1 is a slow cow. */
  speed?: number;
  /** An animal that hops, this high. */
  hop?: number;
}

type Build = (shapes: Shapes, n: number) => void;
type Move = (now: Now, animal?: Animal) => void;
const RAD = Math.PI / 180;

function shapes(build: Build, n: number) {
  const object = new Group();
  const moving = new Set<Object3D>();
  const moves: Move[] = [];
  const ready: (() => void)[] = []; // what has to wait until everything is said
  let legs = 0;

  const shape = (o: Object3D, height = 0): Shape => {
    o.rotation.order = "YXZ";
    const move = (by: () => Move) => {
      moving.add(o);
      ready.push(() => moves.push(by())); // by then it stands where it belongs
      return self;
    };
    const paint = (change: (m: MeshStandardMaterial) => void) => {
      o.traverse((m) => void ((m as Mesh).isMesh && change((m as Mesh).material as MeshStandardMaterial)));
      return self;
    };
    const self: Shape = {
      color: (c) => paint((m) => {
        m.color.set(c);
        if (m.emissiveIntensity !== 1) m.emissive.set(c);
      }),
      up: (d) => ((o.position.y = d), self),
      front: (d) => ((o.position.z = d), self),
      right: (d) => ((o.position.x = d), self),
      turn: (d) => ((o.rotation.y = d * RAD), self),
      tilt: (d) => ((o.rotation.x = d * RAD), self),
      roll: (d) => ((o.rotation.z = d * RAD), self),
      glow: () => paint((m) => {
        m.emissive.copy(m.color);
        m.emissiveIntensity = 0.8;
      }),
      spin: (speed = 0.2, way = "wheel") => move(() => ({ dt }) => void (o.rotation[way === "top" ? "y" : "z"] += dt * speed * 2 * Math.PI)),
      sway: () => move(() => {
        const { x, z } = o.rotation;
        return ({ t, wind }) => {
          o.rotation.x = x + Math.sin(t * 1.7 + n * 2) * 0.012 * wind;
          o.rotation.z = z - wind * 0.07 + Math.sin(t * 2.3 + n) * 0.02 * (0.3 + wind);
        };
      }),
      bob: () => move(() => {
        const { y } = o.position;
        return ({ t }) => void (o.position.y = y + Math.sin(t * 1.6 + n) * 0.03);
      }),
      swing: () => {
        const side = [1, -1, -1, 1][legs++ % 4]; // legs go in turn: front left with back right
        return move(() => {
          // it hangs from its top
          if (height) {
            (o as Mesh).geometry.translate(0, -height, 0);
            o.position.y += height;
          }
          const { z } = o.rotation;
          return ({ t }, a) => void (o.rotation.z = z + (a ? Math.sin(a.step) * 0.5 * a.go * side : Math.sin(t * 2 + n) * 0.25));
        });
      },
    };
    return self;
  };

  const within = (group: Group): Shapes => {
    // every shape stands on its foot
    const add = (geometry: BufferGeometry, height: number, foot = height / 2) => {
      const mesh = shadowy(new Mesh(geometry.translate(0, foot, 0), mat("#d9c7a8")));
      group.add(mesh);
      return shape(mesh, height);
    };
    return Object.assign(shape(group) as Shapes, {
      box: (w: number, h: number, d: number) => add(new BoxGeometry(w, h, d), h),
      ball: (r: number) => add(new SphereGeometry(r, 10, 7), r * 2),
      cone: (r: number, h: number) => add(new ConeGeometry(r, h, 8), h),
      cylinder: (r: number, h: number, top = r) => add(new CylinderGeometry(top, r, h, 8), h),
      // a cylinder with three sides, lying down, is a roof
      roof: (w: number, h: number, d: number) =>
        add(new CylinderGeometry(1, 1, 1, 3).rotateX(-Math.PI / 2).scale(w / Math.sqrt(3), h / 1.5, d), h, h / 3),
      group: () => {
        const inner = new Group();
        group.add(inner);
        return within(inner);
      },
    });
  };
  const inside = new Group();
  object.add(inside);
  build(within(inside), n);
  ready.forEach((act) => act());
  return { object, inside, moving: [...moving], act: (now: Now, a?: Animal) => moves.forEach((m) => m(now, a)) };
}

/**
 * Builds something of your own from simple shapes. Every shape stands on the ground until you lift it.
 *
 * meadow.make("hut", (hut) => {
 *   hut.box(0.6, 0.4, 0.5).color("#c98b5a");
 *   hut.roof(0.8, 0.3, 0.6).color("#8a5a2b").up(0.4);
 * });
 * scene.add("hut", { across: 0.7 });
 */
export function make(name: string, build: Build, { as, small, many = { calm: 1, lively: 2, most: 6 }, back = [0.1, 0.35, 0.55], speed = 1, hop = 0 }: Making = {}) {
  named(name);
  if (typeof build !== "function") fail(`"${name}" needs a function that builds it: (thing) => { thing.box(1, 1, 1); }.`);
  if (as !== undefined && as !== "tree" && as !== "animal") fail(`"${name}" can be built as "tree" or "animal", or as neither.`);
  if (!Object.hasOwn(as === "tree" ? trees : as ? animals : made, name) && names().includes(name)) fail(`there is already something called "${name}". Choose another name.`);
  if (as === "animal") {
    if (!Array.isArray(back) || !back.length) fail(`"${name}" needs to know how far back it walks: back: [0.1, 0.5].`);
    const gait: Partial<Gait> = { speed: [0.15 * speed, 0.15 * speed], pace: 5 * Math.sqrt(speed) };
    addAnimal(name, {
      many,
      at: back.map(depthOf),
      make: (n) => {
        const built = shapes(build, n);
        return { ...built, moving: [built.inside, ...built.moving] };
      },
      move: (a, now) => {
        stroll(a, now, gait);
        a.inside.position.y = hop * a.go * Math.abs(Math.sin(a.step));
        a.act(now, a);
      },
    });
    return;
  }
  if (as === "tree") {
    addTree(name, {
      small,
      make: (size, seed) => {
        const { object, inside, moving, act } = shapes(build, seed);
        object.scale.setScalar(size);
        // the parts said to sway do; if none is, the whole tree does, a little
        return { tree: object, crown: moving.length ? undefined : inside, moving, step: act };
      },
    });
    return;
  }
  made[name] = {
    make: (size, n) => {
      const { object, moving, act } = shapes(build, n);
      object.scale.setScalar(size);
      return { tree: object, moving, step: act };
    },
  };
}
