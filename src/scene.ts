import { AdditiveBlending, BufferGeometry, Color, DirectionalLight, DoubleSide, Group, HemisphereLight, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, OrthographicCamera, PCFSoftShadowMap, PlaneGeometry, RingGeometry, Scene, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, Vector2, Vector3, WebGLRenderer } from "three";
import { CAM_DIST, CAM_TILT, TARGET, VIEW_H, mat, shadowy, yAt } from "./core/env";
import { readMood } from "./land/mood";
import { RANGE_W, cloudTexture, glowTexture, makeBird, makeRange, mistTexture, paintRange } from "./land/sky";
import { RIVER_FAR, RIVER_NEAR, RIVER_W, riverBends, riverGeometry, riverShape, sandGeometry } from "./river/shape";
import { makeCow, makeDeer, makePeacock } from "./things/animals";
import { makeBoat } from "./things/boat";
import { GHAT_H, GHAT_STEPS, GHAT_TREAD, makeGhat } from "./things/ghat";
import { flowerGeometry, grassGeometry, leafGeometry, makeButterfly, makeLeafClump } from "./things/ground";
import { chantTexture, makeDevotee } from "./things/people";
import { makeTemple } from "./things/temple";
import { MEADOW_TREES, TREE_MAKERS, makeBanana, makeBush, makeTree, makeTulsi } from "./things/trees";
import { PAD_GEO, PETAL_GEO, makeDiya, makeDuck, makeEgret } from "./things/water";

// The temple is big and stands well forward; turned fairly side-on so its tower (flag under the top
// edge) and its ghat steps (above the bottom edge) both fit in the strip
export const TEMPLE_SCALE = 0.84;
export const TEMPLE_Z = -0.45;
export const TEMPLE_TURN = -0.3; // seen from its front-left side, halls and entrance towards the right
export const SUN_Z = -17.5; // behind every cloud, so clouds pass in front of the sun

// Far to near. foot/top are screen heights (-1.8 … 1.8) with the camera straight on.
export const RANGES = [
  { z: -15, foot: 0.0, top: 1.45, step: 0.5, seed: 1.3, peaks: 0.75, color: "#8391b8", haze: 0.2 },
  { z: -11.5, foot: 0.0, top: 0.95, step: 0.42, seed: 4.1, peaks: 0.45, color: "#6a86a0", haze: 0.1 },
  { z: -8, foot: 0.0, top: 0.6, step: 0.36, seed: 7.7, peaks: 0.15, color: "#5f8a6c", haze: 0.04 },
];

