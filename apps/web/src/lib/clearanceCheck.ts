import type { ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { disposeManifold, exportBodiesWithLooseHoles, shapeToManifoldSolid, visibleExportShapes } from "@/lib/editorBooleans";
import { getManifoldRuntime, type MeshData } from "@/lib/editorMeshCore";
import { t } from "@/lib/i18n";
import type { ManifoldSolid } from "@/lib/manifoldSplit";
import { hasThickness } from "@/lib/manifoldSkin";
import { printerPlayStart } from "@/lib/printerPlay";
import { displayShapeName } from "@/lib/shapeCatalog";
import { supportRibHolds } from "@/lib/supportRibMark";
import { isNonSolidShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The clearance check (Spiel prüfen): for the bodies of a design, or the separate parts of one body printed in place,
 * where they overlap (they would print as one), where they touch, and the narrowest gap between those that come close.
 * It only reads: nothing in the design changes. The same check answers the tool panel and the MCP tool.
 *
 * Everything is measured on the triangle meshes the slicer would get, in the scene's frame (mm, y up: the height the
 * user sees as Z).
 */

/** Pairs further apart than this (mm) are clear without a number: the closest point is not looked for beyond it. */
export const CLEARANCE_SEARCH_MM = 5;
/** Below this gap (mm) a pair is too tight; around 0.3 is tight, 0.4 usual (as the threads' hint says). */
export const CLEARANCE_DEFAULT_THRESHOLD_MM = 0.3;
export const CLEARANCE_THRESHOLD_LIMITS: [number, number] = [0.01, 5];
/** A common volume from this size on (mm³) is an overlap; below it the two only touch. */
export const CLEARANCE_OVERLAP_MM3 = 0.01;
/** Closer than this (mm) two parts touch: they fuse when printed. */
export const CLEARANCE_TOUCH_MM = 0.001;
/** A direction within this angle of the vertical (degrees) lies between layers. */
const LAYER_ANGLE = 45;

export type ClearanceVec3 = [number, number, number];
export type ClearanceBox = { min: ClearanceVec3; max: ClearanceVec3 };
/** "layer": the narrowest place lies between layers (above or below); "side": within the same layer. */
export type ClearanceDirection = "layer" | "side";

export type ClearanceOptions = {
  /** Gaps below this (mm) are too tight. */
  threshold: number;
  /** Check the separate parts of one object (a flexi print, a hinge printed in place) against each other. */
  splitParts: boolean;
  /** How far (mm) the closest point is looked for. */
  searchLength: number;
  /** At most this many triangles in a pair; a pair above it is not checked (see ClearanceResult.unchecked). */
  triangleLimit: number;
  /**
   * The middles of the build plates in the scene (x, z) when the design has more than one: parts on different plates
   * print separately and are never compared against each other. Null or one: the design is one plate.
   */
  plateCenters?: Array<[number, number]> | null;
};

export type ClearancePart = {
  /** The part's key in this result: the object's id, with "#n" for its n-th separate part. */
  key: string;
  id: string;
  name: string;
  /** Which separate part of the object (from 1), or null when the object is checked whole. */
  part: number | null;
  box: ClearanceBox;
  triangles: number;
};

export type ClearanceOverlap = {
  a: string;
  b: string;
  volumeMm3: number;
  center: ClearanceVec3;
  box: ClearanceBox;
  /** The common volume as triangles (nine numbers each), to show it. */
  positions: number[];
};
export type ClearanceTouch = { a: string; b: string; point: ClearanceVec3 | null };
export type ClearanceGap = { a: string; b: string; gapMm: number; pointA: ClearanceVec3; pointB: ClearanceVec3; direction: ClearanceDirection };
export type ClearanceUnchecked = { a: string; b: string; reason: "triangles" | "failed" };

export type ClearanceResult = {
  parts: ClearancePart[];
  overlaps: ClearanceOverlap[];
  touching: ClearanceTouch[];
  /** Gaps below the threshold, narrowest first. */
  tight: ClearanceGap[];
  /** Gaps measured within the search length that are wide enough, narrowest first. */
  fine: ClearanceGap[];
  /** Pairs with nothing closer than the search length (their boxes apart, or measured). */
  clearCount: number;
  unchecked: ClearanceUnchecked[];
  /** Not enough to check: fewer than two parts. */
  tooFew: boolean;
};

export function normalizeClearanceOptions(given: Partial<ClearanceOptions> = {}): ClearanceOptions {
  const number = (value: unknown, fallback: number, [min, max]: [number, number]) => {
    const parsed = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN;
    return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
  };
  return {
    threshold: number(given.threshold, CLEARANCE_DEFAULT_THRESHOLD_MM, CLEARANCE_THRESHOLD_LIMITS),
    splitParts: given.splitParts !== false,
    searchLength: number(given.searchLength, CLEARANCE_SEARCH_MM, [0.1, 100]),
    triangleLimit: Math.round(number(given.triangleLimit, 250_000, [1_000, 10_000_000])),
    plateCenters: Array.isArray(given.plateCenters) && given.plateCenters.length > 1
      && given.plateCenters.every((center) => Array.isArray(center) && center.length === 2 && center.every((value) => typeof value === "number" && Number.isFinite(value)))
      ? (given.plateCenters as Array<[number, number]>) : null,
  };
}

/** Where the narrowest place lies, from the line between its two points: within LAYER_ANGLE of the vertical (scene y) between layers. */
export function clearanceDirection(a: ClearanceVec3, b: ClearanceVec3): ClearanceDirection {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const length = Math.hypot(d[0], d[1], d[2]);
  if (length < 1e-12) return "side";
  return Math.abs(d[1]) / length >= Math.cos((LAYER_ANGLE * Math.PI) / 180) ? "layer" : "side";
}

/** Whether two boxes come within `reach` of each other (the pairs worth measuring). */
export function clearanceBoxesNear(a: ClearanceBox, b: ClearanceBox, reach: number) {
  for (let k = 0; k < 3; k += 1) {
    if (a.min[k] - reach > b.max[k] || b.min[k] - reach > a.max[k]) return false;
  }
  return true;
}

/** The name a part is listed by: the object's own, with "· Part n" for one of its separate parts. */
export function clearancePartName(name: string, part: number | null, partLabel: (n: number) => string) {
  return part === null ? name : `${name} · ${partLabel(part)}`;
}

/** Float32 vertex rounding margin (mm) so an exact gap equal to `threshold` is not falsely flagged as too tight. */
const CLEARANCE_THRESHOLD_TOLERANCE = 1e-4;

/** A measured gap: touching below CLEARANCE_TOUCH_MM, too tight below the threshold, else fine. */
export function classifyClearanceGap(gap: number, threshold: number): "touching" | "tight" | "fine" {
  if (gap < CLEARANCE_TOUCH_MM) return "touching";
  return gap < threshold - CLEARANCE_THRESHOLD_TOLERANCE ? "tight" : "fine";
}

/** The result in the order it is listed: overlaps (largest first), touching, too tight and fine (narrowest first). */
export function sortClearanceResult(result: ClearanceResult): ClearanceResult {
  return {
    ...result,
    overlaps: [...result.overlaps].sort((p, q) => q.volumeMm3 - p.volumeMm3),
    tight: [...result.tight].sort((p, q) => p.gapMm - q.gapMm),
    fine: [...result.fine].sort((p, q) => p.gapMm - q.gapMm),
  };
}

/**
 * A body made of triangles in the scene's frame (nine numbers each), as a mesh object of the design: the common volume
 * of an overlap shown in the view, or several separate parts as one object (a flexi print imported as one STL).
 */
export function clearanceMeshShape(id: string, name: string, color: string, positions: ArrayLike<number>): WorkplaneShape | null {
  if (positions.length < 9) return null;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 1) {
    min[i % 3] = Math.min(min[i % 3], positions[i]);
    max[i % 3] = Math.max(max[i % 3], positions[i]);
  }
  const center = [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2];
  const local = Array.from(positions, (value, i) => value - center[i % 3]);
  const width = Math.max(1e-3, max[0] - min[0]), height = Math.max(1e-3, max[1] - min[1]), depth = Math.max(1e-3, max[2] - min[2]);
  return {
    id,
    name,
    kind: "mesh",
    color,
    x: center[0],
    z: center[2],
    elevation: center[1],
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    importedMesh: { positions: local, baseWidth: width, baseDepth: depth, baseHeight: height, triangleCount: Math.floor(local.length / 9), sourceFormat: "json" },
    locked: false,
    hidden: false,
  } as WorkplaneShape;
}

