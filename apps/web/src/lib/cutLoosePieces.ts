import type { ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { bentTubeParameterPatch, bentTubeSettings } from "@/lib/bentTubeGeometry";
import { bentTubeBellCutProfiles, bentTubeBellPlanFromSettings, tubeBellCutProfiles, tubeBellPlan } from "@/lib/tubeBell";
import { restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { disposeManifold, manifoldFromMeshData, manifoldMeshToPositions, restoreGroupedChildren } from "@/lib/editorBooleans";
import {
  boundsForPositions,
  cleanModelDimension,
  getManifoldRuntime,
  meshForShape,
  MIN_SHAPE_DIMENSION,
  type ManifoldSolid,
  type MeshData,
  type Vec3,
} from "@/lib/editorMeshCore";
import { roundSideCount } from "@/lib/roundSideCount";
import { createLocalId } from "@/lib/localIds";
import { freeManifold, noteManifoldFault } from "@/lib/manifoldHandle";
import { composePreservingCavities } from "@/lib/manifoldSkin";
import { meshFaceComponents, meshPartCountOfPositions, withCavitiesJoined } from "@/lib/meshPartCount";
import { punchPlanWithFilledLoose, type PunchPlan } from "@/lib/punchTool";
import type { SectionPlaneAxis } from "@/lib/sectionView";
import { SEPARATE_PARTS_VERTEX_TOLERANCE } from "@/lib/separatedParts";
import { tubeProfilesOf, tubeUsesProfiledGeometry } from "@/lib/tubeProfile";
import {
  canonicalizeShape,
  cleanNearZero,
  cloneWorkplaneShapeTreeWithFreshIds,
  shapeDepth,
  shapeWidth,
  withHoleMode,
} from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Loose pieces left inside a hollow cutter by Cut out and Punch (Discussion #3208):
 * Cutting a body with a tube, a hollowed shell, or a recessed part only removes the cutter's own walls, leaving
 * whatever lay inside the hollow as an unconnected plug that is still part of the result. This module identifies
 * only the pieces that (1) this cut newly separated from their pre-cut parent host part, (2) are never the largest
 * piece of their parent host part (nor overall), and (3) sit inside a single connected cutter component's hollow
 * (bounded by its convex hull, fitting within its empty hollow volume, and genuinely wrapped by its cut faces).
 */

/** Spatial tolerance (mm) for hull containment and cut-face contact checks. */
const HULL_CONTAINMENT_TOLERANCE = 0.05;
const CONTACT_DISTANCE_TOLERANCE = 0.05;
/** Minimum triangle area (mm²) to contribute a reliable normal direction. */
const MIN_FACE_AREA = 1e-5;
/** Minimum positive part volume (mm³) to count as a real solid piece rather than numerical dust. */
const MIN_PART_VOLUME = 1e-5;
/** Minimum hollow volume (mm³) in a cutter component's convex hull for it to count as non-convex. */
const MIN_HOLLOW_VOLUME = 1e-4;
/** Dot-product threshold for opposing outward cut normals on open hollows (~93° wrap, rejects 90° L-shapes). */
const OPPOSING_NORMAL_DOT = -0.05;
/** Dot-product threshold for non-planar cut wrap on closed hollows (genus >= 1 or closed cavity, ~32° wrap). */
const CLOSED_HOLLOW_WRAP_DOT = 0.85;

export interface LooseCutPiece {
  /** Face indices in `resultMesh` belonging to this loose piece. */
  faces: number[];
  /** Signed volume (mm³) of this loose piece. */
  volume: number;
  /** Index into `cutterMeshes` of the cutter whose hollow enclosed this piece. */
  cutterIndex: number;
  min: Vec3;
  max: Vec3;
}

export interface LooseCutAnalysis {
  /** Number of solid parts (with closed cavities joined) in the cut result. */
  totalParts: number;
  /** Total positive volume (mm³) of the cut result. */
  totalVolume: number;
  /** Loose pieces newly separated inside a cutter's hollow that should be removed. */
  loose: LooseCutPiece[];
  /** Face-index lists of all kept parts (with closed cavities joined). */
  keptFaces: number[][];
}

/** Compact bounding box of a loose piece (world coordinates) for targeted exact-cutter filling. */
export interface LoosePieceBox {
  cutterIndex: number;
  min: Vec3;
  max: Vec3;
}

/** Compact summary that crosses the geometry worker boundary without sending face arrays. */
export interface CutLooseSummary {
  looseCount: number;
  looseVolume: number;
  totalVolume: number;
  totalParts: number;
  /** Indices into `cutters` (holes) that enclosed at least one loose piece. */
  cutterIndices: number[];
  /** World-space bounding boxes of each loose piece. */
  looseBoxes: LoosePieceBox[];
}

type HullPlane = { normal: Vec3; offset: number };

type CutterComponentInfo = {
  cutterIndex: number;
  min: Vec3;
  max: Vec3;
  hollowVolume: number;
  hasClosedHollow: boolean;
  planes: HullPlane[];
  mesh: MeshData;
  bvh?: MeshBVH;
};

function componentFacts(mesh: MeshData, faceIndices: readonly number[]) {
  const { vertices, faces } = mesh;
  let volume = 0;
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < faceIndices.length; i += 1) {
    const face = faces[faceIndices[i]];
    const a = vertices[face[0]], b = vertices[face[1]], c = vertices[face[2]];
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    for (let k = 0; k < 3; k += 1) {
      const p = k === 0 ? a : k === 1 ? b : c;
      if (p[0] < minX) minX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[2] < minZ) minZ = p[2];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] > maxY) maxY = p[1];
      if (p[2] > maxZ) maxZ = p[2];
    }
  }
  return {
    volume,
    min: [minX, minY, minZ] as Vec3,
    max: [maxX, maxY, maxZ] as Vec3,
  };
}

/** Compact a subset of faces from `mesh` into a standalone `MeshData` with remapped vertices. */
export function extractComponentMesh(mesh: MeshData, faceIndices: readonly number[], name = mesh.name): MeshData {
  const map = new Map<number, number>();
  const vertices: Vec3[] = [];
  const faces: [number, number, number][] = [];
  const remap = (idx: number) => {
    let next = map.get(idx);
    if (next === undefined) {
      next = vertices.length;
      map.set(idx, next);
      vertices.push(mesh.vertices[idx]);
    }
    return next;
  };
  for (let i = 0; i < faceIndices.length; i += 1) {
    const face = mesh.faces[faceIndices[i]];
    faces.push([remap(face[0]), remap(face[1]), remap(face[2])]);
  }
  return { name, vertices, faces };
}

/** Solid-angle winding number test: whether `point` lies inside a closed mesh component (cavities already joined). */
function pointInsideComponent(mesh: MeshData, faceIndices: readonly number[], point: readonly number[]): boolean {
  const { vertices, faces } = mesh;
  let sum = 0;
  const px = point[0], py = point[1], pz = point[2];
  for (let i = 0; i < faceIndices.length; i += 1) {
    const face = faces[faceIndices[i]];
    const a = vertices[face[0]], b = vertices[face[1]], c = vertices[face[2]];
    const ax = a[0] - px, ay = a[1] - py, az = a[2] - pz;
    const bx = b[0] - px, by = b[1] - py, bz = b[2] - pz;
    const cx = c[0] - px, cy = c[1] - py, cz = c[2] - pz;
    const la = Math.hypot(ax, ay, az), lb = Math.hypot(bx, by, bz), lc = Math.hypot(cx, cy, cz);
    if (la < 1e-12 || lb < 1e-12 || lc < 1e-12) return true;
    const triple = ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
    const below = la * lb * lc + (ax * bx + ay * by + az * bz) * lc + (ax * cx + ay * cy + az * cz) * lb + (bx * cx + by * cy + bz * cz) * la;
    sum += 2 * Math.atan2(triple, below);
  }
  return sum / (4 * Math.PI) > 0.5;
}

