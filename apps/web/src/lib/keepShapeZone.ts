/**
 * Keep-shape zones: a box, cylinder, sphere, cone or pyramid marked as a zone (`keepShapeZone`) keeps the part of
 * another body inside it at its size and shape when that body is scaled, stretched, tapered or twisted. The neck and
 * thread of a bottle stay as they were, so its cap still fits, while the bottle grows; a screw hole, a plug's opening
 * or a label stays exactly as it was.
 *
 * Scaling and deforming work the same way: the body is cut finely, everything far from the zones goes where the
 * scale or deformation puts it, the part inside a zone only moves (and turns) as the zone's middle does, and a narrow
 * band round each zone goes over smoothly from the one to the other. A stretch is made beside the zones instead.
 */

import * as THREE from "three";
import { extrudeDeformOf, MIN_SHAPE_DIMENSION, meshAabb, meshForShape, shapePlacementOf } from "@/lib/editorMeshCore";
import { shapeHasAlongDeform } from "@/lib/slopeAlong";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { shapePivotFromWorld, shapePivotWorld } from "@/lib/rotationPivot";
import { SCALE_PERCENT_MAX, SCALE_PERCENT_MIN, scaleShapesByPercent, type ScaleByPercentMode } from "@/lib/scaleByPercent";
import { displayShapeName } from "@/lib/shapeCatalog";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { hasFollowers, selectionHoldsFollowingPart } from "@/lib/followingParts";
import { canonicalizeShape, cleanNearZero, hasFixedSize, isNonSolidShape, shapeHasExtrudeDeform, shapeHasTaper } from "@/lib/workplaneShapes";
import type { Cuboid, Vec3 } from "@/lib/editorMeshCore";
import type { ShapeKind, WorkplaneShape } from "@/types/layerling";
import { canPaintShape } from "@/lib/paint";
import { paintedWorldMesh, rebasePaintStrokes } from "@/lib/paintMesh";
import { withFaceColors } from "@/lib/pieceOfPaintedBody";
import { madeToKeep } from "@/lib/manifoldHandle";

/** Kinds of body that can be a keep-shape zone: the simple solids, as for a texture mask. */
export const KEEP_SHAPE_ZONE_KINDS: readonly ShapeKind[] = ["box", "roundedBox", "cylinder", "ellipse", "sphere", "halfSphere", "cone", "pyramid"];

/**
 * Whether the body is a group of parts the zones would lose in one mesh. A group cut into one body (its holes taken
 * out) is a mesh already and only remembers its parts: it is scaled and deformed as the mesh it is.
 */
function isLooseGroup(shape: WorkplaneShape) {
  return Boolean(shape.groupedShapes?.length) && !(shape.kind === "mesh" && shape.importedMesh);
}

/** Whether this body can be marked as a keep-shape zone: not a reference image, a box only by its kind. */
export function offersKeepShapeZone(shape: WorkplaneShape | null | undefined) {
  return Boolean(shape && KEEP_SHAPE_ZONE_KINDS.includes(shape.kind) && !isNonSolidShape(shape) && !shape.groupedShapes?.length && !shape.importedMesh && !shape.surfaceTexture);
}

/** Whether this body is a marked keep-shape zone. */
export function isKeepShapeZone(shape: WorkplaneShape) {
  return Boolean(shape.keepShapeZone) && offersKeepShapeZone(shape);
}

type Interval = [number, number];

/** How close (mm) a zone's side may come to the bodies' end and still count as reaching past it. */
const END_TOLERANCE = 1e-6;

/** Whether the two boxes overlap by more than a hair on every axis: a zone only resting on a face reaches into nothing. */
function boxesTouch(a: Cuboid, b: Cuboid) {
  const tolerance = 1e-4;
  return b.maxX > a.minX + tolerance && b.minX < a.maxX - tolerance
    && b.maxY > a.minY + tolerance && b.minY < a.maxY - tolerance
    && b.maxZ > a.minZ + tolerance && b.minZ < a.maxZ - tolerance;
}

/** The marked zones that reach into the box, leaving out the bodies in `except` (the ones being scaled). */
export function keepShapeZonesIn(box: Cuboid, shapes: readonly WorkplaneShape[], except: ReadonlySet<string> = new Set()) {
  return shapes.filter((shape) => !except.has(shape.id) && isKeepShapeZone(shape) && boxesTouch(box, meshAabb(shape)));
}

/**
 * The point between `a` and `b` where coordinate `axis` is `value`, worked out from the two ends in one fixed order,
 * so two triangles sharing the edge get the very same point and the mesh stays closed.
 */
function edgePoint(positions: readonly number[], a: number, b: number, axis: number, value: number): [number, number, number] {
  const [p, q] = positions[a + axis] < positions[b + axis] || (positions[a + axis] === positions[b + axis] && a < b) ? [a, b] : [b, a];
  const span = positions[q + axis] - positions[p + axis];
  const t = span !== 0 ? (value - positions[p + axis]) / span : 0;
  const point: [number, number, number] = [
    positions[p] + (positions[q] - positions[p]) * t,
    positions[p + 1] + (positions[q + 1] - positions[p + 1]) * t,
    positions[p + 2] + (positions[q + 2] - positions[p + 2]) * t,
  ];
  point[axis] = value;
  return point;
}

/**
 * Cuts every triangle that crosses the plane where coordinate `axis` is `value` into pieces on either side, keeping
 * the winding. Triangles are nine numbers each, as in an imported mesh.
 */
