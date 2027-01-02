import { AdditiveBlending, BufferGeometry, Color, DirectionalLight, Float32BufferAttribute, HemisphereLight, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Points, PointsMaterial, SphereGeometry, Sprite, SpriteMaterial } from "three";
import { CAM_TILT, mat, shadowy, yAt } from "../core/env";
import type { Part, World } from "../core/world";
import type { Palette } from "../land/mood";
import { RANGE_W, cloudTexture, glowTexture, makeBird, makeRange, mistTexture, paintRange } from "../land/sky";
import type { Counts } from "../options";

const SUN_Z = -17.5; // behind every cloud, so clouds pass in front of the sun

// Far to near. foot/top are screen heights (-1.8 … 1.8) with the camera straight on.
const RANGES = [
  { z: -15, foot: 0.0, top: 1.45, step: 0.5, seed: 1.3, peaks: 0.75, color: "#8391b8", haze: 0.2 },
  { z: -11.5, foot: 0.0, top: 0.95, step: 0.42, seed: 4.1, peaks: 0.45, color: "#6a86a0", haze: 0.1 },
  { z: -8, foot: 0.0, top: 0.6, step: 0.36, seed: 7.7, peaks: 0.15, color: "#5f8a6c", haze: 0.04 },
];
const STARS = 140;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// Light, ground, mountains, clouds, sun (the moon at night), stars and birds
export function sky(w: World, counts: Counts): Part {
  // Light: soft sky light plus the sun, which casts the shadows
  const hemi = new HemisphereLight("#fff1d6", "#5b7f3a", 1.4);
  const sunLight = new DirectionalLight("#fff4d6", 2.4);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(w.lite ? 512 : 1024, w.lite ? 512 : 1024);
  sunLight.shadow.bias = -0.0008;
  sunLight.shadow.normalBias = 0.02;
  w.scene.add(hemi, sunLight, sunLight.target);

  const ground = shadowy(new Mesh(new PlaneGeometry(96, 6), mat("#86b55a")), false, true);
  ground.rotation.x = -Math.PI / 2;
  w.put("ground", ground, { no: ["size", "on"] });

  // Mountains with mist between them, and clouds: some low, in front of the far peaks so those
  // rise above them, some high in the sky
  const ranges = (w.settings.mountains ? RANGES : []).map((spec) => {
    const r = makeRange(spec);
    const color = new Color(spec.color);
    w.put("mountains", r.mesh, { no: ["size", "on"], recolor: (c) => color.set(c) });
    return { ...r, spec, color };
  });
  const mistMat = new MeshBasicMaterial({ map: mistTexture(), transparent: true, depthWrite: false });
  [
    [-13.2, 0.1, 0.8],
    [-9.8, 0.1, 0.55],
  ].forEach(([z, from, to]) => {
    const h = (to - from) / Math.cos(CAM_TILT);
    const m = new Mesh(new PlaneGeometry(RANGE_W, h), mistMat);
    m.position.set(0, yAt((from + to) / 2, z), z);
    w.put(["mist", "mountains"], m, { no: ["size", "on"], recolor: () => {} });
  });
  const clouds = Array.from({ length: 9 }, (_, i) => {
    const low = i % 3 !== 2;
    const material = new SpriteMaterial({ map: cloudTexture(i), transparent: true, depthWrite: false });
    const sprite = new Sprite(material);
    const z = low ? -13.6 : -16;
    w.put("clouds", sprite, { no: ["size", "color"] });
    return {
      sprite,
      z,
      sy: low ? 0.6 + ((i * 7) % 5) * 0.07 : 1.3 + (i % 2) * 0.25,
      x: 0,
      start: (i * 0.618) % 1,
      speed: 0.05 + ((i * 3) % 5) * 0.015,
      size: 2.2 + ((i * 5) % 4) * 0.5,
    };
  });

  // Sun in the sky (a sphere and a glow), placed far behind everything
  const sunGroup = new Group();
  const sunBall = new Mesh(new SphereGeometry(0.28, 20, 14), new MeshLambertMaterial({ color: "#fff7d6", emissive: "#fff2c0" }));
  const glow = new Sprite(new SpriteMaterial({ map: glowTexture(), color: "#fde68a", blending: AdditiveBlending, depthWrite: false, transparent: true }));
  glow.scale.setScalar(2);
  sunGroup.add(glow, sunBall);
  w.put("sun", sunGroup, { no: ["color"] });

  // stars, at night
  const starGeo = new BufferGeometry();
  const starMat = new PointsMaterial({ color: "#ffffff", size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false });
  const stars = new Points(starGeo, starMat);
  stars.frustumCulled = false;
  w.put("stars", stars, { no: ["size", "color", "on"] });

  const birds = Array.from({ length: counts.birds }, (_, i) => {
    const b = makeBird();
    w.put("birds", b.bird);
    return { ...b, offset: i * 0.37, speed: 0.06 + (i % 3) * 0.015, sy: 0.95 + (i % 3) * 0.18 };
  });

  // The camera never moves. The mouse only nudges the sun, which turns the light and so the
  // shadows, and slides the clouds a little.
  const aim = () => {
    sunGroup.position.set(w.sunX + w.look.x * 0.8, yAt(w.high(1.2) + w.look.y * 0.15, SUN_Z), SUN_Z);
    // Light from the upper right and in front; it turns only a few degrees as the sun moves
    sunLight.position.set(4 + w.look.x * 1.6, 9 + w.look.y * 0.8, 7);
  };

  const layout = () => {
    ground.scale.y = (6 + w.extra) / 6;
    ground.position.z = -0.2 + w.extra / 2; // its far edge stays at the hills' foot
    // clouds: fewer on narrow screens, smaller too
    const cloudScale = Math.min(1, Math.max(0.5, w.viewW / 24));
    const cloudCount = Math.min(clouds.length, Math.max(3, Math.round(w.wide * (w.lite ? 0.5 : 0.8))));
    clouds.forEach((c, i) => {
      c.sprite.visible = i < cloudCount;
      c.sprite.scale.set(c.size * cloudScale, c.size * cloudScale * 0.44, 1);
      if (!c.x) c.x = -w.viewW / 2 - 2 + c.start * (w.viewW + 4);
    });
    const spots = [];
    for (let i = 0; i < STARS; i++) {
      const sy = lerp(0.35, w.top, (i * 0.7548777 + 0.2) % 1);
      spots.push(w.xAt((i * 0.5698403 + 0.4) % 1), yAt(sy, -17), -17);
    }
    starGeo.setAttribute("position", new Float32BufferAttribute(spots, 3));
    // shadow box covers the whole strip
    const cam = sunLight.shadow.camera;
    cam.left = -w.viewW / 2 - 2;
    cam.right = w.viewW / 2 + 2;
    cam.top = 6 + w.extra;
    cam.bottom = -6 - w.extra;
    cam.near = 0.5;
    cam.far = 60;
    cam.updateProjectionMatrix();
    aim();
  };

  const step = (dt: number, t: number) => {
    aim();
    birds.forEach((b) => {
      const p = ((t * b.speed + b.offset) % 1.2) - 0.1;
      b.bird.position.set(-w.viewW / 2 + p * w.viewW, yAt(w.high(b.sy), -3) + Math.sin(t * 1.3 + b.offset * 9) * 0.12, -3);
      const flap = Math.sin(t * 9 + b.offset * 20) * 0.7;
      b.left.rotation.x = flap;
      b.right.rotation.x = -flap;
    });
    clouds.forEach((c) => {
      c.x += c.speed * (0.5 + w.wind) * dt;
      const half = c.sprite.scale.x / 2;
      if (c.x - half > w.viewW / 2 + 1) c.x = -w.viewW / 2 - half - 1;
      c.sprite.position.set(c.x + w.look.x * 0.9, yAt(w.high(c.sy), c.z), c.z);
    });
  };

  const WHITE = new Color("#ffffff");
  const mood = ({ sky: [, middle, horizon], sun, night }: Palette) => {
    const dayNight = (day: string | Color, dark: string) => new Color(day).lerp(new Color(dark), night);
    hemi.color.copy(middle);
    sunBall.material.emissive.copy(dayNight("#fff2c0", "#e0e7ff"));
    glow.material.color.copy(dayNight(sun, "#c7d2fe"));
    sunLight.color.copy(dayNight("#fff1d0", "#c7d2fe"));
    sunLight.intensity = lerp(2.4, 0.9, night);
    hemi.intensity = lerp(1.4, 0.7, night);
    sunBall.scale.setScalar(lerp(1, 0.75, night));
    // mountains and mist take the colour of the sky near the horizon
    const mist = horizon.clone().lerp(middle, 0.3).lerp(WHITE, 0.18 * (1 - night));
    ranges.forEach((r) => paintRange(r, r.color.clone().multiplyScalar(lerp(1, 0.42, night)), mist, r.spec.haze));
    mistMat.color.copy(mist);
    mistMat.opacity = lerp(1, 0.6, night);
    const cloud = WHITE.clone().lerp(middle, 0.12).lerp(new Color("#94a3b8"), night);
    clouds.forEach((c) => {
      c.sprite.material.color.copy(cloud);
      c.sprite.material.opacity = lerp(0.92, 0.4, night);
    });
    starMat.opacity = 0.85 * night;
    stars.visible = night > 0.01;
  };

  return { layout, step, mood };
}
