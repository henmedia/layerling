import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { BREAKAWAY_FOOT_MM, standsOnBreakawayBase } from "@/lib/breakawayBase";
import { clearanceBoxesNear, clearanceCheckShapes, clearancePartName, closestPointGeometry, closestPointsBetweenGeometries, rightWayRound, separateParts, type ClearanceBox, type ClearanceVec3 } from "@/lib/clearanceCheck";
import { disposeManifold, exportBundleScopeOf, shapeToManifoldSolid } from "@/lib/editorBooleans";
import { CUTTER_LATERAL_PADDING, getManifoldRuntime, importedMeshWorldPositions, localGroupBounds, meshForShape } from "@/lib/editorMeshCore";
import { mergeStraddlingOpenCorners, weldFlatOnGrid, weldOnGrid } from "@/lib/gridWeld";
import { groupedContentScale } from "@/lib/groupScale";
import { t } from "@/lib/i18n";
import type { ManifoldSolid } from "@/lib/manifoldSplit";
import { closeSmallMeshHoles, HOLE_FILL_MAX_RIM_SHARE } from "@/lib/meshHoleFill";
import { overhangFigures, type OverhangFigures } from "@/lib/overhangFigures";
import { DEFAULT_OVERHANG_ANGLE, normalizeOverhangAngle, OVERHANG_PLATE_TOLERANCE } from "@/lib/overhangLimits";
import { EdgeTable } from "@/lib/edgeTable";
import { overlappingExportClusters, type ExportBounds } from "@/lib/exportUnion";
import { ROUND_DEVIATION_TOLERANCE } from "@/lib/roundness";
import { displayShapeName } from "@/lib/shapeCatalog";
import { paintBodyMatrix } from "@/lib/paintMesh";
import { normalizeScrewHoleBridge, normalizeScrewHoleHeadDepth, normalizeScrewHoleShaft, screwHoleSlotMeasures } from "@/lib/screwHoleGeometry";
import { surfaceMeshReport } from "@/lib/surfaceTextureMesh";
import { isSupportRib } from "@/lib/supportRibMark";
import { noteManifoldFault } from "@/lib/manifoldHandle";
import { ensureVasePatternMapsForShapes } from "@/lib/vasePatternMaps";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The print check (Druck prüfen): what would go wrong if the bodies were printed as they stand. Five checks, each one a
 * line of the panel and a part of the MCP tool's answer:
 *
 * - thin walls: places thinner than two lines of the nozzle, which the slicer leaves out or prints as one weak line;
 * - floating parts: pieces that touch neither the plate nor another piece, and would be printed in the air, and pieces
 *   that lie below the plate as a whole, which are not printed at all;
 * - small contact: pieces that stand on very little of the plate for their height, and can come loose;
 * - overhangs: the figures of "Show overhangs" (lib/overhangFigures.ts), not worked out a second time;
 * - open meshes: imported meshes with edges that one triangle uses, or three and more.
 *
 * It only reads: nothing in the design changes. Everything is measured on the triangle meshes the slicer would get, in
 * the scene's frame (mm, y up: the height the user sees as Z), with the plate at y = 0. Overlapping bodies are joined
 * first, as the slicer joins them, so a plate sunk into a thicker body is not a thin wall, and two boxes stacked on
 * each other are one piece standing on the plate.
 */

export const PRINT_CHECK_DEFAULT_NOZZLE_MM = 0.4;
export const PRINT_CHECK_NOZZLE_LIMITS: [number, number] = [0.1, 2];
/** The nozzles most printers come with or take; any other is typed in. */
export const PRINT_CHECK_NOZZLES = [0.2, 0.4, 0.6, 0.8] as const;
/** A body this close above the plate stands on it, as the overhang hatching counts it; the same for two pieces. */
export const PRINT_CHECK_TOUCH_MM = OVERHANG_PLATE_TOLERANCE;
/**
 * Where the footprint is measured (mm above the plate): the middle of a first layer of 0.2 mm, the cross-section that
 * holds the print on the plate. A sphere touches the plate in a point, but its first layer is a small disc.
 */
export const PRINT_CHECK_FOOTPRINT_HEIGHT_MM = 0.1;
/**
 * Below this much footprint for each millimetre of height (mm² per mm) a piece may come loose: the nozzle pushes at
 * its top, and the little it stands on lets go. A sphere stays at about 0.3 whatever its size (its first layer grows
 * with the radius as the height does), the tip of a cone at 0, a pin of 4 mm across and 40 mm tall at 0.3; a cube of
 * 10 mm has 10, a cylinder of 6 mm across and 40 mm tall 0.7.
 */
export const PRINT_CHECK_CONTACT_MM2_PER_MM = 0.5;
/** Thin places smaller than this (mm² of surface) are left out: a sliver a cut leaves, the tip of a fine point. */
export const PRINT_CHECK_MIN_THIN_AREA_MM2 = 1;
/**
 * A wall has a face on the other side that runs nearly parallel: within this angle (degrees). Across a sharp edge the
 * ray meets the other face of the edge at a slant, and a wedge's or a cone's tip is no wall that drops out.
 */
export const PRINT_CHECK_WALL_PARALLEL_DEGREES = 30;
/** About this many rays are cast at the most: large faces are cut into fewer, larger pieces then. */
export const PRINT_CHECK_RAY_BUDGET = 400_000;
/** Above this many triangles the walls are not measured: building their tree and a ray each would take too long. */
export const PRINT_CHECK_WALL_TRIANGLE_LIMIT = 2_000_000;
/** A large face is cut into at most this many pieces along each side, so one face takes no more than 4,096 rays. */
const MAX_SPLIT = 64;
/** The ray starts this far inside the surface (mm), and a face it meets within this much more is the same place. */
const RAY_OFFSET = 1e-3;
/**
 * How much thinner than typed a round wall of exactly the minimum may measure (mm). A round hole in a round body: both
 * are polygons, each within ROUND_DEVIATION_TOLERANCE of its circle, and the hole is CUTTER_LATERAL_PADDING wider; measured
 * up to 0.0059 at every diameter. Two shells of the same facets (a hollow ball, a tube of its own) are thinner by a share
 * of the wall: 1 - cos(pi / 32) = 0.0048, on a ball 0.0058, beside the same padding.
 */
const THIN_WALL_ROUND_TOLERANCE = ROUND_DEVIATION_TOLERANCE + CUTTER_LATERAL_PADDING;
const THIN_WALL_FACET_TOLERANCE = 0.006;
function thinWallTolerance(minimumWall: number) {
  return Math.max(THIN_WALL_ROUND_TOLERANCE, minimumWall * THIN_WALL_FACET_TOLERANCE + CUTTER_LATERAL_PADDING);
}
/** Float32 vertex rounding margin (mm), so a body at exactly PRINT_CHECK_TOUCH_MM still touches. */
const TOUCH_TOLERANCE = 1e-5;
const WALL_PARALLEL_COS = Math.cos((PRINT_CHECK_WALL_PARALLEL_DEGREES * Math.PI) / 180);

export type PrintCheckOptions = {
  /** The nozzle's width (mm); a wall needs two lines of it. */
  nozzle: number;
  /** The overhang limit of "Show overhangs" (degrees from the vertical). */
  overhangAngle: number;
};

/** A wall needs at least two lines of the nozzle (0.8 mm with 0.4): thinner, the slicer drops it or prints one weak line. */
export function printCheckMinimumWall(nozzle: number) {
  return 2 * nozzle;
}

