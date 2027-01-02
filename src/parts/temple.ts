import { Group, Vector2 } from "three";
import type { Part, World } from "../core/world";
import { RIVER_W } from "../river/shape";
import { GHAT_H, GHAT_STEPS, GHAT_TREAD, makeGhat } from "../things/ghat";
import { makeDevotee } from "../things/people";
import { makeTemple } from "../things/temple";
import { makeTulsi } from "../things/tulsi";

// The temple is big and stands well forward; turned fairly side-on so its tower (flag under the top
// edge) and its ghat steps (above the bottom edge) both fit in the strip
const TEMPLE_SCALE = 0.84;
const TEMPLE_Z = -0.45;
export const TEMPLE_TURN = -0.3; // seen from its front-left side, halls and entrance towards the right

// where it stands across the box: never so far left that its tower is cut off
export const templeX = (w: World) => Math.max(w.xAt(w.settings.templeAt), w.xAt(0) + (w.extra ? 1.25 : 0.9) * w.settings.templeSize);

// The temple on its ghat, with a devotee doing aarti to the river
export function templeOnGhat(w: World): Part {
  const scale = TEMPLE_SCALE * w.settings.templeSize;
  const { temple, waveFlag } = makeTemple();
  temple.scale.setScalar(scale);
  const { ghat, landing } = makeGhat(scale, w.settings.river ? RIVER_W * w.settings.riverWidth : 0);
  w.put("temple", new Group().add(temple, ghat));
  const aarti = w.settings.counts.singers && !w.lite ? makeDevotee("aarti", "#d9661f") : null;
  if (aarti) {
    aarti.person.position.set(landing.x - GHAT_STEPS * GHAT_TREAD - 0.1, GHAT_H, landing.z - 0.12);
    aarti.person.rotation.y = Math.PI / 2;
    ghat.add(aarti.person);
  }
  let flagTime = 0;

  return {
    layout: () => {
      const x = templeX(w);
      const z = w.zAt(TEMPLE_Z);
      temple.position.set(x, GHAT_H, z);
      temple.rotation.y = TEMPLE_TURN;
      ghat.position.set(x, 0, z);
      ghat.rotation.y = TEMPLE_TURN;
      ghat.updateMatrixWorld(true);
      const land = ghat.localToWorld(landing.clone());
      w.temple = { x, z, scale, landing: landing.x, steps: new Vector2(land.x, land.z) };
      w.meadowFrom = land.x + 1.2; // the river, if any, moves this past its last bend
    },
    step: (dt, t) => {
      flagTime += dt * (0.6 + 0.7 * w.wind);
      waveFlag(flagTime);
      // aarti: the lamp goes round in slow circles
      aarti?.arms[0].rotation.set(-1.25 + 0.3 * Math.sin(t * 1.4), 0, 0.3 * Math.cos(t * 1.4));
      aarti?.arms[1].rotation.set(-0.3, 0, -0.15);
    },
  };
}

// Tulsi pots on the meadow just past the bend, stepping right if the water is near
export function tulsiPots(w: World): Part {
  const pots = [0, 1, 2].map(() => {
    const pot = makeTulsi();
    return w.put("tulsi", pot, { stands: true });
  });
  return {
    layout: () => {
      const z = w.zAt(0.95) - Math.min(0.4, w.extra * 0.3);
      pots.forEach(({ object: pot, spot }, i) => {
        pot.rotation.y = Math.PI / 4;
        if (spot) return; // someone chose its place
        let x = w.meadowFrom + 0.1 + i * 0.3;
        while (w.inRiver(x, z, 0.2)) x += 0.3;
        pot.position.set(x, 0, z);
      });
    },
  };
}