/** The bodies a check takes, as the export does: visible, bundles as their parts, no holes, rulers or reference images. */
export function clearanceSourceShapes(source: readonly WorkplaneShape[]) {
  return visibleExportShapes(source).visible.filter((shape) => !shape.hole && !isNonSolidShape(shape));
}

/**
 * The bodies the clearance, print and layer checks measure: those of clearanceSourceShapes, with the holes left
 * ungrouped cut out of them as the export cuts them (#203). Without such a hole they are those bodies as they are.
 * A cut body goes on as its cut mesh, under its own id and name, still a support rib or on a breakaway base; one cut
 * away entirely drops out, and one whose cut fails stays whole, as in the export.
 */
export async function clearanceCheckShapes(source: readonly WorkplaneShape[]): Promise<WorkplaneShape[]> {
  const { visible } = visibleExportShapes(source);
  const solids = visible.filter((shape) => !shape.hole && !isNonSolidShape(shape));
  if (!solids.length || !visible.some((shape) => shape.hole && !isNonSolidShape(shape))) return solids;
  const { solids: kept, meshes, cut } = await exportBodiesWithLooseHoles(visible);
  return kept.map((shape, index) => (cut[index] ? cutBodyShape(shape, meshes[index]) ?? shape : shape));
}

function cutBodyShape(shape: WorkplaneShape, mesh: MeshData): WorkplaneShape | null {
  const positions = new Float32Array(mesh.faces.length * 9);
  let offset = 0;
  for (const face of mesh.faces) {
    for (const index of face) {
      const vertex = mesh.vertices[index];
      if (!vertex) return null;
      positions[offset++] = vertex[0];
      positions[offset++] = vertex[1];
      positions[offset++] = vertex[2];
    }
  }
  // The name as the checks show the body (a box keeps its translated name, not the mesh's).
  const made = clearanceMeshShape(shape.id, displayShapeName(shape), shape.color, positions);
  if (!made) return null;
  return {
    ...made,
    ...(shape.supportRibFor ? { supportRibFor: shape.supportRibFor } : {}),
    ...(shape.breakawayBase ? { breakawayBase: shape.breakawayBase } : {}),
  };
}