export function cutTrianglesAtPlane(positions: readonly number[], axis: number, value: number): number[] {
  const out: number[] = [];
  for (let base = 0; base + 8 < positions.length; base += 9) {
    const corners = [base, base + 3, base + 6];
    const side = corners.map((corner) => {
      const offset = positions[corner + axis] - value;
      return Math.abs(offset) <= 1e-9 ? 0 : Math.sign(offset);
    });
    if (!(side.includes(1) && side.includes(-1))) {
      for (let k = 0; k < 9; k += 1) out.push(positions[base + k]);
      continue;
    }
    const point = (corner: number) => [positions[corner], positions[corner + 1], positions[corner + 2]];
    const onPlane = side.indexOf(0);
    if (onPlane >= 0) {
      // One corner on the plane: the opposite edge is cut, and the triangle becomes two.
      const a = corners[onPlane];
      const b = corners[(onPlane + 1) % 3];
      const c = corners[(onPlane + 2) % 3];
      const m = edgePoint(positions, b, c, axis, value);
      out.push(...point(a), ...point(b), ...m, ...point(a), ...m, ...point(c));
      continue;
    }
    // One corner alone on its side: its two edges are cut, a triangle on its side and two on the other.
    const lone = side.findIndex((s) => side.filter((other) => other === s).length === 1);
    const a = corners[lone];
    const b = corners[(lone + 1) % 3];
    const c = corners[(lone + 2) % 3];
    const ab = edgePoint(positions, a, b, axis, value);
    const ca = edgePoint(positions, c, a, axis, value);
    out.push(...point(a), ...ab, ...ca);
    out.push(...ab, ...point(b), ...point(c));
    out.push(...ab, ...point(c), ...ca);
  }
  return out;
}

/**
 * Cuts every triangle at all the planes where coordinate `axis` is one of `values`, in one pass: each triangle becomes
 * the pieces of it between neighbouring planes, so a long triangle across many planes gives a strip of pieces and not
 * ever more pieces with every plane (Antigravity, round 3 of PR #2614). The points on an edge are worked out from its two
 * ends in one fixed order (edgePoint), so two triangles sharing the edge get the same ones and the mesh stays closed.
 */
export function cutTrianglesAtPlanes(positions: readonly number[], axis: number, values: readonly number[]): number[] {
  const planes = [...new Set(values)].sort((p, q) => p - q);
  if (!planes.length) return [...positions];
  const out: number[] = [];
  for (let base = 0; base + 8 < positions.length; base += 9) {
    const corners = [base, base + 3, base + 6];
    const heights = corners.map((corner) => positions[corner + axis]);
    const low = Math.min(...heights);
    const high = Math.max(...heights);
    const inside = planes.filter((value) => value > low && value < high);
    if (!inside.length) {
      for (let k = 0; k < 9; k += 1) out.push(positions[base + k]);
      continue;
    }
    // The triangle's outline in order: each corner, then the points where its edge to the next corner crosses a plane.
    const outline: Array<[number, number, number]> = [];
    for (let k = 0; k < 3; k += 1) {
      const a = corners[k];
      const b = corners[(k + 1) % 3];
      outline.push([positions[a], positions[a + 1], positions[a + 2]]);
      const from = positions[a + axis];
      const to = positions[b + axis];
      const crossed = inside.filter((value) => value > Math.min(from, to) && value < Math.max(from, to));
      if (to < from) crossed.reverse();
      crossed.forEach((value) => outline.push(edgePoint(positions, a, b, axis, value)));
    }
    // Each piece is the part of the outline between two neighbouring planes, in the same order, so it keeps the winding.
    const bounds = [low, ...inside, high];
    for (let k = 0; k + 1 < bounds.length; k += 1) {
      const piece = outline.filter((point) => point[axis] >= bounds[k] && point[axis] <= bounds[k + 1]);
      for (let j = 1; j + 1 < piece.length; j += 1) out.push(...piece[0], ...piece[j], ...piece[j + 1]);
    }
  }
  return out;
}

/** Cuts triangles at all planes on `axis`, keeping a 1:1 colour per output triangle when `colors` is given. */
function cutTrianglesAtPlanesWithColors(
  positions: readonly number[],
  axis: number,
  values: readonly number[],
  colors: readonly string[],
): { positions: number[]; colors: string[] } {
  const planes = [...new Set(values)].sort((p, q) => p - q);
  if (!planes.length) return { positions: [...positions], colors: [...colors] };
  const out: number[] = [];
  const outColors: string[] = [];
  for (let base = 0, tri = 0; base + 8 < positions.length; base += 9, tri += 1) {
    const color = colors[tri];
    const corners = [base, base + 3, base + 6];
    const heights = corners.map((corner) => positions[corner + axis]);
    const low = Math.min(...heights);
    const high = Math.max(...heights);
    const inside = planes.filter((value) => value > low && value < high);
    if (!inside.length) {
      for (let k = 0; k < 9; k += 1) out.push(positions[base + k]);
      outColors.push(color);
      continue;
    }
    const outline: Array<[number, number, number]> = [];
    for (let k = 0; k < 3; k += 1) {
      const a = corners[k];
      const b = corners[(k + 1) % 3];
      outline.push([positions[a], positions[a + 1], positions[a + 2]]);
      const from = positions[a + axis];
      const to = positions[b + axis];
      const crossed = inside.filter((value) => value > Math.min(from, to) && value < Math.max(from, to));
      if (to < from) crossed.reverse();
      crossed.forEach((value) => outline.push(edgePoint(positions, a, b, axis, value)));
    }
    const bounds = [low, ...inside, high];
    for (let k = 0; k + 1 < bounds.length; k += 1) {
      const piece = outline.filter((point) => point[axis] >= bounds[k] && point[axis] <= bounds[k + 1]);
      for (let j = 1; j + 1 < piece.length; j += 1) {
        out.push(...piece[0], ...piece[j], ...piece[j + 1]);
        outColors.push(color);
      }
    }
  }
  return { positions: out, colors: outColors };
}

