import { JoinType, type BoundingBox, type OcctKernel, type ShapeHandle, type Vec3 } from "occt-wasm";
import { isPlanarFace } from "@/lib/cadOutwardEdge";
import { offsetSurfaceFolded } from "@/lib/cadOffsetFold";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { TOO_THICK_MESSAGE, shellOpenSides } from "@/lib/shellLimits";
import type { ShellEdges, ShellOpenings, ShellSide } from "@/types/layerling";

// Hollowing support for bodies with outside bevels (plain chamfers, asymmetric/angled chamfers,
// and chamfillets) that vanish at the requested wall thickness (#3183).
//
// OCCT's BRepOffset_MakeOffset cannot collapse a face to empty when an inward offset swallows it.
// - A plain outside bevel vanishes when its strip width L <= w * (tan(alpha/2) + tan(beta/2))
//   (adjusted for open neighboring faces, where a bevel widens by w * cot(theta) instead of
//   shrinking). Defeaturing those vanishing bevel faces yields the exact sharp body whose inward
//   cavity matches the true inward offset of the original body.
// - A chamfillet bevel meets a tangent convex blend B at one rail (beta = 0, zero shrink) and a
//   non-tangent face A at the other rail (shrink w * tan(alpha/2)). When w < R_B the blend
//   survives, so defeaturing both would thin the wall at the blend, and OCCT cannot defeature the
//   strip alone. Instead, pushing face A outward by d extends the bevel strip so it survives in the
//   offset of the extended body; clipping that cavity with the inward half-space at distance w from
//   A yields the exact inward offset of both B and A, with zero approximation. When w >= R_B, both
//   strip and blend vanish and defeaturing them together yields the exact cavity.

const MAX_CONCAVE_DOT = -1e-3;
const TANGENT_ANGLE_RAD = 0.045;
const MAX_CONVEX_TURN_SUM_RAD = Math.PI - 0.05;
const MAX_BLEND_SHARP_ANGLE_RAD = Math.PI - 0.15;
const CERTAIN_SHORTAGE_MM = 1e-4;
const BORDERLINE_SHORTAGE_MM = -1e-3;
const BEVEL_SHELL_BUDGET_MS = 8_000;

export type VanishingBevelInfo = {
  faceIndex: number;
  kind: "plain" | "blend";
  width: number;
  shortage: number;
  certain: boolean;
  sharpNeighborIndex?: number;
  sharpAngle?: number;
  blendNeighborIndex?: number;
  blendRadius?: number;
  maxExtendDistance?: number;
};

type EdgeRelation = "convex" | "tangent" | "concave";

type NeighborEdgeGroup = {
  neighborIndex: number;
  edgeIndices: number[];
  repEdgeIndex: number;
  midpoint: Vec3;
  nF: Vec3;
  nN: Vec3;
  inF: Vec3;
  angle: number;
  relation: EdgeRelation;
  blendConvex: boolean;
  blendRadius: number;
  axialCoord?: number;
};

function mustSurface(error: unknown) {
  if (isKernelMemoryFault(error)) return true;
  return error instanceof Error && /is not a function/.test(error.message);
}

function releaseAll(cad: OcctKernel, handles: ShapeHandle[]) {
  for (const handle of handles) {
    try {
      cad.release(handle);
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
    }
  }
}

function shapeIsValid(cad: OcctKernel, shape: ShapeHandle) {
  try {
    return Boolean(cad.isValid(shape));
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    return false;
  }
}

function dot(a: Vec3, b: Vec3) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function add(a: Vec3, b: Vec3, scale = 1): Vec3 {
  return { x: a.x + b.x * scale, y: a.y + b.y * scale, z: a.z + b.z * scale };
}