/** `geometry` is built the first time a pair near enough needs it: parts far from every other never get their tree. */
type Part = ClearancePart & { solid: ManifoldSolid; geometry: THREE.BufferGeometry | null; plate: number };

function partGeometry(part: Part) {
  return (part.geometry ??= closestPointGeometry(part.solid));
}

function boxOf(solid: ManifoldSolid): ClearanceBox {
  const box = solid.boundingBox();
  return { min: [box.min[0], box.min[1], box.min[2]], max: [box.max[0], box.max[1], box.max[2]] };
}

/**
 * The part's triangles with a bounding-volume tree, for the closest points. The print check (lib/printCheck.ts) asks
 * the same of its bodies, whether one rests on another; whoever builds it frees it (boundsTree undefined, dispose).
 */
export function closestPointGeometry(solid: ManifoldSolid) {
  const mesh = solid.getMesh();
  try {
    const position = mesh.numProp === 3
      ? new Float32Array(mesh.vertProperties)
      : (() => {
        const count = mesh.vertProperties.length / mesh.numProp;
        const out = new Float32Array(count * 3);
        for (let i = 0; i < count; i += 1) {
          for (let k = 0; k < 3; k += 1) out[i * 3 + k] = mesh.vertProperties[i * mesh.numProp + k];
        }
        return out;
      })();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
    geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(mesh.triVerts), 1));
    geometry.boundsTree = new MeshBVH(geometry);
    return geometry;
  } finally {
    disposeManifold(mesh);
  }
}

