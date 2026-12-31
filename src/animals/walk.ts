import type { Object3D } from "three";

/** What the scene keeps for every animal. */
export interface Animal {
  object: Object3D;
  /** Its number among its kind, from 0. */
  n: number;
  /** Where it is along its way, which runs from `min` to `max`. */
  x: number;
  min: number;
  max: number;
  /** How far back it walks. */
  depth: number;
  /** Where it is going. */
  target: number;
  /** Seconds left to stand still. */
  wait: number;
  /** Which way it looks: -0.35 right, -2.8 left, in a three-quarter view. */
  yaw: number;
  /** 0 standing … 1 at full pace. */
  go: number;
  /** Goes up as it walks; swing the legs by its sine. */
  step: number;
}
/** This moment, for things that move. */
export interface Now {
  /** Seconds since the last picture, and since the start. */
  dt: number;
  t: number;
  /** 0 to 1, with gusts. */
  wind: number;
  /** Use this, never Math.random(), so a scene is the same every time. */
  rand: () => number;
}

/** Turns smoothly towards a heading, the shortest way round. */
export const turnTo = (from: number, to: number, k: number) => {
  let d = to - from;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return from + d * Math.min(1, k);
};

/** The heading for walking right (dx ≥ 0) or left, seen from three quarters. */
export const heading = (dx: number) => (dx >= 0 ? -0.35 : -Math.PI + 0.35);

/** A new spot along its way. If that is less than `far` away, one `hop` away instead. */
export const newTarget = (a: Animal, rand: () => number, far: number, hop = far) => {
  const span = a.max - a.min;
  let x = a.min + rand() * span;
  if (Math.abs(x - a.x) < far) x = a.x < a.min + span / 2 ? a.x + hop : a.x - hop;
  return Math.min(a.max, Math.max(a.min, x));
};

const GAIT = {
  speed: [0.15, 0.15], // setting off, and at full pace
  pace: 6, // how fast the legs go
  rest: [3, 6], // stands still for this long, and up to this much longer
  far: 0.5, // walks at least about this far …
  hop: 0.5, // … or else this far
  turn: 3, // how fast it turns
  start: 2.5, // how fast it gets going
  stop: 3, // and stands still again
  near: 0.03, // this close is there
};
export type Gait = typeof GAIT;

/** The usual walk: stand a while, choose a spot, turn, walk there. Changes x, yaw, go and step. */
export function stroll(a: Animal, { dt, rand }: Now, gait: Partial<Gait> = {}) {
  const g = { ...GAIT, ...gait };
  if (a.wait > 0) {
    a.wait -= dt;
    a.go = Math.max(0, a.go - dt * g.stop);
    if (a.wait <= 0) a.target = newTarget(a, rand, g.far, g.hop);
    return;
  }
  const dx = a.target - a.x;
  const want = heading(dx);
  a.yaw = turnTo(a.yaw, want, dt * g.turn);
  if (Math.abs(dx) < g.near) {
    a.wait = g.rest[0] + rand() * g.rest[1];
  } else if (Math.abs(want - a.yaw) < 0.3) {
    const speed = g.speed[0] + (g.speed[1] - g.speed[0]) * a.go;
    a.x += Math.sign(dx) * Math.min(Math.abs(dx), speed * dt);
    a.step += dt * g.pace;
    a.go = Math.min(1, a.go + dt * g.start);
  }
}
