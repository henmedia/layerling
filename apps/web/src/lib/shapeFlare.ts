import { shapeCornerReliefDiameter } from "@/lib/cornerRelief";
import { shapeCylinderSlice } from "@/lib/cylinderAngle";
import { shapeDrillPointAngle } from "@/lib/drillPoint";
import { shapeBoxFrame } from "@/lib/boxFrame";
import { DEFAULT_ROUNDED_BOX_CORNER_FILLET, DEFAULT_ROUNDED_BOX_TOP_BOTTOM_FILLET, normalizeEndFillets, normalizeRoundedBoxQuality } from "@/lib/roundedBoxGeometry";
import { FLARE_KINDS, MAX_SHAPE_FLARE, MIN_SHAPE_FLARE } from "@/lib/shapeSettingLimits";
import { shapeHasShapeDeform } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

export { FLARE_KINDS, MAX_SHAPE_FLARE, MIN_SHAPE_FLARE } from "@/lib/shapeSettingLimits";

/*
 * A flare at a shape's foot or top (a comment on PR #2486): a fillet or a chamfer that runs outward from the shape's
 * wall into the face it stands on, as the edge tool makes it on the edge where two grouped parts meet. There it
 * belongs to the group and goes when the group is opened again; as a setting of the shape itself it stays with the
 * shape, through grouping and ungrouping, copying and resizing.
 *
 * The flare is `flareBottom` mm at the foot and `flareTop` mm at the top: that far it reaches out from the wall and
 * that far up (or down) the wall, a quarter round hollowed outward, or with `flareChamfer` a 45-degree slope. A
 * cylinder with a flare at its foot set on a plate and grouped with it stands there as if the edge between them were
 * rounded; set as a hole whose top is flush with a face, its top flare rounds or breaks the hole's rim.
 *
 * The shape's size stays the size of its body: the flare reaches outside it, as a drill point reaches below a hole.
 * Its outline at every height is the body's outline moved outward, the corners mitred, as the exact kernel's fillet
 * between a wall and a face makes it.
 *
 * Shapes whose walls stand straight up from a flat foot to a flat top take it: the box, cylinder, ellipse, polygon,
 * rounded box (with flat top and bottom) and slot. A Roof lying on its side, a tapered, twisted or sloped shape, a frame, a slice of a cylinder,
 * a drilled hole and a box hole with corner relief keep the setting and build without the flare.
 */

/** Some wall always stays between a flare at the foot and one at the top, so the kernel has an edge to round. */
const WALL_KEPT = 0.01;

/** The flare's size as it is kept, or undefined for none: missing, 0 or less, or no number. */
export function normalizeShapeFlare(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return undefined;
  return Math.min(MAX_SHAPE_FLARE, Math.max(MIN_SHAPE_FLARE, value));
}

/** The flare at the foot the switch in the settings starts with: 2 mm, less on a low shape. */
export function startingShapeFlare(height: number) {
  return Math.max(MIN_SHAPE_FLARE, Math.min(2, Math.round(height * 5) / 10));
}

/** Whether the shape's walls stand straight up between a flat foot and a flat top, so a flare can run out from them. */
export function shapeTakesFlare(shape: WorkplaneShape) {
  if (!FLARE_KINDS.has(shape.kind)) return false;
  if (shape.importedMesh || shape.groupedShapes?.length || shape.cadBrep || shape.imagePlate) return false;
  if (shapeHasShapeDeform(shape)) return false;
  // The Roof lies on one of its sides: its foot is not the face it was extruded from.
  if (shape.kind === "polygon" && shape.polygonRoof) return false;
  if (shape.kind === "box" && ((shape.radius ?? 0) > 0 || shapeCornerReliefDiameter(shape) > 0 || shapeBoxFrame(shape))) return false;
  if (shape.kind === "cylinder" && (shapeCylinderSlice(shape) !== undefined || shapeDrillPointAngle(shape) !== undefined)) return false;
  if (shape.kind === "roundedBox") {
    if (shapeBoxFrame(shape)) return false;
    const [top, bottom] = normalizeEndFillets(shape.topBottomFillet ?? DEFAULT_ROUNDED_BOX_TOP_BOTTOM_FILLET, shape.bottomFillet, shape.height);
    if (top > 1e-4 || bottom > 1e-4) return false;
    // Quality 1 draws the corners as flat chamfers, which the flare's round outline would contradict.
    if (normalizeRoundedBoxQuality(shape.roundedBoxQuality) === 1 && ((shape.cornerFillet ?? DEFAULT_ROUNDED_BOX_CORNER_FILLET) > 1e-4 || shape.cornerFillets?.some((value) => value > 1e-4))) return false;
  }
  return true;
}

export type ShapeFlare = { bottom: number; top: number; chamfer: boolean };

/**
 * The flare the shape is built with, or null while it has none or cannot take one. A flare taller than the shape is
 * held to its height, the foot's first; the top's takes what the foot leaves, so some wall always stays between them.
 */
export function shapeFlare(shape: WorkplaneShape): ShapeFlare | null {
  const bottomSet = normalizeShapeFlare(shape.flareBottom) ?? 0;
  const topSet = normalizeShapeFlare(shape.flareTop) ?? 0;
  if (bottomSet <= 0 && topSet <= 0) return null;
  if (!shapeTakesFlare(shape)) return null;
  const height = shape.height;
  if (!Number.isFinite(height) || height <= 0) return null;
  const room = height * (1 - WALL_KEPT);
  const bottom = Math.min(bottomSet, room);
  const top = Math.min(topSet, room - bottom);
  if (bottom <= 1e-6 && top <= 1e-6) return null;
  return { bottom: bottom > 1e-6 ? bottom : 0, top: top > 1e-6 ? top : 0, chamfer: shape.flareChamfer === true };
}

/**
 * How far the flare reaches out from the wall at `fromFace`, the distance from the face it runs into (the foot or the
 * top): `size` at the face, 0 where it meets the wall `size` further along. A quarter circle of radius `size` hollowed
 * outward, its middle `size` out from the wall and `size` from the face, or a straight 45-degree line for a chamfer.
 */
export function flareOffsetAt(size: number, fromFace: number, chamfer: boolean) {
  const t = Math.min(size, Math.max(0, fromFace));
  if (chamfer) return size - t;
  return size - Math.sqrt(Math.max(0, size * size - (size - t) * (size - t)));
}

/**
 * How far the shape's flare reaches out from its walls at `y`, a height above its foot: the foot's flare near the
 * bottom, the top's near the top, 0 on the wall between them and for a shape without a flare.
 */
export function shapeFlareReachAt(shape: WorkplaneShape, y: number) {
  const flare = shapeFlare(shape);
  if (!flare || !Number.isFinite(y)) return 0;
  if (flare.bottom > 0 && y >= 0 && y <= flare.bottom) return flareOffsetAt(flare.bottom, y, flare.chamfer);
  if (flare.top > 0 && y <= shape.height && y >= shape.height - flare.top) return flareOffsetAt(flare.top, shape.height - y, flare.chamfer);
  return 0;
}
