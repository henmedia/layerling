/**
 * Keep-shape zones: a box, cylinder, sphere, cone or pyramid marked as a zone (`keepShapeZone`) keeps the part of
 * another body inside it at its size when that body is scaled. A screw hole, a thread, a plug's opening or a label
 * stays exactly as it was while the case around it grows or shrinks.
 *
 * The scale is done along the design's three axes, one after the other, the way the Split panel's stretch makes a body
 * longer: along each axis the slabs the zones take up keep their length, and the rest of the body takes all of the
 * change. Inside a zone a point therefore only moves, and outside it every straight wall stays straight, as every slab
 * is scaled evenly. The body is cut at the zones' sides first, so each triangle lies in one slab and comes out exact.
 *
 * A zone that reaches out of the body at both ends of an axis (a hole straight through a plate) keeps nothing along
 * that axis: the feature runs through, so it follows the body there, and only its width is kept.
 */

import * as THREE from "three";
import { MIN_SHAPE_DIMENSION, meshAabb, meshForShape } from "@/lib/editorMeshCore";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { SCALE_PERCENT_MAX, SCALE_PERCENT_MIN, scaleShapesByPercent, worldBoxOfShapes, type ScaleByPercentMode } from "@/lib/scaleByPercent";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { canonicalizeShape, cleanNearZero, hasFixedSize, isNonSolidShape } from "@/lib/workplaneShapes";
import type { Cuboid } from "@/lib/editorMeshCore";
import type { ShapeKind, WorkplaneShape } from "@/types/layerling";

/** Kinds of body that can be a keep-shape zone: the simple solids, as for a texture mask. */
export const KEEP_SHAPE_ZONE_KINDS: readonly ShapeKind[] = ["box", "roundedBox", "cylinder", "ellipse", "sphere", "halfSphere", "cone", "pyramid"];

/** The share of an axis that has to stay free to take the change: below it the free slabs would be squeezed to nothing. */
const MIN_FREE_SCALE = 0.01;

/** How close (mm) a zone's side may come to the body's end and still count as reaching past it. */
const END_TOLERANCE = 1e-6;

/** Whether this body can be marked as a keep-shape zone. */
export function offersKeepShapeZone(shape: WorkplaneShape | null | undefined) {
  return Boolean(shape && KEEP_SHAPE_ZONE_KINDS.includes(shape.kind) && !shape.groupedShapes?.length && !shape.importedMesh && !shape.surfaceTexture);
}

/** Whether this body is a marked keep-shape zone. */
export function isKeepShapeZone(shape: WorkplaneShape) {
  return Boolean(shape.keepShapeZone) && offersKeepShapeZone(shape);
}

type Interval = [number, number];

/**
 * One axis of a scale with zones: the old body's extent, where it grows from, and the slabs that keep their length.
 * `at(value)` is where a point along the axis goes.
 */
export type KeepSizeAxis = {
  min: number;
  max: number;
  /** The points at which the scale changes between the free and the kept slabs. */
  breaks: number[];
  at: (value: number) => number;
};

/**
 * The map along one axis: the body from `min` to `max`, scaled by `factor` from `from`, with the slabs in `kept`
 * keeping their length. Null when the kept slabs leave too little to take the change (a body cannot shrink below
 * what its zones keep), or when the whole axis is kept and its length is to change.
 */
