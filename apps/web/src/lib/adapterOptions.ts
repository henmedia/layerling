import * as THREE from "three";
import { quaternionForShape } from "@/lib/geometryRotation";
import { isNonSolidShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** The settings of Adapter, apart from the geometry (adapterBody.ts), which the page only loads through its worker. */

export type AdapterInside = "solid" | "wall" | "openings";
export const ADAPTER_INSIDES: readonly AdapterInside[] = ["solid", "wall", "openings"];
export type AdapterSide = "top" | "bottom" | "left" | "right" | "front" | "back";
export const ADAPTER_SIDES: readonly AdapterSide[] = ["top", "bottom", "left", "right", "front", "back"];
/** The way each side faces, along the body's own axes. */
export const ADAPTER_SIDE_AXES: Readonly<Record<AdapterSide, readonly [number, number, number]>> = {
  top: [0, 1, 0], bottom: [0, -1, 0], left: [-1, 0, 0], right: [1, 0, 0], front: [0, 0, 1], back: [0, 0, -1],
};
export type AdapterSideChoice = "auto" | AdapterSide;

export type AdapterOptions = {
  /** Filled, a passage with a wall all round, or a passage from opening to opening of the two bodies. */
  inside: AdapterInside;
  /** The wall round the passage, measured in the plane of each end, mm. With `openings` only where an end has no opening. */
  wall: number;
  /** 0: straight walls; 100: curves that leave both ends square to them. */
  smooth: number;
  /**
   * The outline is carried along one curve, square to it all the way, so a bend is as thick as the ends (Discussion #3057).
   * The way is a curve then whatever `smooth` is; `smooth` still sets how the one outline turns into the other.
   */
  keepSize: boolean;
  /** How far inside each body the adapter begins and ends, mm: past a rounded or curved end, or to join the two well. */
  reach: number;
  /** The side of the first and the second body the adapter goes to. */
  sideA: AdapterSideChoice;
  sideB: AdapterSideChoice;
};

export const ADAPTER_DEFAULTS: AdapterOptions = { inside: "solid", wall: 2, smooth: 0, keepSize: false, reach: 0, sideA: "auto", sideB: "auto" };
export const ADAPTER_LIMITS = { wall: { min: 0.4, max: 50 }, smooth: { min: 0, max: 100 }, reach: { min: 0, max: 50 } } as const;

/** Brings settings into range: from the panel, kept in the browser or given by an AI assistant. */
export function normalizeAdapterOptions(value: unknown): AdapterOptions {
  const raw = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const clamped = (key: "wall" | "smooth" | "reach") => {
    const { min, max } = ADAPTER_LIMITS[key];
    const given = raw[key];
    return typeof given === "number" && Number.isFinite(given) ? Math.min(max, Math.max(min, given)) : ADAPTER_DEFAULTS[key];
  };
  const side = (given: unknown): AdapterSideChoice => (ADAPTER_SIDES.includes(given as AdapterSide) ? given as AdapterSide : "auto");
  return {
    inside: ADAPTER_INSIDES.includes(raw.inside as AdapterInside) ? raw.inside as AdapterInside : ADAPTER_DEFAULTS.inside,
    wall: clamped("wall"),
    smooth: clamped("smooth"),
    keepSize: raw.keepSize === true,
    reach: clamped("reach"),
    sideA: side(raw.sideA),
    sideB: side(raw.sideB),
  };
}

/** What an AI assistant gave that is no setting or out of range, as a sentence; null when all is well. */
export function adapterOptionsRefusal(params: Record<string, unknown>): string | null {
  if (params.inside !== undefined && !ADAPTER_INSIDES.includes(params.inside as AdapterInside)) return `inside must be one of ${ADAPTER_INSIDES.join(", ")}`;
  for (const key of ["sideA", "sideB"] as const) {
    if (params[key] !== undefined && params[key] !== "auto" && !ADAPTER_SIDES.includes(params[key] as AdapterSide)) return `${key} must be auto or one of ${ADAPTER_SIDES.join(", ")}`;
  }
  if (params.keepSize !== undefined && typeof params.keepSize !== "boolean") return "keepSize must be true or false";
  for (const key of ["wall", "smooth", "reach"] as const) {
    const { min, max } = ADAPTER_LIMITS[key];
    const given = params[key];
    if (given !== undefined && !(typeof given === "number" && given >= min && given <= max)) return `${key} must be a number from ${min} to ${max}`;
  }
  return null;
}

/**
 * The side of a body that a face clicked on it belongs to (Discussion #3057), from the way the face points out of the body in
 * the world. The sides go along the body's own axes, so the end of a tilted tube is its top or bottom however it lies; a
 * slanted or round face takes the side it faces most.
 */
export function adapterSideOfFace(shape: Pick<WorkplaneShape, "rotation" | "rotationX" | "rotationZ">, normal: { x: number; y: number; z: number }): AdapterSide {
  const own = new THREE.Vector3(normal.x, normal.y, normal.z).applyQuaternion(quaternionForShape(shape).invert());
  const facing = (side: AdapterSide) => own.dot(new THREE.Vector3(...ADAPTER_SIDE_AXES[side]));
  return ADAPTER_SIDES.reduce((best, side) => (facing(side) > facing(best) + 1e-9 ? side : best));
}

/** Bodies an adapter can go between: two that can be seen and are no ruler. Locked ones too, as they stay as they are. */
export function adapterTargets(shapes: readonly WorkplaneShape[]) {
  return shapes.filter((shape) => !shape.hidden && !isNonSolidShape(shape));
}
