import { Box3, type Camera, Vector3 } from "three";
import type { Thing } from "./world";

const LEAST = 24; // pixels: small things can still be tapped with a finger
const box = new Box3();
const corner = new Vector3();

/** Which of these things is at (x, y) of a picture `width` × `height` pixels big: the nearest to us. */
export function hit(things: Iterable<Thing>, camera: Camera, x: number, y: number, width: number, height: number): Thing | null {
  let best: Thing | null = null;
  let nearest = -Infinity;
  camera.updateMatrixWorld();
  for (const t of things) {
    if (!t.seat.visible || !t.object.visible) continue;
    box.setFromObject(t.seat);
    if (box.isEmpty() || box.max.z <= nearest) continue;
    let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
      left = Math.min(left, ((corner.x + 1) / 2) * width);
      right = Math.max(right, ((corner.x + 1) / 2) * width);
      top = Math.min(top, ((1 - corner.y) / 2) * height);
      bottom = Math.max(bottom, ((1 - corner.y) / 2) * height);
    }
    const dx = Math.max(0, (LEAST - (right - left)) / 2);
    const dy = Math.max(0, (LEAST - (bottom - top)) / 2);
    if (x < left - dx || x > right + dx || y < top - dy || y > bottom + dy) continue;
    best = t;
    nearest = box.max.z;
  }
  return best;
}

// What belongs to the page: a click on it is never for the scene
const PAGE = "a,button,input,select,textarea,label,summary,option,video,audio,iframe,[role=button],[role=link],[contenteditable],[onclick]";
export const onPage = (target: EventTarget | null) => target instanceof Element && Boolean(target.closest(PAGE));
