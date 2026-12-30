import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import {
  pipeFittingPlan,
  type PipeFittingFields,
  type PipeFittingPlan,
  type PipeFittingProfilePoint,
} from "@/lib/pipeFittingPlan";

/*
 * Exact B-Rep solid for the parametric Pipe fitting (Discussion #3212), built from the exact same
 * `pipeFittingPlan` as its display mesh.
 *
 * Every face is strictly analytic: cylinders, cones, torus pieces (elbow), and planar rim rings.
 * - Elbow: fuses outer pieces (end A, torus bend, end B), fuses inner passages (extended past both rims),
 *   cuts the inner passage in one operation, then unifies same-domain faces.
 * - Tee & Wye: fuses the full outer run (revolved) and outer branch (revolved), fuses the full inner run
 *   and inner branch (extended past all three rims), cuts the inner union in one go, then unifies same-domain faces.
 */

type Vec3 = { x: number; y: number; z: number };

const CUTTER_REACH = 1;
const EPS = 1e-6;

function oneSolid(cad: OcctKernel, own: OwnShape, shape: ShapeHandle, what: string): ShapeHandle {
  const solids = cad.isSolid(shape) ? [shape] : cad.getSubShapes(shape, "solid").map(own);
  if (solids.length !== 1) throw new Error(`The ${what} came out as ${solids.length} solids`);
  return solids[0];
}

/**
 * Builds a closed solid of revolution around `{ origin, axisDir }` from a piecewise-linear
 * profile `(s, r)` (where `s` runs along `axisDir` and `r` along `radialDir`).
 * Produces strictly analytic cylinder, cone, and planar cap faces.
 */
function makeRevolvedProfileSolid(
  cad: OcctKernel,
  own: OwnShape,
  origin: Vec3,
  axisDir: Vec3,
  radialDir: Vec3,
  profile: PipeFittingProfilePoint[],
): ShapeHandle {
  const cleaned: PipeFittingProfilePoint[] = [];
  for (const pt of profile) {
    const prev = cleaned[cleaned.length - 1];
    if (prev && Math.abs(prev.s - pt.s) < EPS && Math.abs(prev.r - pt.r) < EPS) continue;
    cleaned.push(pt);
  }
  const sFirst = cleaned[0].s;
  const sLast = cleaned[cleaned.length - 1].s;
  const section: Array<[number, number]> = [[0, sFirst]];
  for (const pt of cleaned) section.push([pt.r, pt.s]);
  section.push([0, sLast]);

  const pts = section.map(([r, s]): Vec3 => ({
    x: origin.x + axisDir.x * s + radialDir.x * r,
    y: origin.y + axisDir.y * s + radialDir.y * r,
    z: origin.z + axisDir.z * s + radialDir.z * r,
  }));

  const edges: ShapeHandle[] = [];
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    if (Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) > 1e-7) {
      edges.push(own(cad.makeLineEdge(a, b)));
    }
  }
  const face = own(cad.makeFace(own(cad.makeWire(edges))));
  return own(cad.revolve(face, { point: origin, direction: axisDir }, 2 * Math.PI));
}

/** Builds a torus sector solid by revolving a circular disk of radius `radius` around the bend axis. */
function makeTorusBendSolid(
  cad: OcctKernel,
  own: OwnShape,
  xOffset: number,
  yBend: number,
  bendRadius: number,
  radius: number,
  angleRad: number,
): ShapeHandle {
  const circle = own(
    cad.makeCircleEdge(
      { x: xOffset, y: yBend, z: 0 },
      { x: 0, y: 1, z: 0 },
      radius,
    ),
  );
  const disk = own(cad.makeFace(own(cad.makeWire([circle]))));
  return own(
    cad.revolve(
      disk,
      { point: { x: xOffset + bendRadius, y: yBend, z: 0 }, direction: { x: 0, y: 0, z: -1 } },
      angleRad,
    ),
  );
}

function extendStart(profile: PipeFittingProfilePoint[], reach: number): PipeFittingProfilePoint[] {
  return [{ s: profile[0].s - reach, r: profile[0].r }, ...profile];
}

function extendEnd(profile: PipeFittingProfilePoint[], reach: number): PipeFittingProfilePoint[] {
  const last = profile[profile.length - 1];
  return [...profile, { s: last.s + reach, r: last.r }];
}