function neg(a: Vec3): Vec3 {
  return { x: -a.x, y: -a.y, z: -a.z };
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function length3(a: Vec3) {
  return Math.hypot(a.x, a.y, a.z);
}

function distance3(a: Vec3, b: Vec3) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function unit(a: Vec3): Vec3 {
  const len = Math.hypot(a.x, a.y, a.z);
  return len > 1e-12 ? { x: a.x / len, y: a.y / len, z: a.z / len } : { x: 0, y: 0, z: 0 };
}

function clamp(v: number, lo: number, hi: number) {
  return v < lo ? lo : v > hi ? hi : v;
}

function boxDiag(box: BoundingBox) {
  return Math.hypot(box.xmax - box.xmin, box.ymax - box.ymin, box.zmax - box.zmin);
}

function faceNormalAt(cad: OcctKernel, face: ShapeHandle, point: Vec3): Vec3 {
  const uv = cad.uvFromPoint(face, point);
  return unit(cad.surfaceNormal(face, uv.u, uv.v));
}

function edgeMidpointAndTangent(cad: OcctKernel, edge: ShapeHandle): { midpoint: Vec3; tangent: Vec3; length: number } | null {
  try {
    const { first, last } = cad.curveParameters(edge);
    if (!Number.isFinite(first) || !Number.isFinite(last) || Math.abs(last - first) < 1e-12) return null;
    const mid = (first + last) * 0.5;
    const midpoint = cad.curvePointAtParam(edge, mid);
    const tangent = unit(cad.curveTangent(edge, mid));
    if (length3(tangent) < 0.5) return null;
    const length = cad.curveLength(edge);
    if (!(length > 1e-6)) return null;
    return { midpoint, tangent, length };
  } catch (error) {
    if (mustSurface(error)) throw error;
    if (error instanceof Error && error.message === TOO_THICK_MESSAGE) throw error;
    return null;
  }
}

/**
 * Unit tangent vector on `face` at `midpoint` perpendicular to `edgeTangent` pointing into the interior of `face`.
 */
function inwardDirectionOnFace(
  cad: OcctKernel,
  face: ShapeHandle,
  midpoint: Vec3,
  nF: Vec3,
  edgeTangent: Vec3,
  faceSpan: number,
  edgeLength: number,
): Vec3 | null {
  const cand1 = unit(cross(nF, edgeTangent));
  if (length3(cand1) < 0.5) return null;
  const cand2 = neg(cand1);
  const steps = [
    clamp(Math.min(faceSpan * 0.01, edgeLength * 0.05), 1e-4, 0.02),
    1e-4,
    1e-5,
  ];
  for (const eps of steps) {
    try {
      const p1 = add(midpoint, cand1, eps);
      const uv1 = cad.uvFromPoint(face, p1);
      const c1 = cad.classifyPointOnFace(face, uv1.u, uv1.v);
      const p2 = add(midpoint, cand2, eps);
      const uv2 = cad.uvFromPoint(face, p2);
      const c2 = cad.classifyPointOnFace(face, uv2.u, uv2.v);
      if (c1 === "in" && c2 !== "in") return cand1;
      if (c2 === "in" && c1 !== "in") return cand2;
    } catch (error) {
      if (mustSurface(error)) throw error;
    }
  }
  // Fallback: point toward face center of mass.
  try {
    const center = cad.getSurfaceCenterOfMass(face);
    const toCenter = sub(center, midpoint);
    const d1 = dot(toCenter, cand1);
    if (Math.abs(d1) > 1e-7) return d1 > 0 ? cand1 : cand2;
  } catch (error) {
    if (mustSurface(error)) throw error;
  }
  return null;
}

/**
 * Checks whether a tangent neighbor `blendFace` bends convexly inward away from `bevelFace` along `inN`,
 * and measures its cross-section radius of curvature in the direction perpendicular to the shared rail.
 */
function inspectTangentBlend(
  cad: OcctKernel,
  blendFace: ShapeHandle,
  blendType: string,
  midpoint: Vec3,
  nF: Vec3,
  inN: Vec3,
): { convex: boolean; radius: number } {
  const span = boxDiag(cad.getBoundingBox(blendFace, { precise: false }));
  const step = clamp(span * 0.02, 1e-3, 0.05);
  try {
    const probe = add(midpoint, inN, step);
    const onBlend = cad.projectPointOnFace(blendFace, probe);
    const chord = sub(onBlend, midpoint);
    const chordLen = length3(chord);
    if (!(chordLen > 1e-6)) return { convex: false, radius: Infinity };
    // A convex blend curves inward (negative side of F's tangent plane).
    if (dot(chord, nF) >= -1e-7) return { convex: false, radius: Infinity };
    const nAtProbe = faceNormalAt(cad, blendFace, onBlend);
    const dTheta = Math.acos(clamp(dot(nF, nAtProbe), -1, 1));
    // Also verify the normal rotates toward inN (not away from it).
    if (dot(nAtProbe, inN) <= 1e-5 || !(dTheta > 1e-6)) return { convex: false, radius: Infinity };

    // Analytic radius where exact, otherwise arc/angle along the cross-section.
    if (blendType === "cylinder") {
      const data = cad.surfaceData(blendFace);
      if (data.kind === "cylinder" && data.radius > 0) return { convex: true, radius: data.radius };
    } else if (blendType === "torus") {
      const data = cad.surfaceData(blendFace);
      if (data.kind === "torus" && data.minorRadius > 0) return { convex: true, radius: data.minorRadius };
    }
    const radius = chordLen / dTheta;
    return { convex: true, radius: Number.isFinite(radius) && radius > 0 ? radius : Infinity };
  } catch (error) {
    if (mustSurface(error)) throw error;
    return { convex: false, radius: Infinity };
  }
}

/** Endpoints of an edge (two points at first/last curve parameter), for disjoint-rail checks. */
function edgeEndpoints(cad: OcctKernel, edge: ShapeHandle): [Vec3, Vec3] | null {
  try {
    const { first, last } = cad.curveParameters(edge);
    return [cad.curvePointAtParam(edge, first), cad.curvePointAtParam(edge, last)];
  } catch (error) {
    if (mustSurface(error)) throw error;
    if (error instanceof Error && error.message === TOO_THICK_MESSAGE) throw error;
    return null;
  }
}

function groupsShareVertex(
  cad: OcctKernel,
  edges: readonly ShapeHandle[],
  a: readonly number[],
  b: readonly number[],
): boolean {
  const ptsA: Vec3[] = [];
  for (const ei of a) {
    const ends = edgeEndpoints(cad, edges[ei]);
    if (ends) ptsA.push(ends[0], ends[1]);
  }
  for (const ei of b) {
    const ends = edgeEndpoints(cad, edges[ei]);
    if (!ends) continue;
    for (const p of ptsA) {
      if (distance3(p, ends[0]) < 1e-4 || distance3(p, ends[1]) < 1e-4) return true;
    }
  }
  return false;
}

/**
 * Finds outside bevel faces (plain chamfers, angled/asymmetric chamfers, and chamfillet strips) whose
 * strip width vanishes at `wall`. Coordinate-free: works on axis-aligned, rotated, or tilted solids.
 * Never picks wide body faces (box sides, wedges, roofs, pyramids, hexagonal prisms) or hole bevels
 * (countersinks) or concave inside-corner bevels.
 */
export function findVanishingOutsideBevels(
  cad: OcctKernel,
  solid: ShapeHandle,
  faces: readonly ShapeHandle[],
  openFaceIndices: ReadonlySet<number>,
  wall: number,
): VanishingBevelInfo[] {
  if (faces.length < 3) return [];
  const surfaceTypes = faces.map((face) => cad.surfaceType(face));
  if (!surfaceTypes.some((t) => t === "plane" || t === "cone" || t === "bspline")) return [];
  const edges = cad.getSubShapes(solid, "edge");
  const owned: ShapeHandle[] = [...edges];
  try {
    const anc = cad.ancestorsIndexed(solid, "edge", "face");

    // Per-face list of boundary edges to other faces, skipping seam and degenerate edges.
    const faceEdges: Array<Array<{ edgeIndex: number; neighborIndex: number }>> = Array.from(
      { length: faces.length },
      () => [],
    );
    const edgeDiagCache = new Float64Array(edges.length).fill(-1);
    const edgeDiag = (ei: number) => {
      if (edgeDiagCache[ei] < 0) {
        edgeDiagCache[ei] = boxDiag(cad.getBoundingBox(edges[ei], { precise: false }));
      }
      return edgeDiagCache[ei];
    };

    for (let ei = 0; ei + 1 < anc.offsets.length; ei += 1) {
      const start = anc.offsets[ei];
      const end = anc.offsets[ei + 1];
      if (end - start !== 2) continue;
      const fa = anc.values[start];
      const fb = anc.values[start + 1];
      if (fa === fb) continue;
      if (edgeDiag(ei) <= 1e-6) continue;
      faceEdges[fa].push({ edgeIndex: ei, neighborIndex: fb });
      faceEdges[fb].push({ edgeIndex: ei, neighborIndex: fa });
    }

    // Lazy cache of outer-wire edge indices for planar faces that contain holes (more than 1 wire).
    const outerWireEdgesCache = new Map<number, Set<number> | null>();
    const edgeIsOnHoleWire = (faceIndex: number, edgeIndex: number): boolean => {
      if (!outerWireEdgesCache.has(faceIndex)) {
        const face = faces[faceIndex];
        if (!isPlanarFace(cad, face) || cad.subShapeCount(face, "wire") <= 1) {
          outerWireEdgesCache.set(faceIndex, null);
        } else {
          try {
            const outer = cad.outerWire(face);
            owned.push(outer);
            const indices = cad.subShapesIndexed(solid, outer, "edge");
            outerWireEdgesCache.set(faceIndex, new Set(indices));
          } catch (error) {
            if (mustSurface(error)) throw error;
            outerWireEdgesCache.set(faceIndex, null);
          }
        }
      }
      const outerSet = outerWireEdgesCache.get(faceIndex);
      return outerSet !== null && outerSet !== undefined && !outerSet.has(edgeIndex);
    };

    const shrinkageFor = (group: NeighborEdgeGroup): number => {
      if (group.relation === "tangent") return 0;
      if (openFaceIndices.has(group.neighborIndex)) {
        const t = Math.tan(group.angle);
        return Math.abs(t) > 1e-6 ? -wall / t : 0;
      }
      return wall * Math.tan(group.angle / 2);
    };

    // Per-edge midpoint/tangent cache and per-plane constant-normal cache avoid duplicate OCCT
    // curve/surface queries across shared edges on 100–400 face chamfered solids.
    const edgeMidCache = new Map<number, { midpoint: Vec3; tangent: Vec3; length: number } | null>();
    const cachedEdgeMid = (ei: number) => {
      if (!edgeMidCache.has(ei)) edgeMidCache.set(ei, edgeMidpointAndTangent(cad, edges[ei]));
      return edgeMidCache.get(ei) ?? null;
    };
    const planarNormalCache = new Map<number, Vec3>();
    const cachedFaceNormalAt = (faceIdx: number, point: Vec3): Vec3 => {
      if (surfaceTypes[faceIdx] === "plane") {
        const known = planarNormalCache.get(faceIdx);
        if (known) return known;
        const n = faceNormalAt(cad, faces[faceIdx], point);
        if (length3(n) >= 0.5) planarNormalCache.set(faceIdx, n);
        return n;
      }
      return faceNormalAt(cad, faces[faceIdx], point);
    };

    const results: VanishingBevelInfo[] = [];

    for (let fi = 0; fi < faces.length; fi += 1) {
      if (openFaceIndices.has(fi)) continue;
      const fType = surfaceTypes[fi];
      if (fType !== "plane" && fType !== "cone" && fType !== "bspline") continue;
      const bound = faceEdges[fi];
      if (bound.length < 2) continue;

      const face = faces[fi];
      const fSpan = boxDiag(cad.getBoundingBox(face, { precise: false }));
      if (!(fSpan > 1e-5)) continue;

      // Group boundary edges by adjacent face index.
      const byNeighbor = new Map<number, number[]>();
      for (const { edgeIndex, neighborIndex } of bound) {
        const list = byNeighbor.get(neighborIndex);
        if (list) list.push(edgeIndex);
        else byNeighbor.set(neighborIndex, [edgeIndex]);
      }
      if (byNeighbor.size < 2) continue;

      // Build classified neighbor groups.
      const groups: NeighborEdgeGroup[] = [];
      for (const [ni, edgeIndices] of byNeighbor) {
        let bestEi = edgeIndices[0];
        let bestInfo = cachedEdgeMid(bestEi);
        for (let k = 1; k < edgeIndices.length; k += 1) {
          const info = cachedEdgeMid(edgeIndices[k]);
          if (info && (!bestInfo || info.length > bestInfo.length)) {
            bestEi = edgeIndices[k];
            bestInfo = info;
          }
        }
        if (!bestInfo) continue;

        let nF: Vec3;
        let nN: Vec3;
        try {
          nF = cachedFaceNormalAt(fi, bestInfo.midpoint);
          nN = cachedFaceNormalAt(ni, bestInfo.midpoint);
        } catch (error) {
          if (mustSurface(error)) throw error;
          continue;
        }
        if (length3(nF) < 0.5 || length3(nN) < 0.5) continue;

        const inF = inwardDirectionOnFace(cad, face, bestInfo.midpoint, nF, bestInfo.tangent, fSpan, bestInfo.length);
        if (!inF) continue;

        const cosA = clamp(dot(nF, nN), -1, 1);
        const angle = Math.acos(cosA);
        let relation: EdgeRelation;
        let blendConvex = false;
        let blendRadius = Infinity;
        if (angle < TANGENT_ANGLE_RAD) {
          relation = "tangent";
          const blend = inspectTangentBlend(cad, faces[ni], surfaceTypes[ni], bestInfo.midpoint, nF, neg(inF));
          blendConvex = blend.convex;
          blendRadius = blend.radius;
        } else {
          const conv = dot(inF, nN);
          relation = conv < MAX_CONCAVE_DOT ? "convex" : "concave";
        }
        groups.push({
          neighborIndex: ni,
          edgeIndices,
          repEdgeIndex: bestEi,
          midpoint: bestInfo.midpoint,
          nF,
          nN,
          inF,
          angle,
          relation,
          blendConvex,
          blendRadius,
        });
      }

      if (groups.length < 2) continue;

      let railA: NeighborEdgeGroup | null = null;
      let railB: NeighborEdgeGroup | null = null;
      let width = 0;
      let maxExtendDistance: number | undefined;

      if (fType === "cone") {
        let coneData: ReturnType<OcctKernel["surfaceData"]>;
        try {
          coneData = cad.surfaceData(face);
        } catch (error) {
          if (mustSurface(error)) throw error;
          continue;
        }
        if (coneData.kind !== "cone") continue;
        const axis = unit(coneData.axis);
        const loc = coneData.location;

        // Distinguish countersunk hole cones from outside bevel cones around concave vertical fillets
        // (e.g. an L or T prism with filleted inner corners and a bottom chamfer/chamfillet). A countersunk
        // hole cone has its normal pointing toward the cone axis AND either wraps a full 2*pi revolution or
        // lies on an inner hole wire of a planar face (excluded by `edgeIsOnHoleWire` below).
        const midSample = groups[0].midpoint;
        const rel = sub(midSample, loc);
        const radial = sub(rel, add({ x: 0, y: 0, z: 0 }, axis, dot(rel, axis)));
        const pointsTowardAxis = dot(radial, groups[0].nF) <= 1e-6;

        // Rails on a cone are non-meridian edges (circular arcs / circles, not straight generator lines).
        const railCandidates = groups.filter((g) => {
          const cType = cad.curveType(edges[g.repEdgeIndex]);
          if (cType === "line") return false;
          g.axialCoord = dot(sub(g.midpoint, loc), axis);
          return true;
        });
        if (railCandidates.length !== 2) continue;
        const [g1, g2] = railCandidates;
        if (Math.abs((g1.axialCoord ?? 0) - (g2.axialCoord ?? 0)) < 1e-5) continue;
        if (g1.relation === "concave" || g2.relation === "concave") continue;

        const uv = cad.uvBounds(face);
        if (pointsTowardAxis) {
          if (Math.abs(uv.uMax - uv.uMin) >= 2 * Math.PI - 1e-2) continue;
          const hasPlanarOrBlendNeighbor =
            surfaceTypes[g1.neighborIndex] === "plane"
            || surfaceTypes[g2.neighborIndex] === "plane"
            || g1.relation === "tangent"
            || g2.relation === "tangent";
          if (!hasPlanarOrBlendNeighbor) continue;
        }
        const uMid = (uv.uMin + uv.uMax) * 0.5;
        const p0 = cad.pointOnSurface(face, uMid, uv.vMin);
        const p1 = cad.pointOnSurface(face, uMid, uv.vMax);
        width = distance3(p0, p1);
        if (!(width > 1e-5)) continue;
        railA = g1;
        railB = g2;

        // Compute distance to cone apex along the sharp rail (if narrowing toward it).
        const radiusAt = (p: Vec3) => {
          const d = sub(p, loc);
          const axial = dot(d, axis);
          return length3(sub(d, add({ x: 0, y: 0, z: 0 }, axis, axial)));
        };
        const r1 = radiusAt(g1.midpoint);
        const r2 = radiusAt(g2.midpoint);
        const axialHeight = Math.abs((g1.axialCoord ?? 0) - (g2.axialCoord ?? 0));
        const sharp = g1.relation === "convex" && g2.relation === "tangent" ? g1 : g2.relation === "convex" && g1.relation === "tangent" ? g2 : null;
        if (sharp) {
          const rSharp = sharp === g1 ? r1 : r2;
          const rOther = sharp === g1 ? r2 : r1;
          if (rOther > rSharp + 1e-6 && axialHeight > 1e-6) {
            maxExtendDistance = (rSharp * axialHeight) / (rOther - rSharp);
          }
        }
      } else if (fType === "plane") {
        // A planar bevel has a single outer wire (no holes in the bevel face itself).
        if (cad.subShapeCount(face, "wire") !== 1) continue;
        // Find a unique opposite parallel pair of rails.
        let bestPair: [NeighborEdgeGroup, NeighborEdgeGroup, number] | null = null;
        for (let i = 0; i < groups.length; i += 1) {
          const g1 = groups[i];
          if (g1.relation === "concave") continue;
          for (let j = i + 1; j < groups.length; j += 1) {
            const g2 = groups[j];
            if (g2.relation === "concave") continue;
            // Must have opposite inward directions across the strip.
            if (dot(g1.inF, g2.inF) > -0.99) continue;
            // At least one rail must be strictly convex (not tangent).
            if (g1.relation === "tangent" && g2.relation === "tangent") continue;
            if (g1.relation === "tangent" && !g1.blendConvex) continue;
            if (g2.relation === "tangent" && !g2.blendConvex) continue;
            // Total exterior turn angle must be strictly < 180 deg (rules out box sides, wedges, roofs, frustums, end caps).
            if (g1.relation === "convex" && g2.relation === "convex") {
              if (g1.angle + g2.angle >= MAX_CONVEX_TURN_SUM_RAD) continue;
            } else {
              const sharpAngle = g1.relation === "convex" ? g1.angle : g2.angle;
              if (sharpAngle >= MAX_BLEND_SHARP_ANGLE_RAD) continue;
            }
            // Opposite rails do not share a vertex.
            if (groupsShareVertex(cad, edges, g1.edgeIndices, g2.edgeIndices)) continue;
            const stripW = Math.abs(dot(sub(g2.midpoint, g1.midpoint), g1.inF));
            if (!(stripW > 1e-5)) continue;
            if (!bestPair || stripW < bestPair[2]) {
              bestPair = [g1, g2, stripW];
            }
          }
        }
        if (!bestPair) continue;
        [railA, railB, width] = bestPair;
      } else {
        // Ruled B-spline bevel (e.g. chamfer or chamfillet along an elliptical or spline outline).
        let bestPair: [NeighborEdgeGroup, NeighborEdgeGroup, number] | null = null;
        for (let i = 0; i < groups.length; i += 1) {
          const g1 = groups[i];
          if (g1.relation === "concave") continue;
          for (let j = i + 1; j < groups.length; j += 1) {
            const g2 = groups[j];
            if (g2.relation === "concave") continue;
            if (g1.relation === "tangent" && g2.relation === "tangent") continue;
            if (g1.relation === "tangent" && !g1.blendConvex) continue;
            if (g2.relation === "tangent" && !g2.blendConvex) continue;
            if (g1.relation === "convex" && g2.relation === "convex") {
              if (g1.angle + g2.angle >= MAX_CONVEX_TURN_SUM_RAD) continue;
            } else {
              const sharpAngle = g1.relation === "convex" ? g1.angle : g2.angle;
              if (sharpAngle >= MAX_BLEND_SHARP_ANGLE_RAD) continue;
            }
            if (groupsShareVertex(cad, edges, g1.edgeIndices, g2.edgeIndices)) continue;

            // Project g1.midpoint directly across the strip onto g2's edge so closed loops match opposite points.
            let across: Vec3;
            try {
              across = cad.projectPointOnEdge(edges[g2.repEdgeIndex], g1.midpoint).point;
            } catch (error) {
              if (mustSurface(error)) throw error;
              continue;
            }
            const stripW = distance3(g1.midpoint, across);
            if (!(stripW > 1e-5)) continue;
            // Verify straight ruling across the strip (rules out curved fillet blends).
            try {
              const midLine = add(g1.midpoint, sub(across, g1.midpoint), 0.5);
              const onSurf = cad.projectPointOnFace(face, midLine);
              if (distance3(midLine, onSurf) > Math.max(1e-3, stripW * 0.015)) continue;
              const nAcross = faceNormalAt(cad, face, across);
              if (dot(g1.nF, nAcross) < 0.995) continue;
              // Check outside vs countersink: curved rail must bow inward, not outward into a hole.
              const e1 = edges[g1.repEdgeIndex];
              const { first, last } = cad.curveParameters(e1);
              const midP = (first + last) * 0.5;
              const spanP = (last - first) * 0.1;
              const pL = cad.curvePointAtParam(e1, midP - spanP);
              const pR = cad.curvePointAtParam(e1, midP + spanP);
              const chordMid = add(pL, sub(pR, pL), 0.5);
              const bow = sub(chordMid, g1.midpoint);
              if (length3(bow) > 1e-6 && dot(bow, g1.nF) > 1e-6) continue;
            } catch (error) {
              if (mustSurface(error)) throw error;
              continue;
            }
            if (!bestPair || stripW < bestPair[2]) {
              bestPair = [g1, g2, stripW];
            }
          }
        }
        if (!bestPair) continue;
        [railA, railB, width] = bestPair;
      }

      if (!railA || !railB) continue;

      // Validate rail turn angles for cones (planes and bsplines already checked).
      if (railA.relation === "tangent" && railB.relation === "tangent") continue;
      if (railA.relation === "tangent" && !railA.blendConvex) continue;
      if (railB.relation === "tangent" && !railB.blendConvex) continue;
      if (railA.relation === "convex" && railB.relation === "convex") {
        if (railA.angle + railB.angle >= MAX_CONVEX_TURN_SUM_RAD) continue;
      } else {
        const sharpAngle = railA.relation === "convex" ? railA.angle : railB.angle;
        if (sharpAngle >= MAX_BLEND_SHARP_ANGLE_RAD) continue;
      }

      // Exclude hole bevels (countersinks): neither rail may lie on an inner hole wire of a planar neighbor.
      if (
        edgeIsOnHoleWire(railA.neighborIndex, railA.repEdgeIndex)
        || edgeIsOnHoleWire(railB.neighborIndex, railB.repEdgeIndex)
      ) {
        continue;
      }

      const deltaA = shrinkageFor(railA);
      const deltaB = shrinkageFor(railB);
      const shortage = deltaA + deltaB - width;
      if (shortage < BORDERLINE_SHORTAGE_MM) continue;

      const isBlend = railA.relation === "tangent" || railB.relation === "tangent";
      if (isBlend) {
        const sharp = railA.relation === "convex" ? railA : railB;
        const blend = railA.relation === "tangent" ? railA : railB;
        results.push({
          faceIndex: fi,
          kind: "blend",
          width,
          shortage,
          certain: shortage > CERTAIN_SHORTAGE_MM,
          sharpNeighborIndex: sharp.neighborIndex,
          sharpAngle: sharp.angle,
          blendNeighborIndex: blend.neighborIndex,
          blendRadius: blend.blendRadius,
          maxExtendDistance,
        });
      } else {
        results.push({
          faceIndex: fi,
          kind: "plain",
          width,
          shortage,
          certain: shortage > CERTAIN_SHORTAGE_MM,
        });
      }
    }

    return results;
  } finally {
    releaseAll(cad, owned);
  }
}

/**
 * Whether any open face meets an adjacent face at a non-right, non-tangent angle (for example,
 * a chamfered rim around the open top face). Such an open face cannot simply be extruded straight
 * out of a closed cavity because the bevel around the opening flares outward.
 */
function openFacesHaveSlantedNeighbor(
  cad: OcctKernel,
  solid: ShapeHandle,
  faces: readonly ShapeHandle[],
  openFaceIndices: ReadonlySet<number>,
): boolean {
  if (openFaceIndices.size === 0) return false;
  const edges = cad.getSubShapes(solid, "edge");
  try {
    const anc = cad.ancestorsIndexed(solid, "edge", "face");
    for (let ei = 0; ei + 1 < anc.offsets.length; ei += 1) {
      const start = anc.offsets[ei];
      const end = anc.offsets[ei + 1];
      if (end - start !== 2) continue;
      const fa = anc.values[start];
      const fb = anc.values[start + 1];
      const aOpen = openFaceIndices.has(fa);
      const bOpen = openFaceIndices.has(fb);
      if (aOpen === bOpen) continue;
      const info = edgeMidpointAndTangent(cad, edges[ei]);
      if (!info) continue;
      try {
        const nA = faceNormalAt(cad, faces[fa], info.midpoint);
        const nB = faceNormalAt(cad, faces[fb], info.midpoint);
        const absDot = Math.abs(dot(nA, nB));
        // Right angle (dot ~ 0) or tangent (dot ~ 1) is clean; anything between is slanted.
        if (absDot > 0.02 && absDot < 0.998) return true;
      } catch (error) {
        if (mustSurface(error)) throw error;
      }
    }
    return false;
  } finally {
    releaseAll(cad, edges);
  }
}

function closeShell(cad: OcctKernel, shape: ShapeHandle): ShapeHandle {
  if (cad.getShapeType(shape) !== "shell") return shape;
  try {
    return cad.makeSolid(shape);
  } finally {
    releaseAll(cad, [shape]);
  }
}

function isClosedSolid(cad: OcctKernel, shape: ShapeHandle): boolean {
  try {
    if (!cad.isValid(shape)) return false;
    const solids = cad.getSubShapes(shape, "solid");
    try {
      if (solids.length === 0) return false;
      const shellsInSolids = solids.reduce((sum, s) => sum + cad.subShapeCount(s, "shell"), 0);
      return shellsInSolids === cad.subShapeCount(shape, "shell")
        && cad.subShapeCount(shape, "face") === solids.reduce((sum, s) => sum + cad.subShapeCount(s, "face"), 0);
    } finally {
      releaseAll(cad, solids);
    }
  } catch (error) {
    if (mustSurface(error)) throw error;
    return false;
  }
}

function sameOuterBounds(a: BoundingBox, b: BoundingBox, tol: number) {
  return (
    Math.abs(a.xmin - b.xmin) <= tol
    && Math.abs(a.xmax - b.xmax) <= tol
    && Math.abs(a.ymin - b.ymin) <= tol
    && Math.abs(a.ymax - b.ymax) <= tol
    && Math.abs(a.zmin - b.zmin) <= tol
    && Math.abs(a.zmax - b.zmax) <= tol
  );
}

/**
 * Builds a single compound of sample vertices covering every vertex, edge (quarters and midpoint),
 * and interior of every face of `cavity` whose position passes `keep`. Measuring point-compound to
 * shell distance (`0D × 2D`) catches curved arcs (such as concave inner corners) and interior faces
 * in milliseconds without triggering OCCT's slow `2D × 2D` B-spline surface-to-surface extremum.
 */
function cavitySampleCompound(
  cad: OcctKernel,
  cavity: ShapeHandle,
  keep: (p: Vec3) => boolean,
  owned: ShapeHandle[],
): ShapeHandle | null {
  const sampleVerts: ShapeHandle[] = [];
  const pushPoint = (p: Vec3) => {
    if (!keep(p)) return;
    const v = cad.makeVertex(p.x, p.y, p.z);
    owned.push(v);
    sampleVerts.push(v);
  };

  const verts = cad.getSubShapes(cavity, "vertex");
  owned.push(...verts);
  for (const v of verts) {
    const p = cad.vertexPosition(v);
    if (keep(p)) sampleVerts.push(v);
  }

  const edges = cad.getSubShapes(cavity, "edge");
  owned.push(...edges);
  for (const e of edges) {
    try {
      const { first, last } = cad.curveParameters(e);
      if (!Number.isFinite(first) || !Number.isFinite(last) || Math.abs(last - first) < 1e-9) continue;
      for (const t of [0.25, 0.5, 0.75]) {
        pushPoint(cad.curvePointAtParam(e, first + (last - first) * t));
      }
    } catch (error) {
      if (mustSurface(error)) throw error;
    }
  }

  const cavFaces = cad.getSubShapes(cavity, "face");
  owned.push(...cavFaces);
  for (const f of cavFaces) {
    try {
      const { uMin, uMax, vMin, vMax } = cad.uvBounds(f);
      if (!Number.isFinite(uMin) || !Number.isFinite(uMax) || !Number.isFinite(vMin) || !Number.isFinite(vMax)) continue;
      for (const [su, sv] of [[0.5, 0.5], [0.25, 0.5], [0.75, 0.5], [0.5, 0.25], [0.5, 0.75]] as const) {
        const u = uMin + (uMax - uMin) * su;
        const v = vMin + (vMax - vMin) * sv;
        if (cad.classifyPointOnFace(f, u, v) !== "in") continue;
        pushPoint(cad.pointOnSurface(f, u, v));
      }
    } catch (error) {
      if (mustSurface(error)) throw error;
    }
  }

  if (sampleVerts.length === 0) return null;
  const compound = cad.makeCompound(sampleVerts);
  owned.push(compound);
  return compound;
}

/**
 * Checks whether vertices, edges, and interior face samples of `closedCavity` sit at least `wall`
 * (within small tolerance) away from the outer skin of `solid`. Guards against silently accepting an
 * approximate or over-trimmed cavity (including curved inner arcs at concave corners).
 */
function closedCavityMeetsWall(cad: OcctKernel, solid: ShapeHandle, closedCavity: ShapeHandle, wall: number): boolean {
  const owned: ShapeHandle[] = [];
  try {
    const pts = cavitySampleCompound(cad, closedCavity, () => true, owned);
    if (pts === null) return false;
    const skins = cad.getSubShapes(solid, "shell");
    owned.push(...skins);
    if (skins.length === 0) return false;
    const minAllowed = wall - Math.max(0.02, wall * 0.01);
    for (const skin of skins) {
      if (cad.distanceBetween(skin, pts) < minAllowed) return false;
    }
    return true;
  } catch (error) {
    if (mustSurface(error)) throw error;
    return false;
  } finally {
    releaseAll(cad, owned);
  }
}

/**
 * Returns the subset of `openPlanes` whose corresponding open face meets at least one closed face
 * tangently (e.g. a rounded-corner box opened on a flat side, or a filleted open rim). On those open
 * planes, a valid opening extension touches the outer tangent fillet right at the open plane.
 */
function tangentOpenPlanesFor(
  cad: OcctKernel,
  solid: ShapeHandle,
  faces: readonly ShapeHandle[],
  openFaceIndices: ReadonlySet<number>,
  openPlanes: ReadonlyArray<{ point: Vec3; normal: Vec3 }>,
): Array<{ point: Vec3; normal: Vec3 }> {
  if (openFaceIndices.size === 0 || openPlanes.length === 0) return [];
  const edges = cad.getSubShapes(solid, "edge");
  try {
    const anc = cad.ancestorsIndexed(solid, "edge", "face");
    const tangentFaces = new Set<number>();
    for (let ei = 0; ei + 1 < anc.offsets.length; ei += 1) {
      const start = anc.offsets[ei];
      const end = anc.offsets[ei + 1];
      if (end - start !== 2) continue;
      const fa = anc.values[start];
      const fb = anc.values[start + 1];
      const aOpen = openFaceIndices.has(fa);
      const bOpen = openFaceIndices.has(fb);
      if (aOpen === bOpen) continue;
      const openIdx = aOpen ? fa : fb;
      if (tangentFaces.has(openIdx)) continue;
      const info = edgeMidpointAndTangent(cad, edges[ei]);
      if (!info) continue;
      try {
        const nA = faceNormalAt(cad, faces[fa], info.midpoint);
        const nB = faceNormalAt(cad, faces[fb], info.midpoint);
        if (dot(nA, nB) > 0.95) tangentFaces.add(openIdx);
      } catch (error) {
        if (mustSurface(error)) throw error;
      }
    }
    if (tangentFaces.size === 0) return [];
    const matched: Array<{ point: Vec3; normal: Vec3 }> = [];
    for (const op of openPlanes) {
      for (const fi of tangentFaces) {
        if (!isPlanarFace(cad, faces[fi])) continue;
        const c = cad.getSurfaceCenterOfMass(faces[fi]);
        const n = faceNormalAt(cad, faces[fi], c);
        if (dot(n, op.normal) > 0.999 && Math.abs(dot(sub(c, op.point), op.normal)) < 1e-2) {
          matched.push(op);
          break;
        }
      }
    }
    return matched;
  } finally {
    releaseAll(cad, edges);
  }
}

/**
 * Checks whether vertices, edges, and interior face samples of an open cavity that do NOT lie on an
 * open-face plane sit at least `wall` away from the closed ones of `faces`. When an open face meets a
 * closed face tangently (so a valid rim extension touches the outer blend at the open plane), checks
 * all samples that lie at least `wall` behind those tangent-rimmed open planes.
 */
function openCavityMeetsWall(
  cad: OcctKernel,
  solid: ShapeHandle,
  faces: readonly ShapeHandle[],
  openFaceIndices: ReadonlySet<number>,
  openPlanes: ReadonlyArray<{ point: Vec3; normal: Vec3 }>,
  cavity: ShapeHandle,
  wall: number,
): boolean {
  const owned: ShapeHandle[] = [];
  try {
    const closedFaces = faces.filter((_, idx) => !openFaceIndices.has(idx));
    if (closedFaces.length === 0) return true;
    const closedSkin = cad.makeCompound(closedFaces);
    owned.push(closedSkin);
    const minAllowed = wall - Math.max(0.02, wall * 0.01);

    const pts = cavitySampleCompound(
      cad,
      cavity,
      (p) => openPlanes.every(({ point, normal }) => dot(sub(p, point), normal) < -1e-2),
      owned,
    );
    if (pts === null) return false;
    if (cad.distanceBetween(closedSkin, pts) >= minAllowed) return true;

    const tangentPlanes = tangentOpenPlanesFor(cad, solid, faces, openFaceIndices, openPlanes);
    if (tangentPlanes.length === 0) return false;
    const deepPts = cavitySampleCompound(
      cad,
      cavity,
      (p) => openPlanes.every((op) => {
        const margin = tangentPlanes.includes(op) ? wall - 1e-2 : 1e-2;
        return dot(sub(p, op.point), op.normal) < -margin;
      }),
      owned,
    );
    if (deepPts === null) return false;
    return cad.distanceBetween(closedSkin, deepPts) >= minAllowed;
  } catch (error) {
    if (mustSurface(error)) throw error;
    return false;
  } finally {
    releaseAll(cad, owned);
  }
}

/** Matches open planar faces of `solid` onto `otherSolid` by plane normal and offset. */
function matchOpenFaces(
  cad: OcctKernel,
  otherFaces: readonly ShapeHandle[],
  openPlanes: ReadonlyArray<{ point: Vec3; normal: Vec3 }>,
): ShapeHandle[] {
  const matched: ShapeHandle[] = [];
  for (const face of otherFaces) {
    if (!isPlanarFace(cad, face)) continue;
    const center = cad.getSurfaceCenterOfMass(face);
    const normal = faceNormalAt(cad, face, center);
    const matches = openPlanes.some(
      (op) => dot(normal, op.normal) > 0.999 && Math.abs(dot(sub(center, op.point), op.normal)) < 1e-3,
    );
    if (matches) matched.push(face);
  }
  return matched;
}

export type ShellBevelCallbacks = {
  /** Fast upright-prism / revolution hollowing only (never invokes slow 3D offset retries). */
  shellFast?: (prepared: ShapeHandle, wall: number, openings: ShellOpenings, edges: ShellEdges) => ShapeHandle | null;
  /** Hollows a prepared solid (e.g. after defeaturing plain chamfers) without re-entering bevel removal. */
  shellPrepared: (prepared: ShapeHandle, wall: number, openings: ShellOpenings, edges: ShellEdges, deadline?: number) => ShapeHandle;
  /** Checks whether an open side was erroneously left shut. */
  openingShut: (solid: ShapeHandle, result: ShapeHandle, openSides: readonly ShellSide[]) => boolean;
  /** Checks whether the resulting hollow skin is broken/self-intersecting. */
  skinBroken: (before: ShapeHandle, hollowed: ShapeHandle) => boolean;
};

function hasOffsetSurface(cad: OcctKernel, shape: ShapeHandle): boolean {
  const faces = cad.getSubShapes(shape, "face");
  try {
    return faces.some((face) => cad.surfaceType(face) === "offset");
  } finally {
    releaseAll(cad, faces);
  }
}

/**
 * Returns an interior point of `cavity` (tested via `containsPoint`) that can confirm subtraction
 * from `solid` without adaptive volume integration on B-spline offset surfaces.
 */
function interiorPointOf(cad: OcctKernel, cavity: ShapeHandle): Vec3 | null {
  try {
    const c = cad.getCenterOfMass(cavity);
    if (cad.containsPoint(cavity, c, 1e-4)) return c;
  } catch (error) {
    if (mustSurface(error)) throw error;
  }
  const box = cad.getBoundingBox(cavity, { precise: false });
  const mid = {
    x: (box.xmin + box.xmax) * 0.5,
    y: (box.ymin + box.ymax) * 0.5,
    z: (box.zmin + box.zmax) * 0.5,
  };
  try {
    if (cad.containsPoint(cavity, mid, 1e-4)) return mid;
  } catch (error) {
    if (mustSurface(error)) throw error;
  }
  return null;
}

/**
 * Hollows `solid` when one or more outside bevels vanish at `thickness`, building the exact inward offset
 * cavity without modifying the outside of `solid`. Returns `null` when a true exact cavity cannot be built
 * (never returns an approximate result).
 */
export function shellWithoutVanishingBevels(
  cad: OcctKernel,
  solid: ShapeHandle,
  faces: readonly ShapeHandle[],
  open: readonly ShapeHandle[],
  openings: ShellOpenings,
  thickness: number,
  edges: ShellEdges,
  bevels: readonly VanishingBevelInfo[],
  callbacks: ShellBevelCallbacks,
  getKnownSolidVolume?: () => number,
): ShapeHandle | null {
  if (bevels.length === 0) return null;

  const owned: ShapeHandle[] = [];
  const own = (handle: ShapeHandle) => {
    owned.push(handle);
    return handle;
  };
  let handedOn: ShapeHandle | null = null;
  const deadline = performance.now() + BEVEL_SHELL_BUDGET_MS;

  try {
    let cachedSolidVol: number | null = null;
    const getSolidVolume = () => (cachedSolidVol ??= getKnownSolidVolume ? getKnownSolidVolume() : cad.getVolume(solid));
    const solidBoundsLoose = cad.getBoundingBox(solid, { precise: false });
    let solidBoundsPrecise: BoundingBox | null = null;
    const solidShells = cad.subShapeCount(solid, "shell");
    const openSides = shellOpenSides(openings);
    const joinTypes: Array<JoinType.Arc | JoinType.Intersection> =
      edges === "sharp" ? [JoinType.Intersection] : [JoinType.Arc, JoinType.Intersection];

    const openFaceIndices = new Set<number>();
    for (const oFace of open) {
      const idx = faces.findIndex((f) => cad.isSame(f, oFace));
      if (idx >= 0) openFaceIndices.add(idx);
    }
    const openPlanes = open.map((oFace) => {
      const point = cad.getSurfaceCenterOfMass(oFace);
      return { point, normal: faceNormalAt(cad, oFace, point) };
    });
    const maxOpenWires = open.reduce((most, face) => Math.max(most, cad.subShapeCount(face, "wire")), 1);
    const boundsTol = Math.max(1e-3, boxDiag(solidBoundsLoose) * 1e-5);

    const validateResult = (
      candidate: ShapeHandle,
      cavityCheck?: { closedVolume?: number; interiorPoint?: Vec3 | null },
    ): ShapeHandle | null => {
      const solids = cad.isSolid(candidate) ? [candidate] : cad.getSubShapes(candidate, "solid").map(own);
      const parted =
        solids.length > 1
        && openSides.includes("top")
        && openSides.includes("bottom")
        && solids.length <= maxOpenWires;
      if (solids.length !== 1 && !parted) return null;
      if (!solids.every((part) => shapeIsValid(cad, part))) return null;
      const skipSlowVolume =
        solids.length === 1
        && cavityCheck?.closedVolume === undefined
        && cavityCheck?.interiorPoint !== null
        && cavityCheck?.interiorPoint !== undefined
        && hasOffsetSurface(cad, solids[0]);
      if (skipSlowVolume) {
        const pt = cavityCheck!.interiorPoint!;
        if (!cad.containsPoint(solid, pt, 1e-4) || cad.containsPoint(solids[0], pt, 1e-4)) return null;
      } else {
        const solidVolume = getSolidVolume();
        const volumes = solids.map((part) => cad.getVolume(part));
        if (!volumes.every((v) => v > 0)) return null;
        const vol = volumes.reduce((sum, v) => sum + v, 0);
        if (!(vol > 0 && vol < solidVolume * (1 - 1e-6))) return null;
        if (cavityCheck?.closedVolume !== undefined) {
          if (!(cavityCheck.closedVolume > 0) || Math.abs(solidVolume - cavityCheck.closedVolume - vol) > solidVolume * 1e-4) {
            return null;
          }
        }
      }
      if (open.length > 0) {
        if ((!parted && cad.subShapeCount(candidate, "shell") > solidShells) || callbacks.openingShut(solid, candidate, openSides)) {
          return null;
        }
      }
      // Compare loose bounds first (~1 ms) to avoid expensive exact B-spline extremum searches on inner offset faces;
      // fall back to exact bounds only if loose bounds diverge.
      const resBoundsLoose = cad.getBoundingBox(candidate, { precise: false });
      if (!sameOuterBounds(solidBoundsLoose, resBoundsLoose, boundsTol)) {
        solidBoundsPrecise ??= cad.getBoundingBox(solid, false);
        const resBoundsPrecise = cad.getBoundingBox(candidate, false);
        if (!sameOuterBounds(solidBoundsPrecise, resBoundsPrecise, boundsTol)) return null;
      }
      if (solids.length === 1) {
        if (offsetSurfaceFolded(cad, solid, solids[0], thickness)) return null;
        if (callbacks.skinBroken(solid, solids[0])) return null;
      }
      const out = parted ? cad.makeCompound(solids) : cad.copy(solids[0]);
      handedOn = out;
      return out;
    };

    // Partition vanishing bevels into:
    // 1. `defeatureIndices`: plain bevels + blend bevels whose entire tangent blend group also vanishes (R_B <= wall).
    // 2. `blendBevels`: blend bevels whose tangent blend survives (handled via offsetFaces + half-space clip).
    const defeatureIndices = new Set<number>();
    const blendByNeighbor = new Map<number, VanishingBevelInfo[]>();
    for (const b of bevels) {
      if (b.kind === "plain") {
        defeatureIndices.add(b.faceIndex);
      } else if (b.sharpNeighborIndex !== undefined) {
        const list = blendByNeighbor.get(b.sharpNeighborIndex) ?? [];
        list.push(b);
        blendByNeighbor.set(b.sharpNeighborIndex, list);
      }
    }
    const survivingBlendGroups = new Map<number, VanishingBevelInfo[]>();
    for (const [neighborIdx, group] of blendByNeighbor) {
      const allBlendsVanish = group.every(
        (b) => b.blendNeighborIndex !== undefined && b.blendRadius !== undefined && b.blendRadius <= thickness * (1 + 1e-5),
      );
      if (allBlendsVanish) {
        for (const b of group) {
          defeatureIndices.add(b.faceIndex);
          if (b.blendNeighborIndex !== undefined) defeatureIndices.add(b.blendNeighborIndex);
        }
      } else {
        survivingBlendGroups.set(neighborIdx, group);
      }
    }

    // Step 1: Defeature plain vanishing bevels (and fully-vanishing chamfillets).
    let base = solid;
    let baseFaces: readonly ShapeHandle[] = faces;
    if (defeatureIndices.size > 0) {
      const toRemove = [...defeatureIndices].map((idx) => faces[idx]);
      let sharp: ShapeHandle;
      try {
        sharp = own(cad.defeature(solid, toRemove, 1e-4));
      } catch (error) {
        if (mustSurface(error)) throw error;
        return null;
      }
      if (!isClosedSolid(cad, sharp) || cad.subShapeCount(sharp, "face") >= faces.length || cad.getVolume(sharp) <= getSolidVolume() * (1 + 1e-9)) {
        return null;
      }

      if (survivingBlendGroups.size === 0) {
        // Pure defeature path: hollow the sharp solid, extract its cavity, cut from the original solid.
        // Try fast upright-prism / revolution hollowing first (avoids slow 3D offsets on prisms and
        // retries sharp inner corners if rounded concave corners dip too close to the outer bevel).
        const edgeOrder: ShellEdges[] = edges === "round" ? ["round", "sharp"] : ["sharp"];
        const tryPreparedCavity = (hollowSharp: ShapeHandle): ShapeHandle | null => {
          const cavity = own(cad.cut(sharp, hollowSharp));
          const checkOk = open.length === 0
            ? closedCavityMeetsWall(cad, solid, cavity, thickness)
            : openCavityMeetsWall(cad, solid, faces, openFaceIndices, openPlanes, cavity, thickness);
          if (!checkOk) return null;
          const cut = own(cad.cut(solid, cavity));
          return validateResult(cut, open.length === 0 ? { closedVolume: cad.getVolume(cavity) } : undefined);
        };

        if (callbacks.shellFast) {
          for (const tryEdges of edgeOrder) {
            try {
              const hollowSharp = callbacks.shellFast(sharp, thickness, openings, tryEdges);
              if (hollowSharp === null) break;
              own(hollowSharp);
              const valid = tryPreparedCavity(hollowSharp);
              if (valid !== null) return valid;
            } catch (error) {
              if (mustSurface(error)) throw error;
              if (error instanceof Error && error.message === TOO_THICK_MESSAGE) throw error;
              break;
            }
          }
        }

        if (open.length === 0) {
          for (const joinType of joinTypes) {
            for (const tol of [1e-6, 1e-3]) {
              if (performance.now() > deadline) return null;
              try {
                const cavity = own(closeShell(cad, cad.offset(sharp, -thickness, tol, joinType)));
                if (!isClosedSolid(cad, cavity)) continue;
                if (!closedCavityMeetsWall(cad, solid, cavity, thickness)) continue;
                const cavVol = cad.getVolume(cavity);
                const cut = own(cad.cut(solid, cavity));
                const valid = validateResult(cut, { closedVolume: cavVol });
                if (valid !== null) return valid;
              } catch (error) {
                if (mustSurface(error)) throw error;
              }
            }
          }
        }

        // Open body, or a closed one whose small roundings the wall swallows too (the plain offset above fails on
        // those, shellPrepared takes them off): hollow `sharp`, bounded by `deadline`. If rounded inner
        // corners build a valid cavity that thins at a concave corner, retry with sharp inner corners.
        for (const tryEdges of edgeOrder) {
          if (performance.now() > deadline) return null;
          try {
            const hollowSharp = own(callbacks.shellPrepared(sharp, thickness, openings, tryEdges, deadline));
            const valid = tryPreparedCavity(hollowSharp);
            if (valid !== null) return valid;
          } catch (error) {
            if (mustSurface(error)) throw error;
            if (error instanceof Error && error.message === TOO_THICK_MESSAGE) throw error;
            break;
          }
        }
        return null;
      }

      // Both plain and surviving-blend bevels exist: continue to Step 2 on `sharp`.
      base = sharp;
      baseFaces = cad.getSubShapes(sharp, "face").map(own);
      const sharpOpenIndices = new Set<number>();
      for (const idx of baseFaces.map((_, i) => i)) {
        if (!isPlanarFace(cad, baseFaces[idx])) continue;
        const c = cad.getSurfaceCenterOfMass(baseFaces[idx]);
        const n = faceNormalAt(cad, baseFaces[idx], c);
        if (openPlanes.some((op) => dot(n, op.normal) > 0.999 && Math.abs(dot(sub(c, op.point), op.normal)) < 1e-3)) {
          sharpOpenIndices.add(idx);
        }
      }
      const remaining = findVanishingOutsideBevels(cad, base, baseFaces, sharpOpenIndices, thickness);
      survivingBlendGroups.clear();
      for (const b of remaining) {
        if (b.kind === "blend" && b.sharpNeighborIndex !== undefined) {
          const list = survivingBlendGroups.get(b.sharpNeighborIndex) ?? [];
          list.push(b);
          survivingBlendGroups.set(b.sharpNeighborIndex, list);
        }
      }
      if (survivingBlendGroups.size === 0) return null;
    }

    // Step 2: Surviving-blend vanishing bevels (chamfillets).
    // Extend each sharp neighbor plane A outward so the bevel strip survives the inward offset,
    // then clip the resulting cavity with the exact inward half-space at distance `thickness` from A.
    // Try `offsetFaces` first (extends cones/planes linearly with no concave step), and fall back to
    // fusing an extruded slab onto A (works for B-spline bevels such as elliptical outlines and tight
    // corner cones; because the entire slab lies on the +normal side of A, every point in the inward
    // half-space at depth >= thickness is at distance >= thickness from the slab, so the clipped cavity
    // is still the exact inward offset).
    const extFaces: ShapeHandle[] = [];
    const extDistances: number[] = [];
    const extPlanes: Array<{ face: ShapeHandle; point: Vec3; normal: Vec3 }> = [];
    const clipPlanes: Array<{ origin: Vec3; inward: Vec3 }> = [];
    let canOffsetFaces = true;

    for (const [neighborIdx, group] of survivingBlendGroups) {
      const neighborFace = baseFaces[neighborIdx];
      if (!isPlanarFace(cad, neighborFace)) return null;
      const point = cad.getSurfaceCenterOfMass(neighborFace);
      const normal = faceNormalAt(cad, neighborFace, point);

      // Verify `neighborFace` is a bounding plane of `solid` so the half-space clip cannot cut unrelated cavities.
      const hsOut = own(cad.halfSpace(add(point, normal, 1e-3), normal));
      if (cad.distanceBetween(solid, hsOut) < 5e-4) return null;

      let dMin = 0;
      let dIdeal = 0;
      let maxConeD = Infinity;
      const margin = Math.max(0.3, 0.25 * thickness);
      for (const b of group) {
        const sinA = Math.sin(b.sharpAngle ?? Math.PI / 4);
        if (!(sinA > 1e-3)) return null;
        const need = Math.max(0, b.shortage);
        dMin = Math.max(dMin, sinA * (need + 1e-3));
        dIdeal = Math.max(dIdeal, sinA * (need + margin));
        if (b.maxExtendDistance !== undefined) {
          maxConeD = Math.min(maxConeD, b.maxExtendDistance);
        }
      }
      if (maxConeD <= dMin * 1.05) {
        canOffsetFaces = false;
      }
      const d = Math.max(dMin * 1.05, Math.min(dIdeal, maxConeD * 0.8));

      extFaces.push(neighborFace);
      extDistances.push(d);
      extPlanes.push({ face: neighborFace, point, normal });
      clipPlanes.push({
        origin: add(point, normal, -thickness),
        inward: neg(normal),
      });
    }

    if (extFaces.length === 0) return null;

    const clipCavity = (cav: ShapeHandle): ShapeHandle => {
      let cur = cav;
      for (const { origin, inward } of clipPlanes) {
        cur = own(cad.common(cur, own(cad.halfSpace(origin, inward))));
      }
      return cur;
    };

    const buildFromExtended = (extended: ShapeHandle): ShapeHandle | null => {
      // Closed body: inward offset of `extended`, clipped by every half-space, cut from `solid`.
      if (open.length === 0) {
        for (const joinType of joinTypes) {
          for (const tol of [1e-6, 1e-3]) {
            if (performance.now() > deadline) return null;
            try {
              const cavExt = own(closeShell(cad, cad.offset(extended, -thickness, tol, joinType)));
              if (!isClosedSolid(cad, cavExt)) continue;
              const cavity = clipCavity(cavExt);
              if (!isClosedSolid(cad, cavity)) continue;
              if (!closedCavityMeetsWall(cad, solid, cavity, thickness)) continue;
              const interiorPoint = interiorPointOf(cad, cavity);
              const cut = own(cad.cut(solid, cavity));
              const valid = validateResult(
                cut,
                hasOffsetSurface(cad, cut) && interiorPoint
                  ? { interiorPoint }
                  : { closedVolume: cad.getVolume(cavity) },
              );
              if (valid !== null) return valid;
            } catch (error) {
              if (mustSurface(error)) throw error;
            }
          }
        }
        return null;
      }

      // Open body:
      // - Method D (closed offset -> clip -> extrude open lids -> cut) is fast and handles side openings
      //   that touch a tangent blend (where direct thick-solid shell fails).
      // - Method A (direct shell on `extended` -> extract cavity -> clip -> cut) handles open faces that
      //   have a slanted rim (such as a chamfer around the open top) and pockets in open faces.
      const tryOpenedCavity = (joinType: JoinType.Arc | JoinType.Intersection, tol: number): ShapeHandle | null => {
        try {
          const cavExt = own(closeShell(cad, cad.offset(extended, -thickness, tol, joinType)));
          if (!isClosedSolid(cad, cavExt)) return null;
          const clipped = clipCavity(cavExt);
          if (!isClosedSolid(cad, clipped)) return null;
          if (!closedCavityMeetsWall(cad, solid, clipped, thickness)) return null;

          const lids = cad.getSubShapes(clipped, "face").map(own);
          const slack = Math.max(1e-3, thickness * 2e-3);
          const reach = thickness * 2 + 1;
          const parts: ShapeHandle[] = [clipped];
          for (const op of openPlanes) {
            const below = lids.filter((lid) => {
              if (!isPlanarFace(cad, lid)) return false;
              const at = cad.getSurfaceCenterOfMass(lid);
              const facing = faceNormalAt(cad, lid, at);
              if (dot(facing, op.normal) < 0.999) return false;
              const depth = dot(sub(op.point, at), op.normal);
              return Math.abs(depth - thickness) <= slack;
            });
            if (below.length === 0) return null;
            for (const lid of below) {
              parts.push(own(cad.extrude(lid, op.normal.x * reach, op.normal.y * reach, op.normal.z * reach)));
            }
          }
          const wholeCav = own(cad.fuseAll(parts));
          const interiorPoint = interiorPointOf(cad, clipped);
          const cut = own(cad.cut(solid, wholeCav));
          return validateResult(cut, { interiorPoint });
        } catch (error) {
          if (mustSurface(error)) throw error;
          return null;
        }
      };

      let cachedExtOpen: ShapeHandle[] | null = null;
      const getExtOpen = () => {
        if (cachedExtOpen === null) {
          const extAllFaces = cad.getSubShapes(extended, "face").map(own);
          cachedExtOpen = matchOpenFaces(cad, extAllFaces, openPlanes);
        }
        return cachedExtOpen;
      };

      const tryShelledExtension = (joinType: JoinType.Arc | JoinType.Intersection, tol: number): ShapeHandle | null => {
        const extOpen = getExtOpen();
        if (extOpen.length === 0) return null;
        try {
          const hExt = own(cad.shell(extended, extOpen, thickness, tol, joinType));
          const cavExt = own(cad.cut(extended, hExt));
          const cavity = clipCavity(cavExt);
          if (!openCavityMeetsWall(cad, solid, faces, openFaceIndices, openPlanes, cavity, thickness)) return null;
          const cut = own(cad.cut(solid, cavity));
          return validateResult(cut);
        } catch (error) {
          if (mustSurface(error)) throw error;
          return null;
        }
      };

      const slantedRim = openFacesHaveSlantedNeighbor(cad, solid, faces, openFaceIndices);
      for (const joinType of joinTypes) {
        for (const tol of [1e-6, 1e-3]) {
          const ways = slantedRim
            ? [() => tryShelledExtension(joinType, tol), () => tryOpenedCavity(joinType, tol)]
            : [() => tryOpenedCavity(joinType, tol), () => tryShelledExtension(joinType, tol)];
          for (const way of ways) {
            if (performance.now() > deadline) return null;
            const valid = way();
            if (valid !== null) return valid;
          }
        }
      }
      return null;
    };

    const trySlabExtend = (): ShapeHandle | null => {
      if (performance.now() > deadline) return null;
      try {
        const slabDepth = thickness * 2 + 1;
        const fuseParts: ShapeHandle[] = [base];
        for (const { face, normal } of extPlanes) {
          fuseParts.push(own(cad.extrude(face, normal.x * slabDepth, normal.y * slabDepth, normal.z * slabDepth)));
        }
        const slabbed = own(fuseParts.length === 2 ? cad.fuse(fuseParts[0], fuseParts[1]) : cad.fuseAll(fuseParts));
        if (isClosedSolid(cad, slabbed)) {
          return buildFromExtended(slabbed);
        }
      } catch (error) {
        if (mustSurface(error)) throw error;
      }
      return null;
    };

    const tryOffsetFacesExtend = (): ShapeHandle | null => {
      if (!canOffsetFaces || performance.now() > deadline) return null;
      let extended: ShapeHandle | null = null;
      try {
        extended = own(cad.offsetFaces(base, extFaces, extDistances, 1e-6));
      } catch (error) {
        if (mustSurface(error)) throw error;
        extended = null;
      }
      if (extended !== null && isClosedSolid(cad, extended) && cad.getVolume(extended) > (base === solid ? getSolidVolume() : cad.getVolume(base)) * (1 + 1e-9)) {
        return buildFromExtended(extended);
      }
      return null;
    };

    // Prefer `offsetFaces` first (extends analytic planes/cones cleanly with no concave corner, so both Arc and
    // Intersection joins succeed on the first try across 30°/45°/60°, side openings, cylinders, and both-ends);
    // fall back to fusing an extruded slab when `offsetFaces` fails or cannot clear a cone apex (e.g. B-spline
    // bevels on elliptical outlines).
    const strategies = [tryOffsetFacesExtend, trySlabExtend];
    for (const runStrategy of strategies) {
      const built = runStrategy();
      if (built !== null) return built;
    }

    return null;
  } catch (error) {
    if (mustSurface(error)) throw error;
    if (error instanceof Error && error.message === TOO_THICK_MESSAGE) throw error;
    return null;
  } finally {
    releaseAll(cad, handedOn === null ? owned : owned.filter((handle) => handle !== handedOn));
  }
}
