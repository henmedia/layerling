import type { ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { closedLidFit, closedLidLeastGap, lidMates, type ClosedLid } from "@/lib/closedLid";
import { lidOwnerMatch, lidStandingAtPath } from "@/lib/lidGroup";
import { bundleHolesAlone, disposeManifold, exportBodiesWithLooseHoles, exportBundleScopeOf, keptWholeForItsDeform, shapeToManifoldSolid, visibleExportShapes, type ExportScopedShape } from "@/lib/editorBooleans";
import { getManifoldRuntime, type MeshData } from "@/lib/editorMeshCore";
import { t } from "@/lib/i18n";
import { DRAW_LATCH_TAB_OVERLAP } from "@/lib/lidDrawLatch";
import type { ManifoldSolid } from "@/lib/manifoldSplit";
import { isSameBodyRegrouped, localIdBase } from "@/lib/localIds";
import { hasThickness } from "@/lib/manifoldSkin";
import { printerPlayStart } from "@/lib/printerPlay";
import { displayShapeName } from "@/lib/shapeCatalog";
import { supportRibHolds } from "@/lib/supportRibMark";
import { isNonSolidShape, shapeHasShapeDeform } from "@/lib/workplaneShapes";
import { noteManifoldFault } from "@/lib/manifoldHandle";
import { ensureVasePatternMapsForShapes } from "@/lib/vasePatternMaps";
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
  /** The box of a lid checked without it, and the other way round (closedLid.ts lidMates): the lid's fit is measured on them, and a lid says which levers are its box's. */
  lidMates?: readonly WorkplaneShape[];
  /** Shapes of the design that are not checked, whose loose holes still cut the bodies that are, as the export does (looseHolesFor). */
  looseHoles?: readonly WorkplaneShape[];
  /** Less room than this (mm) beside a closed lid is too tight; without it the tightest fit Make lid offers. */
  leastLidGap?: number;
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
  /** Each lid made with Make lid, measured as it closes its box, wherever it lies. */
  lids: ClosedLid[];
  /** The names of bodies left out because their mesh is not closed. */
  notClosed: string[];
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
  const len = positions.length;
  if (len < 9) return null;
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  const full = len - (len % 3);
  for (let i = 0; i < full; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
  }
  for (let i = full; i < len; i += 1) {
    const value = positions[i];
    if (i % 3 === 0) { minX = Math.min(minX, value); maxX = Math.max(maxX, value); }
    else if (i % 3 === 1) { minY = Math.min(minY, value); maxY = Math.max(maxY, value); }
    else { minZ = Math.min(minZ, value); maxZ = Math.max(maxZ, value); }
  }
  const cx = (minX + maxX) / 2, cy = minY, cz = (minZ + maxZ) / 2;
  const local = new Array<number>(len);
  for (let i = 0; i < full; i += 3) {
    local[i] = positions[i] - cx;
    local[i + 1] = positions[i + 1] - cy;
    local[i + 2] = positions[i + 2] - cz;
  }
  for (let i = full; i < len; i += 1) {
    local[i] = positions[i] - (i % 3 === 0 ? cx : i % 3 === 1 ? cy : cz);
  }
  const width = Math.max(1e-3, maxX - minX), height = Math.max(1e-3, maxY - minY), depth = Math.max(1e-3, maxZ - minZ);
  return {
    id,
    name,
    kind: "mesh",
    color,
    x: cx,
    z: cz,
    elevation: cy,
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

/** What is visible in the design but not among `shapes`, and has holes that cut the bodies round it: loose ones, and those of a bundle. */
export function looseHolesFor(shapes: readonly WorkplaneShape[], design: readonly WorkplaneShape[]): WorkplaneShape[] {
  const ids = new Set(shapes.map((shape) => shape.id));
  return design.filter((shape) => !ids.has(shape.id) && !shape.hidden && hasVisibleHole(shape));
}

/** Whether the export takes a hole out of `shape` (visibleHoles), told without building the parts of a resized bundle: the panels ask at every change of the design. */
function hasVisibleHole(shape: WorkplaneShape, inHole = false): boolean {
  if (shape.hidden || isNonSolidShape(shape)) return false;
  const hole = inHole || Boolean(shape.hole);
  if (shape.groupOperation !== "bundle" || !shape.groupedShapes?.length || keptWholeForItsDeform(shape)) return hole;
  return shape.groupedShapes.some((part) => hasVisibleHole(part, hole));
}

/** The loose holes an export of `shapes` takes along from the design; a bundle with its holes alone (bundleHolesAlone). */
export function looseHolesAlone(shapes: readonly WorkplaneShape[], design: readonly WorkplaneShape[]): WorkplaneShape[] {
  return looseHolesFor(shapes, design).map((shape) => (shape.hole ? shape : bundleHolesAlone(shape)));
}

/** Whether a bundle's box may miss its holes: its taper, lean or twist is measured on its visible parts, its box on all of them. */
export function holesMayLeaveBox(shape: WorkplaneShape): boolean {
  const hides = (part: WorkplaneShape): boolean => Boolean(part.groupedShapes?.some((child) => child.hidden || hides(child)));
  return shapeHasShapeDeform(shape) ? hides(shape) : Boolean(shape.groupedShapes?.some(holesMayLeaveBox));
}

/** `shapes` with the loose holes of the rest of the design, which cut them in the export too; of a bundle its holes alone, not its bodies. */
export function withLooseHoles(shapes: readonly WorkplaneShape[], design: readonly WorkplaneShape[]): WorkplaneShape[] {
  return [...shapes, ...visibleHoles(looseHolesFor(shapes, design))];
}

/** What a check of only `shapes` takes from the rest of the design: the lids and boxes that belong to them, and the loose holes. */
export function clearanceSurroundings(shapes: readonly WorkplaneShape[], design: readonly WorkplaneShape[]) {
  const mates = lidMates(shapes, design);
  const looseHoles = looseHolesFor([...shapes, ...mates], design);
  return { lidMates: mates, looseHoles, all: [...mates, ...looseHoles] };
}

const visibleHoles = (source: readonly WorkplaneShape[]) => visibleExportShapes(source).visible.filter((shape) => shape.hole && !isNonSolidShape(shape));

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
  const scope = exportBundleScopeOf(shape);
  // The cut body starts from its size now: how much its levers had grown goes along.
  const growth = leversGrowth(shape);
  return {
    ...made,
    ...(scope ? { exportBundleScope: scope } : {}),
    ...(shape.supportRibFor ? { supportRibFor: shape.supportRibFor } : {}),
    ...(shape.breakawayBase ? { breakawayBase: shape.breakawayBase } : {}),
    ...(shape.groupedShapes?.length ? { clearanceIds: idsWithin(shape) } : {}),
    ...(growth !== null ? { clearanceGrowth: growth } : {}),
  } as ExportScopedShape;
}

/** `geometry` is built the first time a pair near enough needs it: parts far from every other never get their tree. */
type Part = ClearancePart & { solid: ManifoldSolid; geometry: THREE.BufferGeometry | null; plate: number; shape: WorkplaneShape };

/**
 * Whether two bodies meet only in the break-off tabs of a draw latch: one holds a lid's levers and the other the box they
 * were made for (known by the ids the lid tool gives them, also inside a group, or by what the lid remembers), and they
 * share four places for each latch, every one as small as a tab's. A lever pushed into the box, or another body that grazes one, is an overlap.
 */
function heldByLatchTabs(a: WorkplaneShape, b: WorkplaneShape, lids: readonly LidLink[], common: ManifoldSolid, created: ManifoldSolid[]) {
  const levers = leversOf(a, b, lids) ? a : leversOf(b, a, lids) ? b : null;
  if (!levers) return false;
  // The tabs grow with the box: in one scaled to 200 % each holds eight times as much.
  const most = DRAW_LATCH_TAB_OVERLAP * Math.max(1, leversGrowth(levers) ?? 1);
  const places = common.decompose();
  created.push(...places);
  return places.length > 0 && places.length % 4 === 0 && places.every((place) => place.volume() <= most);
}

/** By how much the volume of the levers in a body has grown since the lid was made; null when it holds none. */
function leversGrowth(shape: WorkplaneShape & { clearanceGrowth?: number }): number | null {
  if (shape.clearanceGrowth !== undefined) return shape.clearanceGrowth;
  const mesh = shape.importedMesh;
  // A plain group has no mesh of its own, but the size it was grouped at.
  const before = mesh
    ? mesh.baseWidth * mesh.baseDepth * mesh.baseHeight
    : (shape.groupedBaseWidth ?? 0) * (shape.groupedBaseDepth ?? 0) * (shape.groupedBaseHeight ?? 0);
  const own = before > 0 ? (shape.width * shape.depth * shape.height) / before : 1;
  if (shape.id.includes(LATCH_LEVERS_ID)) return own;
  for (const part of shape.groupedShapes ?? []) {
    const inside = leversGrowth(part);
    if (inside !== null) return own * inside;
  }
  return null;
}

const LATCH_LEVERS_ID = "-latch-levers-";

type LidLink = NonNullable<WorkplaneShape["lidFor"]>;

/** What each lid among `shapes`, also inside a bundle or a group, remembers of its box and its loose parts. */
function lidLinks(shapes: readonly WorkplaneShape[]): LidLink[] {
  return shapes.flatMap((shape) => [...(shape.lidFor ? [shape.lidFor] : []), ...lidLinks(shape.groupedShapes ?? [])]);
}

/**
 * Whether `levers` holds the levers of a draw latch on `box`: both carry the id the box had as the lid was made, or the
 * lid names them both. Merged into one body, a box has no parts left to tell it by.
 */
function leversOf(levers: WorkplaneShape, box: WorkplaneShape, lids: readonly LidLink[]) {
  const leverIds = idsWithin(levers).filter((id) => id.includes(LATCH_LEVERS_ID));
  if (!leverIds.length) return false;
  const boxIds = idsWithin(box);
  if (lids.some((lid) => lid.parts?.some((part) => leverIds.some((id) => isSameBodyRegrouped(id, part))) && boxIds.some((id) => isSameBodyRegrouped(id, lid.body)))) return true;
  return leverIds.some((id) => {
    const owner = id.slice(0, id.indexOf(LATCH_LEVERS_ID));
    return boxIds.some((other) => other.startsWith(`${owner}-latch-blocks-`) || (!other.includes("-latch-") && localIdBase(other) === localIdBase(owner)));
  });
}

/** Whether one of the two is the levers of a draw latch and the other the box they print on; `design` holds the lid, if there is one. */
export function isLatchOnBox(a: WorkplaneShape, b: WorkplaneShape, design: readonly WorkplaneShape[]) {
  const lids = lidLinks(design);
  return leversOf(a, b, lids) || leversOf(b, a, lids);
}

/** The ids of a body and of all it was grouped from; a body cut by a loose hole keeps those it had (`cutBodyShape`). */
function idsWithin(shape: WorkplaneShape & { clearanceIds?: string[] }): string[] {
  return shape.clearanceIds ?? [shape.id, ...(shape.groupedShapes ?? []).flatMap(idsWithin)];
}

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
    geometry.computeBoundingBox();
    geometry.boundsTree = new MeshBVH(geometry);
    return geometry;
  } finally {
    disposeManifold(mesh);
  }
}