function elbowSolid(cad: OcctKernel, own: OwnShape, plan: PipeFittingPlan): ShapeHandle {
  const { xOffset, bendRadius, angleRad, bodyOuterRadius, bodyInnerRadius } = plan;
  const sinA = Math.sin(angleRad);
  const cosA = Math.cos(angleRad);
  const yBend = plan.ends.a.totalEndLength;

  const pA: Vec3 = { x: xOffset, y: 0, z: 0 };
  const axisA: Vec3 = { x: 0, y: 1, z: 0 };
  const radA: Vec3 = { x: 1, y: 0, z: 0 };

  const pB0: Vec3 = { x: xOffset + bendRadius * (1 - cosA), y: yBend + bendRadius * sinA, z: 0 };
  const axisB: Vec3 = { x: sinA, y: cosA, z: 0 };
  const radB: Vec3 = { x: cosA, y: -sinA, z: 0 };

  const revB = (profile: PipeFittingProfilePoint[]) =>
    [...profile].reverse().map((pt) => ({ s: plan.ends.b.totalEndLength - pt.s, r: pt.r }));

  // Outer union: end A + bend torus + end B
  const outerA = makeRevolvedProfileSolid(cad, own, pA, axisA, radA, plan.ends.a.outerProfile);
  const outerBend = makeTorusBendSolid(cad, own, xOffset, yBend, bendRadius, bodyOuterRadius, angleRad);
  const outerB = makeRevolvedProfileSolid(cad, own, pB0, axisB, radB, revB(plan.ends.b.outerProfile));
  let outer = oneSolid(cad, own, own(cad.fuse(outerA, outerBend)), "pipe fitting elbow outer A+bend");
  outer = oneSolid(cad, own, own(cad.fuse(outer, outerB)), "pipe fitting elbow outer");

  // Inner passage union (extended past rim A and rim B so both ends cut cleanly open)
  const innerA = makeRevolvedProfileSolid(cad, own, pA, axisA, radA, extendStart(plan.ends.a.innerProfile, CUTTER_REACH));
  const innerBend = makeTorusBendSolid(cad, own, xOffset, yBend, bendRadius, bodyInnerRadius, angleRad);
  const innerB = makeRevolvedProfileSolid(cad, own, pB0, axisB, radB, extendEnd(revB(plan.ends.b.innerProfile), CUTTER_REACH));
  let inner = oneSolid(cad, own, own(cad.fuse(innerA, innerBend)), "pipe fitting elbow inner A+bend");
  inner = oneSolid(cad, own, own(cad.fuse(inner, innerB)), "pipe fitting elbow inner");

  const cut = oneSolid(cad, own, own(cad.cut(outer, inner)), "pipe fitting elbow");
  return oneSolid(cad, own, own(cad.unifySameDomain(cut)), "pipe fitting elbow");
}

function teeOrWyeSolid(cad: OcctKernel, own: OwnShape, plan: PipeFittingPlan): ShapeHandle {
  const { xOffset, junctionY, runHeight, branchTotalLength, angleRad, bodyOuterRadius, bodyInnerRadius } = plan;
  const sinA = Math.sin(angleRad);
  const cosA = Math.cos(angleRad);

  // Full run profile from y = 0 (rim A) to y = runHeight (rim B)
  const buildRunProfile = (which: "outerProfile" | "innerProfile", extend: number): PipeFittingProfilePoint[] => {
    const aPts = plan.ends.a[which];
    const bPts = [...plan.ends.b[which]].reverse().map((pt) => ({ s: runHeight - pt.s, r: pt.r }));
    const pts: PipeFittingProfilePoint[] = [];
    if (extend > 0) pts.push({ s: aPts[0].s - extend, r: aPts[0].r });
    pts.push(...aPts, ...bPts);
    if (extend > 0) pts.push({ s: bPts[bPts.length - 1].s + extend, r: bPts[bPts.length - 1].r });
    return pts;
  };

  // Full branch C profile from s = 0 (junction centre) to s = branchTotalLength (rim C)
  const buildBranchProfile = (which: "outerProfile" | "innerProfile", bodyR: number, extend: number): PipeFittingProfilePoint[] => {
    const cPts = [...plan.ends.c[which]].reverse().map((pt) => ({ s: branchTotalLength - pt.s, r: pt.r }));
    const pts: PipeFittingProfilePoint[] = [{ s: 0, r: bodyR }, ...cPts];
    if (extend > 0) pts.push({ s: cPts[cPts.length - 1].s + extend, r: cPts[cPts.length - 1].r });
    return pts;
  };

  const runOrigin: Vec3 = { x: xOffset, y: 0, z: 0 };
  const runAxis: Vec3 = { x: 0, y: 1, z: 0 };
  const runRad: Vec3 = { x: 1, y: 0, z: 0 };

  const branchOrigin: Vec3 = { x: xOffset, y: junctionY, z: 0 };
  const branchAxis: Vec3 = { x: sinA, y: cosA, z: 0 };
  const branchRad: Vec3 = { x: cosA, y: -sinA, z: 0 };

  // 1. Outer union (run outer + branch outer)
  const runOuter = makeRevolvedProfileSolid(cad, own, runOrigin, runAxis, runRad, buildRunProfile("outerProfile", 0));
  const branchOuter = makeRevolvedProfileSolid(cad, own, branchOrigin, branchAxis, branchRad, buildBranchProfile("outerProfile", bodyOuterRadius, 0));
  const outer = oneSolid(cad, own, own(cad.fuse(runOuter, branchOuter)), `pipe fitting ${plan.type} outer`);

  // 2. Inner union (run inner + branch inner, extended past all three rims)
  const runInner = makeRevolvedProfileSolid(cad, own, runOrigin, runAxis, runRad, buildRunProfile("innerProfile", CUTTER_REACH));
  const branchInner = makeRevolvedProfileSolid(cad, own, branchOrigin, branchAxis, branchRad, buildBranchProfile("innerProfile", bodyInnerRadius, CUTTER_REACH));
  const inner = oneSolid(cad, own, own(cad.fuse(runInner, branchInner)), `pipe fitting ${plan.type} inner`);

  // 3. Cut inner union from outer union in one go
  const cut = oneSolid(cad, own, own(cad.cut(outer, inner)), `pipe fitting ${plan.type}`);
  return oneSolid(cad, own, own(cad.unifySameDomain(cut)), `pipe fitting ${plan.type}`);
}

export function pipeFittingSolid(cad: OcctKernel, fields: PipeFittingFields = {}): ShapeHandle {
  return withSolidHandles(cad, (own) => {
    const plan = pipeFittingPlan(fields);
    return plan.type === "elbow" ? elbowSolid(cad, own, plan) : teeOrWyeSolid(cad, own, plan);
  });
}
