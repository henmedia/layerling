import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { automaticSideCount } from "@/lib/roundSideCount";
import {
  couplerProfiles,
  pipeFittingPlan,
  type PipeFittingEndPlan,
  type PipeFittingFields,
  type PipeFittingPlan,
  type PipeFittingProfilePoint,
} from "@/lib/pipeFittingPlan";

/*
 * Analytic closed two-manifold Three.js display mesh for Pipe fitting (Discussion #3212).
 * Built directly from `pipeFittingPlan` so display mesh, exact OCCT solid, and bounding box match.
 *
 * - Elbow: coaxial rings along end A, true circular-arc torus bend, and end B, stitched with rim caps.
 * - Tee & Wye: exact planar-ellipse intersection of equal-radius cylinders (outer union and inner union),
 *   with zero boolean CSG overhead and guaranteed shared seam vertices (exact 2-manifold, < 2 ms even at 400 mm).
 */

type Vec3 = [number, number, number];

const CREASE_ANGLE = Math.PI / 5; // 36 deg: smooth cylinders/cones/torus, crisp 45 deg stops & 90 deg rims

/** Radial segment count (multiple of 4) following the outer diameter as tubes do. */
export function pipeFittingRadialSegments(plan: PipeFittingPlan, sides?: number): number {
  const raw = typeof sides === "number" && Number.isFinite(sides)
    ? Math.round(sides)
    : automaticSideCount(plan.depth, plan.depth);
  const rounded = Math.max(16, Math.ceil(raw / 4) * 4);
  return Math.min(256, rounded);
}

type MeshBuilder = {
  positions: number[];
  indices: number[];
  addVertex: (x: number, y: number, z: number) => number;
  addRing: (pts: Vec3[]) => number[];
  stitchRings: (ringA: number[], ringB: number[], flip?: boolean) => void;
  pushQuad: (a: number, b: number, c: number, d: number, flip?: boolean) => void;
  pushTri: (a: number, b: number, c: number) => void;
};

function createMeshBuilder(): MeshBuilder {
  const positions: number[] = [];
  const indices: number[] = [];
  const addVertex = (x: number, y: number, z: number): number => {
    const id = positions.length / 3;
    positions.push(x, y, z);
    return id;
  };
  const addRing = (pts: Vec3[]): number[] => pts.map(([x, y, z]) => addVertex(x, y, z));
  const pushTri = (a: number, b: number, c: number) => {
    if (a !== b && b !== c && c !== a) indices.push(a, b, c);
  };
  const pushQuad = (a: number, b: number, c: number, d: number, flip = false) => {
    if (flip) {
      pushTri(a, c, b);
      pushTri(a, d, c);
    } else {
      pushTri(a, b, c);
      pushTri(a, c, d);
    }
  };
  const stitchRings = (ringA: number[], ringB: number[], flip = false) => {
    const n = ringA.length;
    for (let i = 0; i < n; i += 1) {
      const next = (i + 1) % n;
      pushQuad(ringA[i], ringA[next], ringB[next], ringB[i], flip);
    }
  };
  return { positions, indices, addVertex, addRing, stitchRings, pushQuad, pushTri };
}

const unitCircleCache = new Map<number, Float64Array>();

function unitCircleTable(n: number): Float64Array {
  let table = unitCircleCache.get(n);
  if (!table) {
    table = new Float64Array(n * 2);
    for (let k = 0; k < n; k += 1) {
      const phi = (2 * Math.PI * k) / n;
      table[k * 2] = Math.cos(phi);
      table[k * 2 + 1] = Math.sin(phi);
    }
    unitCircleCache.set(n, table);
  }
  return table;
}

/**
 * Generates a circle of `n` points around `center` in the plane spanned by `radU` (angle 0)
 * and `radV` (angle +90 deg). Note: `radU x radV` is the positive axis direction.
 */
function circlePoints(center: Vec3, radU: Vec3, radV: Vec3, radius: number, n: number): Vec3[] {
  const table = unitCircleTable(n);
  const pts: Vec3[] = new Array(n);
  for (let k = 0; k < n; k += 1) {
    const c = table[k * 2] * radius;
    const s = table[k * 2 + 1] * radius;
    pts[k] = [
      center[0] + radU[0] * c + radV[0] * s,
      center[1] + radU[1] * c + radV[1] * s,
      center[2] + radU[2] * c + radV[2] * s,
    ];
  }
  return pts;
}