function boxDistance(a: THREE.Box3, b: THREE.Box3) {
  const dx = a.max.x < b.min.x ? b.min.x - a.max.x : b.max.x < a.min.x ? a.min.x - b.max.x : 0;
  const dy = a.max.y < b.min.y ? b.min.y - a.max.y : b.max.y < a.min.y ? a.min.y - b.max.y : 0;
  const dz = a.max.z < b.min.z ? b.min.z - a.max.z : b.max.z < a.min.z ? a.min.z - b.max.z : 0;
  return Math.hypot(dx, dy, dz);
}

const _segD1 = new THREE.Vector3();
const _segD2 = new THREE.Vector3();
const _segR = new THREE.Vector3();

/** Closest points on segments (p1, q1) and (p2, q2) (Ericson, Real-Time Collision Detection §5.1.9); returns squared distance. */
function closestSegmentSegmentSq(
  p1: THREE.Vector3,
  q1: THREE.Vector3,
  p2: THREE.Vector3,
  q2: THREE.Vector3,
  c1: THREE.Vector3,
  c2: THREE.Vector3,
) {
  _segD1.subVectors(q1, p1);
  _segD2.subVectors(q2, p2);
  _segR.subVectors(p1, p2);
  const a = _segD1.dot(_segD1);
  const e = _segD2.dot(_segD2);
  const f = _segD2.dot(_segR);
  let s = 0;
  let t = 0;
  if (a <= 1e-18 && e <= 1e-18) {
    c1.copy(p1);
    c2.copy(p2);
    return c1.distanceToSquared(c2);
  }
  if (a <= 1e-18) {
    t = Math.min(1, Math.max(0, f / e));
  } else {
    const c = _segD1.dot(_segR);
    if (e <= 1e-18) {
      s = Math.min(1, Math.max(0, -c / a));
    } else {
      const b = _segD1.dot(_segD2);
      const denom = a * e - b * b;
      s = denom > 1e-18 ? Math.min(1, Math.max(0, (b * f - c * e) / denom)) : 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = Math.min(1, Math.max(0, -c / a));
      } else if (t > 1) {
        t = 1;
        s = Math.min(1, Math.max(0, (b - c) / a));
      }
    }
  }
  c1.copy(p1).addScaledVector(_segD1, s);
  c2.copy(p2).addScaledVector(_segD2, t);
  return c1.distanceToSquared(c2);
}