export function normalizePrintCheckOptions(given: Partial<PrintCheckOptions> = {}): PrintCheckOptions {
  const [min, max] = PRINT_CHECK_NOZZLE_LIMITS;
  const rawNozzle: unknown = given.nozzle;
  const nozzle = typeof rawNozzle === "number" ? rawNozzle : typeof rawNozzle === "string" && rawNozzle.trim() !== "" ? Number(rawNozzle) : Number.NaN;
  return {
    nozzle: Number.isFinite(nozzle) ? Math.min(max, Math.max(min, nozzle)) : PRINT_CHECK_DEFAULT_NOZZLE_MM,
    overhangAngle: normalizeOverhangAngle(given.overhangAngle, DEFAULT_OVERHANG_ANGLE),
  };
}

/** One place thinner than the minimum wall: connected triangles of the surface, with where it is thinnest. */
export type ThinWallPlace = {
  /** The owner (an index into the `owners` given) of the triangle where the place is thinnest; -1 when none was given. */
  owner: number;
  areaMm2: number;
  thinnestMm: number;
  point: ClearanceVec3;
  box: ClearanceBox;
};

export type ThinWallMeasurement = {
  /** The thin places that are kept (at least the minimum area), thinnest first. */
  places: ThinWallPlace[];
  /** The kept places as triangles in the scene's frame (nine numbers each), to paint them. */
  positions: number[];
  rays: number;
};

/**
 * The pieces a triangle of `positions`/`indices` is cut into: `n` along each side, n² pieces of the same size. Each
 * comes with its corners; the order is the same every time, so a measurement and its painting agree.
 */
function forEachPiece(
  corners: Float64Array,
  n: number,
  visit: (index: number, a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, c: THREE.Vector3Tuple) => void,
) {
  const [ax, ay, az, bx, by, bz, cx, cy, cz] = corners;
  const at = (i: number, j: number): THREE.Vector3Tuple => [
    ax + ((bx - ax) * i + (cx - ax) * j) / n,
    ay + ((by - ay) * i + (cy - ay) * j) / n,
    az + ((bz - az) * i + (cz - az) * j) / n,
  ];
  let index = 0;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n - i; j += 1) {
      visit(index++, at(i, j), at(i + 1, j), at(i, j + 1));
      if (j < n - i - 1) visit(index++, at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
    }
  }
}

/** A counterbore's bridge layer in the bore's own frame: an ellipse, or the outline of a slot, from `bottom` to `top`. */
export type BridgeLayer = { toLocal: THREE.Matrix4; bottom: number; top: number; radiusX: number; radiusZ: number; alongX: number; alongZ: number };
/** The cut widens a hole by a thousandth, and its circle is a polygon. */
const BRIDGE_LAYER_SLACK = 0.02;

/**
 * The bridge layers of the counterbores that cut something in `source` (Discussion #3327), loose holes and those within
 * groups: one print layer thick, on purpose. A group stretches its parts as a whole, so its stretch is part of the way
 * into the bore's own frame, where the bore has its own measures.
 */
export function bridgeLayersOf(source: readonly WorkplaneShape[]): BridgeLayer[] {
  const bridged = (shape: WorkplaneShape): boolean => (shape.groupedShapes?.length ? shape.groupedShapes.some(bridged) : shape.kind === "counterbore" && Boolean(shape.screwHoleBridge));
  const layers: BridgeLayer[] = [];
  const visit = (shape: WorkplaneShape, parent: THREE.Matrix4 | null, cuts: boolean) => {
    if (shape.hidden || !bridged(shape)) return;
    const toWorld = parent ? parent.clone().multiply(paintBodyMatrix(shape)) : paintBodyMatrix(shape);
    const children = shape.groupedShapes;
    if (children?.length) {
      toWorld.multiply(new THREE.Matrix4().makeScale(...groupedContentScale(shape, localGroupBounds(children))));
      // In a group that is a hole the solid parts cut and its holes leave material; one of nothing but holes is the body
      // they make together. A bundle's parts stay by themselves: its holes cut, and every part does when it is one.
      const bundle = shape.groupOperation === "bundle";
      const allHoles = children.every((child) => child.hidden || child.hole);
      const childCuts = (child: WorkplaneShape) => (bundle ? cuts || Boolean(child.hole) : allHoles ? cuts : Boolean(child.hole) !== cuts);
      children.forEach((child) => visit(child, toWorld, childCuts(child)));
      return;
    }
    if (!cuts) return;
    const width = shape.width ?? shape.size;
    const depth = shape.depth ?? shape.size;
    const slot = shape.screwHoleSlot ? screwHoleSlotMeasures(width, depth) : null;
    const top = shape.height - normalizeScrewHoleHeadDepth(shape.screwHoleHeadDepth, shape.height);
    const radius = normalizeScrewHoleShaft(shape.screwHoleShaft, slot ? slot.head : width) / 2;
    layers.push({
      toLocal: toWorld.invert(),
      bottom: top - normalizeScrewHoleBridge(shape.screwHoleBridge, shape.height, shape.screwHoleHeadDepth) - BRIDGE_LAYER_SLACK,
      top: top + BRIDGE_LAYER_SLACK,
      radiusX: radius + BRIDGE_LAYER_SLACK,
      radiusZ: (slot ? radius : (radius * depth) / width) + BRIDGE_LAYER_SLACK,
      alongX: slot?.alongX ? slot.length / 2 : 0,
      alongZ: slot && !slot.alongX ? slot.length / 2 : 0,
    });
  };
  source.forEach((shape) => visit(shape, null, Boolean(shape.hole)));
  return layers;
}

/**
 * How thick the material is behind each place of a closed surface, and where it is thinner than `minimumWall`. From
 * the middle of each triangle, or of each piece of a large one, a ray goes into the material against the face's
 * normal, from just inside the surface (RAY_OFFSET); the face it leaves the material through is the far side of the
 * wall, if it runs nearly parallel (PRINT_CHECK_WALL_PARALLEL_DEGREES). A ray that meets a face from the front
 * started outside (a crack in the mesh) and says nothing. Neighbouring thin triangles make one place; places smaller
 * than `minArea` are dropped. The triangles are wound outwards, as Manifold gives them.
 */
