import { shapeCylinderSlice } from "@/lib/cylinderAngle";
import { flaredHalfExtents } from "@/lib/flaredShapeGeometry";
import { MAX_SECTOR_ANGLE, normalizeSectorAngle } from "@/lib/sectorGeometry";
import { shapeFlare } from "@/lib/shapeFlare";
import { MAX_TORUS_ANGLE, normalizeTorusAngle } from "@/lib/torusShape";
import * as THREE from "three";
import { boundsForShapesOfVertices, forEachImportedMeshWorldPoint, meshAabb, meshForShape } from "@/lib/editorMeshCore";
import { quaternionForShape } from "@/lib/geometryRotation";
import { madeToKeep, manifoldRevision, measuresStandIns } from "@/lib/manifoldHandle";
import { PRINTER_PRESETS, type PrinterPreset } from "@/lib/printerPresets.generated";
import { shapeHasAlongDeform } from "@/lib/slopeAlong";
import { extrudeTwistPivot, isNonSolidShape, mirrorSign, preservesEdgeTreatmentSize, shapeDepth, shapeExtrudeDeformAt, shapeHasExtrudeDeform, shapeHasTaper, shapeTaperScaleAt, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

export function printerPresetById(id: string | undefined | null): PrinterPreset | null {
  if (!id) return null;
  return PRINTER_PRESETS.find((preset) => preset.id === id) ?? null;
}

export type BedFootprint = { minX: number; maxX: number; minZ: number; maxZ: number };

/** How far apart in angle the heights are that a twisted body's corners are followed at: 2 degrees miss at most 0.015 % of the reach. */
const TWIST_STEP_RADIANS = Math.PI / 90;

/**
 * The corners of a body's own box, turned the way the body is turned, from its middle. A taper, a lean and a twist
 * move them as the mesh moves its points (transformMesh): the width and the depth scaled up the height, the top
 * shifted, and the box turned about its middle or its pivot by a share of the twist that grows with the height. A
 * twist is followed in steps, for the corners of a square turned half way up reach past both its bottom and its top.
 * A slope along only lowers the top, so the box still holds it. A body that does not fill its box stays inside it.
 */
function shapeBoxCorners(shape: WorkplaneShape): THREE.Vector3[] {
  // A flare at the foot or top reaches outside the body's box (shapeFlare.ts).
  const flared = flaredHalfExtents(shape);
  const halfWidth = flared?.x ?? shapeWidth(shape) / 2;
  const halfDepth = flared?.z ?? shapeDepth(shape) / 2;
  const halfHeight = shape.height / 2;
  const turn = quaternionForShape(shape);
  const corners: THREE.Vector3[] = [];
  const tapered = shapeHasTaper(shape);
  const deformed = shapeHasExtrudeDeform(shape);
  if (!tapered && !deformed) {
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) corners.push(new THREE.Vector3(sx * halfWidth, sy * halfHeight, sz * halfDepth).applyQuaternion(turn));
      }
    }
    return corners;
  }
  const twist = deformed ? Math.abs(shapeExtrudeDeformAt(shape, 1).twistRadians) : 0;
  const steps = Math.max(1, Math.ceil(twist / TWIST_STEP_RADIANS));
  const pivot = deformed ? extrudeTwistPivot(shape) : undefined;
  const pivotX = pivot?.x ?? 0;
  const pivotZ = pivot?.z ?? 0;
  const mirrorX = mirrorSign(shape.mirrorX);
  const mirrorY = mirrorSign(shape.mirrorY);
  const mirrorZ = mirrorSign(shape.mirrorZ);
  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    const widthScale = tapered ? shapeTaperScaleAt(shape, t, "width") : 1;
    const depthScale = tapered ? shapeTaperScaleAt(shape, t, "depth") : 1;
    const deform = deformed ? shapeExtrudeDeformAt(shape, t) : { twistRadians: 0, offsetX: 0, offsetZ: 0 };
    const cos = Math.cos(deform.twistRadians);
    const sin = Math.sin(deform.twistRadians);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const aboutX = sx * halfWidth * widthScale - pivotX;
        const aboutZ = sz * halfDepth * depthScale - pivotZ;
        const x = pivotX + aboutX * cos - aboutZ * sin + deform.offsetX;
        const z = pivotZ + aboutX * sin + aboutZ * cos + deform.offsetZ;
        corners.push(new THREE.Vector3(x * mirrorX, (t * 2 - 1) * halfHeight * mirrorY, z * mirrorZ).applyQuaternion(turn));
      }
    }
  }
  return corners;
}

