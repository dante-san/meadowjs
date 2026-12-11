import type { Object3D, Scene, Vector2 } from "three";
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
}

// One part of the scene (the river, the trees…). It is only built when switched on.
export interface Part {
  layout?: () => void; // place things for the box's size
  step?: (dt: number, t: number) => void; // move things
  mood?: (m: Palette) => void; // colours
  progress?: (p: number) => void;
}

export type Thing = Object3D;
