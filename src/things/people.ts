import { BoxGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, SphereGeometry, SRGBColorSpace } from "three";
import { bake } from "../core/bake";
import { mat, shadowy } from "../core/env";

// --- Devotees in gerua (saffron) cloth: a dhoti, a chaddar over the shoulder, shaved head, shikha ---
// kind: "arms" (arms raised in kirtan), "drum" (a mridanga across the waist), "kartal" (small
// cymbals), "aarti" (a lamp in the right hand). Faces +z.
export function makeDevotee(kind: "arms" | "drum" | "kartal" | "aarti", shade: string) {
  const person = new Group();
  const body = new Group();
  person.add(body);
  const robe = mat(shade);
  const skin = mat("#a86b45");
  const dhoti = shadowy(new Mesh(new CylinderGeometry(0.048, 0.064, 0.2, 7), robe));
  dhoti.position.y = 0.1;
  const chaddar = shadowy(new Mesh(new CylinderGeometry(0.04, 0.05, 0.13, 7), mat(new Color(shade).offsetHSL(0, 0, 0.06))));
  chaddar.position.y = 0.265;
  const head = shadowy(new Mesh(new SphereGeometry(0.04, 8, 6), skin));
  head.position.y = 0.375;
  const shikha = new Mesh(new ConeGeometry(0.01, 0.035, 4), mat("#2b1d14"));
  shikha.position.set(0, 0.42, -0.028);
  shikha.rotation.x = -0.5;
  const tilak = new Mesh(new BoxGeometry(0.01, 0.024, 0.004), mat("#fff7e0"));
  tilak.position.set(0, 0.385, 0.039);
  body.add(dhoti, chaddar, head, shikha, tilak);
  const arms = [1, -1].map((side) => {
    const arm = new Group();
    const m = shadowy(new Mesh(new CylinderGeometry(0.014, 0.012, 0.13, 5), skin));
    m.position.y = -0.065;
    arm.add(m);
    arm.position.set(side * 0.056, 0.315, 0);
    body.add(arm);
    return arm;
  });
  const gold = mat("#d4a017", { metalness: 0.45, roughness: 0.35 });
  if (kind === "drum") {
    const drum = shadowy(new Mesh(new CylinderGeometry(0.034, 0.042, 0.14, 8), mat("#7c3f1d")));
    drum.rotation.z = Math.PI / 2;
    drum.position.set(0, 0.2, 0.065);
    body.add(drum);
  }
  if (kind === "kartal") {
    arms.forEach((arm) => {
      const cymbal = new Mesh(new CylinderGeometry(0.016, 0.016, 0.004, 8), gold);
      cymbal.position.y = -0.13;
      arm.add(cymbal);
    });
  }
  if (kind === "aarti") {
    const lamp = new Mesh(new SphereGeometry(0.018, 6, 5), new MeshBasicMaterial({ color: "#ffcf6b" }));
    lamp.position.y = -0.14;
    arms[0].add(lamp);
  }
  person.scale.setScalar(1.1);
  bake(person, [body, ...arms]);
  return { person, body, arms, kind };
}

// "♪ ♫" and "हरे कृष्ण" floating up from the kirtan
export function chantTexture(text: string) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.font = '600 38px "Nirmala UI", "Noto Sans Devanagari", "Mangal", serif';
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.shadowColor = "rgba(120, 50, 0, 0.6)";
  g.shadowBlur = 6;
  g.fillStyle = "#fff4d6";
  g.fillText(text, 128, 34);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}