/**
 * The body with its cavities cut back out. A cavity is a skin facing inward, but Manifold.compose leaves out a part of
 * negative volume: the body came back solid, and a ball printed in a cage overlapped the whole cage (round 31). Each
 * cavity is turned outward and taken off the body instead.
 */
function bodyWithCavities(runtime: ManifoldToplevel, body: ManifoldSolid, cavities: readonly ManifoldSolid[], created: ManifoldSolid[]): ManifoldSolid {
  let whole = body;
  for (const cavity of cavities) {
    const mesh = cavity.getMesh();
    let turned: ManifoldSolid;
    try {
      const triVerts = Uint32Array.from(mesh.triVerts);
      for (let index = 0; index < triVerts.length; index += 3) {
        const second = triVerts[index + 1];
        triVerts[index + 1] = triVerts[index + 2];
        triVerts[index + 2] = second;
      }
      turned = new runtime.Manifold(new runtime.Mesh({ numProp: mesh.numProp, vertProperties: mesh.vertProperties, triVerts }));
    } finally {
      disposeManifold(mesh);
    }
    created.push(turned);
    whole = whole.subtract(turned);
    created.push(whole);
  }
  return whole;
}

/** A corner of a solid's mesh, or null when it has none. */
function firstCorner(solid: ManifoldSolid): [number, number, number] | null {
  const mesh = solid.getMesh();
  try {
    if (mesh.vertProperties.length < 3) return null;
    return [mesh.vertProperties[0], mesh.vertProperties[1], mesh.vertProperties[2]];
  } finally {
    disposeManifold(mesh);
  }
}

/** Whether `point` lies inside the closed solid, by the crossings of a ray along a slightly skewed direction. */
function pointInsideSolid(solid: ManifoldSolid, point: readonly [number, number, number]) {
  const mesh = solid.getMesh();
  try {
    const props = mesh.vertProperties;
    const stride = mesh.numProp;
    const tris = mesh.triVerts;
    // Skewed off the axes so the ray does not run along an edge or through a corner of an axis-aligned mesh.
    const dir = [0.8726, 0.3412, 0.3496];
    let crossings = 0;
    for (let t = 0; t < tris.length; t += 3) {
      const a = tris[t] * stride, b = tris[t + 1] * stride, c = tris[t + 2] * stride;
      const e1 = [props[b] - props[a], props[b + 1] - props[a + 1], props[b + 2] - props[a + 2]];
      const e2 = [props[c] - props[a], props[c + 1] - props[a + 1], props[c + 2] - props[a + 2]];
      const p = [dir[1] * e2[2] - dir[2] * e2[1], dir[2] * e2[0] - dir[0] * e2[2], dir[0] * e2[1] - dir[1] * e2[0]];
      const det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
      if (Math.abs(det) < 1e-12) continue;
      const s = [point[0] - props[a], point[1] - props[a + 1], point[2] - props[a + 2]];
      const u = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) / det;
      if (u < 0 || u > 1) continue;
      const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]];
      const v = (dir[0] * q[0] + dir[1] * q[1] + dir[2] * q[2]) / det;
      if (v < 0 || u + v > 1) continue;
      if ((e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det > 1e-9) crossings += 1;
    }
    return crossings % 2 === 1;
  } finally {
    disposeManifold(mesh);
  }
}