const _triTmp = new THREE.Vector3();
const _triC1 = new THREE.Vector3();
const _triC2 = new THREE.Vector3();
const _triE1 = new THREE.Vector3();
const _triE2 = new THREE.Vector3();
const _triN = new THREE.Vector3();
const _triHit = new THREE.Vector3();

function checkEdgePiercesTriangle(
  p: THREE.Vector3,
  q: THREE.Vector3,
  tri: THREE.Triangle,
  normal: THREE.Vector3,
  outEdge: THREE.Vector3,
  outTri: THREE.Vector3,
  bestSq: number,
) {
  const dp = (p.x - tri.a.x) * normal.x + (p.y - tri.a.y) * normal.y + (p.z - tri.a.z) * normal.z;
  const dq = (q.x - tri.a.x) * normal.x + (q.y - tri.a.y) * normal.y + (q.z - tri.a.z) * normal.z;
  if (!((dp > 0 && dq < 0) || (dp < 0 && dq > 0))) return bestSq;
  const t = dp / (dp - dq);
  _triHit.set(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t, p.z + (q.z - p.z) * t);
  tri.closestPointToPoint(_triHit, _triTmp);
  const dSq = _triHit.distanceToSquared(_triTmp);
  if (dSq < bestSq) {
    outEdge.copy(_triHit);
    outTri.copy(_triTmp);
    return dSq;
  }
  return bestSq;
}