export function measureThinWalls(
  positions: ArrayLike<number>,
  indices: ArrayLike<number>,
  minimumWall: number,
  options: { owners?: ArrayLike<number>; minArea?: number; rayBudget?: number; skipOwners?: ReadonlySet<number>; footOwners?: ReadonlySet<number>; bridgeLayers?: readonly BridgeLayer[] } = {},
): ThinWallMeasurement {
  const minArea = options.minArea ?? PRINT_CHECK_MIN_THIN_AREA_MM2;
  const budget = options.rayBudget ?? PRINT_CHECK_RAY_BUDGET;
  const triangles = Math.floor(indices.length / 3);
  const empty: ThinWallMeasurement = { places: [], positions: [], rays: 0 };
  if (!triangles || !(minimumWall > 0)) return empty;

  const corners = new Float64Array(triangles * 9);
  const normals = new Float64Array(triangles * 3);
  const areas = new Float64Array(triangles);
  const longest = new Float64Array(triangles);
  for (let tri = 0; tri < triangles; tri += 1) {
    for (let k = 0; k < 3; k += 1) {
      const vertex = indices[tri * 3 + k];
      for (let axis = 0; axis < 3; axis += 1) corners[tri * 9 + k * 3 + axis] = positions[vertex * 3 + axis];
    }
    const base9 = tri * 9;
    const ax = corners[base9], ay = corners[base9 + 1], az = corners[base9 + 2];
    const bx = corners[base9 + 3], by = corners[base9 + 4], bz = corners[base9 + 5];
    const cx = corners[base9 + 6], cy = corners[base9 + 7], cz = corners[base9 + 8];
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz);
    if (!Number.isFinite(length) || length < 1e-12) continue;
    normals[tri * 3] = nx / length;
    normals[tri * 3 + 1] = ny / length;
    normals[tri * 3 + 2] = nz / length;
    areas[tri] = length / 2;
    longest[tri] = Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(cx - bx, cy - by, cz - bz));
  }

  // Pieces about a wall across, fewer and larger when there would be more rays than the budget.
  const splits = new Uint8Array(triangles);
  // The lowest point of each owner on a breakaway base: its socket's floor, up to BREAKAWAY_FOOT_MM above that, is one
  // layer thick on purpose (#1633).
  const footTop = new Map<number, number>();
  if (options.footOwners?.size && options.owners) {
    for (let tri = 0; tri < triangles; tri += 1) {
      const owner = Number(options.owners[tri]);
      if (!options.footOwners.has(owner)) continue;
      const low = Math.min(corners[tri * 9 + 1], corners[tri * 9 + 4], corners[tri * 9 + 7]);
      footTop.set(owner, Math.min(footTop.get(owner) ?? Infinity, low));
    }
    footTop.forEach((low, owner) => footTop.set(owner, low + BREAKAWAY_FOOT_MM));
  }
  const inFoot = (tri: number) => {
    if (!footTop.size || !options.owners) return false;
    const top = footTop.get(Number(options.owners[tri]));
    return top !== undefined && Math.max(corners[tri * 9 + 1], corners[tri * 9 + 4], corners[tri * 9 + 7]) <= top;
  };
  // Triangles of an owner that is thin on purpose (a support rib) get no rays: they are never a thin place.
  const skipped = (tri: number) => Boolean(options.skipOwners?.size && options.owners && options.skipOwners.has(Number(options.owners[tri]))) || inFoot(tri);
  let target = minimumWall;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    let total = 0;
    for (let tri = 0; tri < triangles; tri += 1) {
      const n = areas[tri] > 0 && !skipped(tri) ? Math.min(MAX_SPLIT, Math.max(1, Math.ceil(longest[tri] / target))) : 0;
      splits[tri] = n;
      total += n * n;
    }
    if (total <= budget || total <= triangles) break;
    target *= Math.sqrt(total / budget) * 1.05;
  }
  const offsets = new Uint32Array(triangles + 1);
  for (let tri = 0; tri < triangles; tri += 1) offsets[tri + 1] = offsets[tri] + splits[tri] * splits[tri];

  const posArray = positions instanceof Float32Array ? positions : new Float32Array(positions);
  const idxArray = indices instanceof Uint32Array ? indices : new Uint32Array(indices);
  const posAttr = new THREE.BufferAttribute(posArray, 3);
  // The thickness behind each piece, 0 where it is no thin wall.
  const thickness = new Float32Array(offsets[triangles]);
  const thinCount = new Uint32Array(triangles);
  const ray = new THREE.Ray();
  // A counterbore's bridge layer is thin on purpose: a ray that stays within one is no thin wall.
  const inBore = new THREE.Vector3();
  const inLayer = (layer: BridgeLayer, point: THREE.Vector3) => {
    inBore.copy(point).applyMatrix4(layer.toLocal);
    return inBore.y >= layer.bottom && inBore.y <= layer.top
      && Math.hypot(Math.max(0, Math.abs(inBore.x) - layer.alongX) / layer.radiusX, Math.max(0, Math.abs(inBore.z) - layer.alongZ) / layer.radiusZ) <= 1;
  };
  const inBridgeLayer = (from: THREE.Vector3, to: THREE.Vector3) => Boolean(options.bridgeLayers?.some((layer) => inLayer(layer, from) && inLayer(layer, to)));
  const wallTolerance = thinWallTolerance(minimumWall);

  const castTriangles = (bvh: MeshBVH, triList: Int32Array | null) => {
    const count = triList ? triList.length : triangles;
    for (let local = 0; local < count; local += 1) {
      const tri = triList ? triList[local] : local;
      const n = splits[tri];
      if (!n) continue;
      const nx = normals[tri * 3], ny = normals[tri * 3 + 1], nz = normals[tri * 3 + 2];
      ray.direction.set(-nx, -ny, -nz);
      const base = tri * 9;
      const ax = corners[base], ay = corners[base + 1], az = corners[base + 2];
      const abx = corners[base + 3] - ax, aby = corners[base + 4] - ay, abz = corners[base + 5] - az;
      const acx = corners[base + 6] - ax, acy = corners[base + 7] - ay, acz = corners[base + 8] - az;
      const baseOffset = offsets[tri];
      let index = 0;
      const castPiece = (pieceIndex: number, a0: number, a1: number, a2: number, b0: number, b1: number, b2: number, c0: number, c1: number, c2: number) => {
        ray.origin.set((a0 + b0 + c0) / 3 - nx * RAY_OFFSET, (a1 + b1 + c1) / 3 - ny * RAY_OFFSET, (a2 + b2 + c2) / 3 - nz * RAY_OFFSET);
        const hit = bvh.raycastFirst(ray, THREE.DoubleSide, RAY_OFFSET, minimumWall);
        if (!hit?.face || hit.faceIndex === local) return;
        // The far face leaves the material (it faces along the ray) and runs nearly parallel to this one.
        if (hit.face.normal.dot(ray.direction) < WALL_PARALLEL_COS) return;
        const across = hit.distance + RAY_OFFSET;
        const coordMag = Math.max(Math.abs(ray.origin.x), Math.abs(ray.origin.y), Math.abs(ray.origin.z));
        const tolerance = Math.max(wallTolerance, coordMag * 2 ** -22);
        if (across >= minimumWall - tolerance) return;
        if (inBridgeLayer(ray.origin, hit.point)) return;
        thickness[baseOffset + pieceIndex] = across;
        thinCount[tri] += 1;
      };
      for (let i = 0; i < n; i += 1) {
        for (let j = 0; j < n - i; j += 1) {
          const p0x = ax + (abx * i + acx * j) / n;
          const p0y = ay + (aby * i + acy * j) / n;
          const p0z = az + (abz * i + acz * j) / n;
          const p1x = ax + (abx * (i + 1) + acx * j) / n;
          const p1y = ay + (aby * (i + 1) + acy * j) / n;
          const p1z = az + (abz * (i + 1) + acz * j) / n;
          const p2x = ax + (abx * i + acx * (j + 1)) / n;
          const p2y = ay + (aby * i + acy * (j + 1)) / n;
          const p2z = az + (abz * i + acz * (j + 1)) / n;
          castPiece(index++, p0x, p0y, p0z, p1x, p1y, p1z, p2x, p2y, p2z);
          if (j < n - i - 1) {
            const p3x = ax + (abx * (i + 1) + acx * (j + 1)) / n;
            const p3y = ay + (aby * (i + 1) + acy * (j + 1)) / n;
            const p3z = az + (abz * (i + 1) + acz * (j + 1)) / n;
            castPiece(index++, p1x, p1y, p1z, p3x, p3y, p3z, p2x, p2y, p2z);
          }
        }
      }
    }
  };

  // When bodies stand further than `minimumWall` apart, no thin-wall ray from one cluster can reach another:
  // building a shallow BVH per spatial cluster keeps every ray identical while avoiding traversal of the whole scene.
  let clusterTriLists: Int32Array[] | null = null;
  if (options.owners && options.owners.length === triangles) {
    let maxOwner = -1;
    let validOwners = true;
    for (let tri = 0; tri < triangles; tri += 1) {
      const o = Number(options.owners[tri]);
      if (o < 0) {
        validOwners = false;
        break;
      }
      if (o > maxOwner) maxOwner = o;
    }
    if (validOwners && maxOwner >= 1) {
      const ownerCount = maxOwner + 1;
      const bounds: ExportBounds[] = Array.from({ length: ownerCount }, () => ({
        minX: Infinity, minY: Infinity, minZ: Infinity, maxX: -Infinity, maxY: -Infinity, maxZ: -Infinity,
      }));
      const ownerCounts = new Int32Array(ownerCount);
      for (let tri = 0; tri < triangles; tri += 1) {
        const o = Number(options.owners[tri]);
        ownerCounts[o] += 1;
        const b = bounds[o];
        const base = tri * 9;
        for (let k = 0; k < 9; k += 3) {
          const x = corners[base + k], y = corners[base + k + 1], z = corners[base + k + 2];
          if (x < b.minX) b.minX = x;
          if (x > b.maxX) b.maxX = x;
          if (y < b.minY) b.minY = y;
          if (y > b.maxY) b.maxY = y;
          if (z < b.minZ) b.minZ = z;
          if (z > b.maxZ) b.maxZ = z;
        }
      }
      const activeOwners: number[] = [];
      const activeBounds: ExportBounds[] = [];
      for (let o = 0; o < ownerCount; o += 1) {
        if (ownerCounts[o] > 0) {
          activeOwners.push(o);
          activeBounds.push(bounds[o]);
        }
      }
      if (activeOwners.length >= 2) {
        const clusters = overlappingExportClusters(activeBounds, minimumWall + 0.01);
        if (clusters.length >= 2) {
          const ownerCluster = new Int32Array(ownerCount).fill(-1);
          const clusterSizes = new Int32Array(clusters.length);
          clusters.forEach((cluster, cIdx) => {
            for (const aIdx of cluster) {
              const o = activeOwners[aIdx];
              ownerCluster[o] = cIdx;
              clusterSizes[cIdx] += ownerCounts[o];
            }
          });
          clusterTriLists = Array.from({ length: clusters.length }, (_, cIdx) => new Int32Array(clusterSizes[cIdx]));
          const writePos = new Int32Array(clusters.length);
          for (let tri = 0; tri < triangles; tri += 1) {
            const cIdx = ownerCluster[Number(options.owners[tri])];
            clusterTriLists[cIdx][writePos[cIdx]++] = tri;
          }
        }
      }
    }
  }

  if (clusterTriLists) {
    for (const triList of clusterTriLists) {
      let hasRays = false;
      for (let i = 0; i < triList.length; i += 1) {
        if (splits[triList[i]]) {
          hasRays = true;
          break;
        }
      }
      if (!hasRays) continue;
      const subIndices = new Uint32Array(triList.length * 3);
      for (let i = 0; i < triList.length; i += 1) {
        const tri = triList[i];
        subIndices[i * 3] = idxArray[tri * 3];
        subIndices[i * 3 + 1] = idxArray[tri * 3 + 1];
        subIndices[i * 3 + 2] = idxArray[tri * 3 + 2];
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", posAttr);
      geometry.setIndex(new THREE.BufferAttribute(subIndices, 1));
      const bvh = new MeshBVH(geometry, { indirect: true });
      try {
        castTriangles(bvh, triList);
      } finally {
        geometry.boundsTree = undefined;
        geometry.dispose();
      }
    }
  } else {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", posAttr);
    geometry.setIndex(new THREE.BufferAttribute(idxArray, 1));
    // indirect: the tree keeps the triangles in their order. Without it the tree sorts them, a hit's faceIndex is a
    // place in the sorted list, and "the ray hit its own triangle" below compared two different numberings: a thin
    // wall went unseen whenever the far face happened to sit at this triangle's number.
    const bvh = new MeshBVH(geometry, { indirect: true });
    try {
      castTriangles(bvh, null);
    } finally {
      geometry.boundsTree = undefined;
      geometry.dispose();
    }
  }

  // Thin triangles that share an edge are one place.
  const parent = new Int32Array(triangles).fill(-1);
  const find = (tri: number) => {
    let root = tri;
    while (parent[root] !== root) root = parent[root];
    while (parent[tri] !== root) {
      const next = parent[tri];
      parent[tri] = root;
      tri = next;
    }
    return root;
  };
  // The first thin triangle at each edge, in flat lists (EdgeTable): a Map keyed by both corners took a hundred
  // megabytes and more where most of a large mesh is thin.
  let thinTriangles = 0;
  for (let tri = 0; tri < triangles; tri += 1) if (thinCount[tri]) thinTriangles += 1;
  const edges = new EdgeTable(thinTriangles * 3);
  const firstAt = new Int32Array(edges.capacity);
  for (let tri = 0; tri < triangles; tri += 1) {
    if (!thinCount[tri]) continue;
    parent[tri] = tri;
    for (let k = 0; k < 3; k += 1) {
      const slot = edges.slot(indices[tri * 3 + k], indices[tri * 3 + ((k + 1) % 3)]);
      if (edges.added) firstAt[slot] = tri;
      else parent[find(firstAt[slot])] = find(tri);
    }
  }

  type Gathered = ThinWallPlace & { triangles: number[] };
  const gathered = new Map<number, Gathered>();
  for (let tri = 0; tri < triangles; tri += 1) {
    if (!thinCount[tri]) continue;
    const root = find(tri);
    let place = gathered.get(root);
    if (!place) {
      place = { owner: -1, areaMm2: 0, thinnestMm: Infinity, point: [0, 0, 0], box: { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }, triangles: [] };
      gathered.set(root, place);
    }
    const found = place;
    found.triangles.push(tri);
    const n = splits[tri];
    const share = areas[tri] / (n * n);
    const gatherPiece = (pieceIndex: number, a0: number, a1: number, a2: number, b0: number, b1: number, b2: number, c0: number, c1: number, c2: number) => {
      const across = thickness[offsets[tri] + pieceIndex];
      if (!across) return;
      found.areaMm2 += share;
      const bMin = found.box.min, bMax = found.box.max;
      bMin[0] = Math.min(bMin[0], a0, b0, c0);
      bMin[1] = Math.min(bMin[1], a1, b1, c1);
      bMin[2] = Math.min(bMin[2], a2, b2, c2);
      bMax[0] = Math.max(bMax[0], a0, b0, c0);
      bMax[1] = Math.max(bMax[1], a1, b1, c1);
      bMax[2] = Math.max(bMax[2], a2, b2, c2);
      if (across < found.thinnestMm) {
        found.thinnestMm = across;
        found.point = [(a0 + b0 + c0) / 3, (a1 + b1 + c1) / 3, (a2 + b2 + c2) / 3];
        found.owner = options.owners ? Number(options.owners[tri]) : -1;
      }
    };
    const base = tri * 9;
    const ax = corners[base], ay = corners[base + 1], az = corners[base + 2];
    const abx = corners[base + 3] - ax, aby = corners[base + 4] - ay, abz = corners[base + 5] - az;
    const acx = corners[base + 6] - ax, acy = corners[base + 7] - ay, acz = corners[base + 8] - az;
    let index = 0;
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < n - i; j += 1) {
        const p0x = ax + (abx * i + acx * j) / n;
        const p0y = ay + (aby * i + acy * j) / n;
        const p0z = az + (abz * i + acz * j) / n;
        const p1x = ax + (abx * (i + 1) + acx * j) / n;
        const p1y = ay + (aby * (i + 1) + acy * j) / n;
        const p1z = az + (abz * (i + 1) + acz * j) / n;
        const p2x = ax + (abx * i + acx * (j + 1)) / n;
        const p2y = ay + (aby * i + acy * (j + 1)) / n;
        const p2z = az + (abz * i + acz * (j + 1)) / n;
        gatherPiece(index++, p0x, p0y, p0z, p1x, p1y, p1z, p2x, p2y, p2z);
        if (j < n - i - 1) {
          const p3x = ax + (abx * (i + 1) + acx * (j + 1)) / n;
          const p3y = ay + (aby * (i + 1) + acy * (j + 1)) / n;
          const p3z = az + (abz * (i + 1) + acz * (j + 1)) / n;
          gatherPiece(index++, p1x, p1y, p1z, p3x, p3y, p3z, p2x, p2y, p2z);
        }
      }
    }
  }

  const kept = [...gathered.values()].filter((place) => place.areaMm2 >= minArea).sort((p, q) => p.thinnestMm - q.thinnestMm);
  const painted: number[] = [];
  for (const place of kept) {
    for (const tri of place.triangles) {
      const n = splits[tri];
      const triangleCorners = corners.subarray(tri * 9, tri * 9 + 9);
      // A triangle thin all over is painted whole; one thin in part, piece by piece.
      if (thinCount[tri] === n * n) {
        for (let k = 0; k < 9; k += 1) painted.push(triangleCorners[k]);
        continue;
      }
      forEachPiece(triangleCorners, n, (index, a, b, c) => {
        if (thickness[offsets[tri] + index]) painted.push(...a, ...b, ...c);
      });
    }
  }
  return {
    places: kept.map(({ triangles: _triangles, ...place }) => place),
    positions: painted,
    rays: offsets[triangles],
  };
}