/**
 * The separate parts of one object: its outer skins, each with the cavities inside it (a ball printed in a cage lies
 * in the cage's cavity, not in the cage). A skin's cavities are cut back out of it. The print check takes the same
 * parts as the pieces that print, so a cavity never counts as a part of its own.
 */
export function separateParts(runtime: ManifoldToplevel, solid: ManifoldSolid, created: ManifoldSolid[]): ManifoldSolid[] {
  const components = solid.decompose();
  // One by one: a scan in hundreds of thousands of pieces is past what a spread call takes as arguments.
  for (const component of components) created.push(component);
  // Skins thinner than a micrometre in an imported mesh are no parts (#2510): checked against the body they hung the page.
  const pieces = components.filter(hasThickness);
  const bodies = pieces.filter((component) => component.volume() > 0);
  const cavities = pieces.filter((component) => component.volume() < 0);
  if (bodies.length === 0) return [solid];
  if (bodies.length === 1) {
    if (pieces.length === components.length) return [solid];
    // The one body with its cavities, without the skins thinner than a micrometre it came with.
    return [bodyWithCavities(runtime, bodies[0], cavities, created)];
  }
  if (!cavities.length) return bodies;
  const holes = new Map<ManifoldSolid, ManifoldSolid[]>();
  for (const cavity of cavities) {
    const box = cavity.boundingBox();
    // The smallest skin round the cavity's box holds it; where the boxes of several skins hold it (an L-shaped body
    // beside a hollow box), the smallest one a corner of the cavity lies in.
    const candidates = bodies
      .filter((body) => {
        const outer = body.boundingBox();
        return [0, 1, 2].every((k) => outer.min[k] <= box.min[k] + 1e-9 && outer.max[k] >= box.max[k] - 1e-9);
      })
      .sort((p, q) => p.volume() - q.volume());
    let holder = candidates[0];
    if (candidates.length > 1) {
      const corner = firstCorner(cavity);
      if (corner) holder = candidates.find((body) => pointInsideSolid(body, corner)) ?? holder;
    }
    if (holder) holes.set(holder, [...(holes.get(holder) ?? []), cavity]);
  }
  return bodies.map((body) => {
    const inside = holes.get(body);
    if (!inside) return body;
    return bodyWithCavities(runtime, body, inside, created);
  });
}

/**
 * Checks the bodies among `source` (see clearanceSourceShapes) against each other: overlaps with their volume, touching
 * parts, and the narrowest gap of every pair that comes within the search length. `partLabel` names a separate part
 * ("Part 2" in the language of the interface).
 */