/**
 * Where a body stands on the plate, seen from above: its box, turned the way the
 * body is turned, projected onto the workplane, with its taper, lean and twist.
 * A body that does not fill its box, an imported one too, stays inside it, so
 * the footprint never reports too little.
 */
export function shapeBedFootprint(shape: WorkplaneShape): BedFootprint {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const corner of shapeBoxCorners(shape)) {
    minX = Math.min(minX, corner.x);
    maxX = Math.max(maxX, corner.x);
    minZ = Math.min(minZ, corner.z);
    maxZ = Math.max(maxZ, corner.z);
  }
  return { minX: shape.x + minX, maxX: shape.x + maxX, minZ: shape.z + minZ, maxZ: shape.z + maxZ };
}

/**
 * How low and how high a body reaches above the workplane, its box turned the
 * way the body is turned - the same generous box as the footprint.
 */
export function shapeVerticalExtent(shape: WorkplaneShape): { minY: number; maxY: number } {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const corner of shapeBoxCorners(shape)) {
    minY = Math.min(minY, corner.y);
    maxY = Math.max(maxY, corner.y);
  }
  const centre = (shape.elevation ?? 0) + shape.height / 2;
  return { minY: centre + minY, maxY: centre + maxY };
}

export type BedOverhang = {
  shape: WorkplaneShape;
  /** How far the body reaches past each edge of the plate, in millimetres (0 = inside). */
  left: number;
  right: number;
  back: number;
  front: number;
  /** On a round plate, how far it reaches past the edge instead of past the four sides (0 = inside). */
  edge: number;
  /** How far it reaches above the printer's build height (0 = fits). */
  top: number;
};

/** A hair of tolerance, so a body placed exactly on the edge does not count. */
const BED_EDGE_TOLERANCE = 0.01;

/** Where a body's own mesh reaches, in the world: its box seen from above and up the height, and how far from the plate's middle. */
type MeshExtent = { minX: number; maxX: number; minZ: number; maxZ: number; minY: number; maxY: number; reach: number };

/**
 * The body's mesh measured point by point, for when its turned box says it does not fit: the box round a turned body
 * reaches past its corners long before the body does (a cylinder as wide as the plate turned 45 degrees about the
 * vertical, a tilted ball). An imported mesh is read in place; a million triangles took seconds and a gigabyte through
 * meshForShape. Null when there is no mesh to measure, and the box stands.
 */
function measuredMeshExtent(shape: WorkplaneShape, originX = 0, originZ = 0): MeshExtent | null {
  const extent: MeshExtent = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, minY: Infinity, maxY: -Infinity, reach: 0 };
  let reachSquared = 0;
  const visit = (x: number, y: number, z: number) => {
    const rx = x - originX;
    const rz = z - originZ;
    if (rx < extent.minX) extent.minX = rx;
    if (rx > extent.maxX) extent.maxX = rx;
    if (rz < extent.minZ) extent.minZ = rz;
    if (rz > extent.maxZ) extent.maxZ = rz;
    if (y < extent.minY) extent.minY = y;
    if (y > extent.maxY) extent.maxY = y;
    const distance = rx * rx + rz * rz;
    if (distance > reachSquared) reachSquared = distance;
  };
  try {
    if (!forEachImportedMeshWorldPoint(shape, visit)) {
      const { vertices } = madeToKeep(() => meshForShape(shape));
      for (const [x, y, z] of vertices) visit(x, y, z);
    }
  } catch {
    return null;
  }
  if (!Number.isFinite(extent.minX)) return null;
  extent.reach = Math.sqrt(reachSquared);
  return extent;
}

/** Whether a body's mesh can still change without a new object (e.g. text/labels while a font loads). */
function shapeCanDependOnFont(shape: WorkplaneShape): boolean {
  if (shape.kind === "text" || shape.kind === "gridfinity") return true;
  if (shape.textBack || shape.sketchProfile?.back) return true;
  if (shape.surfaceTexture?.pattern === "text") return true;
  if (shape.surfaceTextureLayers?.some((layer) => layer.pattern === "text")) return true;
  return Boolean(shape.groupedShapes?.some(shapeCanDependOnFont));
}