/** The cuts grouped by axis, each axis cut in one pass. */
function cutTrianglesAtAll(positions: readonly number[], cuts: ReadonlyArray<[number, number]>) {
  let cut: number[] = [...positions];
  for (let axis = 0; axis < 3; axis += 1) {
    const values = cuts.filter(([along]) => along === axis).map(([, value]) => value);
    if (values.length) cut = cutTrianglesAtPlanes(cut, axis, values);
  }
  return cut;
}

/** Cuts grouped by axis while carrying each triangle's painted colour onto every piece it splits into. */
function cutTrianglesAtAllWithColors(
  positions: readonly number[],
  cuts: ReadonlyArray<[number, number]>,
  colors: readonly string[],
): { positions: number[]; colors: string[] } {
  let cutPos: number[] = [...positions];
  let cutColors: string[] = [...colors];
  for (let axis = 0; axis < 3; axis += 1) {
    const values = cuts.filter(([along]) => along === axis).map(([, value]) => value);
    if (values.length) {
      const next = cutTrianglesAtPlanesWithColors(cutPos, axis, values, cutColors);
      cutPos = next.positions;
      cutColors = next.colors;
    }
  }
  return { positions: cutPos, colors: cutColors };
}

/**
 * Whether this body can be scaled with zones: a solid or hole that has a mesh to cut. A reference image, a sketch or a
 * part of one size is only moved; a group is refused as a whole (scaleShapesByPercentKeepingZones), as its parts
 * would be lost in the one mesh.
 */
export function canKeepSizeScale(shape: WorkplaneShape) {
  return !isNonSolidShape(shape) && !hasFixedSize(shape) && !isKeepShapeZone(shape);
}

/** The marked zones that reach into any of the bodies to be scaled (zones among them left out), for the window to name. */
export function keepShapeZonesReaching(selected: readonly WorkplaneShape[], scene: readonly WorkplaneShape[]) {
  const bodies = selected.filter((shape) => !isKeepShapeZone(shape) && canKeepSizeScale(shape));
  if (!bodies.length) return [];
  const ids = new Set(bodies.map((shape) => shape.id));
  const found = new Map<string, WorkplaneShape>();
  bodies.forEach((body) => keepShapeZonesIn(meshAabb(body), scene, ids).forEach((zone) => found.set(zone.id, zone)));
  return [...found.values()];
}

/**
 * `replace` is a body scaled around keep-shape zones: it became a mesh and takes the place of the old one as a whole.
 * `zones` counts the zones that took part.
 */
export type KeepZonesScaleResult =
  | { ok: true; patches: Array<{ id: string; patch: Partial<WorkplaneShape>; replace?: WorkplaneShape }>; zones: number }
  | { ok: false; reason: "percent" | "tooSmall" | "tooLarge" | "zoneTooLarge" | "zoneMesh" | "zoneGroup"; name?: string };

function boxOfCuboids(boxes: readonly Cuboid[]): Cuboid {
  return boxes.reduce((all, box) => ({
    minX: Math.min(all.minX, box.minX), minY: Math.min(all.minY, box.minY), minZ: Math.min(all.minZ, box.minZ),
    maxX: Math.max(all.maxX, box.maxX), maxY: Math.max(all.maxY, box.maxY), maxZ: Math.max(all.maxZ, box.maxZ),
  }), { minX: Infinity, minY: Infinity, minZ: Infinity, maxX: -Infinity, maxY: -Infinity, maxZ: -Infinity } as Cuboid);
}

/** How many steps the band round a zone is cut into before a scale, so it bends smoothly; elsewhere the move is even. */
const BAND_STEPS = 6;

/** The band round a zone in which the body goes over from the zone's move to the scale or deformation, in mm. */
function zoneBand(size: number) {
  return Math.max(2, size / 3);
}

/** One point moved as `blendAroundZones` moves the mesh's corners: the zone's own move inside it, `scaled` far from it. */
function blendPointAroundZones(
  point: Vec3,
  scaled: (point: Vec3) => Vec3,
  zones: ReadonlyArray<{ hull: ZoneHull; band: number; at: (point: Vec3) => Vec3 }>,
): Vec3 {
  let nearest = zones[0];
  let distance = Infinity;
  for (const zone of zones) {
    const outside = outsideOf(zone.hull, point) / zone.band;
    if (outside < distance) {
      distance = outside;
      nearest = zone;
    }
  }
  const far = scaled(point);
  if (distance >= 1 || !nearest) return far;
  const kept = nearest.at(point);
  const t = Math.max(0, distance);
  // Smooth at both ends of the band, so the surface has no kink where it starts and ends.
  const weight = t * t * (3 - 2 * t);
  return [kept[0] + (far[0] - kept[0]) * weight, kept[1] + (far[1] - kept[1]) * weight, kept[2] + (far[2] - kept[2]) * weight];
}

/**
 * The triangles of `positions` moved by `scaled` far from the zones, by a zone's own move inside it, and smoothly from
 * one to the other in the band round it. `cuts` are the planes (axis, value) to cut at first.
 */
function blendAroundZones(
  positions: readonly number[],
  cuts: ReadonlyArray<[number, number]>,
  scaled: (point: Vec3) => Vec3,
  zones: ReadonlyArray<{ hull: ZoneHull; band: number; at: (point: Vec3) => Vec3 }>,
) {
  const cut = cutTrianglesAtAll(positions, cuts);
  const out: number[] = [];
  for (let i = 0; i + 2 < cut.length; i += 3) {
    out.push(...blendPointAroundZones([cut[i], cut[i + 1], cut[i + 2]], scaled, zones));
  }
  return out;
}

const AXES = ["X", "Y", "Z"] as const;