/**
 * Builds a revolved coaxial sleeve (outer or inner) for an end along `axis` starting at `rimCenter`
 * (where `s = 0` is at `rimCenter` and increasing `s` moves along `axis`).
 * Returns `{ rimRing, bodyRing }` so the caller can stitch the rim cap and connect `bodyRing` to the body.
 *
 * Frame handedness: `radU x radV` equals `+axis`, so `(d/dphi) x (d/ds)` points radially outward.
 * Stitching ring[i] -> ring[i+1] therefore uses `flip = !outward`.
 */
function addEndProfile(
  mb: MeshBuilder,
  profile: PipeFittingProfilePoint[],
  rimCenter: Vec3,
  axis: Vec3,
  radU: Vec3,
  radV: Vec3,
  n: number,
  outward: boolean,
  existingBodyRing?: number[],
): { rimRing: number[]; bodyRing: number[] } {
  const rings: number[][] = [];
  for (let i = 0; i < profile.length; i += 1) {
    if (i === profile.length - 1 && existingBodyRing) {
      rings.push(existingBodyRing);
      continue;
    }
    const { s, r } = profile[i];
    const c: Vec3 = [
      rimCenter[0] + axis[0] * s,
      rimCenter[1] + axis[1] * s,
      rimCenter[2] + axis[2] * s,
    ];
    rings.push(mb.addRing(circlePoints(c, radU, radV, r, n)));
  }
  const flip = !outward;
  for (let i = 0; i + 1 < rings.length; i += 1) {
    mb.stitchRings(rings[i], rings[i + 1], flip);
  }
  return { rimRing: rings[0], bodyRing: rings[rings.length - 1] };
}

/**
 * Stitches an open rim annulus between `outerRim` and `innerRim`.
 * Normal should point along `-axis` (out of the solid through the open end).
 * With `radU x radV = +axis`, `outerRim[k+1] - outerRim[k]` is `+d/dphi` and `innerRim[k] - outerRim[k]` is `-radial`.
 * `(+d/dphi) x (-radial) = +axis`, so to point along `-axis` we flip!
 */
function addRimCap(mb: MeshBuilder, outerRim: number[], innerRim: number[]) {
  mb.stitchRings(outerRim, innerRim, true);
}

