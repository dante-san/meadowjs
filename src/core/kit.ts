import {
  BoxGeometry, BufferGeometry, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh,
  LatheGeometry, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from "three";
import { newTarget, stroll, turnTo } from "../animals/walk";
import { archedLeaf } from "../trees/leaves";
import { bake } from "./bake";
import { mat, shadowy } from "./env";

/**
 * What you need to build things: the simple shapes of three.js and our helpers. Use these rather
 * than your own copy of three.js, and what you add works with the one-file version too.
 */
export const kit = {
  BoxGeometry, BufferGeometry, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh,
  LatheGeometry, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, SphereGeometry, TorusGeometry, Vector2, Vector3,
  mat, shadowy, bake, archedLeaf, stroll, turnTo, newTarget,
};
export type Kit = typeof kit;