/** Pick an interior sample point of a result piece: largest-face centroid nudged slightly inward. */
function interiorSamplePoint(mesh: MeshData, faceIndices: readonly number[], min: Vec3, max: Vec3): Vec3 {
  const { vertices, faces } = mesh;
  let bestArea = -1;
  let bestCentroid: Vec3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  let bestNormal: Vec3 = [0, 1, 0];
  let bestEdge = 0;
  for (let i = 0; i < faceIndices.length; i += 1) {
    const face = faces[faceIndices[i]];
    const a = vertices[face[0]], b = vertices[face[1]], c = vertices[face[2]];
    const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
    const acx = c[0] - a[0], acy = c[1] - a[1], acz = c[2] - a[2];
    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;
    const twiceArea = Math.hypot(nx, ny, nz);
    if (twiceArea > bestArea) {
      bestArea = twiceArea;
      bestCentroid = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
      if (twiceArea > 1e-12) bestNormal = [nx / twiceArea, ny / twiceArea, nz / twiceArea];
      bestEdge = Math.sqrt(twiceArea);
    }
  }
  const span = Math.min(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
  const nudge = Math.min(1e-3, Math.max(1e-5, Math.min(span, bestEdge) * 0.05));
  const candidate: Vec3 = [
    bestCentroid[0] - bestNormal[0] * nudge,
    bestCentroid[1] - bestNormal[1] * nudge,
    bestCentroid[2] - bestNormal[2] * nudge,
  ];
  if (pointInsideComponent(mesh, faceIndices, candidate)) return candidate;
  return bestCentroid;
}

/** Deduplicated outward half-space planes of a convex hull Manifold. */
function hullPlanesFromManifold(hull: ManifoldSolid): HullPlane[] {
  const mesh = hull.getMesh();
  try {
    const { vertProperties, triVerts, numProp } = mesh;
    const planes: HullPlane[] = [];
    for (let t = 0; t < triVerts.length; t += 3) {
      const i0 = triVerts[t] * numProp;
      const i1 = triVerts[t + 1] * numProp;
      const i2 = triVerts[t + 2] * numProp;
      const ax = vertProperties[i0], ay = vertProperties[i0 + 1], az = vertProperties[i0 + 2];
      const bx = vertProperties[i1], by = vertProperties[i1 + 1], bz = vertProperties[i1 + 2];
      const cx = vertProperties[i2], cy = vertProperties[i2 + 1], cz = vertProperties[i2 + 2];
      const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
      const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
      const nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      const len = Math.hypot(nx, ny, nz);
      if (len < 1e-10) continue;
      const ux = nx / len, uy = ny / len, uz = nz / len;
      const offset = ux * ax + uy * ay + uz * az;
      let duplicate = false;
      for (let p = 0; p < planes.length; p += 1) {
        const existing = planes[p];
        if (existing.normal[0] * ux + existing.normal[1] * uy + existing.normal[2] * uz > 0.9999 && Math.abs(existing.offset - offset) < 1e-3) {
          if (offset > existing.offset) existing.offset = offset;
          duplicate = true;
          break;
        }
      }
      if (!duplicate) planes.push({ normal: [ux, uy, uz], offset });
    }
    return planes;
  } finally {
    (mesh as { delete?: () => void }).delete?.();
  }
}

function boxContainsBox(
  outerMin: readonly number[],
  outerMax: readonly number[],
  innerMin: readonly number[],
  innerMax: readonly number[],
  tolerance = HULL_CONTAINMENT_TOLERANCE,
): boolean {
  return (
    innerMin[0] >= outerMin[0] - tolerance && innerMax[0] <= outerMax[0] + tolerance
    && innerMin[1] >= outerMin[1] - tolerance && innerMax[1] <= outerMax[1] + tolerance
    && innerMin[2] >= outerMin[2] - tolerance && innerMax[2] <= outerMax[2] + tolerance
  );
}

function buildMeshBvh(mesh: MeshData): MeshBVH {
  const { vertices, faces } = mesh;
  const positions = new Float32Array(faces.length * 9);
  for (let i = 0; i < faces.length; i += 1) {
    const face = faces[i];
    const a = vertices[face[0]], b = vertices[face[1]], c = vertices[face[2]];
    const o = i * 9;
    positions[o] = a[0]; positions[o + 1] = a[1]; positions[o + 2] = a[2];
    positions[o + 3] = b[0]; positions[o + 4] = b[1]; positions[o + 5] = b[2];
    positions[o + 6] = c[0]; positions[o + 7] = c[1]; positions[o + 8] = c[2];
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  return new MeshBVH(geometry);
}

function buildCutterBvh(info: CutterComponentInfo): MeshBVH {
  if (info.bvh) return info.bvh;
  const bvh = buildMeshBvh(info.mesh);
  info.bvh = bvh;
  return bvh;
}

/** Outward unit normal of triangle `faceIndex` in `bvh.geometry` (honouring MeshBVH's reordered index buffer). */
function bvhTriangleNormal(bvh: MeshBVH, faceIndex: number): Vec3 | null {
  const geom = bvh.geometry;
  const pos = geom.getAttribute("position") as THREE.BufferAttribute;
  const idx = geom.getIndex();
  const v0 = idx ? idx.getX(faceIndex * 3) : faceIndex * 3;
  const v1 = idx ? idx.getX(faceIndex * 3 + 1) : faceIndex * 3 + 1;
  const v2 = idx ? idx.getX(faceIndex * 3 + 2) : faceIndex * 3 + 2;
  const ax = pos.getX(v0), ay = pos.getY(v0), az = pos.getZ(v0);
  const bx = pos.getX(v1), by = pos.getY(v1), bz = pos.getZ(v1);
  const cx = pos.getX(v2), cy = pos.getY(v2), cz = pos.getZ(v2);
  const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
  const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
  const nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  const len = Math.hypot(nx, ny, nz);
  return len > 1e-12 ? [nx / len, ny / len, nz / len] : null;
}

function meshDataFromManifold(solid: ManifoldSolid, name: string): MeshData {
  const mesh = solid.getMesh();
  try {
    const { vertProperties, triVerts, numProp } = mesh;
    const vertCount = Math.floor(vertProperties.length / numProp);
    const vertices: Vec3[] = new Array(vertCount);
    for (let i = 0; i < vertCount; i += 1) {
      const o = i * numProp;
      vertices[i] = [vertProperties[o], vertProperties[o + 1], vertProperties[o + 2]];
    }
    const faces: [number, number, number][] = new Array(Math.floor(triVerts.length / 3));
    for (let t = 0; t < faces.length; t += 1) {
      const o = t * 3;
      faces[t] = [triVerts[o], triVerts[o + 1], triVerts[o + 2]];
    }
    return { name, vertices, faces };
  } finally {
    (mesh as { delete?: () => void }).delete?.();
  }
}

function meshBounds(mesh: MeshData): { min: Vec3; max: Vec3 } | null {
  if (mesh.vertices.length === 0) return null;
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < mesh.vertices.length; i += 1) {
    const v = mesh.vertices[i];
    if (v[0] < minX) minX = v[0];
    if (v[1] < minY) minY = v[1];
    if (v[2] < minZ) minZ = v[2];
    if (v[0] > maxX) maxX = v[0];
    if (v[1] > maxY) maxY = v[1];
    if (v[2] > maxZ) maxZ = v[2];
  }
  return { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] };
}