export function keepSizeAxis(min: number, max: number, from: number, factor: number, kept: readonly Interval[]): KeepSizeAxis | null {
  const length = max - min;
  // The kept slabs within the body, sorted and merged.
  const slabs = kept
    .map(([a, b]): Interval => [Math.max(min, Math.min(a, b)), Math.min(max, Math.max(a, b))])
    .filter(([a, b]) => b - a > END_TOLERANCE)
    .sort((p, q) => p[0] - q[0]);
  const merged: Interval[] = [];
  for (const slab of slabs) {
    const last = merged[merged.length - 1];
    if (last && slab[0] <= last[1]) last[1] = Math.max(last[1], slab[1]);
    else merged.push([slab[0], slab[1]]);
  }
  const keptLength = merged.reduce((sum, [a, b]) => sum + (b - a), 0);
  const freeLength = length - keptLength;
  const newLength = length * factor;
  if (freeLength <= END_TOLERANCE) {
    if (Math.abs(newLength - length) > END_TOLERANCE) return null;
  }
  const freeScale = freeLength > END_TOLERANCE ? (newLength - keptLength) / freeLength : 1;
  if (!(freeScale >= MIN_FREE_SCALE)) return null;
  // Where the body's start lands: as a plain scale puts it, so the point it grows from stays (the bottom, the middle).
  const start = from + (min - from) * factor;
  // The breaks and where each lands, walking along the axis.
  const breaks: number[] = [min];
  const landed: number[] = [start];
  let at = min;
  let to = start;
  for (const [a, b] of merged) {
    if (a > at) {
      to += (a - at) * freeScale;
      at = a;
      breaks.push(at);
      landed.push(to);
    }
    to += b - a;
    at = b;
    breaks.push(at);
    landed.push(to);
  }
  if (max > at) {
    breaks.push(max);
    landed.push(to + (max - at) * freeScale);
  }
  const map = (value: number) => {
    if (value <= breaks[0]) return landed[0] + (value - breaks[0]) * freeScale;
    for (let index = 1; index < breaks.length; index += 1) {
      if (value <= breaks[index]) {
        const span = breaks[index] - breaks[index - 1];
        const t = span > 0 ? (value - breaks[index - 1]) / span : 0;
        return landed[index - 1] + (landed[index] - landed[index - 1]) * t;
      }
    }
    const last = breaks.length - 1;
    return landed[last] + (value - breaks[last]) * freeScale;
  };
  return { min, max, breaks: breaks.slice(1, -1), at: map };
}

/** The slab a zone keeps along one axis of the body, or null when it reaches past both ends (a feature running through). */
function keptSlab(zoneMin: number, zoneMax: number, bodyMin: number, bodyMax: number): Interval | null {
  if (zoneMin <= bodyMin + END_TOLERANCE && zoneMax >= bodyMax - END_TOLERANCE) return null;
  return [zoneMin, zoneMax];
}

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

/** A scale by `factor` from the point `from`, with zones keeping their slabs: one map per axis. */
export type KeepSizeScale = { x: KeepSizeAxis; y: KeepSizeAxis; z: KeepSizeAxis };

/**
 * The map for a box of bodies scaled by `factor` from `from` (the middle of its bottom), the zones in `zones` keeping
 * their slabs; or the axis that cannot take the change.
 */