/**
 * Scale by percent with keep-shape zones: the zones in `scene` that reach into the bodies keep their part of them at
 * its size and shape, and those bodies become meshes (together: all of them by one scale, so the layout stays whole;
 * each: every body by its own). Far from the zones a body is scaled as always, so a round bottle stays round; the part
 * in a zone only moves, to where the scale puts the zone's middle, so a bottle's neck sits on its grown shoulder; a
 * band round the zone goes over smoothly. Along an axis on which a zone reaches out of the bodies at both ends (a hole
 * straight through a plate) the part follows the scale, so the hole still goes through, and the zone grows with it
 * there when it stands upright. A zone in the selection is moved with them, never scaled, unless only zones are picked.
 * Bodies no zone reaches into are scaled as `scaleShapesByPercent` scales them.
 */
export function scaleShapesByPercentKeepingZones(...how: Parameters<typeof scaledKeepingZones>): KeepZonesScaleResult {
  return madeToKeep(() => scaledKeepingZones(...how));
}

function scaledKeepingZones(
  shapes: readonly WorkplaneShape[],
  percent: number,
  mode: ScaleByPercentMode,
  maxSize: (shape: WorkplaneShape) => number,
  scene: readonly WorkplaneShape[],
  /** Where bodies really end below, see scaleShapesByPercent. */
  bottomOf?: (shapes: readonly WorkplaneShape[]) => number,
): KeepZonesScaleResult {
  if (!Number.isFinite(percent) || percent < SCALE_PERCENT_MIN || percent > SCALE_PERCENT_MAX) return { ok: false, reason: "percent" };
  const factor = percent / 100;
  // A U channel's lid scaled without its channel keeps its size, and is never made a mesh of, which would take it from
  // its channel for good (#2977). Scaled with the channel it is a body like the others.
  const sceneById = new Map(scene.map((shape) => [shape.id, shape]));
  const channelIds = shapes.filter(hasFollowers).map((shape) => shape.id);
  const keepsSize = (shape: WorkplaneShape) => selectionHoldsFollowingPart(sceneById, [shape.id, ...channelIds], true);
  const canCut = (shape: WorkplaneShape) => canKeepSizeScale(shape) && !keepsSize(shape);
  // 100 % changes nothing: no body is to become a mesh for it (the window does not offer it, the MCP tool may).
  if (shapes.every(isKeepShapeZone) || !scene.some(isKeepShapeZone) || Math.abs(factor - 1) < 1e-12) {
    const plain = scaleShapesByPercent(shapes, percent, mode, maxSize, undefined, keepsSize, bottomOf);
    return plain.ok ? { ...plain, zones: 0 } : plain;
  }
  const bodies = shapes.filter((shape) => !isKeepShapeZone(shape));
  const patches: Array<{ id: string; patch: Partial<WorkplaneShape>; replace?: WorkplaneShape }> = [];
  const handled = new Set<string>();
  const zonesUsed = new Set<string>();
  for (const group of mode === "each" ? bodies.map((shape) => [shape]) : [bodies]) {
    // Only zones that reach into a body that is cut count: one in the gap between two bodies, or on a reference image
    // only, changes nothing, as the window shows.
    const zones = keepShapeZonesReaching(group, scene);
    if (!zones.length) continue;
    // A group a zone reaches into is refused (its parts would be lost in the one mesh); one no zone reaches is left out of
    // the cut and scaled plainly with the rest, so a zone elsewhere in the layout does not stop it.
    const grouped = group.find((shape) => isLooseGroup(shape) && canCut(shape) && keepShapeZonesReaching([shape], scene).length > 0);
    if (grouped) return { ok: false, reason: "zoneGroup", name: displayShapeName(grouped) };
    const mapped = group.filter((shape) => !(isLooseGroup(shape) && canCut(shape)));
    const cutBodies = mapped.filter(canCut);
    if (!cutBodies.length) continue;
    const bodyBoxes = cutBodies.map(meshAabb);
    const box = boxOfCuboids(bodyBoxes);
    // It grows from the middle of the bottom of everything scaled together, a group left out of the cut included, as the
    // plain scale of those it leaves out does.
    const whole = boxOfCuboids(group.map(meshAabb));
    const from: Vec3 = [(whole.minX + whole.maxX) / 2, whole.minY, (whole.minZ + whole.maxZ) / 2];
    const scaled = (point: readonly number[]): Vec3 => [0, 1, 2].map((axis) => from[axis] + (point[axis] - from[axis]) * factor) as Vec3;
    const placed: Array<{ zone: WorkplaneShape; hull: ZoneHull; band: number; follows: boolean[]; shift: number[]; at: (point: Vec3) => Vec3 }> = [];
    for (const zone of zones) {
      const hull = zoneHullOf(zone);
      if (!hull) continue;
      const own = meshAabb(zone);
      // Whether a zone runs through is judged against the bodies it reaches into, not the whole layout: a hole through one
      // plate runs through it even when another, taller body in the same layout sticks out past it.
      const hit = bodyBoxes.filter((body) => boxesTouch(body, own));
      const reached = hit.length ? boxOfCuboids(hit) : box;
      // Reaching out at both ends of an axis, the feature runs through: it follows the scale along that axis.
      const follows = AXES.map((key) => own[`min${key}`] <= reached[`min${key}`] + END_TOLERANCE && own[`max${key}`] >= reached[`max${key}`] - END_TOLERANCE);
      // Only the part of the zone inside the bodies keeps its size: one sticking out at one end keeps no more than that
      // part (Antigravity, round 3 of PR #2614).
      const kept = AXES.map((key, axis) => (follows[axis] ? Infinity : Math.min(own[`max${key}`], reached[`max${key}`]) - Math.max(own[`min${key}`], reached[`min${key}`])));
      // A zone as large as what is left of the bodies along an axis would stick out of them once they are smaller.
      if (AXES.some((key, axis) => !follows[axis] && kept[axis] >= (reached[`max${key}`] - reached[`min${key}`]) * factor - END_TOLERANCE)) {
        return { ok: false, reason: "zoneTooLarge", name: group.length === 1 ? displayShapeName(group[0]) : undefined };
      }
      const size = Math.min(...kept);
      if (!Number.isFinite(size)) continue;
      // The zone moves as the middle of its part inside the bodies does: a bottle's neck stays on its shoulder.
      const anchor = AXES.map((key) => (Math.max(own[`min${key}`], reached[`min${key}`]) + Math.min(own[`max${key}`], reached[`max${key}`])) / 2) as Vec3;
      const shift = scaled(anchor).map((value, axis) => value - anchor[axis]);
      placed.push({
        zone,
        hull,
        band: zoneBand(size),
        follows,
        shift,
        at: (point) => [0, 1, 2].map((axis) => (follows[axis] ? from[axis] + (point[axis] - from[axis]) * factor : point[axis] + shift[axis])) as Vec3,
      });
    }
    if (!placed.length) continue;
    // The planes to cut at: the sides of each zone and steps through its band. Inside a zone the part only moves and
    // far from it it is scaled evenly, so a flat face there needs no cut; in the band the move changes from point to
    // point, and each step keeps its triangles small enough to follow it.
    const cuts: Array<[number, number]> = [];
    AXES.forEach((key, axis) => {
      const min = box[`min${key}`];
      const max = box[`max${key}`];
      placed.forEach(({ zone, band, follows }) => {
        if (follows[axis]) return;
        const own = meshAabb(zone);
        const values = [own[`min${key}`], own[`max${key}`]];
        for (let k = 1; k <= BAND_STEPS; k += 1) values.push(own[`min${key}`] - (band * k) / BAND_STEPS, own[`max${key}`] + (band * k) / BAND_STEPS);
        values.filter((value) => value > min + 1e-4 && value < max - 1e-4).forEach((value) => cuts.push([axis, value]));
      });
    });
    for (const shape of mapped) {
      handled.add(shape.id);
      if (!canCut(shape)) {
        // A part of one size, a reference image or a sketch moves as the plain scale moves its middle.
        const own = meshAabb(shape);
        const middle: Vec3 = [(own.minX + own.maxX) / 2, (own.minY + own.maxY) / 2, (own.minZ + own.maxZ) / 2];
        const to = scaled(middle);
        patches.push({ id: shape.id, patch: { x: cleanNearZero(shape.x + to[0] - middle[0], 0.0005), z: cleanNearZero(shape.z + to[2] - middle[2], 0.0005), elevation: cleanNearZero((shape.elevation ?? 0) + to[1] - middle[1], 0.0005) } });
        continue;
      }
      const painted = shape.paint?.length && canPaintShape(shape) ? paintedWorldMesh(shape) : null;
      const mesh = painted ? painted.mesh : meshForShape(shape);
      if (!mesh.faces.length) return { ok: false, reason: "zoneMesh", name: displayShapeName(shape) };
      const positions: number[] = [];
      mesh.faces.forEach((face) => face.forEach((index) => positions.push(...mesh.vertices[index])));
      let moved: number[];
      let movedColors: string[] | null = null;
      if (painted) {
        const cut = cutTrianglesAtAllWithColors(positions, cuts, painted.faceColors);
        moved = [];
        for (let i = 0; i + 2 < cut.positions.length; i += 3) {
          moved.push(...blendPointAroundZones([cut.positions[i], cut.positions[i + 1], cut.positions[i + 2]], scaled, placed));
        }
        movedColors = cut.colors;
      } else {
        moved = blendAroundZones(positions, cuts, scaled, placed);
      }
      const sizes = [0, 1, 2].map((axis) => {
        let low = Infinity;
        let high = -Infinity;
        for (let i = axis; i < moved.length; i += 3) {
          low = Math.min(low, moved[i]);
          high = Math.max(high, moved[i]);
        }
        return high - low;
      });
      if (sizes.some((size) => size < MIN_SHAPE_DIMENSION)) return { ok: false, reason: "tooSmall", name: displayShapeName(shape) };
      if (sizes.some((size) => size > maxSize(shape) + 1e-9)) return { ok: false, reason: "tooLarge", name: displayShapeName(shape) };
      const rebuilt = splitShapeFromWorldPositions(shape, moved, shape.id, shape.name);
      if (!rebuilt) return { ok: false, reason: "zoneMesh", name: displayShapeName(shape) };
      const colored = movedColors ? withFaceColors(rebuilt, movedColors) : rebuilt;
      const withMeta = carryPreservedShapeMetadata(shape, colored);
      const worldPivot = shapePivotWorld(shape);
      const mappedPivot = worldPivot ? blendPointAroundZones([worldPivot.x, worldPivot.y, worldPivot.z], scaled, placed) : null;
      const withPivot = mappedPivot ? { ...withMeta, rotationPivot: shapePivotFromWorld(withMeta, { x: mappedPivot[0], y: mappedPivot[1], z: mappedPivot[2] }) } : withMeta;
      patches.push({ id: shape.id, patch: {}, replace: canonicalizeShape(withPivot) });
    }
    // The zones move with the part they keep, so they still sit on it for the next scale; an upright one that runs
    // through the bodies from bottom to top grows with them, so it still does.
    for (const { zone, follows, shift } of placed) {
      if (zonesUsed.has(zone.id)) continue;
      zonesUsed.add(zone.id);
      if (zone.locked) continue;
      const upright = !zone.rotationX && !zone.rotationZ;
      const own = meshAabb(zone);
      const across = { x: cleanNearZero(zone.x + shift[0], 0.0005), z: cleanNearZero(zone.z + shift[2], 0.0005) };
      patches.push({
        id: zone.id,
        // A zone of locked shape only moves: growing it would make the editor refuse the whole scale.
        patch: follows[1] && upright && !zone.shapeLocked
          ? { ...across, height: zone.height * factor, elevation: cleanNearZero(from[1] + (own.minY - from[1]) * factor, 0.0005) }
          : { ...across, elevation: cleanNearZero((zone.elevation ?? 0) + shift[1], 0.0005) },
      });
    }
  }
  // Bodies no zone reached (a group among them) are scaled plainly: together, around the same middle the cut bodies and
  // the zones grow from (the boxes of the meshes, which a turned round body makes smaller than its own box turned), so
  // they stay where the layout puts them; with no body cut, the plain scale is left to itself. The cut bodies were
  // checked for their size above, not here.
  // The box of all bodies, only worked out when it is needed (a part of one size is built in the kernel for it).
  let allBox: Cuboid | null = null;
  const allOf = () => (allBox ??= boxOfCuboids(bodies.map(meshAabb)));
  const rest = bodies.filter((shape) => !handled.has(shape.id));
  if (rest.length) {
    const all = mode === "together" && handled.size ? allOf() : null;
    const around = all
      ? new THREE.Box3(new THREE.Vector3(all.minX, all.minY, all.minZ), new THREE.Vector3(all.maxX, all.maxY, all.maxZ))
      : undefined;
    const plain = scaleShapesByPercent(rest, percent, mode, maxSize, around, keepsSize, bottomOf);
    if (!plain.ok) return plain;
    patches.push(...plain.patches);
  }
  // A zone among the selection that no body reached is moved with the layout, never scaled.
  const loose = shapes.filter((shape) => isKeepShapeZone(shape) && !zonesUsed.has(shape.id) && !shape.locked);
  if (mode === "together" && loose.length && bodies.length) {
    const all = allOf();
    const from: Vec3 = [(all.minX + all.maxX) / 2, all.minY, (all.minZ + all.maxZ) / 2];
    for (const zone of loose) {
      const own = meshAabb(zone);
      const middle: Vec3 = [(own.minX + own.maxX) / 2, (own.minY + own.maxY) / 2, (own.minZ + own.maxZ) / 2];
      const shift = middle.map((value, axis) => (value - from[axis]) * (factor - 1));
      patches.push({ id: zone.id, patch: { x: cleanNearZero(zone.x + shift[0], 0.0005), z: cleanNearZero(zone.z + shift[2], 0.0005), elevation: cleanNearZero((zone.elevation ?? 0) + shift[1], 0.0005) } });
    }
  }
  return { ok: true, patches, zones: zonesUsed.size };
}