/** A piece that prints: a separate part of the joined bodies, with the bodies it is made of. */
export type PrintCheckPiece = {
  /** The piece's key in this result: "piece-n". */
  key: string;
  /** The checked objects the piece is made of (a bundle's parts by their own ids). */
  ids: string[];
  name: string;
  box: ClearanceBox;
  triangles: number;
  /** Its underside lies within PRINT_CHECK_TOUCH_MM of the plate (or below it). */
  onPlate: boolean;
  /** It touches neither the plate nor a piece that stands on it, through any chain of pieces; or it lies below the plate. */
  floating: boolean;
  /** It lies below the plate as a whole: no layer of it is printed. */
  belowPlate?: boolean;
  /** From the plate (or its underside, if higher) to its top (mm). */
  heightMm: number;
  /** Its cross-section PRINT_CHECK_FOOTPRINT_HEIGHT_MM above the plate (mm²), for a piece on the plate; else null. */
  footprintMm2: number | null;
  /** On the plate with less than PRINT_CHECK_CONTACT_MM2_PER_MM of footprint for each millimetre of height. */
  smallContact: boolean;
};

export type PrintCheckThinPlace = {
  /** The object the place is thinnest on, and its name. */
  id: string;
  name: string;
  areaMm2: number;
  thinnestMm: number;
  point: ClearanceVec3;
  box: ClearanceBox;
};

