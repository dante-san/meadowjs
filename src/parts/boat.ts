import { Mesh, MeshBasicMaterial, RingGeometry, type Vector2, Vector3 } from "three";
import type { Part, World } from "../core/world";
import { makeBoat } from "../things/boat";

export function boatman(w: World): Part {
  // The boat on the river: progress() says where it is (0 upstream … 1 at the temple's
  // steps, or the far end). Until that is first called it rows slowly up and down by itself.
  const { boat, man, oars, arms: rowArms, tips } = makeBoat();
  w.put("boat", boat);
  const voyage = { auto: true, rest: 8, p: 0.35, target: 0.35, speed: 0, row: 0, idle: 5, phase: 0, dir: 1, yaw: Math.PI, path: [] as Vector2[], lens: [0], total: 1, wasIn: false };
  const ripples = [0, 1, 2, 3, 4, 5].map(() => {
    const m = new Mesh(new RingGeometry(0.03, 0.042, 16), new MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    w.scene.add(m);
    return { m, age: 9 };
  });
  let nextRipple = 0;
  const tipAt = new Vector3();
  // the spot (x, z) and the way along (dx, dz) at fraction p of the boat's path
  const along = (p: number) => {
    const d = Math.min(1, Math.max(0, p)) * voyage.total;
    const { path, lens } = voyage;
    let i = 1;
    while (i < path.length - 1 && lens[i] < d) i++;
    const a = path[i - 1];
    const b = path[i];
    const f = Math.min(1, Math.max(0, (d - lens[i - 1]) / (lens[i] - lens[i - 1] || 1)));
    return { x: a.x + (b.x - a.x) * f, z: a.y + (b.y - a.y) * f, dx: b.x - a.x, dz: b.y - a.y };
  };
  const rowBoat = (dt: number, t: number) => {
    if (voyage.path.length < 2) return;
    if (voyage.auto && voyage.p === voyage.target) {
      voyage.rest -= dt;
      if (voyage.rest <= 0) {
        voyage.target = voyage.p < 0.5 ? 1 : 0.05;
        voyage.speed = 0.16;
        voyage.rest = 10;
      }
    }
    let rowing = voyage.row > 0;
    if (voyage.p !== voyage.target) {
      const step = (voyage.speed * dt) / voyage.total;
      const left = voyage.target - voyage.p;
      voyage.dir = Math.sign(left);
      voyage.p = Math.abs(left) <= step ? voyage.target : voyage.p + voyage.dir * step;
      rowing = true;
    } else if (voyage.p < 0.999) {
      voyage.idle -= dt; // now and then a slow stroke, to hold the boat against the current
      if (voyage.idle <= 0) {
        voyage.row = 1.5;
        voyage.idle = 6 + w.rand() * 4;
      }
    }
    voyage.row = Math.max(0, voyage.row - dt);
    const at = along(voyage.p);
    const back = voyage.dir < 0 && voyage.p !== voyage.target;
    const want = back ? Math.atan2(at.dz, -at.dx) : Math.atan2(-at.dz, at.dx);
    let turn = want - voyage.yaw;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    voyage.yaw += turn * Math.min(1, dt * 3);
    boat.position.set(at.x, 0.004 * Math.sin(t * 1.7), at.z);
    boat.rotation.set(0, voyage.yaw, 0.03 * Math.sin(t * 1.3));
    // the stroke: oars swing forward out of the water, dip in and pull back; he leans with them
    if (rowing) voyage.phase += dt * 4.2;
    const ph = voyage.phase;
    const pull = rowing ? Math.sin(ph) : -0.6;
    const sweep = rowing ? 0.55 * Math.cos(ph) : 0.1;
    const dip = 0.3 + 0.12 * pull;
    oars.forEach(({ pivot, side }) => {
      pivot.rotation.set(side * dip, side * sweep, 0);
    });
    rowArms.forEach((arm, i) => (arm.rotation.y = (i ? -1 : 1) * sweep * 0.8));
    man.rotation.z = rowing ? -0.22 * Math.cos(ph) : 0;
    // a ripple from each blade as it goes in
    const isIn = rowing && pull > 0.2;
    if (isIn && !voyage.wasIn) {
      tips.forEach((tip) => {
        tip.getWorldPosition(tipAt);
        const r = ripples[nextRipple++ % ripples.length];
        r.m.position.set(tipAt.x, 0.016, tipAt.z);
        r.age = 0;
        r.m.visible = true;
      });
    }
    voyage.wasIn = isIn;
    ripples.forEach((r) => {
      if (!r.m.visible) return;
      r.age += dt;
      r.m.scale.setScalar(1 + r.age * 2.2);
      r.m.material.opacity = Math.max(0, 0.55 * (1 - r.age / 1.4));
      if (r.age > 1.4) r.m.visible = false;
    });
  };
  const progress = (p: number) => {
    p = Math.min(1, Math.max(0, p));
    if (voyage.auto) {
      voyage.auto = false;
      voyage.p = p;
      voyage.target = p;
      return;
    }
    if (p === voyage.target) return;
    const dist = Math.abs(p - voyage.p) * voyage.total;
    voyage.target = p;
    voyage.speed = dist / Math.max(2.5, dist / 0.35); // at least a few strokes, never in a hurry
    voyage.row = Math.max(voyage.row, 2.5);
  };

  const layout = () => {
    // the boat's way: from just inside the right edge along the river to the ghat's steps
    // (it ties up a little upstream of G, by the post, clear of the bamboo walkway)
    let stop = w.toGhat - 1;
    for (let d = 0; w.temple && stop > 1 && d < 0.68; stop--) d += w.line[stop].distanceTo(w.line[stop - 1]);
    voyage.path = w.line.slice(0, stop + 1).filter((q) => Math.abs(q.x) < w.viewW / 2 - 0.4);
    voyage.lens = [0];
    for (let i = 1; i < voyage.path.length; i++) voyage.lens.push(voyage.lens[i - 1] + voyage.path[i].distanceTo(voyage.path[i - 1]));
    voyage.total = voyage.lens[voyage.lens.length - 1] || 1;
  };

  return { layout, step: rowBoat, progress };
}