/** A zone as the planes of its faces (pointing out, nx ny nz d each) and its middle, in the design. */
type ZoneHull = { planes: number[]; middle: Vec3; size: number };

function zoneHullOf(zone: WorkplaneShape): ZoneHull | null {
  const mesh = meshForShape(zone);
  if (!mesh.vertices.length) return null;
  const middle: Vec3 = [0, 0, 0];
  mesh.vertices.forEach(([x, y, z]) => {
    middle[0] += x / mesh.vertices.length;
    middle[1] += y / mesh.vertices.length;
    middle[2] += z / mesh.vertices.length;
  });
  const planes: number[] = [];
  const seen = new Set<string>();
  for (const [ia, ib, ic] of mesh.faces) {
    const [a, b, c] = [mesh.vertices[ia], mesh.vertices[ib], mesh.vertices[ic]];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const length = Math.hypot(nx, ny, nz);
    if (length < 1e-9) continue;
    nx /= length; ny /= length; nz /= length;
    let d = nx * a[0] + ny * a[1] + nz * a[2];
    // Pointing out, whichever way the faces are wound: the middle lies behind every face.
    if (nx * middle[0] + ny * middle[1] + nz * middle[2] > d) {
      nx = -nx; ny = -ny; nz = -nz; d = -d;
    }
    const key = [nx, ny, nz, d].map((value) => value.toFixed(5)).join(",");
    if (seen.has(key)) continue;
    seen.add(key);
    planes.push(nx, ny, nz, d);
  }
  const box = meshAabb(zone);
  return planes.length ? { planes, middle, size: Math.min(box.maxX - box.minX, box.maxY - box.minY, box.maxZ - box.minZ) } : null;
}