/**
 * Maximum rim perimeter of a flat opening closed from the print check, as a share of the mesh's
 * bounding-box diagonal (25%). Non-flat openings stay within HOLE_FILL_MAX_RIM_SHARE (10%);
 * hair-thin seams up to SLIVER_WIDTH (0.15 mm) are still closed as slivers.
 */
export const PRINT_CHECK_MAX_FLAT_RIM_SHARE = 0.25;
/** Above this triangle count we skip the eager off-thread hole-fill probe during print check. */
export const PRINT_CHECK_HOLE_FILL_PROBE_MAX_TRIANGLES = 250_000;

/** An object whose mesh is not closed, with its box to show it. */
export type PrintCheckOpenMesh = { id: string; name: string; openEdges: number; nonManifoldEdges: number; box: ClearanceBox; canCloseHoles?: boolean };

export type PrintCheckResult = {
  nozzleMm: number;
  minimumWallMm: number;
  pieces: PrintCheckPiece[];
  /** null: not measured, the joined bodies have more than PRINT_CHECK_WALL_TRIANGLE_LIMIT triangles (see wallTriangles). */
  thinWalls: { places: PrintCheckThinPlace[]; positions: number[]; rays: number } | null;
  wallTriangles: number;
  overhang: OverhangFigures;
  openMeshes: PrintCheckOpenMesh[];
  /** Objects that are no closed body the kernel can read: their walls and their standing are not checked. */
  unchecked: Array<{ id: string; name: string }>;
  /** Overlapping bodies were joined; false when the join failed and they were measured lying in each other. */
  joined: boolean;
};

/**
 * Edges that one triangle uses (the surface is open there) and edges that three or more share, for every checked
 * object that is a mesh: an import, or what a cut made of one. The editor's own shapes are closed. Counted as the
 * surface texture counts them (surfaceMeshReport), on corners joined where they lie within a ten-thousandth of a
 * millimetre, by number (weldOnGrid): text keys took close to a second for 200,000 triangles.
 */