export async function checkClearance(source: readonly WorkplaneShape[], given: Partial<ClearanceOptions> = {}, partLabel: (n: number) => string = (n) => t("clearance.part", { number: n })): Promise<ClearanceResult> {
  const options = normalizeClearanceOptions(given);
  const shapes = await clearanceCheckShapes(source);
  const empty: ClearanceResult = { parts: [], overlaps: [], touching: [], tight: [], fine: [], clearCount: 0, unchecked: [], tooFew: true };
  if (!shapes.length) return empty;
  const runtime = await getManifoldRuntime();
  const created: ManifoldSolid[] = [];
  const parts: Part[] = [];
  try {
    for (const shape of shapes) {
      // An open mesh too large to cap is refused as "Not manifold" (#1711, as in checkPrint): skip that body like
      // one the kernel cannot read, instead of the whole check failing.
      let solid: ManifoldSolid | null = null;
      try {
        solid = shapeToManifoldSolid(runtime, shape, created);
      } catch {
        solid = null;
      }
      if (!solid) continue;
      created.push(solid);
      if (solid.status() !== "NoError" || solid.numTri() === 0) continue;
      const centers = options.plateCenters;
      let plate = 0;
      if (centers && centers.length > 1) {
        const wholeBox = boxOf(solid);
        const x = (wholeBox.min[0] + wholeBox.max[0]) / 2;
        const z = (wholeBox.min[2] + wholeBox.max[2]) / 2;
        centers.forEach(([cx, cz], index) => {
          if (Math.hypot(x - cx, z - cz) < Math.hypot(x - centers[plate][0], z - centers[plate][1])) plate = index;
        });
      }
      const pieces = options.splitParts ? separateParts(runtime, solid, created) : [solid];
      pieces.forEach((piece, index) => {
        const part = pieces.length > 1 ? index + 1 : null;
        parts.push({
          key: part === null ? shape.id : `${shape.id}#${part}`,
          id: shape.id,
          name: clearancePartName(displayShapeName(shape), part, partLabel),
          part,
          box: boxOf(piece),
          triangles: piece.numTri(),
          solid: piece,
          geometry: null,
          plate,
        });
      });
    }
    const perPlate = new Map<number, number>();
    for (const part of parts) perPlate.set(part.plate, (perPlate.get(part.plate) ?? 0) + 1);
    const hasSamePlatePair = [...perPlate.values()].some((count) => count >= 2);
    const result: ClearanceResult = { ...empty, parts: parts.map(({ solid: _solid, geometry: _geometry, plate: _plate, ...part }) => part), tooFew: !hasSamePlatePair };
    const identity = new THREE.Matrix4();
    const shapeOf = new Map(shapes.map((shape) => [shape.id, shape]));
    for (let i = 0; i < parts.length; i += 1) {
      for (let j = i + 1; j < parts.length; j += 1) {
        const a = parts[i], b = parts[j];
        if (a.plate !== b.plate) continue;
        // A support rib and the part it holds (Discussion #1385): its bridges reach into the part on purpose.
        const shapeA = shapeOf.get(a.id), shapeB = shapeOf.get(b.id);
        if (shapeA && shapeB && supportRibHolds(shapeA, shapeB)) continue;
        if (!clearanceBoxesNear(a.box, b.box, options.searchLength)) {
          result.clearCount += 1;
          continue;
        }
        if (a.triangles + b.triangles > options.triangleLimit) {
          result.unchecked.push({ a: a.key, b: b.key, reason: "triangles" });
          continue;
        }
        try {
          const common = clearanceBoxesNear(a.box, b.box, 0) ? a.solid.intersect(b.solid) : null;
          if (common) created.push(common);
          const volume = common ? Math.max(0, common.volume()) : 0;
          if (common && volume >= CLEARANCE_OVERLAP_MM3) {
            const box = boxOf(common);
            const mesh = common.getMesh();
            const positions: number[] = [];
            for (let k = 0; k < mesh.triVerts.length; k += 1) {
              const at = mesh.triVerts[k] * mesh.numProp;
              positions.push(mesh.vertProperties[at], mesh.vertProperties[at + 1], mesh.vertProperties[at + 2]);
            }
            disposeManifold(mesh);
            result.overlaps.push({
              a: a.key,
              b: b.key,
              volumeMm3: volume,
              center: [(box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2, (box.min[2] + box.max[2]) / 2],
              box,
              positions,
            });
            continue;
          }
          const hitA = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 };
          const hitB = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 };
          const bvh = partGeometry(a).boundsTree as MeshBVH;
          const found = bvh.closestPointToGeometry(partGeometry(b), identity, hitA, hitB, 1e-9, options.searchLength);
          if ((!found || hitA.distance > options.searchLength) && volume <= 0) {
            result.clearCount += 1;
            continue;
          }
          const pointA: ClearanceVec3 = [hitA.point.x, hitA.point.y, hitA.point.z];
          const pointB: ClearanceVec3 = [hitB.point.x, hitB.point.y, hitB.point.z];
          const gap = found ? hitA.distance : 0;
          const kind = volume > 0 ? "touching" : classifyClearanceGap(gap, options.threshold);
          if (kind === "touching") result.touching.push({ a: a.key, b: b.key, point: found ? pointA : null });
          else (kind === "tight" ? result.tight : result.fine).push({ a: a.key, b: b.key, gapMm: gap, pointA, pointB, direction: clearanceDirection(pointA, pointB) });
        } catch {
          result.unchecked.push({ a: a.key, b: b.key, reason: "failed" });
        }
      }
    }
    return sortClearanceResult(result);
  } finally {
    for (const part of parts) {
      if (!part.geometry) continue;
      part.geometry.boundsTree = undefined;
      part.geometry.dispose();
    }
    // The same solid can be listed twice (a primitive, a body that needed no union): each is freed once.
    for (const solid of new Set(created)) {
      try {
        disposeManifold(solid);
      } catch {
        // Freed already.
      }
    }
  }
}