/**
 * Exact squared distance between two triangles in the same frame, returning actual closest points on each triangle.
 * Unlike three-mesh-bvh's ExtendedTriangle.intersectsTriangle, every candidate point lies on its triangle and is
 * measured directly, so disjoint nearly-coplanar triangles on rotated faces cannot falsely report distance 0.
 */
function triangleToTriangleDistanceSq(triA: THREE.Triangle, triB: THREE.Triangle, outA: THREE.Vector3, outB: THREE.Vector3) {
  let bestSq = Infinity;
  const vertsA = [triA.a, triA.b, triA.c] as const;
  const vertsB = [triB.a, triB.b, triB.c] as const;

  for (let i = 0; i < 3; i += 1) {
    const vB = vertsB[i];
    triA.closestPointToPoint(vB, _triTmp);
    const dSq = vB.distanceToSquared(_triTmp);
    if (dSq < bestSq) {
      bestSq = dSq;
      outA.copy(_triTmp);
      outB.copy(vB);
      if (bestSq === 0) return 0;
    }
  }
  for (let i = 0; i < 3; i += 1) {
    const vA = vertsA[i];
    triB.closestPointToPoint(vA, _triTmp);
    const dSq = vA.distanceToSquared(_triTmp);
    if (dSq < bestSq) {
      bestSq = dSq;
      outA.copy(vA);
      outB.copy(_triTmp);
      if (bestSq === 0) return 0;
    }
  }
  for (let i = 0; i < 3; i += 1) {
    const p1 = vertsA[i];
    const q1 = vertsA[(i + 1) % 3];
    for (let j = 0; j < 3; j += 1) {
      const p2 = vertsB[j];
      const q2 = vertsB[(j + 1) % 3];
      const dSq = closestSegmentSegmentSq(p1, q1, p2, q2, _triC1, _triC2);
      if (dSq < bestSq) {
        bestSq = dSq;
        outA.copy(_triC1);
        outB.copy(_triC2);
        if (bestSq === 0) return 0;
      }
    }
  }
  if (bestSq > 1e-12) {
    _triE1.subVectors(triA.b, triA.a);
    _triE2.subVectors(triA.c, triA.a);
    _triN.crossVectors(_triE1, _triE2);
    if (_triN.lengthSq() > 1e-24) {
      for (let j = 0; j < 3; j += 1) {
        bestSq = checkEdgePiercesTriangle(vertsB[j], vertsB[(j + 1) % 3], triA, _triN, outB, outA, bestSq);
        if (bestSq <= 1e-12) return bestSq;
      }
    }
    _triE1.subVectors(triB.b, triB.a);
    _triE2.subVectors(triB.c, triB.a);
    _triN.crossVectors(_triE1, _triE2);
    if (_triN.lengthSq() > 1e-24) {
      for (let i = 0; i < 3; i += 1) {
        bestSq = checkEdgePiercesTriangle(vertsA[i], vertsA[(i + 1) % 3], triB, _triN, outA, outB, bestSq);
        if (bestSq <= 1e-12) return bestSq;
      }
    }
  }
  return bestSq;
}