/** How far a point lies outside the zone (0 or less inside): the farthest it lies beyond one of its faces. */
function outsideOf(hull: ZoneHull, [x, y, z]: readonly number[]) {
  let far = -Infinity;
  for (let i = 0; i < hull.planes.length; i += 4) {
    far = Math.max(far, hull.planes[i] * x + hull.planes[i + 1] * y + hull.planes[i + 2] * z - hull.planes[i + 3]);
  }
  return far;
}

/** The fields of a taper, a twist and a lean, taken away: the body as it is without them. */
export const UNDEFORMED_PATCH: Partial<WorkplaneShape> = {
  taperTopWidth: undefined,
  taperTopDepth: undefined,
  taperBottomWidth: undefined,
  taperBottomDepth: undefined,
  taperTopScale: undefined,
  taperBottomScale: undefined,
  taperAngleWidth: undefined,
  taperAngleDepth: undefined,
  extrudeTwist: undefined,
  extrudeTopOffsetX: undefined,
  extrudeTopOffsetZ: undefined,
};

/** Whether the body has a taper, twist or lean that keep-shape zones can be applied to. */
export function hasZoneDeform(shape: WorkplaneShape) {
  return shapeHasTaper(shape) || shapeHasExtrudeDeform(shape);
}

/** The zones that reach into the body as it is without its taper, twist and lean. */
export function keepShapeZonesForDeform(shape: WorkplaneShape, scene: readonly WorkplaneShape[]) {
  if (!hasZoneDeform(shape) || !canKeepSizeScale(shape)) return [];
  if (!scene.some((candidate) => candidate.id !== shape.id && isKeepShapeZone(candidate))) return [];
  return keepShapeZonesIn(meshAabb({ ...shape, ...UNDEFORMED_PATCH } as WorkplaneShape), scene, new Set([shape.id]));
}