function buildCutterComponents(
  runtime: ManifoldToplevel,
  cutterMeshes: readonly MeshData[],
  candidateBoxes: readonly { min: Vec3; max: Vec3 }[],
): CutterComponentInfo[] {
  const result: CutterComponentInfo[] = [];

  const enclosesAnyCandidate = (min: Vec3, max: Vec3) =>
    candidateBoxes.some((cand) => boxContainsBox(min, max, cand.min, cand.max));

  const pushComponent = (cutterIndex: number, compMesh: MeshData, volume: number, min: Vec3, max: Vec3, hasClosedCavity: boolean) => {
    if (!enclosesAnyCandidate(min, max)) return;
    let solid: ManifoldSolid | null = null;
    let hull: ManifoldSolid | null = null;
    try {
      solid = manifoldFromMeshData(runtime, compMesh);
      let genus = 0;
      if (solid && solid.status() === "NoError" && !solid.isEmpty()) {
        genus = solid.genus();
        hull = solid.hull();
      } else {
        if (solid) {
          disposeManifold(solid);
          solid = null;
        }
        if (compMesh.vertices.length >= 4) {
          hull = runtime.Manifold.hull(compMesh.vertices);
        }
      }
      if (!hull || hull.status() !== "NoError" || hull.isEmpty()) return;
      const hullVolume = hull.volume();
      const hollowVolume = hullVolume - volume;
      if (hollowVolume <= MIN_HOLLOW_VOLUME) return;
      const planes = hullPlanesFromManifold(hull);
      if (planes.length < 4) return;
      result.push({
        cutterIndex,
        min,
        max,
        hollowVolume,
        hasClosedHollow: hasClosedCavity || genus > 0,
        planes,
        mesh: compMesh,
      });
    } catch (error) {
      if (noteManifoldFault(error)) throw error;
    } finally {
      disposeManifold(hull);
      disposeManifold(solid);
    }
  };

  for (let cutterIndex = 0; cutterIndex < cutterMeshes.length; cutterIndex += 1) {
    const mesh = cutterMeshes[cutterIndex];
    if (mesh.faces.length === 0) continue;
    const wholeBounds = meshBounds(mesh);
    if (!wholeBounds || !enclosesAnyCandidate(wholeBounds.min, wholeBounds.max)) continue;
    const raw = meshFaceComponents(mesh, SEPARATE_PARTS_VERTEX_TOLERANCE).filter((c) => c.length > 0);
    if (raw.length === 0) continue;
    const rawLengthByFirst = new Map<number, number>();
    for (const c of raw) rawLengthByFirst.set(c[0], c.length);
    const joined = withCavitiesJoined(mesh, raw, SEPARATE_PARTS_VERTEX_TOLERANCE);
    const entries = joined
      .map((comp) => ({
        comp,
        hasClosedCavity: comp.length > (rawLengthByFirst.get(comp[0]) ?? comp.length),
        ...componentFacts(mesh, comp),
      }))
      .filter((entry) => entry.volume > MIN_PART_VOLUME);
    if (entries.length === 0) continue;

    // Group overlapping sub-meshes within a plain group cutter (e.g. 3 boxes grouped into a C-shape or 4 into a frame)
    // and union each overlapping cluster so touching parts are analysed as one connected cutter component, while
    // separated parts (e.g. two tubes or individual letters of a text) stay independent components.
    const parent = entries.map((_, i) => i);
    const find = (i: number): number => {
      let cur = i;
      while (parent[cur] !== cur) {
        parent[cur] = parent[parent[cur]];
        cur = parent[cur];
      }
      return cur;
    };
    const pad = 1e-3;
    for (let i = 0; i < entries.length; i += 1) {
      const a = entries[i];
      for (let j = i + 1; j < entries.length; j += 1) {
        const b = entries[j];
        if (
          a.min[0] <= b.max[0] + pad && a.max[0] + pad >= b.min[0]
          && a.min[1] <= b.max[1] + pad && a.max[1] + pad >= b.min[1]
          && a.min[2] <= b.max[2] + pad && a.max[2] + pad >= b.min[2]
        ) {
          const ra = find(i), rb = find(j);
          if (ra !== rb) parent[rb] = ra;
        }
      }
    }
    const clusters = new Map<number, typeof entries>();
    for (let i = 0; i < entries.length; i += 1) {
      const root = find(i);
      const list = clusters.get(root) ?? [];
      list.push(entries[i]);
      clusters.set(root, list);
    }

    for (const cluster of clusters.values()) {
      const clusterMin: Vec3 = [
        Math.min(...cluster.map((e) => e.min[0])),
        Math.min(...cluster.map((e) => e.min[1])),
        Math.min(...cluster.map((e) => e.min[2])),
      ];
      const clusterMax: Vec3 = [
        Math.max(...cluster.map((e) => e.max[0])),
        Math.max(...cluster.map((e) => e.max[1])),
        Math.max(...cluster.map((e) => e.max[2])),
      ];
      // Skip any cutter component (such as letters without counters in a long text) whose bounding box cannot
      // enclose any candidate piece before touching Manifold or computing convex hulls.
      if (!enclosesAnyCandidate(clusterMin, clusterMax)) continue;

      if (cluster.length === 1) {
        const item = cluster[0];
        pushComponent(cutterIndex, extractComponentMesh(mesh, item.comp), item.volume, item.min, item.max, item.hasClosedCavity);
        continue;
      }
      const solids: ManifoldSolid[] = [];
      let unioned: ManifoldSolid | null = null;
      try {
        for (const item of cluster) {
          const s = manifoldFromMeshData(runtime, extractComponentMesh(mesh, item.comp));
          if (s && s.status() === "NoError" && !s.isEmpty()) solids.push(s);
          else disposeManifold(s);
        }
        if (solids.length === 0) continue;
        unioned = solids.length === 1 ? solids[0] : runtime.Manifold.union(solids);
        const uMesh = meshDataFromManifold(unioned, mesh.name);
        const uRaw = meshFaceComponents(uMesh, SEPARATE_PARTS_VERTEX_TOLERANCE).filter((c) => c.length > 0);
        const uRawLen = new Map<number, number>();
        for (const c of uRaw) uRawLen.set(c[0], c.length);
        const uJoined = withCavitiesJoined(uMesh, uRaw, SEPARATE_PARTS_VERTEX_TOLERANCE);
        for (const uComp of uJoined) {
          const uFacts = componentFacts(uMesh, uComp);
          if (uFacts.volume <= MIN_PART_VOLUME) continue;
          const uClosed = uComp.length > (uRawLen.get(uComp[0]) ?? uComp.length);
          pushComponent(cutterIndex, extractComponentMesh(uMesh, uComp), uFacts.volume, uFacts.min, uFacts.max, uClosed);
        }
      } catch (error) {
        if (noteManifoldFault(error)) throw error;
        for (const item of cluster) {
          pushComponent(cutterIndex, extractComponentMesh(mesh, item.comp), item.volume, item.min, item.max, item.hasClosedCavity);
        }
      } finally {
        if (unioned && !solids.includes(unioned)) disposeManifold(unioned);
        solids.forEach(disposeManifold);
      }
    }
  }
  return result;
}

function pieceInsideHull(mesh: MeshData, faceIndices: readonly number[], planes: readonly HullPlane[]): boolean {
  const checked = new Set<number>();
  const { vertices, faces } = mesh;
  for (let i = 0; i < faceIndices.length; i += 1) {
    const face = faces[faceIndices[i]];
    for (let k = 0; k < 3; k += 1) {
      const vi = face[k];
      if (checked.has(vi)) continue;
      checked.add(vi);
      const v = vertices[vi];
      for (let p = 0; p < planes.length; p += 1) {
        const plane = planes[p];
        if (plane.normal[0] * v[0] + plane.normal[1] * v[1] + plane.normal[2] * v[2] > plane.offset + HULL_CONTAINMENT_TOLERANCE) {
          return false;
        }
      }
    }
  }
  return checked.size > 0;
}