/**
 * The extents measured so far, kept per body and plate origin: the warning is worked out again whenever any body
 * changes, with every step of a drag, and a turned body that hangs over was measured corner by corner each time
 * although it had not moved (Antigravity round 40, gp19-19). A changed body is a new object and is measured anew.
 */
const measuredExtents = new WeakMap<WorkplaneShape, { ox: number; oz: number; revision: number; extent: MeshExtent | null }>();

/**
 * The box of a turned import where it stands, from the box editorMeshCore keeps per import and turn (meshAabb): the
 * same six numbers as measuredMeshExtent's to the last bit, a sum being no smaller for a larger number, so a body that
 * is only moved or lifted is not measured again. Null for a body that box does not serve, which is then measured. It
 * has no reach: only a square plate asks for it.
 */
function placedImportBox(shape: WorkplaneShape, originX = 0, originZ = 0): MeshExtent | null {
  const mesh = shape.importedMesh;
  // The bodies meshAabb / boundsForShapesOfVertices take from that box (importedMeshTurnedBox), and no other:
  // a wrapped import uses boundsForShapesOfVertices so it gets the tight vertex box rather than its cylinder box.
  if (shape.kind !== "mesh" || !mesh || mesh.positions.length < 9) return null;
  if (shapeHasTaper(shape) || shapeHasExtrudeDeform(shape) || shapeHasAlongDeform(shape) || preservesEdgeTreatmentSize(shape)) return null;
  const box = shape.cylinderWrap ? boundsForShapesOfVertices([shape]) : meshAabb(shape);
  return {
    minX: box.minX - originX,
    maxX: box.maxX - originX,
    minZ: box.minZ - originZ,
    maxZ: box.maxZ - originZ,
    minY: box.minY,
    maxY: box.maxY,
    reach: Number.NaN,
  };
}

/** measuredMeshExtent, kept per body; on a square plate an import's box comes from the kept box of its turn. */
function meshExtentOf(shape: WorkplaneShape, round: boolean, originX = 0, originZ = 0): MeshExtent | null {
  const cached = measuredExtents.get(shape);
  // A stand-in measured for the view (measuredForView) is none for what is placed.
  const revision = measuresStandIns() ? -1 - manifoldRevision() : manifoldRevision();
  if (cached && cached.ox === originX && cached.oz === originZ && cached.revision === revision) return cached.extent;
  if (!round) {
    const box = placedImportBox(shape, originX, originZ);
    if (box) return box;
  }
  const extent = measuredMeshExtent(shape, originX, originZ);
  // Skip bodies whose mesh can still change without a new object (a text while its font loads); a body measured
  // before the mesh kernel was there (a stand-in, e.g. a clamp for two pipes) is measured again once it is.
  if (!shapeCanDependOnFont(shape)) measuredExtents.set(shape, { ox: originX, oz: originZ, revision, extent });
  return extent;
}

/**
 * The bodies that do not fit a printer of `width` x `depth` x `height`: past
 * the plate, centred on the workplane origin as the grid is, or taller than
 * the build height. Height counts from the lowest printed body, because the
 * slicer sets the model down on the plate anyway - a design that floats or
 * sinks a little is not too tall for that. Holes, hidden bodies and rulers are
 * not printed, so they never count. A `round` plate (a delta printer's, #1024)
 * is a circle `width` across. The turned box comes first; a body whose box does
 * not fit is measured again on its own mesh (round 30), on a square plate too.
 */