function buildElbowMesh(mb: MeshBuilder, plan: PipeFittingPlan, n: number) {
  const { xOffset, yOffset, bendRadius, angleRad, bodyOuterRadius, bodyInnerRadius } = plan;
  const endA = plan.ends.a;
  const endB = plan.ends.b;
  const sinA = Math.sin(angleRad);
  const cosA = Math.cos(angleRad);

  // Bend steps proportional to bend angle and circumference
  const bendSteps = Math.max(8, Math.ceil((angleRad / (2 * Math.PI)) * n));

  // Frame convention along the path from end A -> bend -> end B:
  // At t in [0, angleRad]:
  //   tangent T(t) = (sin t, cos t, 0)
  //   radU(t)      = (cos t, -sin t, 0)  (points toward bend centre +X at t=0, downward -Y at t=90)
  //   radV(t)      = (0, 0, -1)          (check: radU x radV = (cos t, -sin t, 0) x (0, 0, -1) = (sin t, cos t, 0) = +T(t)!)
  const radV: Vec3 = [0, 0, -1];
  const axisA: Vec3 = [0, 1, 0];
  const radUA: Vec3 = [1, 0, 0];

  // 1. End A (s = 0 at y = yOffset, axis = +Y)
  const rimACenter: Vec3 = [xOffset, yOffset, 0];
  const aOuter = addEndProfile(mb, endA.outerProfile, rimACenter, axisA, radUA, radV, n, true);
  const aInner = addEndProfile(mb, endA.innerProfile, rimACenter, axisA, radUA, radV, n, false);
  addRimCap(mb, aOuter.rimRing, aInner.rimRing);

  // 2. Torus bend from t = 0 to t = angleRad
  const yBend = yOffset + endA.totalEndLength;
  let prevOuter = aOuter.bodyRing;
  let prevInner = aInner.bodyRing;
  for (let step = 1; step <= bendSteps; step += 1) {
    const t = (angleRad * step) / bendSteps;
    const st = Math.sin(t);
    const ct = Math.cos(t);
    const center: Vec3 = [xOffset + bendRadius * (1 - ct), yBend + bendRadius * st, 0];
    const radU: Vec3 = [ct, -st, 0];
    const nextOuter = mb.addRing(circlePoints(center, radU, radV, bodyOuterRadius, n));
    const nextInner = mb.addRing(circlePoints(center, radU, radV, bodyInnerRadius, n));
    mb.stitchRings(prevOuter, nextOuter, false);
    mb.stitchRings(prevInner, nextInner, true);
    prevOuter = nextOuter;
    prevInner = nextInner;
  }

  // 3. End B: reverse its profile so s runs from P_B0 (end of bend) out to rim B along +T(angleRad)
  const pB0: Vec3 = [xOffset + bendRadius * (1 - cosA), yBend + bendRadius * sinA, 0];
  const axisB: Vec3 = [sinA, cosA, 0];
  const radUB: Vec3 = [cosA, -sinA, 0];

  const revProfile = (profile: PipeFittingProfilePoint[], totalLen: number): PipeFittingProfilePoint[] =>
    [...profile].reverse().map((pt) => ({ s: totalLen - pt.s, r: pt.r }));

  const bOuterRev = revProfile(endB.outerProfile, endB.totalEndLength);
  const bInnerRev = revProfile(endB.innerProfile, endB.totalEndLength);

  // Stitch from prevOuter / prevInner (which are at s = 0 of revProfile) out to rim B
  const buildFromBend = (profile: PipeFittingProfilePoint[], startRing: number[], outward: boolean): number[] => {
    let prev = startRing;
    const flip = !outward;
    for (let i = 1; i < profile.length; i += 1) {
      const { s, r } = profile[i];
      const c: Vec3 = [pB0[0] + axisB[0] * s, pB0[1] + axisB[1] * s, pB0[2] + axisB[2] * s];
      const next = mb.addRing(circlePoints(c, radUB, radV, r, n));
      mb.stitchRings(prev, next, flip);
      prev = next;
    }
    return prev;
  };

  const bOuterRim = buildFromBend(bOuterRev, prevOuter, true);
  const bInnerRim = buildFromBend(bInnerRev, prevInner, false);
  // At rim B, the open face points along +axisB (opposite of addRimCap which points along -axis).
  mb.stitchRings(bOuterRim, bInnerRim, false);
}

function buildCouplerMesh(mb: MeshBuilder, plan: PipeFittingPlan, n: number) {
  const { outerProfile, innerProfile } = couplerProfiles(plan);
  const origin: Vec3 = [plan.xOffset, 0, 0];
  const axis: Vec3 = [0, 1, 0];
  const radU: Vec3 = [1, 0, 0];
  const radV: Vec3 = [0, 0, -1];
  const outer = addEndProfile(mb, outerProfile, origin, axis, radU, radV, n, true);
  const inner = addEndProfile(mb, innerProfile, origin, axis, radU, radV, n, false);
  // Bottom rim faces -Y (flip = true via addRimCap); top rim faces +Y (flip = false).
  addRimCap(mb, outer.rimRing, inner.rimRing);
  mb.stitchRings(outer.bodyRing, inner.bodyRing, false);
}

/**
 * Builds the exact planar-ellipse junction surface of two equal-radius cylinders of radius `R`:
 * - Run cylinder along +Y from `yLow = junctionY - juncA` to `yHigh = junctionY + juncB`
 * - Branch cylinder along `u = (sinA, cosA, 0)` from the intersection seam to `sEnd = juncC`
 *
 * Returns the three open collar rings `{ runLowRing, runHighRing, branchEndRing }` in the exact
 * angle ordering expected by `circlePoints` with `(radU, radV)`:
 * - Run rings: `radU = (1, 0, 0)`, `radV = (0, 0, -1)` (so `radU x radV = (0, 1, 0) = +Y`)
 * - Branch ring: `radU = (cosA, -sinA, 0)`, `radV = (0, 0, -1)` (so `radU x radV = (sinA, cosA, 0) = +u`)
 */