export function keepSizeScaleFor(
  box: Cuboid,
  from: [number, number, number],
  factor: number,
  zones: readonly WorkplaneShape[],
  bodyBoxes: readonly Cuboid[] = [],
): KeepSizeScale | { failed: "x" | "y" | "z" } {
  const zoneBoxes = zones.map(meshAabb);
  // Whether a zone runs through is judged against the bodies it reaches into, not the whole layout: a hole through one
  // plate runs through it even when another, taller body in the same layout sticks out past it.
  const reached = zoneBoxes.map((zone) => {
    const hit = bodyBoxes.filter((body) => boxesTouch(body, zone));
    return hit.length ? boxOfCuboids(hit) : box;
  });
  const axis = (key: "X" | "Y" | "Z", index: number) => {
    const min = box[`min${key}`];
    const max = box[`max${key}`];
    const kept = zoneBoxes
      .map((zone, at) => keptSlab(zone[`min${key}`], zone[`max${key}`], reached[at][`min${key}`], reached[at][`max${key}`]))
      .filter((slab): slab is Interval => slab !== null);
    return keepSizeAxis(min, max, from[index], factor, kept);
  };
  const x = axis("X", 0);
  if (!x) return { failed: "x" };
  const y = axis("Y", 1);
  if (!y) return { failed: "y" };
  const z = axis("Z", 2);
  if (!z) return { failed: "z" };
  return { x, y, z };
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

/** The triangles cut at every break of the scale and moved where it puts them. */
export function keepSizeScalePositions(positions: readonly number[], scale: KeepSizeScale): number[] {
  let cut: number[] = [...positions];
  ([scale.x, scale.y, scale.z] as const).forEach((axis, index) => {
    axis.breaks.forEach((value) => { cut = cutTrianglesAtPlane(cut, index, value); });
  });
  for (let i = 0; i + 2 < cut.length; i += 3) {
    cut[i] = scale.x.at(cut[i]);
    cut[i + 1] = scale.y.at(cut[i + 1]);
    cut[i + 2] = scale.z.at(cut[i + 2]);
  }
  return cut;
}

/**
 * Whether this body can be scaled with zones: a solid or hole that has a mesh to cut. A reference image, a sketch or a
 * part of one size is only moved; a group is refused as a whole (scaleShapesByPercentKeepingZones), as its parts
 * would be lost in the one mesh.
 */
export function canKeepSizeScale(shape: WorkplaneShape) {
  return !isNonSolidShape(shape) && !hasFixedSize(shape) && !isKeepShapeZone(shape);
}

/**
 * The body scaled with the map, as a mesh under its own id and name, with its look, folder and links; or null when it
 * has no mesh to scale.
 */
export function keepSizeScaledShape(shape: WorkplaneShape, scale: KeepSizeScale): WorkplaneShape | null {
  const mesh = meshForShape(shape);
  if (!mesh.faces.length) return null;
  const positions: number[] = [];
  mesh.faces.forEach((face) => face.forEach((index) => positions.push(...mesh.vertices[index])));
  const rebuilt = splitShapeFromWorldPositions(shape, keepSizeScalePositions(positions, scale), shape.id, shape.name);
  return rebuilt ? canonicalizeShape(carryPreservedShapeMetadata(shape, rebuilt)) : null;
}

/**
 * A body that is not cut but only moved by the map (a zone, or a part of one size): the middle of the part of it
 * within the scaled bodies goes where the map puts it, and its size stays. So a zone reaching out above a plate stays
 * on the same spot of the plate's top, however much the plate below it grows.
 */
export function keepSizeMovedPatch(shape: WorkplaneShape, scale: KeepSizeScale): Partial<WorkplaneShape> {
  const box = meshAabb(shape);
  const shift = (axis: KeepSizeAxis, min: number, max: number) => {
    const from = Math.max(min, axis.min);
    const to = Math.min(max, axis.max);
    const middle = from <= to ? (from + to) / 2 : (min + max) / 2;
    return axis.at(middle) - middle;
  };
  const dx = shift(scale.x, box.minX, box.maxX);
  const dy = shift(scale.y, box.minY, box.maxY);
  const dz = shift(scale.z, box.minZ, box.maxZ);
  return {
    x: cleanNearZero(shape.x + dx, 0.0005),
    z: cleanNearZero(shape.z + dz, 0.0005),
    elevation: cleanNearZero((shape.elevation ?? 0) + dy, 0.0005),
  };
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

/**
 * Scale by percent with keep-shape zones: the zones in `scene` that reach into the bodies keep their part of them at
 * its size, and those bodies become meshes scaled around it (together: all of them by one map, so the layout stays
 * whole; each: every body by its own). A zone in the selection is moved with them, never scaled, unless only zones
 * are picked. Bodies no zone reaches into are scaled as `scaleShapesByPercent` scales them.
 */
export function scaleShapesByPercentKeepingZones(
  shapes: readonly WorkplaneShape[],
  percent: number,
  mode: ScaleByPercentMode,
  maxSize: (shape: WorkplaneShape) => number,
  scene: readonly WorkplaneShape[],
): KeepZonesScaleResult {
  if (!Number.isFinite(percent) || percent < SCALE_PERCENT_MIN || percent > SCALE_PERCENT_MAX) return { ok: false, reason: "percent" };
  const factor = percent / 100;
  // 100 % changes nothing: no body is to become a mesh for it (the window does not offer it, the MCP tool may).
  if (shapes.every(isKeepShapeZone) || !scene.some(isKeepShapeZone) || Math.abs(factor - 1) < 1e-12) {
    const plain = scaleShapesByPercent(shapes, percent, mode, maxSize);
    return plain.ok ? { ...plain, zones: 0 } : plain;
  }
  const bodies = shapes.filter((shape) => !isKeepShapeZone(shape));
  const bodyIds = new Set(bodies.map((shape) => shape.id));
  const patches: Array<{ id: string; patch: Partial<WorkplaneShape>; replace?: WorkplaneShape }> = [];
  const handled = new Set<string>();
  const zonesUsed = new Set<string>();
  for (const group of mode === "each" ? bodies.map((shape) => [shape]) : [bodies]) {
    // Only zones that reach into a body that is cut count: one in the gap between two bodies, or on a reference image
    // only, changes nothing, as the window shows.
    const zones = keepShapeZonesReaching(group, scene);
    if (!zones.length) continue;
    // A group a zone reaches into is refused (its parts would be lost in the one mesh); one no zone reaches is left out of
    // the map and scaled plainly with the rest, so a zone elsewhere in the layout does not stop it.
    const grouped = group.find((shape) => shape.groupedShapes?.length && canKeepSizeScale(shape) && keepShapeZonesReaching([shape], scene).length > 0);
    if (grouped) return { ok: false, reason: "zoneGroup", name: grouped.name };
    const mapped = group.filter((shape) => !(shape.groupedShapes?.length && canKeepSizeScale(shape)));
    if (!mapped.length) continue;
    const box = boxOfCuboids(mapped.map(meshAabb));
    // It grows from the middle of the bottom of everything scaled together, a group left out of the map included, as the
    // plain scale of those it leaves out does.
    const whole = boxOfCuboids(group.map(meshAabb));
    const map = keepSizeScaleFor(box, [(whole.minX + whole.maxX) / 2, whole.minY, (whole.minZ + whole.maxZ) / 2], factor, zones, mapped.filter(canKeepSizeScale).map(meshAabb));
    if ("failed" in map) return { ok: false, reason: "zoneTooLarge", name: group.length === 1 ? group[0].name : undefined };
    for (const shape of mapped) {
      handled.add(shape.id);
      if (!canKeepSizeScale(shape)) {
        patches.push({ id: shape.id, patch: keepSizeMovedPatch(shape, map) });
        continue;
      }
      // The sizes the map gives the body, which differ from the plain scale's where its slabs keep their length.
      const own = meshAabb(shape);
      const sizes = [map.x.at(own.maxX) - map.x.at(own.minX), map.y.at(own.maxY) - map.y.at(own.minY), map.z.at(own.maxZ) - map.z.at(own.minZ)];
      if (sizes.some((size) => size < MIN_SHAPE_DIMENSION)) return { ok: false, reason: "tooSmall", name: shape.name };
      if (sizes.some((size) => size > maxSize(shape) + 1e-9)) return { ok: false, reason: "tooLarge", name: shape.name };
      const scaled = keepSizeScaledShape(shape, map);
      if (!scaled) return { ok: false, reason: "zoneMesh", name: shape.name };
      patches.push({ id: shape.id, patch: {}, replace: scaled });
    }
    // The zones move with the part they keep, so they still sit on it for the next scale.
    for (const zone of zones) {
      if (zonesUsed.has(zone.id)) continue;
      zonesUsed.add(zone.id);
      if (!zone.locked) patches.push({ id: zone.id, patch: keepSizeMovedPatch(zone, map) });
    }
  }
  // Bodies no zone reached (a group among them) are scaled plainly; together, around the middle of the whole selection,
  // as the plain scale does, so they stay where the layout puts them.
  const rest = bodies.filter((shape) => !handled.has(shape.id));
  if (rest.length) {
    // Together, around the middle of everything scaled; the bodies the map scaled were checked against it, not here.
    // The same middle the map and the loose zones grow from (the boxes of the meshes, which a turned round body makes
    // smaller than its own box turned); with no body scaled by the map, the plain scale's own.
    const all = boxOfCuboids(bodies.map(meshAabb));
    const around = mode === "together" && handled.size ? new THREE.Box3(new THREE.Vector3(all.minX, all.minY, all.minZ), new THREE.Vector3(all.maxX, all.maxY, all.maxZ)) : undefined;
    const plain = scaleShapesByPercent(rest, percent, mode, maxSize, mode === "together" && !around ? worldBoxOfShapes(bodies) : around);
    if (!plain.ok) return plain;
    patches.push(...plain.patches);
  }
  // A zone among the selection that no body reached is moved with the layout, never scaled.
  const loose = shapes.filter((shape) => isKeepShapeZone(shape) && !zonesUsed.has(shape.id) && !shape.locked);
  if (mode === "together" && loose.length) {
    const box = boxOfCuboids(bodies.map(meshAabb));
    const map = keepSizeScaleFor(box, [(box.minX + box.maxX) / 2, box.minY, (box.minZ + box.maxZ) / 2], factor, []);
    if (!("failed" in map)) loose.forEach((zone) => patches.push({ id: zone.id, patch: keepSizeMovedPatch(zone, map) }));
  }
  return { ok: true, patches, zones: zonesUsed.size };
}