export function bedOverhangs(
  shapes: readonly WorkplaneShape[],
  width: number,
  depth: number,
  height?: number,
  round = false,
  originX = 0,
  originZ = 0,
  measureUpright = true,
): BedOverhang[] {
  const halfWidth = width / 2;
  const halfDepth = depth / 2;
  const printed = shapes.filter((shape) => !shape.hole && !shape.hidden && !isNonSolidShape(shape));
  // Compute footprint and vertical extent in a single shapeBoxCorners pass per shape.
  const boundsByShape = new Map<WorkplaneShape, { footprint: BedFootprint; minY: number; maxY: number }>();
  let boxBase = Infinity;
  for (const shape of printed) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const corner of shapeBoxCorners(shape)) {
      minX = Math.min(minX, corner.x);
      maxX = Math.max(maxX, corner.x);
      minY = Math.min(minY, corner.y);
      maxY = Math.max(maxY, corner.y);
      minZ = Math.min(minZ, corner.z);
      maxZ = Math.max(maxZ, corner.z);
    }
    const centreY = (shape.elevation ?? 0) + shape.height / 2;
    const extentMinY = centreY + minY;
    const extentMaxY = centreY + maxY;
    boundsByShape.set(shape, {
      footprint: {
        minX: shape.x - originX + minX,
        maxX: shape.x - originX + maxX,
        minZ: shape.z - originZ + minZ,
        maxZ: shape.z - originZ + maxZ,
      },
      minY: extentMinY,
      maxY: extentMaxY,
    });
    if (extentMinY < boxBase) boxBase = extentMinY;
  }
  const meshOf = (shape: WorkplaneShape) => meshExtentOf(shape, round, originX, originZ);
  // The lowest point really printed, found only when some body's box is too tall: the boxes reach lower than the
  // bodies, so only bodies whose box starts below the lowest mesh found so far are measured.
  const tightUpright = (shape: WorkplaneShape) => measureUpright && uprightMeshTighterThanBox(shape);
  let meshBase: number | null = null;
  const lowestPrinted = () => {
    if (meshBase !== null) return meshBase;
    let lowest = Infinity;
    for (const shape of [...printed].sort((a, b) => (boundsByShape.get(a)?.minY ?? 0) - (boundsByShape.get(b)?.minY ?? 0))) {
      const boxLow = boundsByShape.get(shape)?.minY ?? 0;
      if (boxLow >= lowest) break;
      lowest = Math.min(lowest, turnedAtASlant(shape) || tightUpright(shape) ? (meshOf(shape)?.minY ?? boxLow) : boxLow);
    }
    meshBase = Number.isFinite(lowest) ? lowest : boxBase;
    return meshBase;
  };
  const sidesOf = (box: { minX: number; maxX: number; minZ: number; maxZ: number }) => ({
    left: Math.max(0, -halfWidth - box.minX),
    right: Math.max(0, box.maxX - halfWidth),
    back: Math.max(0, -halfDepth - box.minZ),
    front: Math.max(0, box.maxZ - halfDepth),
  });
  const overhangs: BedOverhang[] = [];
  for (const shape of printed) {
    const shapeBounds = boundsByShape.get(shape)!;
    const footprint = shapeBounds.footprint;
    let sides = round ? { left: 0, right: 0, back: 0, front: 0 } : sidesOf(footprint);
    let edge = round ? Math.max(0, roundBedReach(footprint) - halfWidth) : 0;
    let top = height ? Math.max(0, shapeBounds.maxY - boxBase - height) : 0;
    // An upright body turned by quarters fills its box out to its sides on a square plate, except partial arcs and
    // non-box-filling outlines (sector, star, crescent, gear, partial cylinder/torus): only those, a round plate, a
    // body turned at a slant, a deformed body or a cylinder-wrapped arc can gain from its mesh, which is costly to measure on a large one.
    if (Math.max(sides.left, sides.right, sides.back, sides.front, edge, top) > BED_EDGE_TOLERANCE && (round || turnedAtASlant(shape) || tightUpright(shape) || shapeHasExtrudeDeform(shape) || shapeHasAlongDeform(shape) || Boolean(shape.cylinderWrap) || Boolean(shapeFlare(shape)))) {
      const mesh = meshOf(shape);
      if (mesh) {
        if (!round) {
          const tight = sidesOf(mesh);
          sides = { left: Math.min(sides.left, tight.left), right: Math.min(sides.right, tight.right), back: Math.min(sides.back, tight.back), front: Math.min(sides.front, tight.front) };
        }
        if (round) edge = Math.min(edge, Math.max(0, mesh.reach - halfWidth));
        if (height && top > BED_EDGE_TOLERANCE) top = Math.min(top, Math.max(0, mesh.maxY - lowestPrinted() - height));
      } else if (height && top > BED_EDGE_TOLERANCE) {
        // No mesh to measure (not yet built): its box still counts from the lowest body printed.
        top = Math.min(top, Math.max(0, shapeBounds.maxY - lowestPrinted() - height));
      }
    } else if (height && top > BED_EDGE_TOLERANCE) {
      // Its own box is tight, but the base it was measured from may be a slanted body's box reaching below the plate:
      // an upright box beside a turned ball was warned as too tall by however far the ball's box sank.
      top = Math.min(top, Math.max(0, shapeBounds.maxY - lowestPrinted() - height));
    }
    if (Math.max(sides.left, sides.right, sides.back, sides.front, edge, top) > BED_EDGE_TOLERANCE) {
      overhangs.push({ shape, ...sides, edge, top });
    }
  }
  return overhangs;
}