function addJunctionSurface(
  mb: MeshBuilder,
  plan: PipeFittingPlan,
  R: number,
  n: number,
  outward: boolean,
): { runLowRing: number[]; runHighRing: number[]; branchEndRing: number[] } {
  const { xOffset, junctionY, juncA, juncB, juncC, junctionAngleRad: angleRad } = plan;
  const sinA = Math.sin(angleRad);
  const cosA = Math.cos(angleRad);
  const tanHalf = Math.tan(angleRad / 2);
  const cotHalf = 1 / tanHalf;
  const Q = n / 4; // exact integer since n is a multiple of 4
  const flip = !outward;

  const yLow = junctionY - juncA;
  const yHigh = junctionY + juncB;

  const radURun: Vec3 = [1, 0, 0];
  const radV: Vec3 = [0, 0, -1];
  const radUBranch: Vec3 = [cosA, -sinA, 0];

  const runLowRing = mb.addRing(circlePoints([xOffset, yLow, 0], radURun, radV, R, n));
  const runHighRing = mb.addRing(circlePoints([xOffset, yHigh, 0], radURun, radV, R, n));
  const branchEndRing = mb.addRing(
    circlePoints([xOffset + juncC * sinA, junctionY + juncC * cosA, 0], radUBranch, radV, R, n),
  );

  // Seam vertices on the run (and shared by the branch):
  // Note: with radU = (1,0,0) and radV = (0,0,-1), point at angle phi_k is:
  //   x = xOffset + R * cos(phi_k), z = -R * sin(phi_k)
  // Front half (facing branch, cos >= 0): k in [0..Q] and [3Q..n-1].
  // Back half (away from branch, cos <= 0): k in [Q..3Q].
  const lowerSeam: number[] = new Array(n).fill(-1);
  const upperSeam: number[] = new Array(n).fill(-1);
  const backMid: number[] = new Array(n).fill(-1);

  // Shared corner vertices at k = Q (phi = pi/2, z = -R) and k = 3Q (phi = 3pi/2, z = +R)
  const vQ = mb.addVertex(xOffset, junctionY, -R);
  const v3Q = mb.addVertex(xOffset, junctionY, +R);
  lowerSeam[Q] = upperSeam[Q] = backMid[Q] = vQ;
  lowerSeam[3 * Q] = upperSeam[3 * Q] = backMid[3 * Q] = v3Q;

  for (let k = 0; k < n; k += 1) {
    if (k === Q || k === 3 * Q) continue;
    const phi = (2 * Math.PI * k) / n;
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    const x = xOffset + R * c;
    const z = -R * s;
    if (c > 0) {
      // Front half: two distinct seams (lower and upper)
      lowerSeam[k] = mb.addVertex(x, junctionY - R * c * tanHalf, z);
      upperSeam[k] = mb.addVertex(x, junctionY + R * c * cotHalf, z);
    } else {
      // Back half: intermediate vertex at y = junctionY to meet vQ and v3Q cleanly
      backMid[k] = mb.addVertex(x, junctionY, z);
    }
  }

  // 1. Run cylinder panels
  for (let k = 0; k < n; k += 1) {
    const next = (k + 1) % n;
    const isBack = k >= Q && k < 3 * Q;
    if (isBack) {
      // Back half: two quads from yLow -> backMid -> yHigh
      mb.pushQuad(runLowRing[k], runLowRing[next], backMid[next], backMid[k], flip);
      mb.pushQuad(backMid[k], backMid[next], runHighRing[next], runHighRing[k], flip);
    } else {
      // Front half: lower strip (yLow -> lowerSeam) and upper strip (upperSeam -> yHigh)
      mb.pushQuad(runLowRing[k], runLowRing[next], lowerSeam[next], lowerSeam[k], flip);
      mb.pushQuad(upperSeam[k], upperSeam[next], runHighRing[next], runHighRing[k], flip);
    }
  }

  // 2. Branch cylinder panels from exact shared seam vertices out to branchEndRing
  // For branch angle psi_k = 2*pi*k/n with radUBranch = (cosA, -sinA, 0), radV = (0, 0, -1):
  // - Front/lower half (k in [0..Q] or [3Q..n-1], cos(psi_k) >= 0): matches lowerSeam[k]
  // - Back/crotch half (k in [Q..3Q], cos(psi_k) <= 0): matches upperSeam[(2Q - k + n) % n]
  //   Check: for k in [Q..3Q], let kRun = (2Q - k + n) % n.
  //   Then phi(kRun) = pi - psi_k, so cos(phi) = -cos(psi_k) >= 0, sin(phi) = sin(psi_k) => same z = -R*sin!
  //   And x = xOffset + R*cos(phi) = xOffset - R*cos(psi_k), y = junctionY + R*cos(phi)*cotHalf = junctionY - R*cos(psi_k)*cotHalf!
  //   Exact match with branch point at s = -R*cos(psi_k)*cotHalf!
  const branchSeam = (k: number): number => {
    const idx = ((k % n) + n) % n;
    if (idx >= Q && idx <= 3 * Q) {
      const kRun = (2 * Q - idx + n) % n;
      return upperSeam[kRun];
    }
    return lowerSeam[idx];
  };

  for (let k = 0; k < n; k += 1) {
    const next = (k + 1) % n;
    mb.pushQuad(branchSeam(k), branchSeam(next), branchEndRing[next], branchEndRing[k], flip);
  }

  return { runLowRing, runHighRing, branchEndRing };
}