export type KeepZonesDeformResult = { ok: true; shape: WorkplaneShape; zones: number } | { ok: false; reason: "noZones" | "zoneGroup" | "slope" | "zoneMesh" };

/**
 * How many slices the body is cut into up its height before it is deformed: a taper and a twist change with the height
 * only, so across it the body is cut only round the zones, where it goes over from the zone's move to the deformation.
 */
const DEFORM_SLICES = 48;

/**
 * The body's taper, twist and lean applied around keep-shape zones, as a mesh: where a zone lies (in the body as it is
 * without them), the body only moves and turns as the zone's middle does, and keeps its size and shape; a narrow band
 * round the zone, a third as wide as the zone's smallest side (at least 2 mm), goes over smoothly into the deformed rest. A thread, a hole
 * or a label in a zone comes out undistorted. The body becomes a mesh without the taper and twist settings, under its
 * own id and name.
 */
export function deformKeepingZones(shape: WorkplaneShape, scene: readonly WorkplaneShape[]): KeepZonesDeformResult {
  return madeToKeep(() => deformedKeepingZones(shape, scene));
}

function deformedKeepingZones(shape: WorkplaneShape, scene: readonly WorkplaneShape[]): KeepZonesDeformResult {
  if (isLooseGroup(shape)) return { ok: false, reason: "zoneGroup" };
  if (shapeHasAlongDeform(shape)) return { ok: false, reason: "slope" };
  const zones = keepShapeZonesForDeform(shape, scene);
  const hulls = zones.map(zoneHullOf).filter((hull): hull is ZoneHull => hull !== null);
  if (!hulls.length) return { ok: false, reason: "noZones" };
  const plain = { ...shape, ...UNDEFORMED_PATCH } as WorkplaneShape;
  // Colours that name triangles of the body's mesh go with those triangles through every cut. All other paint lies where
  // it was laid on the tapered and twisted body, so it goes onto the finished surface below.
  const paint = shape.paint?.length && canPaintShape(plain) ? shape.paint : [];
  const onFaces = paint.filter((stroke) => stroke.mode === "faces" && stroke.faceCount === shape.importedMesh?.triangleCount);
  const painted = onFaces.length ? paintedWorldMesh({ ...plain, paint: onFaces }) : null;
  const mesh = painted ? painted.mesh : meshForShape(plain);
  if (!mesh.faces.length) return { ok: false, reason: "zoneMesh" };
  const { place, unplace } = shapePlacementOf(shape);
  // The body in its own frame, before it is turned and placed: the frame its taper and twist work in.
  let local: number[] = [];
  mesh.faces.forEach((face) => face.forEach((index) => local.push(...unplace(mesh.vertices[index]))));
  const localVertices = mesh.vertices.map((vertex) => unplace(vertex));
  const extent = [0, 1, 2].map((axis) => localVertices.reduce(([low, high], vertex) => [Math.min(low, vertex[axis]), Math.max(high, vertex[axis])], [Infinity, -Infinity]));
  // Slices up the height, and round each zone (in the body's own frame) its sides and the steps through its band, as a
  // scale cuts: a cut through the whole body at every step across would make it grow far too large (Antigravity, round 3).
  const cuts: Array<[number, number]> = [];
  const [minY, maxY] = extent[1];
  for (let k = 1; k < DEFORM_SLICES; k += 1) cuts.push([1, minY + ((maxY - minY) * k) / DEFORM_SLICES]);
  zones.forEach((zone) => {
    const hull = zoneHullOf(zone);
    if (!hull) return;
    const band = zoneBand(hull.size);
    const points = meshForShape(zone).vertices.map((vertex) => unplace(vertex));
    for (let axis = 0; axis < 3; axis += 1) {
      const [min, max] = extent[axis];
      const low = Math.min(...points.map((point) => point[axis]));
      const high = Math.max(...points.map((point) => point[axis]));
      const values = [low, high];
      for (let k = 1; k <= BAND_STEPS; k += 1) values.push(low - (band * k) / BAND_STEPS, high + (band * k) / BAND_STEPS);
      values.filter((value) => value > min + 1e-4 && value < max - 1e-4).forEach((value) => cuts.push([axis, value]));
    }
  });
  let localColors: string[] | null = null;
  if (painted) ({ positions: local, colors: localColors } = cutTrianglesAtAllWithColors(local, cuts, painted.faceColors));
  else local = cutTrianglesAtAll(local, cuts);
  const deform = extrudeDeformOf(shape, localVertices);
  // Each zone moves as its middle does: carried along by the deformation there, turned by the twist there, unscaled.
  const rigid = hulls.map((hull) => {
    const middle = unplace(hull.middle);
    const moved = deform.at(middle);
    const turn = deform.turnAt(middle[1]);
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const band = zoneBand(hull.size);
    return {
      hull,
      band,
      at: ([x, y, z]: readonly number[]): Vec3 => {
        const dx = x - middle[0];
        const dz = z - middle[2];
        return [moved[0] + dx * cos - dz * sin, moved[1] + (y - middle[1]), moved[2] + dx * sin + dz * cos];
      },
    };
  });
  const deformLocalPoint = (point: Vec3): Vec3 => {
    const world = place(point);
    let nearest = rigid[0];
    let distance = Infinity;
    for (const zone of rigid) {
      const outside = outsideOf(zone.hull, world) / zone.band;
      if (outside < distance) {
        distance = outside;
        nearest = zone;
      }
    }
    const deformed = deform.at(point);
    if (distance >= 1 || !nearest) return deformed;
    const kept = nearest.at(point);
    const t = Math.max(0, distance);
    // Smooth at both ends of the band, so the surface has no kink where it starts and ends.
    const weight = t * t * (3 - 2 * t);
    return [0, 1, 2].map((axis) => kept[axis] + (deformed[axis] - kept[axis]) * weight) as Vec3;
  };
  const out: number[] = [];
  for (let i = 0; i + 2 < local.length; i += 3) {
    out.push(...place(deformLocalPoint([local[i], local[i + 1], local[i + 2]])));
  }
  const rebuilt = splitShapeFromWorldPositions(plain, out, shape.id, shape.name);
  if (!rebuilt) return { ok: false, reason: "zoneMesh" };
  const colored = localColors ? withFaceColors(rebuilt, localColors) : rebuilt;
  const withMeta = carryPreservedShapeMetadata(shape, colored);
  const worldPivot = shapePivotWorld(shape);
  const mappedPivot = worldPivot ? place(deformLocalPoint(unplace([worldPivot.x, worldPivot.y, worldPivot.z]))) : null;
  const withPivot = mappedPivot ? { ...withMeta, rotationPivot: shapePivotFromWorld(withMeta, { x: mappedPivot[0], y: mappedPivot[1], z: mappedPivot[2] }) } : withMeta;
  const deformed = canonicalizeShape(withPivot);
  if (!paint.length || !canPaintShape(deformed)) return { ok: true, shape: deformed, zones: hulls.length };
  const laid = rebasePaintStrokes(paint.filter((stroke) => !onFaces.includes(stroke)), shape, deformed);
  return { ok: true, shape: { ...deformed, paint: [...(colored.paint ?? []), ...laid] }, zones: hulls.length };
}