/** Whether an upright body leaves empty space inside its box, so the plate warning should check its mesh. */
function uprightMeshTighterThanBox(shape: WorkplaneShape): boolean {
  if (shape.kind === "star" || shape.kind === "crescent" || shape.kind === "gear") return true;
  if (shape.kind === "sector") return normalizeSectorAngle(shape.sectorAngle) < MAX_SECTOR_ANGLE;
  if (shape.kind === "cylinder") return shapeCylinderSlice(shape) !== undefined;
  if (shape.kind === "torus") {
    return normalizeTorusAngle(shape.torusRingAngle) < MAX_TORUS_ANGLE
      || normalizeTorusAngle(shape.torusAngle) < MAX_TORUS_ANGLE;
  }
  return false;
}

/** Whether a body is turned other than by quarter turns, so its turned box reaches past its own corners. */
function turnedAtASlant(shape: WorkplaneShape) {
  const off = (degrees: number | undefined) => Math.abs((((degrees ?? 0) % 90) + 90) % 90) > 1e-6 && Math.abs((((degrees ?? 0) % 90) + 90) % 90 - 90) > 1e-6;
  return off(shape.rotation) || off(shape.rotationX) || off(shape.rotationZ);
}

/** How far from the plate's middle a body's turned box reaches, seen from above, for a round plate (#1024). */
function roundBedReach(footprint: BedFootprint) {
  return Math.max(...[footprint.minX, footprint.maxX].flatMap((x) => [footprint.minZ, footprint.maxZ].map((z) => Math.hypot(x, z))));
}

/**
 * The warning clicked away body by body (#640): the ids still dismissed are only those that
 * are still outside, so a body that fits again and is moved out later warns again. Returns
 * `dismissed` itself when nothing changed, so a React state keeps its identity.
 */
export function keepDismissedOverhangs(dismissed: ReadonlySet<string>, overhangs: readonly BedOverhang[]): ReadonlySet<string> {
  if (dismissed.size === 0) return dismissed;
  const outside = new Set(overhangs.map((overhang) => overhang.shape.id));
  const kept = [...dismissed].filter((id) => outside.has(id));
  return kept.length === dismissed.size ? dismissed : new Set(kept);
}

/**
 * The bodies the warning's "Move onto the plate" button lays back (Discussion #2622): those reaching past the plate's
 * side. One that is only too tall would not fit anywhere else either, nor one wider or deeper than the plate (on a round
 * plate, than the square inside its circle, which the packing uses); a locked body and a loose hole stay put.
 */
export function overhangIdsToMoveBack(overhangs: readonly BedOverhang[], plate: { width: number; depth: number }, round = false): string[] {
  const width = round ? plate.width * Math.SQRT1_2 : plate.width;
  const depth = round ? plate.width * Math.SQRT1_2 : plate.depth;
  return overhangs
    .filter((overhang) => {
      const footprint = shapeBedFootprint(overhang.shape);
      return footprint.maxX - footprint.minX <= width + 1e-6 && footprint.maxZ - footprint.minZ <= depth + 1e-6;
    })
    .filter((overhang) => !overhang.shape.locked && !overhang.shape.hole && !isNonSolidShape(overhang.shape) && (overhang.left > 0.01 || overhang.right > 0.01 || overhang.back > 0.01 || overhang.front > 0.01 || overhang.edge > 0.01))
    .map((overhang) => overhang.shape.id);
}
