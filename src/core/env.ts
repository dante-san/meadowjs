import { type ColorRepresentation, MeshStandardMaterial, type MeshStandardMaterialParameters, type Object3D, Vector3 } from "three";

export const VIEW_H = 3.6; // world units visible top to bottom
export const TARGET = new Vector3(0, 1.57, 0);
export const CAM_DIST = 20.485; // camera distance from TARGET
export const CAM_TILT = Math.PI / 6; // the camera looks down 30°, like an isometric game
// Height y at depth z that shows at screen height sy (-1.8 bottom … 1.8 top), camera straight on
export const yAt = (sy: number, z: number) => TARGET.y + (sy + Math.sin(CAM_TILT) * z) / Math.cos(CAM_TILT);

/** A plain matt colour, the look everything here has. */
export const mat = (color: ColorRepresentation, extra: MeshStandardMaterialParameters = {}) => new MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...extra });
/** Lets a shape throw a shadow and have shadows fall on it. */
export const shadowy = <T extends Object3D>(mesh: T, cast = true, receive = true): T => {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
};