function buildTeeOrWyeMesh(mb: MeshBuilder, plan: PipeFittingPlan, n: number) {
  const { xOffset, junctionY, runHeight, branchTotalLength, angleRad, bodyOuterRadius, bodyInnerRadius } = plan;
  const sinA = Math.sin(angleRad);
  const cosA = Math.cos(angleRad);
  const radV: Vec3 = [0, 0, -1];

  // 1. Build outer and inner junction surfaces
  const outerJunc = addJunctionSurface(mb, plan, bodyOuterRadius, n, true);
  const innerJunc = addJunctionSurface(mb, plan, bodyInnerRadius, n, false);

  // 2. End A (rim at y = 0, axis = +Y, connects to runLowRing at y = junctionY - juncA)
  const axisA: Vec3 = [0, 1, 0];
  const radUA: Vec3 = [1, 0, 0];
  const aOuter = addEndProfile(mb, plan.ends.a.outerProfile, [xOffset, 0, 0], axisA, radUA, radV, n, true, outerJunc.runLowRing);
  const aInner = addEndProfile(mb, plan.ends.a.innerProfile, [xOffset, 0, 0], axisA, radUA, radV, n, false, innerJunc.runLowRing);
  addRimCap(mb, aOuter.rimRing, aInner.rimRing);

  // Helper for ends B and C whose profiles run from collarRing outward to the open rim
  const buildOutwardEnd = (
    end: PipeFittingEndPlan,
    collarCenter: Vec3,
    outAxis: Vec3,
    radU: Vec3,
    outerCollar: number[],
    innerCollar: number[],
  ) => {
    const rev = (profile: PipeFittingProfilePoint[]) =>
      [...profile].reverse().map((pt) => ({ s: end.totalEndLength - pt.s, r: pt.r }));
    const build = (profile: PipeFittingProfilePoint[], startRing: number[], outward: boolean) => {
      let prev = startRing;
      const flip = !outward;
      for (let i = 1; i < profile.length; i += 1) {
        const { s, r } = profile[i];
        const c: Vec3 = [
          collarCenter[0] + outAxis[0] * s,
          collarCenter[1] + outAxis[1] * s,
          collarCenter[2] + outAxis[2] * s,
        ];
        const next = mb.addRing(circlePoints(c, radU, radV, r, n));
        mb.stitchRings(prev, next, flip);
        prev = next;
      }
      return prev;
    };
    const outerRim = build(rev(end.outerProfile), outerCollar, true);
    const innerRim = build(rev(end.innerProfile), innerCollar, false);
    // Open rim faces +outAxis -> flip = false
    mb.stitchRings(outerRim, innerRim, false);
  };

  // 3. End B (starts at y = junctionY + juncB, runs along +Y to y = runHeight)
  const collarB: Vec3 = [xOffset, runHeight - plan.ends.b.totalEndLength, 0];
  buildOutwardEnd(plan.ends.b, collarB, [0, 1, 0], [1, 0, 0], outerJunc.runHighRing, innerJunc.runHighRing);

  // 4. End C: either straight from juncC along angleRad, or curved through a torus bend from junctionAngleRad to angleRad
  if (plan.curvedBranch) {
    const alpha0 = plan.junctionAngleRad;
    const sweepAngle = angleRad - alpha0;
    const bendSteps = Math.max(8, Math.ceil((sweepAngle / (2 * Math.PI)) * n));
    const [cx, cy] = plan.bendCenter;
    let prevOuter = outerJunc.branchEndRing;
    let prevInner = innerJunc.branchEndRing;
    for (let step = 1; step <= bendSteps; step += 1) {
      const t = alpha0 + (sweepAngle * step) / bendSteps;
      const st = Math.sin(t);
      const ct = Math.cos(t);
      const center: Vec3 = [xOffset + cx - plan.bendRadius * ct, cy + plan.bendRadius * st, 0];
      const radU: Vec3 = [ct, -st, 0];
      const nextOuter = mb.addRing(circlePoints(center, radU, radV, bodyOuterRadius, n));
      const nextInner = mb.addRing(circlePoints(center, radU, radV, bodyInnerRadius, n));
      mb.stitchRings(prevOuter, nextOuter, false);
      mb.stitchRings(prevInner, nextInner, true);
      prevOuter = nextOuter;
      prevInner = nextInner;
    }

    const outAxis: Vec3 = [sinA, cosA, 0];
    const radUOut: Vec3 = [cosA, -sinA, 0];
    let collarC: Vec3 = [xOffset + plan.bendEnd[0], plan.bendEnd[1], 0];
    if (plan.branchOutStraight > 1e-6) {
      collarC = [
        collarC[0] + outAxis[0] * plan.branchOutStraight,
        collarC[1] + outAxis[1] * plan.branchOutStraight,
        0,
      ];
      const nextOuter = mb.addRing(circlePoints(collarC, radUOut, radV, bodyOuterRadius, n));
      const nextInner = mb.addRing(circlePoints(collarC, radUOut, radV, bodyInnerRadius, n));
      mb.stitchRings(prevOuter, nextOuter, false);
      mb.stitchRings(prevInner, nextInner, true);
      prevOuter = nextOuter;
      prevInner = nextInner;
    }
    buildOutwardEnd(plan.ends.c, collarC, outAxis, radUOut, prevOuter, prevInner);
  } else {
    const sCollarC = branchTotalLength - plan.ends.c.totalEndLength;
    const collarC: Vec3 = [xOffset + sCollarC * sinA, junctionY + sCollarC * cosA, 0];
    buildOutwardEnd(plan.ends.c, collarC, [sinA, cosA, 0], [cosA, -sinA, 0], outerJunc.branchEndRing, innerJunc.branchEndRing);
  }
}