/**
 * A stretch's plane moved out of the keep-shape zones that reach into the bodies (Split → Stretch): where the plane
 * goes through a zone, the stretch would draw the part in it out, so it is made just beside the zone instead, on the
 * nearer side that still lies in the bodies. `moved` says whether it had to move, `zones` how many zones reach in;
 * null when no place beside the zones lies in the bodies.
 */
export function stretchPlaneClearOfZones<T extends { normal: [number, number, number]; position: number }>(
  plane: T,
  targets: readonly WorkplaneShape[],
  scene: readonly WorkplaneShape[],
  stretch?: { length: number; fill?: string; period?: number },
): { plane: T; moved: boolean; zones: number } | null {
  // A zone missed because a body only stood in for itself would be drawn out with it.
  const zones = scene.some(isKeepShapeZone) ? madeToKeep(() => keepShapeZonesReaching(targets, scene)) : [];
  if (!zones.length) return { plane, moved: false, zones: 0 };
  const length = Math.hypot(...plane.normal) || 1;
  const along = ([x, y, z]: readonly number[]) => (x * plane.normal[0] + y * plane.normal[1] + z * plane.normal[2]) / length;
  // In a loop, not spread into Math.min and Math.max: an imported scan has far more points than a call takes.
  const span = (shape: WorkplaneShape): Interval => {
    let low = Infinity;
    let high = -Infinity;
    for (const vertex of madeToKeep(() => meshForShape(shape)).vertices) {
      const value = along(vertex);
      if (value < low) low = value;
      if (value > high) high = value;
    }
    return [low, high];
  };
  const margin = 0.01;
  const slabs = zones.map(span).map(([a, b]): Interval => [a - margin, b + margin]).sort((p, q) => p[0] - q[0]);
  const merged: Interval[] = [];
  for (const slab of slabs) {
    const last = merged[merged.length - 1];
    if (last && slab[0] <= last[1]) last[1] = Math.max(last[1], slab[1]);
    else merged.push([slab[0], slab[1]]);
  }
  const position = plane.position / length;
  // Shortening takes out the stretch after the plane, and replacing makes it anew: that whole stretch must miss the
  // zones, not only the plane (Antigravity, round 3 of PR #2614). Lengthening only draws out the plane's own cut.
  const width = stretch && ((stretch.fill !== "replace" && stretch.length < 0) || (stretch.fill === "replace" && stretch.length > 0)) ? Math.abs(stretch.length) : 0;
  // Repeating a pattern copies the stretch of one spacing before the plane into the length (Discussion #2493): with the
  // spacing given, that stretch must miss the zones too, or part of one is repeated (Antigravity round 39). A spacing
  // the stretch finds itself is found only where the body repeats, which a zone in that stretch breaks.
  const back = stretch?.fill === "pattern" && stretch.length > 0 && stretch.period !== undefined && Number.isFinite(stretch.period) && stretch.period > 0 ? stretch.period : 0;
  const clearAt = (at: number) => !merged.some(([a, b]) => (width > 0 ? at < b && at + width > a : back > 0 ? at - back < b - 1e-9 && at > a + 1e-9 : at > a && at < b));
  if (clearAt(position)) return { plane, moved: false, zones: zones.length };
  const bodies = targets.filter((shape) => !isKeepShapeZone(shape)).map(span);
  // Shortening needs the body to go on past the stretch it takes out, or there is nothing to bring back (Antigravity,
  // round 4 of PR #2614); replacing ends at the body's end by itself.
  const beyond = stretch && stretch.fill !== "replace" && stretch.length < 0 ? width : 0;
  const inBodies = (value: number) => bodies.some(([a, b]) => value > a + 1e-3 && value + beyond < b - 1e-3);
  // Just after a zone, or so far before one that the stretch ends where it begins; the nearest that is clear of them all.
  const choices = merged.flatMap(([a, b]) => (back > 0 ? [b + back, a] : [b, a - width])).filter((value) => clearAt(value) && inBodies(value)).sort((p, q) => Math.abs(p - position) - Math.abs(q - position));
  if (!choices.length) return null;
  return { plane: { ...plane, position: choices[0] * length }, moved: true, zones: zones.length };
}