export function printCheckOpenMeshes(
  shapes: readonly WorkplaneShape[],
  reported?: Set<WorkplaneShape>,
  options?: { probeHoleFill?: boolean },
): PrintCheckOpenMesh[] {
  const found: PrintCheckOpenMesh[] = [];
  for (const shape of shapes) {
    if (!shape.importedMesh) continue;
    // An import is read where its numbers lie: as a mesh of corners and triangles, a million triangles made ten
    // million small arrays first. Only a tapered, twisted or sloped one still goes that way.
    const flat = importedMeshWorldPositions(shape);
    let ids: Int32Array;
    let first: number[];
    let count: number;
    let corners: Uint32Array;
    let coord: (vertex: number, axis: 0 | 1 | 2) => number;
    const box: ClearanceBox = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
    if (flat) {
      if (!flat.length) continue;
      ({ ids, first, count } = weldFlatOnGrid(flat, 1e-4));
      coord = (vertex, axis) => flat[first[vertex] * 3 + axis];
      corners = new Uint32Array(ids.length);
      let kept = 0;
      for (let a = 0; a + 2 < ids.length; a += 3) {
        // A triangle folded onto a line has no edges of its own.
        if (ids[a] !== ids[a + 1] && ids[a + 1] !== ids[a + 2] && ids[a + 2] !== ids[a]) {
          corners[kept] = ids[a];
          corners[kept + 1] = ids[a + 1];
          corners[kept + 2] = ids[a + 2];
          kept += 3;
        }
      }
      corners = corners.subarray(0, kept);
    } else {
      const mesh = meshForShape(shape);
      if (!mesh.faces.length) continue;
      ({ ids, first, count } = weldOnGrid(mesh.vertices, 1e-4));
      coord = (vertex, axis) => mesh.vertices[first[vertex]][axis];
      const list: number[] = [];
      for (const [a, b, c] of mesh.faces) {
        if (ids[a] !== ids[b] && ids[b] !== ids[c] && ids[c] !== ids[a]) list.push(ids[a], ids[b], ids[c]);
      }
      corners = Uint32Array.from(list);
      for (const vertex of mesh.vertices) {
        for (let axis = 0; axis < 3; axis += 1) {
          box.min[axis] = Math.min(box.min[axis], vertex[axis]);
          box.max[axis] = Math.max(box.max[axis], vertex[axis]);
        }
      }
    }
    let report = surfaceMeshReport(corners, count, false);
    if (!report.openEdges && !report.nonManifoldEdges) continue;
    // Second look only when the first count found open edges: seam corners within 1e-4 mm that straddled a grid line
    // are joined and recounted, leaving sound meshes on their fast path and never hiding shared (non-manifold) edges.
    if (report.openEdges > 0) {
      const merged = mergeStraddlingOpenCorners(corners, count, coord, 1e-4);
      if (merged) {
        const nextCorners = new Uint32Array(corners.length);
        let kept = 0;
        for (let a = 0; a + 2 < corners.length; a += 3) {
          const v0 = merged[corners[a]];
          const v1 = merged[corners[a + 1]];
          const v2 = merged[corners[a + 2]];
          if (v0 !== v1 && v1 !== v2 && v2 !== v0) {
            nextCorners[kept] = v0;
            nextCorners[kept + 1] = v1;
            nextCorners[kept + 2] = v2;
            kept += 3;
          }
        }
        const rechecked = surfaceMeshReport(nextCorners.subarray(0, kept), count, false);
        if (rechecked.nonManifoldEdges >= report.nonManifoldEdges) {
          report = rechecked;
          if (!report.openEdges && !report.nonManifoldEdges) continue;
        }
      }
    }
    if (flat) {
      for (let index = 0; index < flat.length; index += 1) {
        const axis = index % 3;
        if (flat[index] < box.min[axis]) box.min[axis] = flat[index];
        if (flat[index] > box.max[axis]) box.max[axis] = flat[index];
      }
    }
    reported?.add(shape);
    // Probe off-thread whether meshHoleFill can close every opening within PRINT_CHECK_MAX_FLAT_RIM_SHARE,
    // only when requested (Print Check), never during Layer Check or post-repair verification.
    let canCloseHoles = false;
    if (options?.probeHoleFill && !shape.locked && shape.importedMesh.triangleCount <= PRINT_CHECK_HOLE_FILL_PROBE_MAX_TRIANGLES && shape.importedMesh.positions.length >= 9) {
      const pos = shape.importedMesh.positions;
      const triCount = Math.floor(pos.length / 9);
      const vertices: [number, number, number][] = new Array(triCount * 3);
      const faces: [number, number, number][] = new Array(triCount);
      for (let tri = 0; tri < triCount; tri += 1) {
        const base = tri * 9;
        const v0 = tri * 3;
        vertices[v0] = [pos[base], pos[base + 1], pos[base + 2]];
        vertices[v0 + 1] = [pos[base + 3], pos[base + 4], pos[base + 5]];
        vertices[v0 + 2] = [pos[base + 6], pos[base + 7], pos[base + 8]];
        faces[tri] = [v0, v0 + 1, v0 + 2];
      }
      const probe = closeSmallMeshHoles({ name: shape.name ?? shape.id, vertices, faces }, HOLE_FILL_MAX_RIM_SHARE, PRINT_CHECK_MAX_FLAT_RIM_SHARE);
      canCloseHoles = probe.closed > 0 && probe.open === 0;
    }
    found.push({ id: exportBundleScopeOf(shape) ?? shape.id, name: displayShapeName(shape), openEdges: report.openEdges, nonManifoldEdges: report.nonManifoldEdges, box, ...(canCloseHoles ? { canCloseHoles: true } : {}) });
  }
  return found;
}

function boxOf(solid: ManifoldSolid): ClearanceBox {
  const box = solid.boundingBox();
  return { min: [box.min[0], box.min[1], box.min[2]], max: [box.max[0], box.max[1], box.max[2]] };
}

/** Which of `owners` each triangle of a joined body comes from: Manifold keeps the original of every run of triangles. */
function triangleOwners(mesh: { runIndex?: Uint32Array; runOriginalID?: Uint32Array; triVerts: Uint32Array }, owners: ReadonlyMap<number, number>) {
  const result = new Int32Array(mesh.triVerts.length / 3).fill(-1);
  const runs = mesh.runOriginalID ?? new Uint32Array();
  const starts = mesh.runIndex ?? new Uint32Array();
  for (let run = 0; run < runs.length; run += 1) {
    const owner = owners.get(runs[run]) ?? -1;
    const end = run + 1 < starts.length ? starts[run + 1] : mesh.triVerts.length;
    for (let corner = starts[run]; corner < end; corner += 3) result[corner / 3] = owner;
  }
  return result;
}

/** The cross-section of a solid at height `y` of the scene (mm²): turned so that the scene's y is the kernel's z. */
function sectionArea(solid: ManifoldSolid, y: number, created: ManifoldSolid[]) {
  const turned = solid.rotate([90, 0, 0]);
  created.push(turned);
  const section = turned.slice(y);
  try {
    return Math.max(0, section.area());
  } finally {
    disposeManifold(section);
  }
}

/** A piece that stands on so little of the plate for its height that it can come loose. */
export function printCheckSmallContact(footprintMm2: number, heightMm: number) {
  return heightMm > 0 && footprintMm2 / heightMm < PRINT_CHECK_CONTACT_MM2_PER_MM;
}

/**
 * Checks the bodies among `source` (the export's: visible, bundles as their parts, no holes, rulers or reference
 * images) for what would go wrong when printing. `partLabel` names a separate part of one object ("Part 2").
 */