// lite: phones and older devices – 30 frames a second, no edge smoothing, normal pixel sharpness,
// smaller shadows, less grass and fewer leaves. onSlow: called if even that is too much, so the
// header can show the drawn temple instead.
export function createVrindavan(
  canvas: HTMLCanvasElement,
  { animate = true, templeAt = 0.06, lite = false, onSlow }: { animate?: boolean; templeAt?: number; lite?: boolean; onSlow?: () => void } = {},
) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: !lite, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.outputColorSpace = SRGBColorSpace;

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100);

  // Light: soft sky light plus the sun, which casts the shadows
  const hemi = new HemisphereLight("#fff1d6", "#5b7f3a", 1.4);
  scene.add(hemi);
  const sunLight = new DirectionalLight("#fff4d6", 2.4);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(lite ? 512 : 1024, lite ? 512 : 1024);
  sunLight.shadow.bias = -0.0008;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight, sunLight.target);

  // Ground and river
  const ground = shadowy(new Mesh(new PlaneGeometry(96, 6), mat("#86b55a")), false, true);
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = -0.2;
  scene.add(ground);
  // the river: in from the right far back, then it bends round towards us past the temple's ghat
  // (its shape is made in layout, as it depends on the width)
  const river = new Mesh(new BufferGeometry(), mat("#5aa7c8", { roughness: 0.25, metalness: 0.15, flatShading: false, side: DoubleSide }));
  river.receiveShadow = true;
  scene.add(river);
  const sand = new Mesh(new BufferGeometry(), mat("#e6d2a8", { flatShading: false }));
  sand.receiveShadow = true;
  scene.add(sand);

  // Mountains with mist between them, and clouds: some low, in front of the far peaks so those
  // rise above them, some high in the sky
  const ranges = RANGES.map((spec) => {
    const r = makeRange(spec);
    scene.add(r.mesh);
    return { ...r, spec, color: new Color(spec.color) };
  });
  const mistMat = new MeshBasicMaterial({ map: mistTexture(), transparent: true, depthWrite: false });
  [
    [-13.2, 0.1, 0.8],
    [-9.8, 0.1, 0.55],
  ].forEach(([z, from, to]) => {
    const h = (to - from) / Math.cos(CAM_TILT);
    const m = new Mesh(new PlaneGeometry(RANGE_W, h), mistMat);
    m.position.set(0, yAt((from + to) / 2, z), z);
    scene.add(m);
  });
  const clouds = [];
  for (let i = 0; i < 9; i++) {
    const low = i % 3 !== 2;
    const material = new SpriteMaterial({ map: cloudTexture(i), transparent: true, depthWrite: false });
    const sprite = new Sprite(material);
    const z = low ? -13.6 : -16;
    clouds.push({
      sprite,
      z,
      sy: low ? 0.6 + ((i * 7) % 5) * 0.07 : 1.3 + (i % 2) * 0.25,
      x: 0,
      start: (i * 0.618) % 1,
      speed: 0.05 + ((i * 3) % 5) * 0.015,
      size: 2.2 + ((i * 5) % 4) * 0.5,
    });
    scene.add(sprite);
  }

  // Sun in the sky (a sphere and a glow), placed far behind everything
  const sunGroup = new Group();
  const sunBall = new Mesh(new SphereGeometry(0.28, 20, 14), new MeshLambertMaterial({ color: "#fff7d6", emissive: "#fff2c0" }));
  const glow = new Sprite(new SpriteMaterial({ map: glowTexture(), color: "#fde68a", blending: AdditiveBlending, depthWrite: false, transparent: true }));
  glow.scale.setScalar(2);
  sunGroup.add(glow, sunBall);
  scene.add(sunGroup);

  const { temple, waveFlag } = makeTemple();
  temple.scale.setScalar(TEMPLE_SCALE);
  scene.add(temple);
  const { ghat, landing } = makeGhat(TEMPLE_SCALE);
  scene.add(ghat);
  let riverLine = []; // the river's middle line (Vector2 x, z), from the right edge
  let toGhat = 0; // how many of its points lead from the right edge to the ghat
  let riverW = []; // its width at each of those points
  let riverShift = []; // and how far its middle is pushed sideways there (towards the outside of a bend)
  let sandSpots = []; // round spots covering the sandbanks
  const inSand = (x, z) => sandSpots.some((q) => Math.hypot(x - q.x, z - q.z) < q.r);
  // is (x, z) in the water? (or within `margin` of it)
  const inRiver = (x, z, margin = 0.06) => {
    for (let i = 1; i < riverLine.length; i++) {
      const a = riverLine[i - 1];
      const b = riverLine[i];
      const off = Math.max(Math.abs(riverShift[i - 1]), Math.abs(riverShift[i]));
      const dx = b.x - a.x;
      const dz = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.y) * dz) / (dx * dx + dz * dz || 1)));
      const r = (riverW[i - 1] + t * (riverW[i] - riverW[i - 1])) / 2 + off + margin;
      if (Math.hypot(x - a.x - t * dx, z - a.y - t * dz) < r) return true;
    }
    return false;
  };

  const trees = [];
  const birds = [];
  // the meadow's trees, of many kinds and sizes (fewer in lite mode)
  MEADOW_TREES.slice(0, lite ? 14 : MEADOW_TREES.length).forEach(([kind, size], i) => {
    const t = TREE_MAKERS[kind](size, i);
    scene.add(t.tree);
    trees.push({ ...t, kind, slot: i });
  });
  // a few small trees on the temple's side of the river, low and to the sides (half in lite mode)
  const grove = [];
  for (let i = 0; i < (lite ? 2 : 4); i++) {
    const t = [makeBanana, makeTree, makeBanana, makeBush][i](i % 2 ? 0.6 : 0.95, i + 3);
    scene.add(t.tree);
    grove.push({ ...t, slot: 14 + i });
  }
  const tulsis = [];
  for (let i = 0; i < 3; i++) {
    const t = makeTulsi();
    scene.add(t);
    tulsis.push(t);
  }
  // the white cow in front, the brown one behind, on dry land between the river's bends
  const cows = [
    ["#f5efe2", 0.45],
    ["#d9b38c", -0.55],
  ].map(([color, z]: [string, number], i) => {
    const c = makeCow(color);
    scene.add(c.cow);
    return { ...c, z, x: 0, target: 0, wait: 1 + i * 3, step: 0, walking: 0, yaw: -0.35, min: 0, max: 1, placed: false };
  });
  // spotted deer that graze, then bound off across the meadow, now and then with a big leap; and
  // peacocks that walk and peck, and now and then turn to us and open their fans
  const herd = [false, false, true].slice(0, lite ? 2 : 3).map((fawn, i) => {
    const d = makeDeer(fawn);
    scene.add(d.deer);
    const z = [-1.2, -1.75, -1.45][i];
    return { ...d, z, x: 0, target: 0, wait: 2 + i * 2.5, step: 0, run: 0, hop: 0.06, stride: 0, yaw: -0.35, min: 0, max: 1, placed: false };
  });
  const peacocks = [0, 1].slice(0, lite ? 1 : 2).map((i) => {
    const p = makePeacock();
    p.bird.scale.setScalar(1.35);
    scene.add(p.bird);
    return { ...p, z: 0.76 - i * 0.04, x: 0, target: 0, wait: 1.5 + i * 3, step: 0, walking: 0, open: 0, show: 0, yaw: -0.35, min: 0, max: 1, placed: false };
  });

  // Life on the water: egrets fishing in the shallows (now and then one flies to a new spot),
  // ducks paddling along the banks, beds of lotus by the banks, and small lamps (diyas) floating
  // slowly downstream, glowing (brighter at night)
  const egrets = [0, 1, 2].slice(0, lite ? 2 : 3).map((i) => {
    const e = makeEgret();
    scene.add(e.bird);
    return { ...e, d: 0, side: i % 2 ? 1 : -1, x: 0, z: 0, yaw: 0, wait: 8 + i * 7, flying: false, u: 0, from: null, to: null, placed: false };
  });
  const flocks = [
    [false, true, true],
    [false, false],
  ]
    .slice(0, lite ? 1 : 2)
    .map((kinds, i) => {
      const ducks = kinds.map((duckling) => {
        const duck = makeDuck(duckling);
        scene.add(duck);
        return duck;
      });
      return { ducks, d: 0, dir: i ? -1 : 1, min: 0, max: 1, off: 0, placed: false };
    });
  const PADS = lite ? 40 : 80;
  const BLOOMS = lite ? 12 : 24;
  const lotusPads = new InstancedMesh(PAD_GEO, mat("#ffffff", { side: DoubleSide }), PADS);
  const lotusPetals = new InstancedMesh(PETAL_GEO, mat("#f6a3c0"), BLOOMS * 8);
  const lotusHearts = new InstancedMesh(new SphereGeometry(0.017, 6, 4), mat("#f5c518"), BLOOMS);
  lotusPads.receiveShadow = true;
  scene.add(lotusPads, lotusPetals, lotusHearts);
  const padColors = ["#4f9a42", "#3f8a3a", "#5aa64a"].map((c) => new Color(c));
  const diyaGlow = new SpriteMaterial({ map: glowTexture(), color: "#ffb347", blending: AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 });
  const diyas = Array.from({ length: lite ? 8 : 16 }, (_, i) => {
    const d = makeDiya(diyaGlow);
    scene.add(d.diya);
    return { ...d, d: 0, off: (((i * 0.618) % 1) - 0.5) * 0.36, spin: (i % 2 ? 1 : -1) * (0.2 + (i % 3) * 0.1) };
  });
  const waterDummy = new Object3D();
  let riverLens = [0]; // distance along the river at each point of its middle line
  // a spot on the river: distance d along it, off to its left (+) or right (−) of its middle;
  // also its direction there and half its width
  const riverAt = (d, off) => {
    const last = riverLens.length - 1;
    const dd = Math.min(riverLens[last], Math.max(0, d));
    let lo = 0;
    let hi = last;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (riverLens[m] <= dd) lo = m;
      else hi = m;
    }
    const t = (dd - riverLens[lo]) / (riverLens[hi] - riverLens[lo] || 1);
    const a = riverLine[lo];
    const b = riverLine[hi];
    const n = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const dx = (b.x - a.x) / n;
    const dz = (b.y - a.y) / n;
    const sh = riverShift[lo] + t * (riverShift[hi] - riverShift[lo]) + off;
    return { x: a.x + (b.x - a.x) * t - dz * sh, z: a.y + (b.y - a.y) * t + dx * sh, dx, dz, half: (riverW[lo] + t * (riverW[hi] - riverW[lo])) / 2 };
  };
  for (let i = 0; i < 5; i++) {
    const b = makeBird();
    scene.add(b.bird);
    birds.push({ ...b, offset: i * 0.37, speed: 0.06 + (i % 3) * 0.015, sy: 0.95 + (i % 3) * 0.18 });
  }


  // The boat on the river: where it is follows how far the reader is through the Gita (0 … 1)
  const { boat, man, oars, arms: rowArms, tips } = makeBoat();
  scene.add(boat);
  const voyage = { p: null, target: 0, speed: 0, row: 0, idle: 5, phase: 0, dir: 1, yaw: Math.PI, path: [], lens: [0], total: 1, wasIn: false };
  const ripples = [0, 1, 2, 3, 4, 5].map(() => {
    const m = new Mesh(new RingGeometry(0.03, 0.042, 16), new MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    scene.add(m);
    return { m, age: 9 };
  });
  let nextRipple = 0;
  const tipAt = new Vector3();
  // the spot (x, z) and the way along (dx, dz) at fraction p of the boat's path
  const along = (p) => {
    const d = Math.min(1, Math.max(0, p)) * voyage.total;
    const { path, lens } = voyage;
    let i = 1;
    while (i < path.length - 1 && lens[i] < d) i++;
    const a = path[i - 1];
    const b = path[i];
    const f = Math.min(1, Math.max(0, (d - lens[i - 1]) / (lens[i] - lens[i - 1] || 1)));
    return { x: a.x + (b.x - a.x) * f, z: a.y + (b.y - a.y) * f, dx: b.x - a.x, dz: b.y - a.y };
  };
  const rowBoat = (dt, t) => {
    if (voyage.p === null || voyage.path.length < 2) return;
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
        voyage.idle = 6 + Math.random() * 4;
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
  const setJourney = (p) => {
    p = Math.min(1, Math.max(0, p));
    if (voyage.p === null) {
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

  // Devotees in gerua cloth doing sankirtan in the meadow: they walk slowly as a group, singing
  const SHADES = ["#d9661f", "#c75b12", "#e0803a", "#cf6a1a"];
  const party = ["drum", "arms", "kartal", "arms"].map((kind, i) => {
    const d = makeDevotee(kind, SHADES[i]);
    scene.add(d.person);
    return { ...d, i };
  });
  const SPOTS = [
    [0, 0],
    [0.46, 0.16],
    [-0.44, 0.12],
    [0.2, -0.22],
  ];
  const walk = { x: 0, dir: 1, wait: 0, yaw: 0.85, min: 0, max: 1, placed: false };
  const chants = ["♪ ♫", "हरे कृष्ण"].map((text, i) => {
    const s = new Sprite(new SpriteMaterial({ map: chantTexture(text), transparent: true, opacity: 0, depthWrite: false }));
    s.scale.set(i ? 0.8 : 0.42, i ? 0.2 : 0.105, 1);
    scene.add(s);
    return { s, age: 9, x: 0 };
  });
  let chantWait = 2;
  let chantNext = 0;
  const PARTY_Z = 0.42;
  // and one at the ghat, doing aarti to the river
  const aarti = makeDevotee("aarti", "#d9661f");
  aarti.person.position.set(landing.x - GHAT_STEPS * GHAT_TREAD - 0.1, GHAT_H, landing.z - 0.12);
  aarti.person.rotation.y = Math.PI / 2;
  ghat.add(aarti.person);
  const sing = (dt, t) => {
    if (walk.wait > 0) walk.wait -= dt;
    else {
      walk.x += walk.dir * 0.07 * dt;
      if (walk.x > walk.max || walk.x < walk.min) {
        walk.x = Math.min(walk.max, Math.max(walk.min, walk.x));
        walk.dir *= -1;
        walk.wait = 5; // sing in one place a while, then walk back
      }
    }
    const want = walk.dir > 0 ? 0.85 : -0.85;
    walk.yaw += (want - walk.yaw) * Math.min(1, dt * 2);
    party.forEach(({ person, body, arms, kind, i }) => {
      if (!person.visible) return;
      const [ox, oz] = SPOTS[i];
      person.position.set(walk.x + ox * walk.dir, 0.012 * Math.abs(Math.sin(t * 4.8 + i)), PARTY_Z + oz);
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
    // aarti: the lamp goes round in slow circles
    aarti.arms[0].rotation.set(-1.25 + 0.3 * Math.sin(t * 1.4), 0, 0.3 * Math.cos(t * 1.4));
    aarti.arms[1].rotation.set(-0.3, 0, -0.15);
    // the singing, rising and fading over the group
    chantWait -= dt;
    if (chantWait <= 0 && party[0].person.visible) {
      const c = chants[chantNext++ % chants.length];
      c.age = 0;
      c.x = walk.x + (Math.random() - 0.5) * 0.3;
      chantWait = 3 + Math.random() * 2;
    }
    chants.forEach((c) => {
      c.age += dt;
      const life = c.age / 3.2;
      c.s.visible = life < 1;
      if (!c.s.visible) return;
      c.s.material.opacity = 0.9 * Math.min(1, life * 4) * Math.min(1, (1 - life) * 3);
      c.s.position.set(c.x, 0.62 + life * 0.35, PARTY_Z);
    });
  };

  // Leafy plants along the bottom edge
  const clumps = [0, 1, 2, 3, 4, 5].map((i) => {
    const c = makeLeafClump(i);
    c.clump.position.set(0, yAt(-1.95, 2.1), 2.1);
    scene.add(c.clump);
    return c;
  });

  // Leaves drifting down on the wind (one shape drawn many times)
  const FALLING = 30;
  const falling = new InstancedMesh(leafGeometry(0.08, 0.032), new MeshLambertMaterial({ side: DoubleSide }), FALLING);
  const leafColors = ["#6ea845", "#c9a227", "#d97706", "#4f8f3f", "#a3b84a"];
  const drift = [];
  for (let i = 0; i < FALLING; i++) {
    falling.setColorAt(i, new Color(leafColors[i % leafColors.length]));
    drift.push({ x: 0, y: 0, z: 1.1 + ((i * 7) % 9) / 10, fall: 0.22 + ((i * 5) % 7) / 40, phase: i * 1.37, spin: 0.8 + (i % 4) * 0.5, fresh: true });
  }
  falling.instanceColor.needsUpdate = true;
  scene.add(falling);

  // Grass tufts that bend in the wind, in waves that roll across the field (one shape drawn many times)
  const GRASS = 320;
  const grass = new InstancedMesh(grassGeometry(), new MeshLambertMaterial({ side: DoubleSide }), GRASS);
  const tufts = [];
  for (let i = 0; i < GRASS; i++) {
    const f = (i * 0.6180339 + 0.31) % 1;
    const z = -1.9 + ((i * 37) % 100) / 100 * 3.7;
    tufts.push({ f, x: 0, z, size: 0.75 + ((i * 13) % 10) / 20, turn: (i * 2.39) % Math.PI });
    grass.setColorAt(i, new Color(["#5f9a3c", "#6fae45", "#4e8a34", "#7cb84f"][i % 4]));
  }
  grass.instanceColor.needsUpdate = true;
  grass.receiveShadow = true;
  scene.add(grass);
  const tuftDummy = new Object3D();
  const sway = (t) => {
    for (let i = 0; i < grass.count; i++) {
      const g = tufts[i];
      tuftDummy.position.set(g.x, 0, g.z);
      tuftDummy.rotation.set(0, 0, -wind * 0.3 - Math.sin(t * 2.4 - g.x * 0.7) * 0.2 * wind);
      tuftDummy.scale.setScalar(g.wet ? 0 : g.size);
      tuftDummy.updateMatrix();
      grass.setMatrixAt(i, tuftDummy.matrix);
    }
    grass.instanceMatrix.needsUpdate = true;
  };
  let wind = 0.5;
  let flagTime = 0;

  // A meadow of flowers in the grass (one shape drawn many times); they nod in the wind
  const FLOWERS = 170;
  const flowers = new InstancedMesh(flowerGeometry(), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), FLOWERS);
  const blooms = [];
  const bloomColors = ["#fb923c", "#f472b6", "#ffffff", "#fde047", "#c084fc", "#f43f5e", "#fbbf24"];
  for (let i = 0; i < FLOWERS; i++) {
    flowers.setColorAt(i, new Color(bloomColors[i % bloomColors.length]));
    blooms.push({ x: 0, y: 0, z: 0, size: 1.25 + ((i * 7) % 10) / 12, phase: i * 2.1, turn: i * 1.7 });
  }
  flowers.instanceColor.needsUpdate = true;
  scene.add(flowers);
  const bloomDummy = new Object3D();
  const nod = (t) => {
    for (let i = 0; i < flowers.count; i++) {
      const b = blooms[i];
      bloomDummy.position.set(b.x, b.y, b.z);
      // tipped a little towards us so the faces show, and swaying with the wind
      bloomDummy.rotation.set(0.45 + Math.sin(t * 1.9 + b.phase) * 0.08 * wind, b.turn, -wind * 0.25 + Math.sin(t * 2.3 + b.phase) * 0.1 * wind);
      bloomDummy.scale.setScalar(b.wet ? 0 : b.size);
      bloomDummy.updateMatrix();
      flowers.setMatrixAt(i, bloomDummy.matrix);
    }
    flowers.instanceMatrix.needsUpdate = true;
  };

  // Butterflies wandering over the meadow
  const butterflies = ["#f59e0b", "#f472b6", "#60a5fa", "#fde047", "#fb923c", "#a78bfa"].map((color, i) => {
    const b = makeButterfly(color);
    scene.add(b.fly);
    return { ...b, home: 0, z0: 0.35 + ((i * 3) % 5) * 0.28, y0: 0.18 + (i % 3) * 0.09, speed: 0.8 + (i % 4) * 0.15, phase: i * 1.9, last: null };
  });
  const flutter = (t) => {
    butterflies.forEach((b) => {
      if (!b.fly.visible) return;
      const s = b.speed;
      const p = b.phase;
      const x = b.home + 0.9 * Math.sin(t * 0.21 * s + p) + 0.35 * Math.sin(t * 0.67 * s + p * 2);
      const z = b.z0 + 0.32 * Math.sin(t * 0.33 * s + p * 3);
      const y = b.y0 + 0.1 * Math.sin(t * 0.9 * s + p) + 0.025 * Math.sin(t * 11 + p);
      if (b.last) {
        const dx = x - b.last.x;
        const dz = z - b.last.z;
        if (Math.abs(dx) + Math.abs(dz) > 1e-5) b.fly.rotation.y = Math.atan2(-dz, dx);
      }
      b.last = { x, z };
      b.fly.position.set(x, y, z);
      const flap = 0.25 + 1.0 * Math.abs(Math.sin(t * 12 * s + p));
      b.wings[0].rotation.x = -flap;
      b.wings[1].rotation.x = flap;
    });
  };

  let width = 1;
  let height = 1;
  let viewW = 1;
  let templeFrac = templeAt; // where the temple stands, 0–1 across the header
  let templeX = 0; // the same, in scene units

  // Lay things out across whatever width the header has
  const layout = () => {
    const aspect = width / height;
    viewW = VIEW_H * aspect;
    camera.left = -viewW / 2;
    camera.right = viewW / 2;
    camera.top = VIEW_H / 2;
    camera.bottom = -VIEW_H / 2;
    camera.updateProjectionMatrix();
    const xAt = (f) => -viewW / 2 + f * viewW;

    templeX = xAt(templeFrac);
    temple.position.set(templeX, GHAT_H, TEMPLE_Z);
    temple.rotation.y = TEMPLE_TURN;
    ghat.position.set(templeX, 0, TEMPLE_Z);
    ghat.rotation.y = TEMPLE_TURN;
    ghat.updateMatrixWorld(true);

    // the river: in from the right edge, it winds across the whole meadow in a few long, slow
    // S-bends (a "sine-generated" curve, the shape real rivers wind in: the heading swings to and
    // fro along the water, so the bends are round and even), then from B one last curve round to
    // the ghat's steps at G (with the bend before it, an S), then on towards us and out at the
    // bottom. The bends swing between RIVER_NEAR and RIVER_FAR; wide screens get longer bends.
    const land = ghat.localToWorld(landing.clone());
    const across = new Vector2(Math.cos(TEMPLE_TURN), -Math.sin(TEMPLE_TURN)); // from the steps into the water
    const flow = new Vector2(-across.y, across.x); // past the steps: towards us, to the left
    const G = new Vector2(land.x, land.z).addScaledVector(across, RIVER_W / 2 - 0.16);
    const bx = G.x + 1.6;
    const span = viewW / 2 + 0.6 - bx; // from B to just past the right edge
    const bendWide = Math.min(14, Math.max(5.5, viewW / 3.4)); // one S-bend, across the strip
    const loops = Math.max(1, span / bendWide);
    // walk the curve upstream from B in unit bends, then stretch it to fit the span and the depth
    const raw = [new Vector2(0, 0)];
    for (let u = 0.004, x = 0, z = 0; u <= loops + 1e-9; u += 0.004) {
      const th = 1.05 * (Math.sin(2 * Math.PI * u) + 0.18 * Math.sin(4 * Math.PI * u + 0.9));
      x += Math.cos(th) * 0.004;
      z -= Math.sin(th) * 0.004; // heading > 0: turning away from us
      raw.push(new Vector2(x, z));
    }
    const rawTop = Math.max(...raw.map((q) => q.y));
    const rawDepth = rawTop - Math.min(...raw.map((q) => q.y));
    const sx = span / raw[raw.length - 1].x;
    const sz = (RIVER_NEAR - RIVER_FAR) / (rawDepth || 1);
    const up = [];
    raw.forEach((q) => {
      const p = new Vector2(bx + q.x * sx, RIVER_NEAR - (rawTop - q.y) * sz);
      if (!up.length || p.distanceTo(up[up.length - 1]) >= 0.2) up.push(p); // about every 0.2 along
    });
    const B = up[0];
    riverLine = up.reverse();
    const meanderEnd = riverLine.length - 1; // B
    const outOfB = new Vector2(B.x - up[up.length - 2].x, B.y - up[up.length - 2].y).normalize();
    const c1 = B.clone().addScaledVector(outOfB, 1.0);
    const c2 = G.clone().addScaledVector(flow, -1.0);
    for (let i = 1; i <= 40; i++) {
      const u = i / 40;
      const v = 1 - u;
      riverLine.push(
        new Vector2(
          v * v * v * B.x + 3 * v * v * u * c1.x + 3 * v * u * u * c2.x + u * u * u * G.x,
          v * v * v * B.y + 3 * v * v * u * c1.y + 3 * v * u * u * c2.y + u * u * u * G.y,
        ),
      );
    }
    toGhat = riverLine.length;
    for (let d = 0.3; G.y + flow.y * d < 2.2; d += 0.3) riverLine.push(G.clone().addScaledVector(flow, d));
    const bends = riverBends(riverLine);
    ({ widths: riverW, shift: riverShift } = riverShape(riverLine, toGhat - 1, bends));
    river.geometry.dispose();
    river.geometry = riverGeometry(riverLine, riverW, riverShift);
    const banks = sandGeometry(riverLine, riverW, riverShift, bends, 0, meanderEnd + 8);
    sand.geometry.dispose();
    sand.geometry = banks.geo;
    sandSpots = banks.spots;
    const templeEnd = B.x + 0.45; // trees, cows and the rest start past the river's last bend

    // the kirtan walks across the meadow past the river's bend; fewer singers in lite mode
    walk.min = templeEnd + 0.6;
    walk.max = Math.max(walk.min + 0.5, Math.min(viewW / 2 - 1, walk.min + 5));
    if (!walk.placed || walk.x < walk.min || walk.x > walk.max) {
      walk.x = walk.min + (walk.max - walk.min) * 0.3;
      walk.placed = true;
    }
    party.forEach(({ person, i }) => (person.visible = i < (lite ? 2 : 4)));
    aarti.person.visible = !lite;
    sing(0, 0);

    // where the animals go: each walks to and fro along its own depth z, on the longest stretch of
    // dry land it finds there between the river's last bend and the right edge
    const dryStretch = (z, lo, hi) => {
      let best = [lo, lo];
      let run = null;
      for (let x = lo; x <= hi + 1e-9; x += 0.1) {
        const ok = !inRiver(x, z, 0.35) && !inSand(x, z);
        if (ok && run === null) run = x;
        if (run !== null && (!ok || x + 0.1 > hi)) {
          const end = ok ? x : x - 0.1;
          if (end - run > best[1] - best[0]) best = [run, end];
          run = null;
        }
      }
      return best;
    };
    const lanes = []; // { z, min, max }, kept clear of trees
    const meadowFrom = templeEnd + 0.5;
    const meadowTo = viewW / 2 - 0.4;
    const fit = (a, i, z, lo, hi) => {
      [a.min, a.max] = dryStretch(z, lo, hi);
      if (!a.placed || a.x < a.min || a.x > a.max) {
        a.x = a.min + (a.max - a.min) * (0.25 + ((i * 0.37) % 0.5));
        a.target = a.x;
        a.placed = true;
      }
      lanes.push({ z, min: a.min, max: a.max });
    };
    // cows: the white one in front, past where the kirtan walks; the brown one between the bends
    cows.forEach((c, i) => fit(c, i, c.z, i ? meadowFrom : Math.min(walk.max + 0.9, meadowTo - 1.5), meadowTo));
    herd.forEach((d, i) => fit(d, i, d.z, meadowFrom, meadowTo));
    const pfrom = walk.max + 0.6 < meadowTo - 1.5 ? walk.max + 0.6 : meadowFrom;
    peacocks.forEach((p, i) => fit(p, i, p.z, pfrom, meadowTo));

    // trees: many, of all kinds and sizes, spread across the meadow from past the river's last bend
    // (so none stands under the sun). Most stand behind, each on whichever bank is nearest its
    // spot, never in the water, on the sand or on an animal's way; a few bushes and banana plants
    // stand in front, out of the kirtan's way.
    const shown = Math.min(trees.length, Math.max(7, Math.round(aspect * (lite ? 0.9 : 1.8))));
    const from = Math.max(0.24, (templeEnd + viewW / 2) / viewW + 0.03);
    const onLane = (x, z) => lanes.some((l) => x > l.min - 0.35 && x < l.max + 0.35 && Math.abs(z - l.z) < 0.3);
    const dry = (x, z) => z >= -3.05 && z <= -0.95 && !inRiver(x, z, 0.25) && !inSand(x, z) && !onLane(x, z);
    const order = trees.map((t, i) => i).sort((p, q) => ((p * 0.618) % 1) - ((q * 0.618) % 1)); // kinds mixed along the way
    trees.forEach(({ tree, slot, kind }) => {
      tree.visible = slot < shown;
      const at = order.filter((i) => i < shown).indexOf(slot);
      const f = from + (Math.max(0, at) / Math.max(1, shown - 1)) * (0.98 - from) + ((slot * 13) % 7) / 160;
      const x = xAt(f);
      const small = kind === "bush" || kind === "banana";
      const front = small && slot % 3 === 0 && (x < walk.min - 0.8 || x > walk.max + 0.8);
      let z = 0.6;
      if (!front) {
        const home = -1.0 - ((slot * 0.618) % 1) * 2.0;
        z = -3.05; // past the river's farthest bend: always dry
        for (let d = 0; d <= 2.1; d += 0.05) {
          if (dry(x, home - d)) z = home - d;
          else if (dry(x, home + d)) z = home + d;
          else continue;
          break;
        }
      }
      tree.position.set(x, 0, z);
      tree.rotation.y = slot;
    });
    // the grove: a few small trees on the temple's side of the river (cut off by the bend), low
    // down and off to the sides: none behind the tower or under the sun. Kept clear of the water,
    // of the temple and its ghat, and of the ground in front of them. Spots come from an even
    // scatter, so they spread out but never line up.
    const meadow = [...riverLine, new Vector2(viewW / 2 + 1, 3), new Vector2(viewW / 2 + 1, -3.5), new Vector2(riverLine[0].x, -3.5)];
    const onMeadow = (x, z) => {
      let inside = false;
      for (let i = 0, j = meadow.length - 1; i < meadow.length; j = i++) {
        const a = meadow[i];
        const b = meadow[j];
        if (a.y > z !== b.y > z && x < ((b.x - a.x) * (z - a.y)) / (b.y - a.y) + a.x) inside = !inside;
      }
      return inside;
    };
    const turnC = Math.cos(TEMPLE_TURN);
    const turnS = Math.sin(TEMPLE_TURN);
    const nearTemple = (x, z) => {
      // in the ghat's own directions: lx along the temple towards the steps, lz towards its front
      const dx = x - templeX;
      const dz = z - TEMPLE_Z;
      const lx = dx * turnC - dz * turnS;
      const lz = dx * turnS + dz * turnC;
      return lx > -1.12 * TEMPLE_SCALE - 0.4 && lx < landing.x + 0.7 && lz > -0.95 * TEMPLE_SCALE - 0.35;
    };
    const groveX0 = -viewW / 2 + 0.1;
    const groveX1 = templeEnd - 0.3;
    const spotsTaken = [];
    for (let k = 0; k < 400 && spotsTaken.length < grove.length; k++) {
      const x = groveX0 + ((k * 0.7548777 + 0.31) % 1) * (groveX1 - groveX0);
      const z = -1.9 + ((k * 0.5698403 + 0.17) % 1) * 2.4;
      if (x > templeX - 0.9 && x < templeX + 3.0) continue; // the tower, and the sun just right of it
      if (onMeadow(x, z) || inRiver(x, z, 0.25) || inSand(x, z) || nearTemple(x, z)) continue;
      if (spotsTaken.some((q) => Math.hypot(q.x - x, q.y - z) < 0.55)) continue;
      spotsTaken.push(new Vector2(x, z));
    }
    grove.forEach(({ tree, slot }, i) => {
      tree.visible = i < spotsTaken.length;
      if (tree.visible) tree.position.set(spotsTaken[i].x, 0, spotsTaken[i].y);
      tree.rotation.y = slot * 1.7;
    });

    // tulsi pots on the meadow just past the bend, stepping right if the water is near
    tulsis.forEach((t, i) => {
      let x = templeEnd + 0.1 + i * 0.3;
      while (inRiver(x, 0.95, 0.2)) x += 0.3;
      t.position.set(x, 0, 0.95);
      t.rotation.y = Math.PI / 4;
    });

    // the boat's way: from just inside the right edge along the river to the ghat's steps
    // (it ties up a little upstream of G, by the post, clear of the bamboo walkway)
    let stop = toGhat - 1;
    for (let d = 0; stop > 1 && d < 0.68; stop--) d += riverLine[stop].distanceTo(riverLine[stop - 1]);
    voyage.path = riverLine.slice(0, stop + 1).filter((q) => q.x < viewW / 2 - 0.4);
    voyage.lens = [0];
    for (let i = 1; i < voyage.path.length; i++) voyage.lens.push(voyage.lens[i - 1] + voyage.path[i].distanceTo(voyage.path[i - 1]));
    voyage.total = voyage.lens[voyage.lens.length - 1] || 1;
    rowBoat(0, 0);

    // life on the water (see moveWater): lotus beds by the banks, off the boat's way and clear
    // of the ghat; the egrets' and ducks' spots; the lamps spread along the whole river
    riverLens = [0];
    for (let i = 1; i < riverLine.length; i++) riverLens.push(riverLens[i - 1] + riverLine[i].distanceTo(riverLine[i - 1]));
    const toSteps = riverLens[toGhat - 1];
    let pads = 0;
    let lotuses = 0;
    const beds = Math.min(16, Math.max(4, Math.round(toSteps / 2.6)));
    for (let k = 0; k < beds; k++) {
      const d = 0.6 + ((k * 0.618 + 0.13) % 1) * Math.max(0.5, toSteps - 2.0);
      const side = k % 2 ? 1 : -1;
      for (let j = 0; j < 5 && pads < PADS; j++) {
        const along = d + (j - 2) * 0.1 + (((j * 37) % 5) - 2) * 0.012;
        const off = side * (riverAt(along, 0).half - 0.095 - ((j * 0.37 + k * 0.11) % 1) * 0.06);
        const q = riverAt(along, off);
        waterDummy.position.set(q.x, 0.0135 + j * 0.0003, q.z);
        waterDummy.rotation.set(0, k * 1.7 + j * 2.3, 0);
        waterDummy.scale.setScalar(0.75 + ((j * 0.29 + k * 0.13) % 1) * 0.5);
        waterDummy.updateMatrix();
        lotusPads.setMatrixAt(pads, waterDummy.matrix);
        lotusPads.setColorAt(pads, padColors[(j + k) % 3]);
        pads++;
        if ((j === 1 || (j === 3 && k % 2 === 0)) && lotuses < BLOOMS) {
          waterDummy.scale.setScalar(1);
          waterDummy.position.set(q.x, 0.026, q.z);
          waterDummy.rotation.set(0, 0, 0);
          waterDummy.updateMatrix();
          lotusHearts.setMatrixAt(lotuses, waterDummy.matrix);
          for (let r = 0; r < 8; r++) {
            const inner = r >= 5;
            waterDummy.position.set(q.x, 0.015, q.z);
            waterDummy.rotation.set(inner ? 0.35 : 1.0, (inner ? (r - 5) / 3 + 0.5 : r / 5) * Math.PI * 2 + k, 0, "YXZ");
            waterDummy.scale.setScalar(inner ? 0.8 : 1);
            waterDummy.updateMatrix();
            lotusPetals.setMatrixAt(lotuses * 8 + r, waterDummy.matrix);
          }
          lotuses++;
        }
      }
    }
    lotusPads.count = pads;
    lotusHearts.count = lotuses;
    lotusPetals.count = lotuses * 8;
    [lotusPads, lotusHearts, lotusPetals].forEach((m) => (m.instanceMatrix.needsUpdate = true));
    if (lotusPads.instanceColor) lotusPads.instanceColor.needsUpdate = true;
    egrets.forEach((e, i) => {
      if (e.placed && !e.flying && e.d < toSteps - 1.2) return;
      e.d = toSteps * [0.22, 0.52, 0.8][i];
      e.flying = false;
      e.placed = true;
    });
    flocks.forEach((f, i) => {
      f.min = toSteps * (i ? 0.62 : 0.3);
      f.max = Math.min(toSteps - 1.4, f.min + 3.5);
      f.off = (i ? 1 : -1) * 0.13;
      if (!f.placed || f.d < f.min || f.d > f.max) {
        f.d = (f.min + f.max) / 2;
        f.placed = true;
      }
    });
    diyas.forEach((y, i) => (y.d = (Math.floor(i / 2) / Math.ceil(diyas.length / 2) + (i % 2) * 0.006 + ((i * 0.37) % 1) * 0.02) * riverLens[riverLens.length - 1]));
    moveWater(0, 0);

    // leaf clumps: the corners, and a few in between on wide screens
    const spots = aspect > 5 ? [0.0, 0.33, 0.57, 0.8, 1.0] : [0.0, 0.62, 1.0];
    clumps.forEach(({ clump }, i) => {
      clump.visible = i < spots.length;
      if (clump.visible) clump.position.x = xAt(spots[i]) + (i % 2 ? 0.2 : -0.1);
    });

    // clouds: fewer on narrow screens, smaller too
    const cloudScale = Math.min(1, Math.max(0.5, viewW / 24));
    const cloudCount = Math.min(clouds.length, Math.max(3, Math.round(aspect * (lite ? 0.5 : 0.8))));
    clouds.forEach((c, i) => {
      c.sprite.visible = i < cloudCount;
      c.sprite.scale.set(c.size * cloudScale, c.size * cloudScale * 0.44, 1);
      if (!c.x) c.x = -viewW / 2 - 2 + c.start * (viewW + 4);
    });

    falling.count = Math.min(FALLING, Math.max(6, Math.round(aspect * (lite ? 1.3 : 2.6))));
    grass.count = Math.min(GRASS, Math.max(40, Math.round(aspect * (lite ? 15 : 30))));
    tufts.forEach((g) => {
      g.x = xAt(g.f);
      g.wet = inRiver(g.x, g.z) || inSand(g.x, g.z);
    });
    sway(0);

    // flowers across the meadow in front, none in the water
    flowers.count = Math.min(FLOWERS, Math.max(30, Math.round(aspect * (lite ? 8 : 18))));
    blooms.forEach((b, i) => {
      b.x = xAt((i * 0.6180339 + 0.13) % 1);
      b.z = 0.2 + ((i * 7) % 18) / 10.5 - (i % 4 === 3 ? 1.3 : 0);
      b.y = 0.03;
      b.wet = inRiver(b.x, b.z) || inSand(b.x, b.z);
    });
    nod(0);

    // butterflies: spread over the meadow, fewer on small screens and in lite mode
    const flying = Math.min(lite ? 3 : 6, Math.max(2, Math.round(aspect * 0.6)));
    butterflies.forEach((b, i) => {
      b.fly.visible = i < flying;
      b.home = xAt(0.12 + ((i + 0.5) / flying) * 0.86);
      b.last = null;
    });
    flutter(0);

    // shadow box covers the whole strip
    const cam = sunLight.shadow.camera;
    cam.left = -viewW / 2 - 2;
    cam.right = viewW / 2 + 2;
    cam.top = 6;
    cam.bottom = -6;
    cam.near = 0.5;
    cam.far = 60;
    cam.updateProjectionMatrix();
  };

  // The camera never moves. The mouse (lookNow is -0.5…0.5 each way, from the middle of the screen)
  // only nudges the sun, which turns the light and so the shadows, and slides the clouds a little.
  // It eases there slowly, so nothing swings around.
  const lookWanted = { x: 0, y: 0 };
  const lookNow = { x: 0, y: 0 };
  const placeView = () => {
    camera.position.set(TARGET.x, TARGET.y + CAM_DIST * Math.sin(CAM_TILT), TARGET.z + CAM_DIST * Math.cos(CAM_TILT));
    camera.lookAt(TARGET);
    sunGroup.position.set(templeX + 1.3 + lookNow.x * 0.8, yAt(1.2 + lookNow.y * 0.15, SUN_Z), SUN_Z);
    // Light from the upper right and in front; it turns only a few degrees as the sun moves
    sunLight.position.set(4 + lookNow.x * 1.6, 9 + lookNow.y * 0.8, 7);
    sunLight.target.position.set(0, 0, 0);
  };

  // clouds slide gently with the mouse
  const cloudShift = () => lookNow.x * 0.9;

  const applyMood = () => {
    const m = readMood();
    const night = m.night;
    hemi.color.set(m.sky);
    sunBall.material.emissive.set(night ? "#e0e7ff" : "#fff2c0");
    glow.material.color.set(night ? "#c7d2fe" : m.sun);
    sunLight.color.set(night ? "#c7d2fe" : "#fff1d0");
    sunLight.intensity = night ? 0.9 : 2.4;
    hemi.intensity = night ? 0.7 : 1.4;
    sunBall.scale.setScalar(night ? 0.75 : 1);
    // mountains and mist take the colour of the sky near the horizon
    const mist = new Color(m.horizon).lerp(new Color(m.sky), 0.3);
    if (!night) mist.lerp(new Color("#ffffff"), 0.18);
    ranges.forEach((r) => {
      const color = r.color.clone();
      if (night) color.multiplyScalar(0.42);
      paintRange(r, color, mist, r.spec.haze);
    });
    mistMat.color.copy(mist);
    mistMat.opacity = night ? 0.6 : 1;
    diyaGlow.opacity = night ? 1 : 0.6;
    const cloud = night ? new Color("#94a3b8") : new Color("#ffffff").lerp(new Color(m.sky), 0.12);
    clouds.forEach((c) => {
      c.sprite.material.color.copy(cloud);
      c.sprite.material.opacity = night ? 0.4 : 0.92;
    });
  };

  const dummy = new Object3D();
  const placeLeaf = (d, i, t) => {
    dummy.position.set(d.x, d.y, d.z);
    dummy.rotation.set(t * d.spin + d.phase, t * d.spin * 0.7 + d.phase * 2, Math.sin(t * 1.5 + d.phase) * 1.2);
    dummy.updateMatrix();
    falling.setMatrixAt(i, dummy.matrix);
  };
  const resetLeaf = (d, anywhere) => {
    d.y = anywhere ? yAt(-1.8 + Math.random() * 3.6, d.z) : yAt(1.9 + Math.random() * 0.4, d.z);
    d.x = -viewW / 2 - 0.8 + Math.random() * (viewW + 0.8);
  };

  let visible = true;
  let frameId = 0;
  let last = performance.now();
  const start = last;
  const render = () => renderer.render(scene, camera);

  const moveCows = (dt, t) => {
    cows.forEach((c, i) => {
      if (c.wait > 0) {
        c.wait -= dt;
        c.walking = Math.max(0, c.walking - dt * 2.5);
        if (c.wait <= 0) {
          // pick somewhere new to walk to
          const span = c.max - c.min;
          c.target = c.min + Math.random() * span;
          if (Math.abs(c.target - c.x) < 0.5) c.target = c.x < c.min + span / 2 ? c.x + 0.8 : c.x - 0.8;
          c.target = Math.min(c.max, Math.max(c.min, c.target));
        }
      } else {
        const dx = c.target - c.x;
        const want = dx >= 0 ? -0.35 : -Math.PI + 0.35; // three-quarter view, turning through facing us
        c.yaw += (want - c.yaw) * Math.min(1, dt * 2.5);
        if (Math.abs(dx) < 0.03) {
          c.wait = 4 + Math.random() * 6; // stop and graze a while
        } else if (Math.abs(want - c.yaw) < 0.25) {
          const speed = 0.16;
          c.x += Math.sign(dx) * Math.min(Math.abs(dx), speed * dt);
          c.step += speed * dt * 26;
          c.walking = Math.min(1, c.walking + dt * 2.5);
        }
      }
      c.cow.position.set(c.x, 0, c.z);
      c.cow.rotation.y = c.yaw;
      const swing = Math.sin(c.step) * 0.35 * c.walking;
      c.legs.forEach(({ hip, phase }) => (hip.rotation.z = phase ? -swing : swing));
      const graze = (1 - c.walking) * Math.max(0, Math.sin(t * 0.6 + i * 2));
      c.head.rotation.z = -0.5 - graze * 0.5 + c.walking * 0.35; // head down to graze, up to walk
      c.tail.rotation.x = Math.sin(t * 2 + i) * 0.4;
    });
  };

  // turn smoothly towards a heading (the shortest way round)
  const turnTo = (from, to, k) => {
    let d = to - from;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return from + d * Math.min(1, k);
  };
  // pick a new spot along an animal's stretch, at least `far` away when there is room
  const newTarget = (a, far) => {
    const span = a.max - a.min;
    let x = a.min + Math.random() * span;
    if (Math.abs(x - a.x) < far) x = a.x < a.min + span / 2 ? a.x + far : a.x - far;
    return Math.min(a.max, Math.max(a.min, x));
  };

  // Deer: graze a while, then bound off to somewhere new, in springy strides with now and then a
  // big leap, legs reaching out in the air and gathered on landing
  const moveDeer = (dt, t) => {
    herd.forEach((d, i) => {
      const dx = d.target - d.x;
      if (d.wait > 0) {
        d.wait -= dt;
        d.run = Math.max(0, d.run - dt * 3);
        if (d.wait <= 0) d.target = newTarget(d, 1.5);
      } else {
        const want = dx >= 0 ? -0.35 : -Math.PI + 0.35;
        d.yaw = turnTo(d.yaw, want, dt * 5);
        if (Math.abs(dx) < 0.05) {
          d.wait = 3 + Math.random() * 6;
        } else if (Math.abs(want - d.yaw) < 0.3) {
          const speed = 0.95 * d.run + 0.1;
          d.x += Math.sign(dx) * Math.min(Math.abs(dx), speed * dt);
          d.step += dt * 10;
          d.run = Math.min(1, d.run + dt * 2.5);
        }
      }
      const stride = Math.floor(d.step / Math.PI);
      if (stride !== d.stride) {
        d.stride = stride;
        d.hop = Math.random() < 0.18 ? 0.26 : 0.07; // now and then a big leap
      }
      const air = Math.sin(d.step % Math.PI); // 0 on the ground, 1 at the top of a stride
      d.deer.position.set(d.x, air * d.hop * d.run, d.z);
      d.deer.rotation.y = d.yaw;
      d.body.rotation.z = Math.cos(d.step % Math.PI) * (d.hop > 0.1 ? 0.22 : 0.1) * d.run;
      const reach = d.run * (-0.3 + 1.05 * air);
      d.legs.forEach(({ hip, front }) => (hip.rotation.z = front * reach));
      const graze = (1 - d.run) * Math.max(0, Math.sin(t * 0.5 + i * 2.3));
      d.head.rotation.z = -graze * 1.1 + d.run * 0.15;
    });
  };

  // Peacocks: walk a little, peck, and now and then turn to face us and open the fan, with a
  // shiver of the feathers, then fold it and walk on
  const movePeacocks = (dt, t) => {
    peacocks.forEach((p, i) => {
      const dx = p.target - p.x;
      let want = dx >= 0 ? -0.35 : -Math.PI + 0.35;
      if (p.wait > 0) {
        p.wait -= dt;
        p.walking = Math.max(0, p.walking - dt * 3);
        if (p.show > 0) {
          p.show -= dt;
          want = -Math.PI / 2; // face us to show the fan
        }
        if (p.wait <= 0) p.target = newTarget(p, 0.4);
      } else if (Math.abs(dx) < 0.02) {
        p.wait = 3 + Math.random() * 5;
        if (Math.random() < 0.45) p.show = p.wait - 0.8;
      } else if (Math.abs(want - p.yaw) < 0.3) {
        p.x += Math.sign(dx) * Math.min(Math.abs(dx), 0.07 * dt);
        p.step += dt * 9;
        p.walking = Math.min(1, p.walking + dt * 3);
      }
      p.yaw = turnTo(p.yaw, want, dt * 3);
      p.open += ((p.show > 0 ? 1 : 0) - p.open) * Math.min(1, dt * 2.5);
      p.bird.position.set(p.x, 0, p.z);
      p.bird.rotation.y = p.yaw;
      const shiver = p.open > 0.9 ? Math.sin(t * 40) * 0.02 : 0;
      p.feathers.forEach(({ pivot, a }) => {
        pivot.rotation.z = Math.PI / 2 + 0.15 + (0.3 - Math.PI / 2 - 0.15) * p.open;
        pivot.rotation.x = a * p.open + shiver;
      });
      const swing = Math.sin(p.step) * 0.5 * p.walking;
      p.legs.forEach(({ hip, phase }) => (hip.rotation.z = phase ? -swing : swing));
      const peck = (1 - p.walking) * (1 - p.open) * Math.max(0, Math.sin(t * 2.2 + i * 3)) ** 3;
      p.head.position.y = 0.31 - peck * 0.12;
      p.head.position.x = 0.1 + peck * 0.05;
    });
  };

  // Life on the water: egrets fish and now and then fly off to a new spot; ducks paddle to and fro
  // along a bank, the ducklings in a line behind; the lamps drift downstream, flames flickering
  const egretSpot = (e) => {
    const q = riverAt(e.d, e.side * (riverAt(e.d, 0).half - 0.03));
    return { x: q.x, z: q.z, yaw: Math.atan2(-q.dz, q.dx) + e.side * 0.6 };
  };
  const moveWater = (dt, t) => {
    if (riverLens.length < 2) return;
    const total = riverLens[riverLens.length - 1];
    const toSteps = riverLens[Math.max(0, toGhat - 1)];
    egrets.forEach((e, i) => {
      e.wait -= dt;
      if (e.flying) {
        e.u = Math.min(1, e.u + dt / 2.8);
        const u = e.u * e.u * (3 - 2 * e.u);
        e.bird.position.set(e.from.x + (e.to.x - e.from.x) * u, Math.sin(Math.PI * e.u) * 0.5, e.from.z + (e.to.z - e.from.z) * u);
        e.bird.rotation.y = Math.atan2(-(e.to.z - e.from.z), e.to.x - e.from.x);
        const flap = Math.sin(t * 11 + i);
        e.wings.forEach(({ pivot, side }) => (pivot.rotation.x = side * (0.3 - 0.9 * flap) * (e.u < 0.96 ? 1 : 0)));
        e.legs.rotation.z = 1.2 * Math.sin(Math.PI * e.u);
        e.neck.rotation.z = 0.5 * Math.sin(Math.PI * e.u);
        if (e.u >= 1) {
          e.flying = false;
          e.wait = 12 + Math.random() * 16;
        }
        return;
      }
      const at = egretSpot(e);
      e.bird.position.set(at.x, 0, at.z);
      e.bird.rotation.y = at.yaw;
      e.wings.forEach(({ pivot, side }) => (pivot.rotation.x = side * 1.3));
      e.legs.rotation.z = 0;
      const strike = Math.max(0, Math.sin(t * 0.7 + i * 2.1)) ** 6; // now and then a stab at a fish
      e.neck.rotation.z = -1.1 * strike;
      if (e.wait <= 0 && dt > 0) {
        e.from = at;
        e.d = 0.8 + Math.random() * Math.max(0.5, toSteps - 2.2);
        e.side = Math.random() < 0.5 ? 1 : -1;
        e.to = egretSpot(e);
        e.u = 0;
        e.flying = true;
      }
    });
    flocks.forEach((f) => {
      f.d += f.dir * 0.05 * dt;
      if (f.d > f.max || f.d < f.min) {
        f.dir = -f.dir;
        f.d = Math.min(f.max, Math.max(f.min, f.d));
      }
      f.ducks.forEach((duck, k) => {
        const q = riverAt(f.d - f.dir * k * 0.1, f.off);
        duck.position.set(q.x, 0.006 + Math.sin(t * 3 + k * 1.3) * 0.003, q.z);
        duck.rotation.y = Math.atan2(-q.dz * f.dir, q.dx * f.dir);
      });
    });
    diyas.forEach((y, i) => {
      y.d = (y.d + 0.04 * dt) % total;
      const q = riverAt(y.d, y.off * (riverAt(y.d, 0).half / 0.31));
      y.diya.position.set(q.x, 0.01 + Math.sin(t * 1.6 + i) * 0.003, q.z);
      y.diya.rotation.y = t * y.spin;
      y.flame.scale.set(1, 1 + 0.25 * Math.sin(t * 17 + i * 3) * Math.sin(t * 5.3 + i), 1);
      y.glow.scale.setScalar(0.16 * (1 + 0.1 * Math.sin(t * 13 + i * 2)));
    });
  };

  // Frame rate: 60, or 30 in lite mode. A speed check after loading has settled steps down to lite
  // mode only if the device is clearly too slow, and to the drawn temple only if even that is.
  // It uses the middle (median) frame time, so one busy moment (opening search, starting audio,
  // changing language) is not mistaken for a slow device.
  let fps = lite ? 30 : 60;
  const check = { gaps: [], from: performance.now() + 5000, slow: 0 };
  const goLite = () => {
    lite = true;
    fps = 30;
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    layout();
  };
  const watch = (now, gap) => {
    if (now < check.from || gap > 250) return; // skip loading time and tab switches
    check.gaps.push(gap);
    if (check.gaps.length < 120) return;
    const sorted = check.gaps.sort((a, b) => a - b);
    const middle = sorted[sorted.length >> 1];
    check.gaps = [];
    if (middle < (1000 / fps) * 1.6) {
      check.from = Infinity; // fine: stop checking
      return;
    }
    check.slow += 1;
    if (check.slow < 2) return; // must be slow twice in a row
    check.slow = 0;
    if (!lite) {
      goLite();
      check.from = now + 1000;
    } else {
      check.from = Infinity;
      onSlow?.();
    }
  };

  const frame = (now) => {
    frameId = requestAnimationFrame(frame);
    if (!visible || document.hidden) {
      last = now;
      return;
    }
    if (now - last < 1000 / fps - 2) return;
    const gap = now - last;
    const dt = Math.min(0.1, gap / 1000);
    last = now;
    watch(now, gap);
    const t = (now - start) / 1000;
    const ease = 1 - Math.pow(0.97, dt * 60); // same feel at any frame rate
    lookNow.x += (lookWanted.x - lookNow.x) * ease;
    lookNow.y += (lookWanted.y - lookNow.y) * ease;
    placeView();
    if (animate) {
      // Wind: a steady breeze from the left with slow gusts; everything leans and moves with it
      wind = Math.min(1, Math.max(0.15, 0.55 + 0.25 * Math.sin(t * 0.23) + 0.2 * Math.sin(t * 0.61 + 1.3)));
      flagTime += dt * (0.6 + 0.7 * wind);
      waveFlag(flagTime);
      const lean = ({ crown, slot }) => {
        crown.rotation.z = -wind * 0.07 + Math.sin(t * 2.3 + slot) * 0.02 * (0.3 + wind);
        crown.rotation.x = Math.sin(t * 1.7 + slot * 2) * 0.012 * wind;
      };
      trees.forEach(lean);
      grove.forEach(lean);
      sway(t);
      nod(t);
      flutter(t);
      moveCows(dt, t);
      moveDeer(dt, t);
      movePeacocks(dt, t);
      moveWater(dt, t);
      rowBoat(dt, t);
      sing(dt, t);
      birds.forEach((b) => {
        const p = ((t * b.speed + b.offset) % 1.2) - 0.1;
        b.bird.position.set(-viewW / 2 + p * viewW, yAt(b.sy, -3) + Math.sin(t * 1.3 + b.offset * 9) * 0.12, -3);
        const flap = Math.sin(t * 9 + b.offset * 20) * 0.7;
        b.left.rotation.x = flap;
        b.right.rotation.x = -flap;
      });
      clumps.forEach(({ leaves }) =>
        leaves.forEach(({ leaf, tilt, phase }) => (leaf.rotation.z = tilt - wind * 0.14 + Math.sin(t * 2.1 + phase) * 0.06 * wind)),
      );
      clouds.forEach((c) => {
        c.x += c.speed * (0.5 + wind) * dt;
        const half = c.sprite.scale.x / 2;
        if (c.x - half > viewW / 2 + 1) c.x = -viewW / 2 - half - 1;
        c.sprite.position.set(c.x + cloudShift(), yAt(c.sy, c.z), c.z);
      });
      for (let i = 0; i < falling.count; i++) {
        const d = drift[i];
        if (d.fresh) {
          resetLeaf(d, true);
          d.fresh = false;
        }
        d.y -= d.fall * dt;
        d.x += (0.1 + wind * 0.5 + Math.sin(t * 0.8 + d.phase) * 0.15) * dt;
        if (d.y < yAt(-1.9, d.z) || d.x > viewW / 2 + 0.6) resetLeaf(d, false);
        placeLeaf(d, i, t);
      }
      falling.instanceMatrix.needsUpdate = true;
    }
    render();
  };

  const placeStill = () => {
    // without animation: cows, clouds and leaves where they would be at the start
    moveCows(0, 0);
    moveDeer(0, 0);
    movePeacocks(0, 0);
    moveWater(0, 0);
    clouds.forEach((c) => c.sprite.position.set(c.x + cloudShift(), yAt(c.sy, c.z), c.z));
    for (let i = 0; i < falling.count; i++) {
      if (drift[i].fresh) {
        resetLeaf(drift[i], true);
        drift[i].fresh = false;
      }
      placeLeaf(drift[i], i, 0);
    }
    falling.instanceMatrix.needsUpdate = true;
  };

  const resize = (w, h) => {
    width = Math.max(1, w);
    height = Math.max(1, h);
    renderer.setSize(width, height, false);
    layout();
    placeView();
    if (!animate) placeStill();
    render();
  };

  applyMood();
  placeView();
  if (animate) frameId = requestAnimationFrame(frame);

  return {
    resize,
    setVisible: (v) => (visible = v),
    setTempleAt: (f) => {
      templeFrac = f;
      layout();
      placeView();
      render();
    },
    setSun: (x, y) => {
      // x, y are 0–1 across the screen; keep only a small share of the movement
      lookWanted.x = Math.min(0.5, Math.max(-0.5, x - 0.5));
      lookWanted.y = Math.min(0.5, Math.max(-0.5, y - 0.5));
      if (!animate) {
        lookNow.x = lookWanted.x;
        lookNow.y = lookWanted.y;
        placeView();
        placeStill();
        render();
      }
    },
    setJourney: (p) => {
      setJourney(p);
      rowBoat(0, 0);
      if (!animate) render();
    },
    setMood: () => {
      applyMood();
      if (!animate) render();
    },
    dispose: () => {
      cancelAnimationFrame(frameId);
      scene.traverse((o: any) => {
        o.geometry?.dispose();
        const m = o.material;
        (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => {
          x.map?.dispose();
          x.dispose();
        });
      });
      renderer.dispose();
    },
  };
}
