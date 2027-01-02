import { Box3, Group, type ColorRepresentation, type Object3D, type Scene, type Vector2, Vector3 } from "three";
import type { Settings } from "../options";
import type { Palette } from "../land/mood";

// What the parts of a scene share: its size, the wind, where the river runs and where land is dry.
// Depths (z) and screen heights are written for a header strip; `zAt` and `high` stretch them for
// taller boxes, so one set of numbers fits every shape.
export interface World {
  scene: Scene;
  settings: Settings;
  lite: boolean; // phones and older computers: fewer things, smaller shadows
  rand: () => number; // seeded, so the same settings always give the same scene
  viewW: number; // what the camera sees, in scene units
  viewH: number;
  top: number; // screen heights of the box's top and bottom edges
  bottom: number;
  wide: number; // width in strip heights; counts of things follow it
  extra: number; // how much deeper the land is than in a strip (0 in a strip)
  wind: number; // now, 0–1, with gusts
  look: { x: number; y: number }; // where the mouse is, −0.5…0.5 from the middle
  xAt: (f: number) => number; // 0–1 across the box
  zAt: (z: number) => number;
  high: (sy: number) => number;
  temple: { x: number; z: number; scale: number; landing: number; steps: Vector2 } | null;
  sunX: number;
  // the river: its middle line (x, z) from the right edge, the distance along it at each point, and
  // how many points lead to the temple's steps (all of them without a temple)
  line: Vector2[];
  lens: number[];
  toGhat: number;
  riverAt: (d: number, off: number) => { x: number; z: number; dx: number; dz: number; half: number };
  inRiver: (x: number, z: number, margin?: number) => boolean;
  inSand: (x: number, z: number) => boolean;
  meadowFrom: number; // left end of the open meadow, past the temple and the river's last bend
  walk: { min: number; max: number } | null; // where the singers walk
  lanes: { z: number; min: number; max: number }[]; // where animals walk, kept clear of trees
  things: Thing[]; // everything that has a name (see find.ts), our own first, then what was added
  put: (names: string | string[], object: Object3D, more?: Partial<Thing>) => Thing; // stands it in the scene, under its names
  taken: { x: number; z: number; r: number; spot: Place | null }[]; // where someone put something
  blocked: (x: number, z: number, margin?: number) => boolean; // is something standing there?
}

/** A place on the land. What you leave out is chosen for you. */
export interface Spot {
  /** 0 is the left edge, 1 the right. */
  across?: number;
  /** 0 is nearest to us, 1 the foot of the hills. */
  back?: number;
  /** Exactly there, even in the water or inside something else. */
  anywhere?: boolean;
}
/** A place said in words is only about there: it makes room for what stands there already. */
export interface Place extends Spot {
  about?: boolean;
}
/** The depth (for `zAt`) of a `back` from 0 to 1. */
export const depthOf = (back: number) => 0.8 - 3.85 * back;

// One thing with a name. The parts go on placing and turning `object` as they like; what people
// change from outside (hide, jump, glide) happens to the `seat` it stands in, so neither disturbs
// the other.
export interface Thing {
  names: string[]; // its own kind first, then its groups
  object: Object3D;
  seat: Object3D;
  since: number; // 0: ours; more: added by someone, in this order
  base: Vector3; // its usual scale
  size: number;
  r: number; // how much ground it covers
  stands?: boolean; // it can be put anywhere on the land, and turned
  walks?: boolean; // it can be put anywhere, and walks about there
  spot: Place | null; // where someone put it
  turn: number | null; // which way someone turned it
  overRiver?: boolean; // it stands across the water
  gone?: boolean; // taken away
  no?: string[]; // what can't be done with it
  recolor?: (color: ColorRepresentation) => void; // when painting it isn't enough
  resize?: (size: number) => void; // when its scale isn't its own
  grow?: { from: number; left: number; over: number };
  glide?: { from: Vector3; left: number; over: number; fresh: boolean };
  air?: number; // seconds into a jump
}

export function thing(names: string | string[], object: Object3D, more: Partial<Thing> = {}): Thing {
  return { names: [names].flat(), object, seat: object, since: 0, base: object.scale.clone(), size: 1, r: 0.25, spot: null, turn: null, ...more };
}
/** Stands it in a seat of its own. */
export function seated(t: Thing): Thing {
  t.seat = new Group();
  t.seat.add(t.object);
  return t;
}
/** How much ground something covers, as the radius of a circle. */
export function groundOf(object: Object3D) {
  const size = new Box3().setFromObject(object).getSize(new Vector3());
  const r = Math.max(size.x, size.z) / 2;
  return Number.isFinite(r) ? Math.min(1.5, Math.max(0.1, r)) : 0.1;
}

// One part of the scene (the river, the trees…). It is only built when switched on.
export interface Part {
  layout?: () => void; // place things for the box's size
  step?: (dt: number, t: number) => void; // move things
  mood?: (m: Palette) => void; // colours
  progress?: (p: number) => void;
}