/** Raw indexed mesh for PipeFittingFields (no creased normals; shared by viewport and mesh export/bounds). */
export function pipeFittingRawMesh(fields: PipeFittingFields = {}, sides?: number): { positions: number[]; indices: number[] } {
  const plan = pipeFittingPlan(fields);
  const n = pipeFittingRadialSegments(plan, sides);
  const mb = createMeshBuilder();

  if (plan.type === "elbow") {
    buildElbowMesh(mb, plan, n);
  } else if (plan.type === "coupler") {
    buildCouplerMesh(mb, plan, n);
  } else {
    buildTeeOrWyeMesh(mb, plan, n);
  }

  return { positions: mb.positions, indices: mb.indices };
}

/** Builds a clean closed two-manifold Three.js BufferGeometry from PipeFittingFields. */
export function createPipeFittingGeometry(fields: PipeFittingFields = {}, sides?: number): THREE.BufferGeometry {
  const mb = pipeFittingRawMesh(fields, sides);

  const raw = new THREE.BufferGeometry();
  raw.setAttribute("position", new THREE.Float32BufferAttribute(mb.positions, 3));
  raw.setIndex(mb.indices);

  const creased = toCreasedNormals(raw, CREASE_ANGLE);
  raw.dispose();
  creased.computeBoundingBox();
  creased.computeBoundingSphere();
  return creased;
}