function readTriangle(tri: THREE.Triangle, triIndex: number, index: THREE.BufferAttribute, pos: THREE.BufferAttribute) {
  const base = triIndex * 3;
  const i0 = index.getX(base);
  const i1 = index.getX(base + 1);
  const i2 = index.getX(base + 2);
  tri.a.fromBufferAttribute(pos, i0);
  tri.b.fromBufferAttribute(pos, i1);
  tri.c.fromBufferAttribute(pos, i2);
}

/**
 * Closest pair of points between two indexed BVH geometries in the same world frame, within `maxThreshold`
 * (stopping early once a pair closer than `minThreshold` is found). Shared by clearanceCheck and printCheck.
 */
export function closestPointsBetweenGeometries(
  geoA: THREE.BufferGeometry,
  geoB: THREE.BufferGeometry,
  minThreshold: number,
  maxThreshold: number,
): { distance: number; pointA: ClearanceVec3; pointB: ClearanceVec3 } | null {
  const bvhA = geoA.boundsTree as MeshBVH | undefined;
  const bvhB = geoB.boundsTree as MeshBVH | undefined;
  const indexA = geoA.index;
  const indexB = geoB.index;
  const posA = geoA.attributes.position as THREE.BufferAttribute | undefined;
  const posB = geoB.attributes.position as THREE.BufferAttribute | undefined;
  if (!bvhA || !bvhB || !indexA || !indexB || !posA || !posB) return null;
  if (!geoB.boundingBox) geoB.computeBoundingBox();
  const boundsB = geoB.boundingBox;
  if (!boundsB) return null;

  let closestDistance = Infinity;
  let found = false;
  const bestA = new THREE.Vector3();
  const bestB = new THREE.Vector3();
  const candA = new THREE.Vector3();
  const candB = new THREE.Vector3();
  const leafBoxA = new THREE.Box3();
  const triA = new THREE.Triangle();
  const triB = new THREE.Triangle();

  bvhA.shapecast({
    boundsTraverseOrder: (box) => boxDistance(box, boundsB),
    intersectsBounds: (box, isLeaf, score) => {
      const dist = score ?? boxDistance(box, boundsB);
      if (dist < closestDistance && dist <= maxThreshold) {
        if (isLeaf) leafBoxA.copy(box);
        return true;
      }
      return false;
    },
    intersectsRange: (offsetA, countA, _contained, _depth, _nodeIndex, leafBox) => {
      // A root that is itself a leaf (10 triangles or fewer: a pyramid, a wedge) never passes intersectsBounds,
      // so the leaf's box comes from here (cross-read gp19-10: a pyramid first found no contact at all).
      if (leafBox) leafBoxA.copy(leafBox);
      else if (geoA.boundingBox) leafBoxA.copy(geoA.boundingBox);
      let stop = false;
      bvhB.shapecast({
        boundsTraverseOrder: (box) => boxDistance(leafBoxA, box),
        intersectsBounds: (box, _isLeaf, score) => {
          const dist = score ?? boxDistance(leafBoxA, box);
          return dist < closestDistance && dist <= maxThreshold;
        },
        intersectsRange: (offsetB, countB) => {
          for (let iB = offsetB, endB = offsetB + countB; iB < endB; iB += 1) {
            readTriangle(triB, iB, indexB, posB);
            for (let iA = offsetA, endA = offsetA + countA; iA < endA; iA += 1) {
              readTriangle(triA, iA, indexA, posA);
              const distSq = triangleToTriangleDistanceSq(triA, triB, candA, candB);
              const dist = Math.sqrt(distSq);
              if (dist < closestDistance && dist <= maxThreshold) {
                closestDistance = dist;
                bestA.copy(candA);
                bestB.copy(candB);
                found = true;
                if (dist < minThreshold) {
                  stop = true;
                  return true;
                }
              }
            }
          }
          return false;
        },
      });
      return stop;
    },
  });

  if (!found || closestDistance > maxThreshold) return null;
  return {
    distance: closestDistance,
    pointA: [bestA.x, bestA.y, bestA.z],
    pointB: [bestB.x, bestB.y, bestB.z],
  };
}

/**
 * The body with its cavities cut back out. A cavity is a skin facing inward, but Manifold.compose leaves out a part of
 * negative volume: the body came back solid, and a ball printed in a cage overlapped the whole cage (round 31). Each
 * cavity is turned outward and taken off the body instead.
 */
export function bodyWithCavities(runtime: ManifoldToplevel, body: ManifoldSolid, cavities: readonly ManifoldSolid[], created: ManifoldSolid[]): ManifoldSolid {
  let whole = body;
  for (const cavity of cavities) {
    const turned = turnedInsideOut(runtime, cavity);
    created.push(turned);
    whole = whole.subtract(turned);
    created.push(whole);
  }
  return whole;
}