function pieceWrappedByCutter(mesh: MeshData, faceIndices: readonly number[], cutter: CutterComponentInfo): boolean {
  const bvh = buildCutterBvh(cutter);
  const { vertices, faces } = mesh;
  const query = new THREE.Vector3();
  const hit = { point: new THREE.Vector3(), distance: Infinity, faceIndex: -1 };
  const cutNormals: Vec3[] = [];

  for (let i = 0; i < faceIndices.length; i += 1) {
    const face = faces[faceIndices[i]];
    const a = vertices[face[0]], b = vertices[face[1]], c = vertices[face[2]];
    const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
    const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    const nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const twiceArea = Math.hypot(nx, ny, nz);
    if (twiceArea < MIN_FACE_AREA * 2) continue;
    const ux = nx / twiceArea, uy = ny / twiceArea, uz = nz / twiceArea;
    query.set((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3);
    const closest = bvh.closestPointToPoint(query, hit, 0, CONTACT_DISTANCE_TOLERANCE);
    if (!closest || closest.faceIndex < 0) continue;
    const cn = bvhTriangleNormal(bvh, closest.faceIndex);
    // On a genuine cut surface where the cutter subtracted from the host, the piece's outward normal opposes the cutter's.
    if (!cn || ux * cn[0] + uy * cn[1] + uz * cn[2] >= -0.3) continue;
    let duplicate = false;
    for (let n = 0; n < cutNormals.length; n += 1) {
      const existing = cutNormals[n];
      if (existing[0] * ux + existing[1] * uy + existing[2] * uz > 0.99) {
        duplicate = true;
        break;
      }
    }
    if (!duplicate) cutNormals.push([ux, uy, uz]);
  }

  if (cutNormals.length < 2) return false;
  let minDot = 1;
  for (let i = 0; i < cutNormals.length; i += 1) {
    const a = cutNormals[i];
    for (let j = i + 1; j < cutNormals.length; j += 1) {
      const b = cutNormals[j];
      const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      if (dot < minDot) minDot = dot;
    }
  }
  return cutter.hasClosedHollow ? minDot < CLOSED_HOLLOW_WRAP_DOT : minDot < OPPOSING_NORMAL_DOT;
}

/**
 * Finds the loose pieces in `resultMesh` that this cut separated inside the hollow of `cutterMeshes`.
 * - Closed cavities stay with their body (`withCavitiesJoined`).
 * - Pre-existing parts of a multi-part `hostMesh` stay unless this cut split them into multiple pieces.
 * - The largest piece of each parent host part (and overall) is never marked loose.
 */
export function findLooseCutPieces(
  runtime: ManifoldToplevel,
  hostMesh: MeshData | null,
  resultMesh: MeshData,
  cutterMeshes: readonly MeshData[],
): LooseCutAnalysis {
  const rawResult = meshFaceComponents(resultMesh, SEPARATE_PARTS_VERTEX_TOLERANCE).filter((c) => c.length > 0);
  if (rawResult.length <= 1) {
    const totalVolume = rawResult.length === 1 ? Math.max(0, componentFacts(resultMesh, rawResult[0]).volume) : 0;
    return { totalParts: rawResult.length, totalVolume, loose: [], keptFaces: rawResult };
  }
  const resultParts = withCavitiesJoined(resultMesh, rawResult, SEPARATE_PARTS_VERTEX_TOLERANCE);
  const partFacts = resultParts
    .map((faces) => ({ faces, ...componentFacts(resultMesh, faces) }))
    .filter((entry) => entry.volume > MIN_PART_VOLUME);
  const totalVolume = partFacts.reduce((sum, entry) => sum + entry.volume, 0);
  if (partFacts.length <= 1) {
    return { totalParts: partFacts.length, totalVolume, loose: [], keptFaces: partFacts.map((p) => p.faces) };
  }

  // Map each result part to its pre-cut parent host part.
  // When `hostMesh` is omitted (caller already verified via `meshPartCountOfPositions` that the host is a single part),
  // skip decomposing the host mesh.
  const hostParts = hostMesh
    ? withCavitiesJoined(
        hostMesh,
        meshFaceComponents(hostMesh, SEPARATE_PARTS_VERTEX_TOLERANCE).filter((c) => c.length > 0),
        SEPARATE_PARTS_VERTEX_TOLERANCE,
      )
        .map((faces) => ({ faces, ...componentFacts(hostMesh, faces) }))
        .filter((entry) => entry.volume > MIN_PART_VOLUME)
    : [];

  const byParent = new Map<number, number[]>();
  if (hostParts.length <= 1 || !hostMesh) {
    byParent.set(0, partFacts.map((_, idx) => idx));
  } else {
    for (let idx = 0; idx < partFacts.length; idx += 1) {
      const part = partFacts[idx];
      const sample = interiorSamplePoint(resultMesh, part.faces, part.min, part.max);
      let parent = -1;
      let parentVolume = Infinity;
      for (let h = 0; h < hostParts.length; h += 1) {
        const hp = hostParts[h];
        if (
          sample[0] < hp.min[0] - 0.02 || sample[0] > hp.max[0] + 0.02
          || sample[1] < hp.min[1] - 0.02 || sample[1] > hp.max[1] + 0.02
          || sample[2] < hp.min[2] - 0.02 || sample[2] > hp.max[2] + 0.02
        ) continue;
        if (hp.volume < parentVolume && pointInsideComponent(hostMesh, hp.faces, sample)) {
          parent = h;
          parentVolume = hp.volume;
        }
      }
      if (parent === -1) {
        // Fallback: closest bounding-box centre among overlapping host parts.
        let bestDist = Infinity;
        for (let h = 0; h < hostParts.length; h += 1) {
          const hp = hostParts[h];
          const dx = (part.min[0] + part.max[0] - hp.min[0] - hp.max[0]) / 2;
          const dy = (part.min[1] + part.max[1] - hp.min[1] - hp.max[1]) / 2;
          const dz = (part.min[2] + part.max[2] - hp.min[2] - hp.max[2]) / 2;
          const d = dx * dx + dy * dy + dz * dz;
          if (d < bestDist) {
            bestDist = d;
            parent = h;
          }
        }
      }
      const list = byParent.get(parent) ?? [];
      list.push(idx);
      byParent.set(parent, list);
    }
  }

  // Find global largest part and largest part of each split parent host part.
  let globalLargest = 0;
  for (let i = 1; i < partFacts.length; i += 1) {
    if (partFacts[i].volume > partFacts[globalLargest].volume) globalLargest = i;
  }
  const candidateIndices: number[] = [];
  for (const children of byParent.values()) {
    if (children.length < 2) continue;
    let parentLargest = children[0];
    for (let i = 1; i < children.length; i += 1) {
      if (partFacts[children[i]].volume > partFacts[parentLargest].volume) parentLargest = children[i];
    }
    for (const idx of children) {
      if (idx !== parentLargest && idx !== globalLargest) candidateIndices.push(idx);
    }
  }
  if (candidateIndices.length === 0) {
    return { totalParts: partFacts.length, totalVolume, loose: [], keptFaces: partFacts.map((p) => p.faces) };
  }

  const candidateBoxes = candidateIndices.map((idx) => ({ min: partFacts[idx].min, max: partFacts[idx].max }));
  const cutterComponents = buildCutterComponents(runtime, cutterMeshes, candidateBoxes);
  if (cutterComponents.length === 0) {
    return { totalParts: partFacts.length, totalVolume, loose: [], keptFaces: partFacts.map((p) => p.faces) };
  }

  const looseSet = new Set<number>();
  const loose: LooseCutPiece[] = [];
  for (const idx of candidateIndices) {
    const part = partFacts[idx];
    for (let c = 0; c < cutterComponents.length; c += 1) {
      const cutter = cutterComponents[c];
      if (
        part.min[0] < cutter.min[0] - HULL_CONTAINMENT_TOLERANCE || part.max[0] > cutter.max[0] + HULL_CONTAINMENT_TOLERANCE
        || part.min[1] < cutter.min[1] - HULL_CONTAINMENT_TOLERANCE || part.max[1] > cutter.max[1] + HULL_CONTAINMENT_TOLERANCE
        || part.min[2] < cutter.min[2] - HULL_CONTAINMENT_TOLERANCE || part.max[2] > cutter.max[2] + HULL_CONTAINMENT_TOLERANCE
      ) continue;
      if (cutter.hollowVolume < part.volume * 0.85) continue;
      if (!pieceInsideHull(resultMesh, part.faces, cutter.planes)) continue;
      if (!pieceWrappedByCutter(resultMesh, part.faces, cutter)) continue;
      looseSet.add(idx);
      loose.push({
        faces: part.faces,
        volume: part.volume,
        cutterIndex: cutter.cutterIndex,
        min: part.min,
        max: part.max,
      });
      break;
    }
  }

  const keptFaces = partFacts.filter((_, idx) => !looseSet.has(idx)).map((p) => p.faces);
  return { totalParts: partFacts.length, totalVolume, loose, keptFaces };
}

function positionsSignedVolume(positions: ArrayLike<number>): number {
  let volume = 0;
  for (let i = 0; i + 8 < positions.length; i += 9) {
    const ax = positions[i], ay = positions[i + 1], az = positions[i + 2];
    const bx = positions[i + 3], by = positions[i + 4], bz = positions[i + 5];
    const cx = positions[i + 6], cy = positions[i + 7], cz = positions[i + 8];
    volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return volume;
}

/** Single-entry cache keyed by the baked `importedMesh.positions` array of a cut group so follow-up steps
 * (`verifyCutLooseCandidate`, `buildLoosePieceHoleShapes`, `punchPlanWithFilledLooseForGroup`) do not re-run
 * `findLooseCutPieces` on the exact same cut result seconds later. */
const recentAnalysisCache = new WeakMap<readonly number[], { cutterCount: number; resultMesh: MeshData; analysis: LooseCutAnalysis }>();

async function analyzeCutGroupCached(
  host: WorkplaneShape,
  group: WorkplaneShape,
  cutters: readonly WorkplaneShape[],
): Promise<{ resultMesh: MeshData; analysis: LooseCutAnalysis }> {
  const key = group.importedMesh?.positions;
  if (key) {
    const hit = recentAnalysisCache.get(key);
    if (hit && hit.cutterCount === cutters.length) return { resultMesh: hit.resultMesh, analysis: hit.analysis };
  }
  const runtime = await getManifoldRuntime();
  const resultMesh = meshForShape(group);
  const singleHost = Boolean(
    host.importedMesh?.positions
    && host.importedMesh.positions.length > 0
    && meshPartCountOfPositions(host.importedMesh.positions, SEPARATE_PARTS_VERTEX_TOLERANCE) <= 1,
  );
  const hostMesh = singleHost ? null : meshForShape(host);
  const cutterMeshes = cutters.map((cutter) => meshForShape(cutter));
  const analysis = findLooseCutPieces(runtime, hostMesh, resultMesh, cutterMeshes);
  if (key) recentAnalysisCache.set(key, { cutterCount: cutters.length, resultMesh, analysis });
  return { resultMesh, analysis };
}

/**
 * Fast loose-piece summary for a cut group (`[host, ...cutters]`).
 * On a single-component result mesh (the common case, including large 200,000-triangle imports), stops after one
 * `meshPartCountOfPositions` pass without touching `host` or `cutters`. When `includeVolume` is true (used when
 * verifying a filled replacement cutter), computes the result volume even for a single-component result.
 */
export async function analyzeCutGroupLoosePieces(
  host: WorkplaneShape,
  group: WorkplaneShape,
  cutters: readonly WorkplaneShape[],
  includeVolume = false,
): Promise<CutLooseSummary> {
  if (group.importedMesh?.positions && group.importedMesh.positions.length > 0) {
    const rawCount = meshPartCountOfPositions(group.importedMesh.positions, SEPARATE_PARTS_VERTEX_TOLERANCE);
    if (rawCount <= 1) {
      const totalVolume = includeVolume && rawCount === 1 ? Math.max(0, positionsSignedVolume(group.importedMesh.positions)) : 0;
      return { looseCount: 0, looseVolume: 0, totalVolume, totalParts: rawCount, cutterIndices: [], looseBoxes: [] };
    }
  }
  const { analysis } = await analyzeCutGroupCached(host, group, cutters);
  const cutterIndices = Array.from(new Set(analysis.loose.map((item) => item.cutterIndex))).sort((a, b) => a - b);
  return {
    looseCount: analysis.loose.length,
    looseVolume: analysis.loose.reduce((sum, item) => sum + item.volume, 0),
    totalVolume: analysis.totalVolume,
    totalParts: analysis.totalParts,
    cutterIndices,
    looseBoxes: analysis.loose.map((item) => ({ cutterIndex: item.cutterIndex, min: item.min, max: item.max })),
  };
}

/** Plan for an exact filled replacement of a hollow cutter: either one standalone shape or world-space children to group. */
export type ExactFilledCutterPlan =
  | { kind: "shape"; shape: WorkplaneShape }
  | { kind: "group"; children: WorkplaneShape[]; name: string };

/**
 * Derives an exact filled (solid, un-hollowed) replacement plan for `part` when structurally sound:
 * - Inward Hollow only when it is the newest entry in `edgeTreatmentHistory` (never drops later chamfers/fillets).
 * - Parametric hollow primitives (`tube`, `ring`, `bentTube`, `shapedCylinder`, flat `text`) without baked meshes.
 * - Groups: drops only holes (or fills only hollow children) that actually enclose a loose piece in `looseBoxes`,
 *   keeping unrelated holes such as outer notches and unrelated hollow siblings whose core stays.
 * Callers MUST still verify the cut result geometrically via `verifyCutLooseCandidate` before accepting it.
 */
export function exactFilledCutterPlan(
  part: WorkplaneShape,
  looseBoxes?: readonly Pick<LoosePieceBox, "min" | "max">[],
): ExactFilledCutterPlan | null {
  // 1. Hollowed body (Hollow / shell feature in edgeTreatmentHistory): only if inward shell is the newest entry.
  if (part.edgeTreatmentHistory?.length) {
    const lastEntry = part.edgeTreatmentHistory[part.edgeTreatmentHistory.length - 1];
    if (lastEntry.feature.kind === "shell" && !lastEntry.feature.shellOutward) {
      return {
        kind: "shape",
        shape: cloneWorkplaneShapeTreeWithFreshIds(restoreShapeBeforeEdgeTreatment(part, lastEntry), "cutfill"),
      };
    }
    return null;
  }
  // 2. Parametric hollow primitives without baked meshes or surface textures.
  if (!part.importedMesh && !part.groupedShapes?.length && !part.surfaceTexture) {
    if (part.kind === "tube" || part.kind === "ring") {
      const bellPlan = tubeBellPlan(part);
      if (bellPlan.active) {
        const cuts = tubeBellCutProfiles(bellPlan);
        if (cuts) {
          const outerWidth = shapeWidth(part);
          const outerDepth = shapeDepth(part);
          const outerSides = roundSideCount(part.sides, outerWidth, outerDepth);
          const { tubeBoreHole: _bore, bevel: _wall, bellEnd: _be, bellDepth: _bd, bellClearance: _bc, ...rest } = cloneWorkplaneShapeTreeWithFreshIds(part, "cutfill");
          return {
            kind: "shape",
            shape: canonicalizeShape({
              ...rest,
              kind: "tube",
              bentTubeProfile: "round",
              bentTubeInnerProfile: "none",
              bellCut: cuts.outerCut,
              sides: outerSides,
            }),
          };
        }
      }
      if (tubeUsesProfiledGeometry(part)) {
        const { profile, innerProfile } = tubeProfilesOf(part);
        if (innerProfile === "none") return null;
        const { tubeBoreHole: _bore, bevel: _wall, ...rest } = cloneWorkplaneShapeTreeWithFreshIds(part, "cutfill");
        return { kind: "shape", shape: canonicalizeShape({ ...rest, bentTubeProfile: profile, bentTubeInnerProfile: "none" }) };
      }
      const outerWidth = shapeWidth(part);
      const outerDepth = shapeDepth(part);
      const wall = Math.max(0, part.bevel ?? 4);
      if (outerWidth - 2 * wall <= 0.05 || outerDepth - 2 * wall <= 0.05) return null;
      const outerSides = roundSideCount(part.sides, outerWidth, outerDepth);
      const { tubeBoreHole: _bore, bevel: _wall, ...rest } = cloneWorkplaneShapeTreeWithFreshIds(part, "cutfill");
      return { kind: "shape", shape: canonicalizeShape({ ...rest, kind: "cylinder", bevel: 0, sides: outerSides }) };
    }
    if (part.kind === "bentTube") {
      const settings = bentTubeSettings(part);
      if (settings.innerProfile === "none") return null;
      const cloned = cloneWorkplaneShapeTreeWithFreshIds(part, "cutfill");
      const bellPlan = bentTubeBellPlanFromSettings(settings);
      if (bellPlan.active) {
        const cuts = bentTubeBellCutProfiles(bellPlan);
        if (cuts) {
          const { tubeBoreHole: _bore, bellEnd: _be, bellDepth: _bd, bellClearance: _bc, ...rest } = cloned;
          return {
            kind: "shape",
            shape: canonicalizeShape({
              ...rest,
              ...bentTubeParameterPatch(cloned, {
                bentTubeInnerProfile: "none",
                bellEnd: undefined,
                bellDepth: undefined,
                bellClearance: undefined,
                bellCut: cuts.outerCut,
              }),
            }),
          };
        }
      }
      const { tubeBoreHole: _bore, ...rest } = cloned;
      return { kind: "shape", shape: canonicalizeShape({ ...rest, ...bentTubeParameterPatch(cloned, { bentTubeInnerProfile: "none" }) }) };
    }
    if (part.kind === "shapedCylinder" && (part.shapedWall ?? 0) > 0) {
      return { kind: "shape", shape: canonicalizeShape({ ...cloneWorkplaneShapeTreeWithFreshIds(part, "cutfill"), shapedWall: 0 }) };
    }
    if (
      part.kind === "text"
      && !part.textSilhouette
      && !(part.bevel && part.bevel > 0)
      && !part.textCurved
      && !part.cylinderWrap
      && !part.textPath
      && !part.textPlate
      && !part.textKeyring
      && !part.textKeyring2
      && !part.textBack
      && !part.textFlush
      && !part.textLogo
    ) {
      return { kind: "shape", shape: canonicalizeShape({ ...cloneWorkplaneShapeTreeWithFreshIds(part, "cutfill"), textSilhouette: true }) };
    }
  }
  // 3. Group containing solids + holes or hollow children.
  if (
    part.groupedShapes?.length
    && part.groupOperation !== "intersection"
    && part.groupOperation !== "hull"
    && part.groupOperation !== "blend"
    && part.groupOperation !== "loft"
  ) {
    const children = restoreGroupedChildren(part);
    const solids = children.filter((child) => !child.hole);
    const holes = children.filter((child) => child.hole);
    const enclosesLoose = (shape: WorkplaneShape): boolean => {
      if (!looseBoxes || looseBoxes.length === 0) return true;
      const bounds = meshBounds(meshForShape(shape));
      if (!bounds) return false;
      return looseBoxes.some((box) => boxContainsBox(bounds.min, bounds.max, box.min, box.max));
    };

    if (holes.length > 0 && solids.length > 0) {
      if (looseBoxes && looseBoxes.length > 0) {
        const keptHoles = holes.filter((hole) => !enclosesLoose(hole));
        const droppedAnyHole = keptHoles.length < holes.length;
        let filledAnySolid = false;
        const nextSolids = solids.map((solid) => {
          if (!enclosesLoose(solid)) return cloneWorkplaneShapeTreeWithFreshIds(solid, "cutfill");
          const filled = exactFilledCutterShape(solid, looseBoxes);
          if (filled) {
            filledAnySolid = true;
            return filled;
          }
          return cloneWorkplaneShapeTreeWithFreshIds(solid, "cutfill");
        });
        if (!droppedAnyHole && !filledAnySolid) return null;
        const remaining = [...nextSolids, ...keptHoles.map((hole) => cloneWorkplaneShapeTreeWithFreshIds(hole, "cutfill"))];
        if (remaining.length === 1) return { kind: "shape", shape: { ...remaining[0], name: part.name } };
        return { kind: "group", children: remaining, name: part.name };
      }
      // Without loose-piece bounds, only drop a single hole on a single solid (never drop extra holes blindly).
      if (solids.length === 1 && holes.length === 1) {
        const filledSingle = exactFilledCutterShape(solids[0]) ?? cloneWorkplaneShapeTreeWithFreshIds(solids[0], "cutfill");
        return { kind: "shape", shape: { ...filledSingle, name: part.name } };
      }
      return null;
    }

    if (solids.length > 0 && holes.length === 0) {
      let filledAny = false;
      const nextChildren = solids.map((child) => {
        if (looseBoxes && looseBoxes.length > 0 && !enclosesLoose(child)) {
          return cloneWorkplaneShapeTreeWithFreshIds(child, "cutfill");
        }
        const filled = exactFilledCutterShape(child, looseBoxes);
        if (filled) {
          filledAny = true;
          return filled;
        }
        return cloneWorkplaneShapeTreeWithFreshIds(child, "cutfill");
      });
      if (!filledAny) return null;
      if (nextChildren.length === 1) return { kind: "shape", shape: { ...nextChildren[0], name: part.name } };
      return { kind: "group", children: nextChildren, name: part.name };
    }
  }
  return null;
}

/**
 * Returns an exact filled (solid, un-hollowed) single-shape version of `part` when one exists structurally,
 * or null if none exists (or if rebuilding a multi-part group is required — use `exactFilledCutterPlan` for that).
 */
export function exactFilledCutterShape(
  part: WorkplaneShape,
  looseBoxes?: readonly Pick<LoosePieceBox, "min" | "max">[],
): WorkplaneShape | null {
  const plan = exactFilledCutterPlan(part, looseBoxes);
  return plan?.kind === "shape" ? plan.shape : null;
}

/** Build a WorkplaneShape mesh hole from a world-space Manifold solid. */
function holeShapeFromManifold(solid: ManifoldSolid, host: WorkplaneShape, name: string): WorkplaneShape | null {
  const mesh = solid.getMesh();
  let worldPositions: number[];
  try {
    worldPositions = manifoldMeshToPositions(mesh);
  } finally {
    (mesh as { delete?: () => void }).delete?.();
  }
  const bounds = boundsForPositions(worldPositions);
  if (!bounds) return null;
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerZ = (bounds.minZ + bounds.maxZ) / 2;
  const rawWidth = Math.max(MIN_SHAPE_DIMENSION, bounds.maxX - bounds.minX);
  const rawHeight = Math.max(MIN_SHAPE_DIMENSION, bounds.maxY - bounds.minY);
  const rawDepth = Math.max(MIN_SHAPE_DIMENSION, bounds.maxZ - bounds.minZ);
  const width = cleanModelDimension(rawWidth);
  const height = cleanModelDimension(rawHeight);
  const depth = cleanModelDimension(rawDepth);
  const positions = worldPositions.map((value, index) => {
    if (index % 3 === 0) return value - centerX;
    if (index % 3 === 1) return value - bounds.minY;
    return value - centerZ;
  });
  return canonicalizeShape(withHoleMode({
    id: createLocalId("cutout-loose"),
    name,
    nameTyped: true,
    kind: "mesh",
    color: host.color,
    x: cleanNearZero(centerX, 0.0005),
    z: cleanNearZero(centerZ, 0.0005),
    elevation: cleanNearZero(bounds.minY, 0.0005),
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    importedMesh: {
      positions,
      baseWidth: rawWidth,
      baseDepth: rawDepth,
      baseHeight: rawHeight,
      triangleCount: Math.floor(positions.length / 9),
      sourceFormat: "json",
    },
    locked: false,
  }, true));
}

/** Grow a piece Manifold outward along averaged vertex normals (fast fallback for dense pieces > 1500 tris). */
function growByVertexNormals(runtime: ManifoldToplevel, mesh: MeshData, distance: number): ManifoldSolid | null {
  const { vertices, faces } = mesh;
  const nx = new Float64Array(vertices.length);
  const ny = new Float64Array(vertices.length);
  const nz = new Float64Array(vertices.length);
  for (let i = 0; i < faces.length; i += 1) {
    const [a, b, c] = faces[i];
    const pa = vertices[a], pb = vertices[b], pc = vertices[c];
    const fx = (pb[1] - pa[1]) * (pc[2] - pa[2]) - (pb[2] - pa[2]) * (pc[1] - pa[1]);
    const fy = (pb[2] - pa[2]) * (pc[0] - pa[0]) - (pb[0] - pa[0]) * (pc[2] - pa[2]);
    const fz = (pb[0] - pa[0]) * (pc[1] - pa[1]) - (pb[1] - pa[1]) * (pc[0] - pa[0]);
    nx[a] += fx; ny[a] += fy; nz[a] += fz;
    nx[b] += fx; ny[b] += fy; nz[b] += fz;
    nx[c] += fx; ny[c] += fy; nz[c] += fz;
  }
  const shifted: Vec3[] = vertices.map((v, i) => {
    const len = Math.hypot(nx[i], ny[i], nz[i]);
    if (len < 1e-12) return v;
    return [v[0] + (nx[i] / len) * distance, v[1] + (ny[i] / len) * distance, v[2] + (nz[i] / len) * distance];
  });
  return manifoldFromMeshData(runtime, { name: mesh.name, vertices: shifted, faces });
}

export interface BuiltLoosePieceHoles {
  holes: WorkplaneShape[];
  looseCount: number;
  builtLooseIndices: number[];
  expectedVolume: number;
  expectedPartCount: number;
  expectedLooseCount: number;
}

/**
 * Builds fallback hole shapes for all loose pieces found in `group` after cutting `cutters` from `host`.
 * Each loose piece is grown into its surrounding slot by strictly less than the slot width so it removes the plug
 * cleanly with no skin and never touches what stays.
 */
export async function buildLoosePieceHoleShapes(
  host: WorkplaneShape,
  group: WorkplaneShape,
  cutters: readonly WorkplaneShape[],
  holeNames: { single: string; indexed: (index: number) => string },
): Promise<BuiltLoosePieceHoles> {
  const runtime = await getManifoldRuntime();
  const { resultMesh, analysis } = await analyzeCutGroupCached(host, group, cutters);
  if (analysis.loose.length === 0) {
    return {
      holes: [],
      looseCount: 0,
      builtLooseIndices: [],
      expectedVolume: analysis.totalVolume,
      expectedPartCount: analysis.totalParts,
      expectedLooseCount: 0,
    };
  }

  const keptSolids: ManifoldSolid[] = [];
  let keptSolid: ManifoldSolid | null = null;
  const created: ManifoldSolid[] = [];
  try {
    for (const keptFaceList of analysis.keptFaces) {
      const solid = manifoldFromMeshData(runtime, extractComponentMesh(resultMesh, keptFaceList));
      if (solid && solid.status() === "NoError" && !solid.isEmpty()) keptSolids.push(solid);
      else disposeManifold(solid);
    }
    if (keptSolids.length === 1) {
      keptSolid = keptSolids[0];
    } else if (keptSolids.length > 1) {
      keptSolid = composePreservingCavities(runtime, keptSolids);
      keptSolids.forEach(disposeManifold);
      keptSolids.length = 0;
    }

    const holes: WorkplaneShape[] = [];
    const builtLooseIndices: number[] = [];
    let builtLooseVolume = 0;
    for (let i = 0; i < analysis.loose.length; i += 1) {
      const piece = analysis.loose[i];
      const pieceMesh = extractComponentMesh(resultMesh, piece.faces);
      const pieceSolid = manifoldFromMeshData(runtime, pieceMesh);
      if (!pieceSolid || pieceSolid.status() !== "NoError" || pieceSolid.isEmpty()) {
        disposeManifold(pieceSolid);
        continue;
      }
      created.push(pieceSolid);

      const gap = keptSolid ? pieceSolid.minGap(keptSolid, 10) : 1;
      // Cube half-extent: diagonal reach is sqrt(3) * half <= 0.433 * gap < gap, so it never touches what stays.
      let half = gap > 1e-4 ? Math.min(0.15, Math.max(0.004, gap * 0.25)) : 0.05;
      let grown: ManifoldSolid | null = null;

      for (let attempt = 0; attempt < 3; attempt += 1) {
        let candidate: ManifoldSolid | null = null;
        if (pieceSolid.numTri() <= 1500) {
          const pad = runtime.Manifold.cube([half * 2, half * 2, half * 2], true);
          try {
            candidate = pieceSolid.minkowskiSum(pad);
          } finally {
            disposeManifold(pad);
          }
        } else {
          // Dense loose piece: use its hull if the hull itself stays well inside the slot; otherwise normal-offset.
          const hull = pieceSolid.hull();
          try {
            if (hull.status() === "NoError" && !hull.isEmpty() && (!keptSolid || hull.minGap(keptSolid, gap) > gap * 0.4)) {
              const pad = runtime.Manifold.cube([half * 2, half * 2, half * 2], true);
              try {
                candidate = hull.minkowskiSum(pad);
              } finally {
                disposeManifold(pad);
              }
            } else {
              candidate = growByVertexNormals(runtime, pieceMesh, half);
            }
          } finally {
            disposeManifold(hull);
          }
        }
        if (candidate && candidate.status() === "NoError" && !candidate.isEmpty()) {
          const touchesKept = keptSolid ? candidate.minGap(keptSolid, 1e-4) <= 0 : false;
          if (!touchesKept) {
            grown = candidate;
            created.push(grown);
            break;
          }
        }
        disposeManifold(candidate);
        half *= 0.45;
      }

      const finalSolid = grown ?? pieceSolid;
      const label = analysis.loose.length === 1 ? holeNames.single : holeNames.indexed(i + 1);
      const shape = holeShapeFromManifold(finalSolid, host, label);
      if (shape) {
        holes.push(shape);
        builtLooseIndices.push(i);
        builtLooseVolume += piece.volume;
      }
    }

    return {
      holes,
      looseCount: analysis.loose.length,
      builtLooseIndices,
      expectedVolume: analysis.totalVolume - builtLooseVolume,
      expectedPartCount: analysis.totalParts - builtLooseIndices.length,
      expectedLooseCount: analysis.loose.length - builtLooseIndices.length,
    };
  } catch (error) {
    noteManifoldFault(error);
    throw error;
  } finally {
    created.forEach(disposeManifold);
    if (keptSolid && !keptSolids.includes(keptSolid)) disposeManifold(keptSolid);
    keptSolids.forEach(disposeManifold);
  }
}

/**
 * Maximum boundary deviation (mm) explainable by differing mesh tessellations (e.g. tube vs cylinder facets or
 * re-extruded 2D punch contours). Any real printable detail (a notch, rib, chamfer, or fillet) deviates by far
 * more and is rejected so the removal falls back to a grown loose-piece hole.
 */
export const MAX_FACET_SKIN_THICKNESS = 0.06;

function meshSurfaceArea(mesh: MeshData): number {
  let area = 0;
  const { vertices, faces } = mesh;
  for (let i = 0; i < faces.length; i += 1) {
    const f = faces[i];
    const a = vertices[f[0]], b = vertices[f[1]], c = vertices[f[2]];
    const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
    const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    const nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    area += Math.hypot(nx, ny, nz) * 0.5;
  }
  return area;
}

function meshSignedVolume(mesh: MeshData): number {
  let volume = 0;
  const { vertices, faces } = mesh;
  for (let i = 0; i < faces.length; i += 1) {
    const f = faces[i];
    const a = vertices[f[0]], b = vertices[f[1]], c = vertices[f[2]];
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return volume;
}

function quantizedPointKey(x: number, y: number, z: number): string {
  return `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`;
}

function quantizedTriangleKey(a: Vec3, b: Vec3, c: Vec3): string {
  const ka = quantizedPointKey(a[0], a[1], a[2]);
  const kb = quantizedPointKey(b[0], b[1], b[2]);
  const kc = quantizedPointKey(c[0], c[1], c[2]);
  // Sort the three vertex keys so identical triangles with rotated vertex order match too.
  if (ka <= kb && ka <= kc) return kb <= kc ? `${ka}|${kb}|${kc}` : `${ka}|${kc}|${kb}`;
  if (kb <= ka && kb <= kc) return ka <= kc ? `${kb}|${ka}|${kc}` : `${kb}|${kc}|${ka}`;
  return ka <= kb ? `${kc}|${ka}|${kb}` : `${kc}|${kb}|${ka}`;
}

function buildSurfaceIndex(mesh: MeshData): { vertexKeys: Set<string>; triangleKeys: Set<string> } {
  const vertexKeys = new Set<string>();
  const triangleKeys = new Set<string>();
  const { vertices, faces } = mesh;
  for (let i = 0; i < faces.length; i += 1) {
    const f = faces[i];
    const a = vertices[f[0]], b = vertices[f[1]], c = vertices[f[2]];
    const ka = quantizedPointKey(a[0], a[1], a[2]);
    const kb = quantizedPointKey(b[0], b[1], b[2]);
    const kc = quantizedPointKey(c[0], c[1], c[2]);
    vertexKeys.add(ka);
    vertexKeys.add(kb);
    vertexKeys.add(kc);
    triangleKeys.add(quantizedTriangleKey(a, b, c));
  }
  return { vertexKeys, triangleKeys };
}

/**
 * Whether every vertex and every triangle centroid of `source` lies within `maxDistance` of `target`.
 * Triangles identical to a triangle of `target` (within 0.001 mm at all 3 corners) are skipped without
 * building a BVH, and remaining vertices are deduplicated before querying `targetBvh` lazily.
 */
function meshWithinSurfaceDistance(
  source: MeshData,
  target: MeshData,
  targetIndex: { vertexKeys: Set<string>; triangleKeys: Set<string> },
  maxDistance: number,
): boolean {
  let bvh: MeshBVH | null = null;
  const ensureBvh = () => (bvh ??= buildMeshBvh(target));
  const query = new THREE.Vector3();
  const hit = { point: new THREE.Vector3(), distance: Infinity, faceIndex: -1 };
  const checkedVertices = new Set<string>();
  const { vertices, faces } = source;

  for (let i = 0; i < faces.length; i += 1) {
    const f = faces[i];
    const a = vertices[f[0]], b = vertices[f[1]], c = vertices[f[2]];
    if (targetIndex.triangleKeys.has(quantizedTriangleKey(a, b, c))) continue;

    for (let k = 0; k < 3; k += 1) {
      const v = k === 0 ? a : k === 1 ? b : c;
      const vk = quantizedPointKey(v[0], v[1], v[2]);
      if (targetIndex.vertexKeys.has(vk) || checkedVertices.has(vk)) continue;
      checkedVertices.add(vk);
      query.set(v[0], v[1], v[2]);
      if (!ensureBvh().closestPointToPoint(query, hit, 0, maxDistance)) return false;
    }

    query.set((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3);
    if (!ensureBvh().closestPointToPoint(query, hit, 0, maxDistance)) return false;
  }
  return true;
}

export interface VerifyCutLooseCandidateInput {
  host: WorkplaneShape;
  baseGroup: WorkplaneShape;
  baseHoles: readonly WorkplaneShape[];
  candidateGroup: WorkplaneShape;
  /** When set (partial exact fill), only loose pieces from these cutter indices are expected removed. */
  removedCutterIndices?: readonly number[];
  /** When set (partial fallback), only loose pieces at these indices into `analysis.loose` are expected removed. */
  removedLooseIndices?: readonly number[];
}

/**
 * Verifies that `candidateGroup` matches the ordinary cut (`baseGroup`) less ONLY the expected loose pieces:
 * checks volume agreement and two-sided surface Hausdorff distance between `expected` ("normal cut less loose")
 * and `candidate`, allowing only a thin facet skin (<= 0.06 mm) explainable by differing tessellations. Any
 * missing notch, chamfer, fillet, or leftover solid piece/skin is rejected.
 */
export async function verifyCutLooseCandidate(input: VerifyCutLooseCandidateInput): Promise<boolean> {
  const { host, baseGroup, baseHoles, candidateGroup, removedCutterIndices, removedLooseIndices } = input;
  const { resultMesh: baseMesh, analysis } = await analyzeCutGroupCached(host, baseGroup, baseHoles);
  if (analysis.loose.length === 0) return false;

  const removedCutterSet = removedCutterIndices ? new Set(removedCutterIndices) : null;
  const removedLooseSet = removedLooseIndices ? new Set(removedLooseIndices) : null;
  const allExpectedFaces: number[] = [];
  for (const faceList of analysis.keptFaces) {
    for (let i = 0; i < faceList.length; i += 1) allExpectedFaces.push(faceList[i]);
  }
  for (let i = 0; i < analysis.loose.length; i += 1) {
    const piece = analysis.loose[i];
    const shouldBeRemoved = removedLooseSet
      ? removedLooseSet.has(i)
      : removedCutterSet
      ? removedCutterSet.has(piece.cutterIndex)
      : true;
    if (!shouldBeRemoved) {
      for (let f = 0; f < piece.faces.length; f += 1) allExpectedFaces.push(piece.faces[f]);
    }
  }
  if (allExpectedFaces.length === 0) return false;

  const expectedMesh = extractComponentMesh(baseMesh, allExpectedFaces, baseMesh.name);
  const candidateMesh = meshForShape(candidateGroup);
  if (expectedMesh.faces.length === 0 || candidateMesh.faces.length === 0) return false;

  const expectedVol = meshSignedVolume(expectedMesh);
  const candidateVol = meshSignedVolume(candidateMesh);
  if (expectedVol <= MIN_PART_VOLUME || candidateVol <= MIN_PART_VOLUME) return false;

  // Volume check: a facet skin of <= 0.06 mm on curved walls has tiny volume compared to a real feature shift.
  const expectedArea = meshSurfaceArea(expectedMesh);
  if (Math.abs(candidateVol - expectedVol) > Math.max(0.5, expectedArea * 0.01)) return false;

  // Fast AABB check before building BVHs.
  const expBounds = meshBounds(expectedMesh);
  const candBounds = meshBounds(candidateMesh);
  if (!expBounds || !candBounds) return false;
  for (let axis = 0; axis < 3; axis += 1) {
    if (
      Math.abs(expBounds.min[axis] - candBounds.min[axis]) > MAX_FACET_SKIN_THICKNESS
      || Math.abs(expBounds.max[axis] - candBounds.max[axis]) > MAX_FACET_SKIN_THICKNESS
    ) {
      return false;
    }
  }

  // Two-sided surface distance check (both expected -> candidate and candidate -> expected).
  const candIndex = buildSurfaceIndex(candidateMesh);
  if (!meshWithinSurfaceDistance(expectedMesh, candidateMesh, candIndex, MAX_FACET_SKIN_THICKNESS)) return false;
  const expIndex = buildSurfaceIndex(expectedMesh);
  if (!meshWithinSurfaceDistance(candidateMesh, expectedMesh, expIndex, MAX_FACET_SKIN_THICKNESS)) return false;

  return true;
}

/** Rebuilds a straight-through punch plan with the inner rings filled for every loose piece found in `group`. */
export async function punchPlanWithFilledLooseForGroup(
  punch: WorkplaneShape,
  target: WorkplaneShape,
  group: WorkplaneShape,
  hole: WorkplaneShape,
  axis: SectionPlaneAxis,
  clearance: number,
): Promise<PunchPlan | null> {
  const runtime = await getManifoldRuntime();
  const { resultMesh, analysis } = await analyzeCutGroupCached(target, group, [hole]);
  if (analysis.loose.length === 0) return null;
  const targetMesh = meshForShape(target);
  const punchMesh = meshForShape(punch);
  const looseMeshes = analysis.loose.map((item) => extractComponentMesh(resultMesh, item.faces));
  const keptMeshes = analysis.keptFaces.map((faces) => extractComponentMesh(resultMesh, faces));
  return punchPlanWithFilledLoose(runtime, punchMesh, targetMesh, axis, clearance, looseMeshes, keptMeshes);
}

export { freeManifold };