/**
 * The same result for another threshold: the gaps are measured already, only the line between too tight and fine moves
 * (touching and overlaps stay as they are). No new check is needed when the field changes.
 */
export function reclassifyClearance(result: ClearanceResult, threshold: number): ClearanceResult {
  const gaps = [...result.tight, ...result.fine];
  return sortClearanceResult({
    ...result,
    tight: gaps.filter((gap) => classifyClearanceGap(gap.gapMm, threshold) === "tight"),
    fine: gaps.filter((gap) => classifyClearanceGap(gap.gapMm, threshold) === "fine"),
  });
}

const CLEARANCE_SETTINGS_KEY = "layerling.clearanceCheck";

/**
 * The minimum gap a check starts with when none was chosen: the printer's play when it is measured (printerPlay.ts),
 * held within the field, otherwise CLEARANCE_DEFAULT_THRESHOLD_MM.
 */
export function clearanceStartThreshold(play: number | null) {
  const start = printerPlayStart("clearance.threshold", play);
  return start === null ? CLEARANCE_DEFAULT_THRESHOLD_MM : normalizeClearanceOptions({ threshold: start }).threshold;
}

function storedClearanceSettings(storage: Storage): Partial<ClearanceOptions> {
  const stored: unknown = JSON.parse(storage.getItem(CLEARANCE_SETTINGS_KEY) ?? "{}");
  return stored && typeof stored === "object" ? stored as Partial<ClearanceOptions> : {};
}

/**
 * The threshold and the split-parts switch as last used in this browser; blocked storage gives the defaults. A
 * threshold never chosen here starts from the printer's play, so it follows the play until one is.
 */
export function readClearanceSettings(play: number | null = null, storage: Storage | null = typeof window === "undefined" ? null : window.localStorage): Pick<ClearanceOptions, "threshold" | "splitParts"> {
  const start = clearanceStartThreshold(play);
  try {
    if (!storage) throw new Error("no storage");
    const stored = storedClearanceSettings(storage);
    const { threshold, splitParts } = normalizeClearanceOptions({ threshold: start, ...stored });
    return { threshold, splitParts };
  } catch {
    return { threshold: start, splitParts: true };
  }
}

/**
 * Keeps what was changed (the threshold, the switch, or both) beside what this browser kept before. Only a threshold
 * set by hand is written, so one that was never touched keeps following the printer's play.
 */
export function writeClearanceSettings(patch: Partial<Pick<ClearanceOptions, "threshold" | "splitParts">>, storage: Storage | null = typeof window === "undefined" ? null : window.localStorage) {
  try {
    if (!storage) return;
    let before: Partial<ClearanceOptions> = {};
    try {
      before = storedClearanceSettings(storage);
    } catch {
      // A kept value that is no JSON is written over.
    }
    const next = Object.fromEntries(Object.entries({ ...before, ...patch }).filter(([key, value]) => (key === "threshold" || key === "splitParts") && value !== undefined));
    storage.setItem(CLEARANCE_SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // Blocked storage: the settings hold until the page is closed.
  }
}

/** The pair a row of the result stands for: the key the list and the view share. */
export function clearancePairKey(a: string, b: string) {
  return `${a}\u0000${b}`;
}