/** The same surface facing the other way. */
function turnedInsideOut(runtime: ManifoldToplevel, solid: ManifoldSolid): ManifoldSolid {
  const mesh = solid.getMesh();
  try {
    const triVerts = Uint32Array.from(mesh.triVerts);
    for (let index = 0; index < triVerts.length; index += 3) {
      const second = triVerts[index + 1];
      triVerts[index + 1] = triVerts[index + 2];
      triVerts[index + 2] = second;
    }
    return new runtime.Manifold(new runtime.Mesh({ numProp: mesh.numProp, vertProperties: mesh.vertProperties, triVerts }));
  } finally {
    disposeManifold(mesh);
  }
}

/**
 * A mesh that is inside out as a whole, turned the right way round: its overlap with a neighbour was not found, and one
 * with two or more cavities came apart into those, with gaps to the cavities. It is one when it holds less than nothing
 * and whatever faces outward lies in a skin that faces inward; a loose shell turned inside out beside sound bodies
 * leaves the mesh as it is, also when they stand in a recess of it. The print check asks for the same.
 */
export function rightWayRound(runtime: ManifoldToplevel, solid: ManifoldSolid, created: ManifoldSolid[]): ManifoldSolid {
  if (!(solid.volume() < 0)) return solid;
  const components = solid.decompose();
  let inward: Array<{ skin: ManifoldSolid; outer: ReturnType<typeof boxOf>; mesh: SolidMesh | null }> = [];
  try {
    const pieces = components.filter(hasThickness);
    inward = pieces.filter((piece) => piece.volume() < 0).map((skin) => ({ skin, outer: boxOf(skin), mesh: null }));
    const inSkin = pieces.every((piece) => {
      if (piece.volume() < 0) return true;
      const box = boxOf(piece);
      const around = inward.filter(({ outer }) => [0, 1, 2].every((k) => outer.min[k] <= box.min[k] + 1e-9 && outer.max[k] >= box.max[k] - 1e-9));
      const corner = around.length ? firstCorner(piece) : null;
      return corner !== null && around.some((entry) => pointInsideMesh((entry.mesh ??= entry.skin.getMesh()), corner));
    });
    if (!inSkin) return solid;
  } finally {
    for (const { mesh } of inward) if (mesh) disposeManifold(mesh);
    components.forEach(disposeManifold);
  }
  const turned = turnedInsideOut(runtime, solid);
  created.push(turned);
  return turned.status() === "NoError" ? turned : solid;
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

type SolidMesh = ReturnType<ManifoldSolid["getMesh"]>;

/** Whether `point` lies inside the closed solid of this mesh, by the crossings of a ray along a slightly skewed direction. */
function pointInsideMesh(mesh: SolidMesh, point: readonly [number, number, number]) {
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
  const holes = cavitiesOf(bodies, cavities);
  return bodies.map((body) => {
    const inside = holes.get(body);
    if (!inside) return body;
    return bodyWithCavities(runtime, body, inside, created);
  });
}

/** Which of the `cavities` (skins turned inside out) lie inside which of the outer skins `bodies`. */
export function cavitiesOf(bodies: readonly ManifoldSolid[], cavities: readonly ManifoldSolid[]) {
  const holes = new Map<ManifoldSolid, ManifoldSolid[]>();
  // Read from the kernel once for each body, not again for every cavity: 200 hollow parts asked 40,000 times for a box.
  const skins = bodies.map((body) => ({ body, box: body.boundingBox(), volume: body.volume(), mesh: null as SolidMesh | null }));
  try {
    for (const cavity of cavities) {
      const box = cavity.boundingBox();
      // The smallest skin round the cavity's box holds it; where the boxes of several skins hold it (an L-shaped body
      // beside a hollow box), the smallest one a corner of the cavity lies in.
      const candidates = skins
        .filter(({ box: outer }) => {
          for (let k = 0; k < 3; k += 1) if (!(outer.min[k] <= box.min[k] + 1e-9 && outer.max[k] >= box.max[k] - 1e-9)) return false;
          return true;
        })
        .sort((p, q) => p.volume - q.volume);
      let holder = candidates[0];
      if (candidates.length > 1) {
        const corner = firstCorner(cavity);
        if (corner) holder = candidates.find((skin) => pointInsideMesh((skin.mesh ??= skin.body.getMesh()), corner)) ?? holder;
      }
      if (!holder) continue;
      const inside = holes.get(holder.body);
      if (inside) inside.push(cavity);
      else holes.set(holder.body, [cavity]);
    }
  } finally {
    for (const skin of skins) if (skin.mesh) disposeManifold(skin.mesh);
  }
  return holes;
}

/**
 * Checks the bodies among `source` (see clearanceSourceShapes) against each other: overlaps with their volume, touching
 * parts, and the narrowest gap of every pair that comes within the search length. `partLabel` names a separate part
 * ("Part 2" in the language of the interface).
 */
export async function checkClearance(source: readonly WorkplaneShape[], given: Partial<ClearanceOptions> = {}, partLabel: (n: number) => string = (n) => t("clearance.part", { number: n })): Promise<ClearanceResult> {
  const options = normalizeClearanceOptions(given);
  await ensureVasePatternMapsForShapes([...source, ...(given.lidMates ?? []), ...(given.looseHoles ?? [])]);
  // Taken apart once: the parts of a bundle get new ids each time, and a lid is found by them among the bodies cut here.
  const { visible } = visibleExportShapes(source);
  const mates = visibleExportShapes(given.lidMates ?? []).visible;
  const holes = visibleHoles([...(given.looseHoles ?? []), ...(given.lidMates ?? [])]);
  const shapes = await clearanceCheckShapes([...visible, ...holes]);
  const empty: ClearanceResult = { parts: [], overlaps: [], touching: [], tight: [], fine: [], clearCount: 0, unchecked: [], lids: [], notClosed: [], tooFew: true };
  if (!shapes.length) return empty;
  const runtime = await getManifoldRuntime();
  const created: ManifoldSolid[] = [];
  const parts: Part[] = [];
  const wholes = new Map<string, ManifoldSolid>();
  const notClosed: string[] = [];
  try {
    for (const shape of shapes) {
      // An open mesh too large to cap is refused as "Not manifold" (#1711, as in checkPrint): skip that body like
      // one the kernel cannot read, instead of the whole check failing.
      let solid: ManifoldSolid | null = null;
      try {
        solid = shapeToManifoldSolid(runtime, shape, created);
      } catch (error) {
        // Left out without a word, this body and every one after it would count as clear of the others.
        if (noteManifoldFault(error)) throw error;
        solid = null;
        notClosed.push(displayShapeName(shape));
      }
      if (!solid) continue;
      created.push(solid);
      if (solid.status() !== "NoError") notClosed.push(displayShapeName(shape));
      if (solid.status() !== "NoError" || solid.numTri() === 0) continue;
      solid = rightWayRound(runtime, solid, created);
      wholes.set(lidEndKey(shape), solid);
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
      const ownerId = exportBundleScopeOf(shape) ?? shape.id;
      const pieces = options.splitParts ? separateParts(runtime, solid, created) : [solid];
      pieces.forEach((piece, index) => {
        const part = pieces.length > 1 ? index + 1 : null;
        parts.push({
          key: part === null ? shape.id : `${shape.id}#${part}`,
          id: ownerId,
          name: clearancePartName(displayShapeName(shape), part, partLabel),
          part,
          box: boxOf(piece),
          triangles: piece.numTri(),
          solid: piece,
          geometry: null,
          plate,
          shape,
        });
      });
    }
    const perPlate = new Map<number, number>();
    for (const part of parts) perPlate.set(part.plate, (perPlate.get(part.plate) ?? 0) + 1);
    const hasSamePlatePair = [...perPlate.values()].some((count) => count >= 2);
    const result: ClearanceResult = { ...empty, parts: parts.map(({ solid: _solid, geometry: _geometry, plate: _plate, shape: _shape, ...part }) => part), notClosed: [...new Set(notClosed)], tooFew: !hasSamePlatePair };
    const lids = lidLinks([...source, ...(given.lidMates ?? [])]);
    for (let i = 0; i < parts.length; i += 1) {
      for (let j = i + 1; j < parts.length; j += 1) {
        const a = parts[i], b = parts[j];
        if (a.plate !== b.plate) continue;
        // A support rib and the part it holds (Discussion #1385): its bridges reach into the part on purpose.
        if (supportRibHolds(a.shape, b.shape)) continue;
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
          // A draw latch's lever and the box it prints on (#3166): thin break-off tabs hold it on purpose.
          if (common && volume > 0 && heldByLatchTabs(a.shape, b.shape, lids, common, created)) continue;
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
          const found = closestPointsBetweenGeometries(partGeometry(a), partGeometry(b), 1e-9, options.searchLength);
          if ((!found || found.distance > options.searchLength) && volume <= 0) {
            result.clearCount += 1;
            continue;
          }
          const pointA: ClearanceVec3 = found ? found.pointA : [0, 0, 0];
          const pointB: ClearanceVec3 = found ? found.pointB : [0, 0, 0];
          const gap = found ? found.distance : 0;
          const kind = volume > 0 ? "touching" : classifyClearanceGap(gap, options.threshold);
          if (kind === "touching") result.touching.push({ a: a.key, b: b.key, point: found ? pointA : null });
          else (kind === "tight" ? result.tight : result.fine).push({ a: a.key, b: b.key, gapMm: gap, pointA, pointB, direction: clearanceDirection(pointA, pointB) });
        } catch (error) {
          if (noteManifoldFault(error)) throw error;
          result.unchecked.push({ a: a.key, b: b.key, reason: "failed" });
        }
      }
    }
    const mateBodies = mates.length ? await clearanceCheckShapes([...mates, ...visible.filter((shape) => shape.hole), ...holes]) : [];
    result.lids = await closedLids(runtime, [...visible, ...mates], mateBodies, wholes, { ...options, leastGap: given.leastLidGap ?? closedLidLeastGap(null) }, created);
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

/** What a lid and its box are found by: their ids, which only within one bundle are sure to be one object's. */
const lidEndKey = (shape: WorkplaneShape) => `${exportBundleScopeOf(shape) ?? ""}\u0000${shape.id}`;

/** The fit of every lid among `shapes` whose box is there too. `wholes` are the bodies the check has already, `mates` those it has not, holes cut. */
async function closedLids(runtime: ManifoldToplevel, shapes: readonly WorkplaneShape[], mates: readonly WorkplaneShape[], wholes: Map<string, ManifoldSolid>, options: ClearanceOptions & { leastGap: number }, created: ManifoldSolid[]): Promise<ClosedLid[]> {
  const solidOf = (shape: WorkplaneShape) => {
    const have = wholes.get(lidEndKey(shape));
    if (have) return have;
    const solid = shapeToManifoldSolid(runtime, mates.find((mate) => lidEndKey(mate) === lidEndKey(shape)) ?? shape, created);
    if (solid) created.push(solid);
    return solid && solid.status() === "NoError" && solid.numTri() > 0 ? rightWayRound(runtime, solid, created) : null;
  };
  const byScope = new Map<string, WorkplaneShape[]>();
  for (const shape of shapes) {
    const scope = exportBundleScopeOf(shape) ?? "";
    let list = byScope.get(scope);
    if (!list) {
      list = [];
      byScope.set(scope, list);
    }
    list.push(shape);
  }
  const lids: ClosedLid[] = [];
  for (const lid of shapes) {
    if (!lid.lidFor || lid.hole) continue;
    const match = lidOwnerMatch(byScope.get(exportBundleScopeOf(lid) ?? "") ?? [], lid);
    const body = match && !match.owner.hole ? match.owner : null;
    if (!body) continue;
    const upOf = match!.path.length ? lidStandingAtPath(body, match!.path) : body;
    const row = {
      key: `lid\u0000${lidEndKey(lid)}`,
      lid: exportBundleScopeOf(lid) ?? lid.id, body: exportBundleScopeOf(body) ?? body.id, lidName: displayShapeName(lid), bodyName: displayShapeName(body),
      unchecked: null, gapMm: null, tight: false, pointLid: null, pointBody: null, closing: null, overlap: null,
      ends: { lid: { scope: exportBundleScopeOf(lid) ?? "", id: lid.id }, body: { scope: exportBundleScopeOf(body) ?? "", id: body.id } },
    };
    try {
      const [lidSolid, bodySolid] = [solidOf(lid), solidOf(body)];
      if (!lidSolid || !bodySolid) lids.push({ ...row, unchecked: "failed" });
      else if (lidSolid.numTri() + bodySolid.numTri() > options.triangleLimit) lids.push({ ...row, unchecked: "triangles" });
      else lids.push({ ...row, ...(await closedLidFit(runtime, { lid, body, upOf }, lidSolid, bodySolid, options.leastGap, created)) });
    } catch (error) {
      if (noteManifoldFault(error)) throw error;
      lids.push({ ...row, unchecked: "failed" });
    }
  }
  return lids;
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
  return stored && typeof stored === "object" && !Array.isArray(stored) ? stored as Partial<ClearanceOptions> : {};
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
    const hasThreshold = typeof stored.threshold === "number" && Number.isFinite(stored.threshold);
    const { threshold, splitParts } = normalizeClearanceOptions({
      ...stored,
      threshold: hasThreshold ? stored.threshold : start,
    });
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
