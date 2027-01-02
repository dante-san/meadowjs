import { Sprite, SpriteMaterial } from "three";
import type { Part, World } from "../core/world";
import type { Counts } from "../options";
import { chantTexture, makeDevotee } from "../things/people";

export function devotees(w: World, counts: Counts): Part {
  // Devotees in gerua cloth doing sankirtan in the meadow: they walk slowly as a group, singing
  const SHADES = ["#d9661f", "#c75b12", "#e0803a", "#cf6a1a"];
  const party = (["drum", "arms", "kartal", "arms"] as const).slice(0, counts.singers).map((kind, i) => {
    const d = makeDevotee(kind, SHADES[i]);
    w.put("singers", d.person);
    return { ...d, i };
  });
  const SPOTS = [
    [0, 0],
    [0.46, 0.16],
    [-0.44, 0.12],
    [0.2, -0.22],
  ];
  const walk = { x: 0, dir: 1, wait: 0, yaw: 0.85, placed: false };
  const depth = () => w.zAt(0.42);
  const chants = ["♪ ♫", "हरे कृष्ण"].map((text, i) => {
    const s = new Sprite(new SpriteMaterial({ map: chantTexture(text), transparent: true, opacity: 0, depthWrite: false }));
    s.scale.set(i ? 0.8 : 0.42, i ? 0.2 : 0.105, 1);
    w.scene.add(s);
    return { s, age: 9, x: 0 };
  });
  let chantWait = 2;
  let chantNext = 0;
  const sing = (dt: number, t: number) => {
    const { min, max } = w.walk ?? { min: 0, max: 0 };
    if (walk.wait > 0) walk.wait -= dt;
    else {
      walk.x += walk.dir * 0.07 * dt;
      if (walk.x > max || walk.x < min) {
        walk.x = Math.min(max, Math.max(min, walk.x));
        walk.dir *= -1;
        walk.wait = 5; // sing in one place a while, then walk back
      }
    }
    const want = walk.dir > 0 ? 0.85 : -0.85;
    walk.yaw += (want - walk.yaw) * Math.min(1, dt * 2);
    party.forEach(({ person, body, arms, kind, i }) => {
      const [ox, oz] = SPOTS[i];
      person.position.set(walk.x + ox * walk.dir, 0.012 * Math.abs(Math.sin(t * 4.8 + i)), depth() + oz);
      person.rotation.y = walk.yaw;
      body.rotation.z = 0.1 * Math.sin(t * 2.4 + i);
      arms.forEach((arm, k) => {
        const side = k ? -1 : 1;
        if (kind === "arms") {
          arm.rotation.set(0, 0, side * (2.2 + 0.6 * Math.max(0, Math.sin(t * 2.4 + i + k * 1.6))));
        } else if (kind === "drum") {
          arm.rotation.set(-0.9 + 0.25 * Math.sin(t * 9 + k * 1.6), 0, side * 0.35);
        } else {
          arm.rotation.set(-1.1, 0, side * (0.12 + 0.22 * Math.max(0, Math.sin(t * 7))));
        }
      });
    });
    // the singing, rising and fading over the group
    chantWait -= dt;
    if (chantWait <= 0) {
      const c = chants[chantNext++ % chants.length];
      c.age = 0;
      c.x = walk.x + (w.rand() - 0.5) * 0.3;
      chantWait = 3 + w.rand() * 2;
    }
    chants.forEach((c) => {
      c.age += dt;
      const life = c.age / 3.2;
      c.s.visible = life < 1;
      if (!c.s.visible) return;
      c.s.material.opacity = 0.9 * Math.min(1, life * 4) * Math.min(1, (1 - life) * 3);
      c.s.position.set(c.x, 0.62 + life * 0.35, depth());
    });
  };

  const layout = () => {
    const { min, max } = w.walk ?? { min: 0, max: 0 };
    if (!walk.placed || walk.x < min || walk.x > max) {
      walk.x = min + (max - min) * 0.3;
      walk.placed = true;
    }
  };

  return { layout, step: sing };
}