export async function checkPrint(source: readonly WorkplaneShape[], given: Partial<PrintCheckOptions> = {}, partLabel: (n: number) => string = (n) => t("clearance.part", { number: n })): Promise<PrintCheckResult> {
  const options = normalizePrintCheckOptions(given);
  await ensureVasePatternMapsForShapes(source);
  const shapes = await clearanceCheckShapes(source);
  const result: PrintCheckResult = {
    nozzleMm: options.nozzle,
    minimumWallMm: printCheckMinimumWall(options.nozzle),
    pieces: [],
    thinWalls: { places: [], positions: [], rays: 0 },
    wallTriangles: 0,
    // A support rib's bridges are overhangs on purpose, a layer high across a small gap (Discussion #1385).
    overhang: overhangFigures(shapes.filter((shape) => !isSupportRib(shape)), options.overhangAngle),
    openMeshes: printCheckOpenMeshes(shapes, undefined, { probeHoleFill: true }),
    unchecked: [],
    joined: true,
  };
  if (!shapes.length) return result;
  const runtime = await getManifoldRuntime();
  const created: ManifoldSolid[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  try {
    // Each body gets an original id of its own, so every triangle of the joined bodies tells whose it is.
    const solids: ManifoldSolid[] = [];
    const ownerOf = new Map<number, number>();
    const owners: WorkplaneShape[] = [];
    for (const shape of shapes) {
      // A mesh with openings too large to cap is refused as "Not manifold" (#1711): it stays unchecked, and the
      // open-mesh check above already names it, instead of the whole check failing on the kernel's English.
      let solid: ManifoldSolid | null = null;
      try {
        solid = shapeToManifoldSolid(runtime, shape, created);
      } catch (error) {
        // Not this body's fault, and every body after it would be left out with it: the check says what happened.
        if (noteManifoldFault(error)) throw error;
        solid = null;
      }
      if (solid) created.push(solid);
      if (!solid || solid.status() !== "NoError" || solid.numTri() === 0) {
        result.unchecked.push({ id: exportBundleScopeOf(shape) ?? shape.id, name: displayShapeName(shape) });
        continue;
      }
      // A mesh that is inside out as a whole counted its cavities as the pieces that print.
      const original = rightWayRound(runtime, solid, created).asOriginal();
      created.push(original);
      ownerOf.set(original.originalID(), owners.length);
      owners.push(shape);
      solids.push(original);
    }
    if (!solids.length) return result;
    // Join only overlapping or touching clusters, then separate each cluster on its own: Manifold's decompose() scales
    // quadratically in disconnected components x triangles when called on one combined solid of hundreds of disjoint bodies.
    const solidBounds: ExportBounds[] = solids.map((solid) => {
      const box = solid.boundingBox();
      return { minX: box.min[0], minY: box.min[1], minZ: box.min[2], maxX: box.max[0], maxY: box.max[1], maxZ: box.max[2] };
    });
    const clusters = solids.length === 1 ? [[0]] : overlappingExportClusters(solidBounds);
    const clusterSolids: ManifoldSolid[] = [];
    for (const cluster of clusters) {
      if (cluster.length === 1) {
        clusterSolids.push(solids[cluster[0]]);
        continue;
      }
      const group = cluster.map((index) => solids[index]);
      let joined = runtime.Manifold.union(group);
      created.push(joined);
      if (joined.status() !== "NoError" || joined.numTri() === 0) {
        joined = runtime.Manifold.compose(group);
        created.push(joined);
        result.joined = false;
      }
      clusterSolids.push(joined);
    }
    const whole = clusterSolids.length === 1 ? clusterSolids[0] : runtime.Manifold.compose(clusterSolids);
    if (whole !== clusterSolids[0]) created.push(whole);

    // Only what lies above the plate (y >= 0) is printed: clip bodies that reach below it before measuring thin walls,
    // keeping each body's original id on its trimmed cap face so thin places still name the body they belong to.
    let printable: ManifoldSolid | null = whole;
    let thinOwners: ReadonlyMap<number, number> = ownerOf;
    if (solidBounds.some((box) => box.minY < -TOUCH_TOLERANCE)) {
      const aboveSolids: ManifoldSolid[] = [];
      const aboveBounds: ExportBounds[] = [];
      const aboveOwners = new Map<number, number>();
      for (let i = 0; i < solids.length; i += 1) {
        const box = solidBounds[i];
        if (box.maxY <= TOUCH_TOLERANCE) continue;
        if (box.minY < -TOUCH_TOLERANCE) {
          const trimmed = solids[i].trimByPlane([0, 1, 0], 0);
          created.push(trimmed);
          if (trimmed.status() !== "NoError" || trimmed.numTri() === 0) continue;
          const clipped = trimmed.asOriginal();
          created.push(clipped);
          aboveOwners.set(clipped.originalID(), i);
          aboveSolids.push(clipped);
          const clippedBox = clipped.boundingBox();
          aboveBounds.push({ minX: clippedBox.min[0], minY: clippedBox.min[1], minZ: clippedBox.min[2], maxX: clippedBox.max[0], maxY: clippedBox.max[1], maxZ: clippedBox.max[2] });
        } else {
          aboveOwners.set(solids[i].originalID(), i);
          aboveSolids.push(solids[i]);
          aboveBounds.push(box);
        }
      }
      thinOwners = aboveOwners;
      if (!aboveSolids.length) {
        printable = null;
      } else {
        const aboveClusters = aboveSolids.length === 1 ? [[0]] : overlappingExportClusters(aboveBounds);
        const aboveClusterSolids: ManifoldSolid[] = [];
        for (const cluster of aboveClusters) {
          if (cluster.length === 1) {
            aboveClusterSolids.push(aboveSolids[cluster[0]]);
            continue;
          }
          const group = cluster.map((index) => aboveSolids[index]);
          let joined = runtime.Manifold.union(group);
          created.push(joined);
          if (joined.status() !== "NoError" || joined.numTri() === 0) {
            joined = runtime.Manifold.compose(group);
            created.push(joined);
          }
          aboveClusterSolids.push(joined);
        }
        printable = aboveClusterSolids.length === 1 ? aboveClusterSolids[0] : runtime.Manifold.compose(aboveClusterSolids);
        if (printable !== aboveClusterSolids[0]) created.push(printable);
      }
    }

    result.wallTriangles = printable ? printable.numTri() : 0;
    if (result.wallTriangles > PRINT_CHECK_WALL_TRIANGLE_LIMIT) {
      result.thinWalls = null;
    } else if (printable && result.wallTriangles > 0) {
      const mesh = printable.getMesh();
      try {
        const positions = mesh.numProp === 3
          ? new Float32Array(mesh.vertProperties)
          : (() => {
            const out = new Float32Array((mesh.vertProperties.length / mesh.numProp) * 3);
            for (let vertex = 0; vertex < out.length / 3; vertex += 1) {
              for (let axis = 0; axis < 3; axis += 1) out[vertex * 3 + axis] = mesh.vertProperties[vertex * mesh.numProp + axis];
            }
            return out;
          })();
        // A support rib is two lines thick and its bridges one line wide, on purpose (Discussion #1385).
        const ribs = new Set(owners.flatMap((shape, index) => (isSupportRib(shape) ? [index] : [])));
        // A breakaway base's socket floor is one layer thick, on purpose (#1633).
        const onBase = new Set(owners.flatMap((shape, index) => (standsOnBreakawayBase(shape) ? [index] : [])));
        const measured = measureThinWalls(positions, mesh.triVerts, result.minimumWallMm, { owners: triangleOwners(mesh, thinOwners), skipOwners: ribs, footOwners: onBase, bridgeLayers: bridgeLayersOf(source) });
        result.thinWalls = {
          places: measured.places.map((place) => {
            const shape = owners[place.owner];
            return { id: shape ? (exportBundleScopeOf(shape) ?? shape.id) : "", name: shape ? displayShapeName(shape) : "", areaMm2: place.areaMm2, thinnestMm: place.thinnestMm, point: place.point, box: place.box };
          }),
          positions: measured.positions,
          rays: measured.rays,
        };
      } finally {
        disposeManifold(mesh);
      }
    }

    // The pieces that print: the separate parts of each joined cluster, a cavity with the piece round it.
    const solidsOfPieces: ManifoldSolid[] = [];
    const ownersOfPiece: number[][] = [];
    clusters.forEach((cluster, clusterIndex) => {
      const clusterParts = separateParts(runtime, clusterSolids[clusterIndex], created);
      for (const piece of clusterParts) {
        solidsOfPieces.push(piece);
        if (cluster.length === 1) {
          ownersOfPiece.push([cluster[0]]);
          continue;
        }
        const mesh = piece.getMesh();
        try {
          // A piece taken apart from the others keeps their runs, empty: only runs with triangles name an owner.
          const owned = new Set<number>();
          const runs = mesh.runOriginalID ?? new Uint32Array();
          const starts = mesh.runIndex ?? new Uint32Array();
          for (let run = 0; run < runs.length; run += 1) {
            const end = run + 1 < starts.length ? starts[run + 1] : mesh.triVerts.length;
            if (starts[run] >= end) continue;
            const owner = ownerOf.get(runs[run]) ?? -1;
            if (owner >= 0) owned.add(owner);
          }
          ownersOfPiece.push([...owned].sort((p, q) => p - q));
        } finally {
          disposeManifold(mesh);
        }
      }
    });
    // A body that falls apart into several pieces names them "Body · Part n".
    const piecesOfOwner = new Map<number, number>();
    ownersOfPiece.forEach((list) => {
      if (list.length === 1) piecesOfOwner.set(list[0], (piecesOfOwner.get(list[0]) ?? 0) + 1);
    });
    const counted = new Map<number, number>();
    const pieces: PrintCheckPiece[] = solidsOfPieces.map((piece, index) => {
      const list = ownersOfPiece[index];
      let name = list.map((owner) => displayShapeName(owners[owner])).join(" + ");
      if (list.length === 1 && (piecesOfOwner.get(list[0]) ?? 0) > 1) {
        const number = (counted.get(list[0]) ?? 0) + 1;
        counted.set(list[0], number);
        name = clearancePartName(name, number, partLabel);
      }
      const box = boxOf(piece);
      const belowPlate = box.max[1] <= TOUCH_TOLERANCE;
      const onPlate = !belowPlate && box.min[1] <= PRINT_CHECK_TOUCH_MM + TOUCH_TOLERANCE;
      const heightMm = Math.max(0, box.max[1] - Math.max(0, box.min[1]));
      // A piece lower than the first layer's middle is cut through its own middle: cut above it, it showed no footprint at all.
      const footprintAt = box.max[1] > Math.max(0, box.min[1]) ? Math.min(PRINT_CHECK_FOOTPRINT_HEIGHT_MM, (Math.max(0, box.min[1]) + box.max[1]) / 2) : PRINT_CHECK_FOOTPRINT_HEIGHT_MM;
      const footprintMm2 = onPlate ? sectionArea(piece, footprintAt, created) : null;
      return {
        key: `piece-${index + 1}`,
        ids: [...new Set(list.map((owner) => exportBundleScopeOf(owners[owner]) ?? owners[owner].id))],
        name,
        box,
        triangles: piece.numTri(),
        onPlate,
        floating: belowPlate,
        ...(belowPlate ? { belowPlate } : {}),
        heightMm,
        footprintMm2,
        smallContact: footprintMm2 !== null && printCheckSmallContact(footprintMm2, heightMm),
      };
    });

    // A piece rests on another when the two come within PRINT_CHECK_TOUCH_MM; what rests on the plate, through any
    // chain of pieces, stands. Pairs of pieces that both stand on the plate need no measuring.
    const root = pieces.map((_, index) => index);
    const find = (index: number): number => (root[index] === index ? index : (root[index] = find(root[index])));
    const geometry = new Map<number, THREE.BufferGeometry>();
    const geometryOfPiece = (index: number) => {
      let built = geometry.get(index);
      if (!built) {
        built = closestPointGeometry(solidsOfPieces[index]);
        geometry.set(index, built);
        geometries.push(built);
      }
      return built;
    };
    for (let i = 0; i < pieces.length; i += 1) {
      for (let j = i + 1; j < pieces.length; j += 1) {
        if (pieces[i].belowPlate || pieces[j].belowPlate || (pieces[i].onPlate && pieces[j].onPlate) || find(i) === find(j)) continue;
        const boxMag = Math.max(
          Math.abs(pieces[i].box.min[0]), Math.abs(pieces[i].box.min[1]), Math.abs(pieces[i].box.min[2]),
          Math.abs(pieces[i].box.max[0]), Math.abs(pieces[i].box.max[1]), Math.abs(pieces[i].box.max[2]),
          Math.abs(pieces[j].box.min[0]), Math.abs(pieces[j].box.min[1]), Math.abs(pieces[j].box.min[2]),
          Math.abs(pieces[j].box.max[0]), Math.abs(pieces[j].box.max[1]), Math.abs(pieces[j].box.max[2]),
        );
        const touchLimit = PRINT_CHECK_TOUCH_MM + Math.max(TOUCH_TOLERANCE, boxMag * 2 ** -22);
        if (!clearanceBoxesNear(pieces[i].box, pieces[j].box, touchLimit)) continue;
        const hit = closestPointsBetweenGeometries(geometryOfPiece(i), geometryOfPiece(j), touchLimit, touchLimit);
        if (hit && hit.distance <= touchLimit) root[find(i)] = find(j);
      }
    }
    const standing = new Set(pieces.flatMap((piece, index) => (piece.onPlate ? [find(index)] : [])));
    pieces.forEach((piece, index) => {
      piece.floating = !standing.has(find(index));
    });
    result.pieces = pieces;
    return result;
  } finally {
    for (const built of geometries) {
      built.boundsTree = undefined;
      built.dispose();
    }
    for (const solid of new Set(created)) {
      try {
        disposeManifold(solid);
      } catch {
        // Freed already.
      }
    }
  }
}

/** The pieces the check warns about, in the order of the panel. */
export function printCheckFloating(result: PrintCheckResult) {
  return result.pieces.filter((piece) => piece.floating);
}

export function printCheckSmallContacts(result: PrintCheckResult) {
  return result.pieces.filter((piece) => piece.smallContact);
}

/** How many of the five checks found something: thin walls, floating parts, small contact, overhangs, open meshes. */
export function printCheckWarnings(result: PrintCheckResult) {
  return [
    Boolean(result.thinWalls?.places.length),
    printCheckFloating(result).length > 0,
    printCheckSmallContacts(result).length > 0,
    result.overhang.areaMm2 > 0,
    result.openMeshes.length > 0,
  ].filter(Boolean).length;
}

/** The object a checked part belongs to in the design: itself, or the bundle it was taken out of. */
export function printCheckTopLevelId(shapes: readonly WorkplaneShape[], id: string) {
  const holds = (shape: WorkplaneShape): boolean => shape.id === id || Boolean(shape.groupedShapes?.some(holds));
  return shapes.find(holds)?.id ?? null;
}

const PRINT_CHECK_SETTINGS_KEY = "layerling.printCheck";

/** The nozzle as last used in this browser; blocked storage gives the default. */
export function readPrintCheckSettings(): Pick<PrintCheckOptions, "nozzle"> {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(PRINT_CHECK_SETTINGS_KEY) ?? "{}");
    return { nozzle: normalizePrintCheckOptions(stored && typeof stored === "object" ? stored as Partial<PrintCheckOptions> : {}).nozzle };
  } catch {
    return { nozzle: PRINT_CHECK_DEFAULT_NOZZLE_MM };
  }
}

export function writePrintCheckSettings(settings: Pick<PrintCheckOptions, "nozzle">) {
  try {
    window.localStorage.setItem(PRINT_CHECK_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Blocked storage: the nozzle holds until the page is closed.
  }
}
