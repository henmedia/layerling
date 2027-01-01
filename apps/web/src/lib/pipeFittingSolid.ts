import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import {
  couplerProfiles,
  pipeFittingHasEndD,
  pipeFittingPlan,
  type PipeFittingEndPlan,
  type PipeFittingFields,
  type PipeFittingPlan,
  type PipeFittingProfilePoint,
} from "@/lib/pipeFittingPlan";

/*
 * Exact B-Rep solid for the parametric Pipe fitting (Discussion #3212), built from the exact same
 * `pipeFittingPlan` as its display mesh. Every face is analytic: cylinders, cones, torus pieces (elbow), planar rims.
 *
 * The pieces are hollow from the start and sewn together along the circles or ellipses they share. No boolean
 * between two round faces: the pipes of a tee or wye have the same radius and cross on one axis point, so their
 * surfaces touch where the seams cross, and the kernel loses the body there at some angles (50.35 or 42.55 degrees).
 * - Elbow: end A, the bend (end A's open ring turned about the bend axis) and end B.
 * - Tee and wye: both seams lie in planes at right angles, so one square corner cuts the opening out of the run
 *   and trims the branch to fit it.
 */

type Vec3 = { x: number; y: number; z: number };

const EPS = 1e-6;
const SEW_TOLERANCE = 1e-4;
/** How far the branch starts below the junction centre; the corner cut takes it away again. */
const BRANCH_ROOT = 1;

/** A hollow piece turned around `{ origin, axis }` from its outer and inner profile `(s along the axis, r)`. */
function hollowPiece(
  cad: OcctKernel,
  own: OwnShape,
  origin: Vec3,
  axis: Vec3,
  radial: Vec3,
  outer: PipeFittingProfilePoint[],
  inner: PipeFittingProfilePoint[],
): ShapeHandle {
  const section = [...outer, ...[...inner].reverse()].filter((pt, i, all) => {
    const prev = all[(i + all.length - 1) % all.length];
    return Math.abs(prev.s - pt.s) > EPS || Math.abs(prev.r - pt.r) > EPS;
  });
  const pts = section.map(({ s, r }): Vec3 => ({
    x: origin.x + axis.x * s + radial.x * r,
    y: origin.y + axis.y * s + radial.y * r,
    z: origin.z + axis.z * s + radial.z * r,
  }));
  const edges = pts.map((a, i) => own(cad.makeLineEdge(a, pts[(i + 1) % pts.length])));
  const face = own(cad.makeFace(own(cad.makeWire(edges))));
  return own(cad.revolve(face, { point: origin, direction: axis }, 2 * Math.PI));
}

/** The piece's faces, split into those on one of the joint planes and the rest. */
function splitAtJoint(
  cad: OcctKernel,
  own: OwnShape,
  piece: ShapeHandle,
  onJoint: (centre: Vec3) => boolean,
): { joint: ShapeHandle[]; rest: ShapeHandle[] } {
  const joint: ShapeHandle[] = [];
  const rest: ShapeHandle[] = [];
  for (const face of cad.getSubShapes(piece, "face").map(own)) {
    const isJoint = cad.surfaceType(face) === "plane" && onJoint(cad.getSurfaceCenterOfMass(face));
    (isJoint ? joint : rest).push(face);
  }
  return { joint, rest };
}

const near = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1e-3;

function sewOneSolid(cad: OcctKernel, own: OwnShape, faces: ShapeHandle[], what: string): ShapeHandle {
  const sewn = own(cad.sewAndSolidify(faces, SEW_TOLERANCE));
  const unified = own(cad.unifySameDomain(sewn));
  const solids = cad.isSolid(unified) ? [unified] : cad.getSubShapes(unified, "solid").map(own);
  if (solids.length !== 1) throw new Error(`The ${what} came out as ${solids.length} solids`);
  const solid = cad.getVolume(solids[0]) < 0 ? own(cad.reverseShape(solids[0])) : solids[0];
  if (!cad.isValid(solid)) throw new Error(`The ${what} is not a valid solid`);
  return solid;
}

/** An end's profile seen from the body: `s` runs from `start` (where the body begins) out to the rim. */
const outward = (profile: PipeFittingProfilePoint[], rimAt: number): PipeFittingProfilePoint[] =>
  [...profile].reverse().map((pt) => ({ s: rimAt - pt.s, r: pt.r }));

function elbowSolid(cad: OcctKernel, own: OwnShape, plan: PipeFittingPlan): ShapeHandle {
  const { xOffset, yOffset, bendRadius, angleRad } = plan;
  const { a, b } = plan.ends;
  const sinA = Math.sin(angleRad);
  const cosA = Math.cos(angleRad);
  const bendStart: Vec3 = { x: xOffset, y: yOffset + a.totalEndLength, z: 0 };
  const bendEnd: Vec3 = { x: xOffset + bendRadius * (1 - cosA), y: bendStart.y + bendRadius * sinA, z: 0 };

  const pieceA = hollowPiece(cad, own, { x: xOffset, y: yOffset, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, a.outerProfile, a.innerProfile);
  const endA = splitAtJoint(cad, own, pieceA, (centre) => near(centre, bendStart));
  if (endA.joint.length !== 1) throw new Error(`The pipe fitting elbow came out as ${endA.joint.length} solids`);

  const bendAxis = { point: { x: xOffset + bendRadius, y: bendStart.y, z: 0 }, direction: { x: 0, y: 0, z: -1 } };
  const bend = splitAtJoint(cad, own, own(cad.revolve(endA.joint[0], bendAxis, angleRad)), () => true);

  const pieceB = hollowPiece(
    cad, own, bendEnd, { x: sinA, y: cosA, z: 0 }, { x: cosA, y: -sinA, z: 0 },
    outward(b.outerProfile, b.totalEndLength), outward(b.innerProfile, b.totalEndLength),
  );
  const endB = splitAtJoint(cad, own, pieceB, (centre) => near(centre, bendEnd));
  return sewOneSolid(cad, own, [...endA.rest, ...bend.rest, ...endB.rest], "pipe fitting elbow");
}

function couplerSolid(cad: OcctKernel, own: OwnShape, plan: PipeFittingPlan): ShapeHandle {
  const { outerProfile, innerProfile } = couplerProfiles(plan);
  const revolved = hollowPiece(
    cad,
    own,
    { x: plan.xOffset, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 },
    { x: 1, y: 0, z: 0 },
    outerProfile,
    innerProfile,
  );
  const unified = own(cad.unifySameDomain(revolved));
  const solids = cad.isSolid(unified) ? [unified] : cad.getSubShapes(unified, "solid").map(own);
  if (solids.length !== 1) throw new Error(`The pipe fitting coupler came out as ${solids.length} solids`);
  const solid = cad.getVolume(solids[0]) < 0 ? own(cad.reverseShape(solids[0])) : solids[0];
  if (!cad.isValid(solid)) throw new Error("The pipe fitting coupler is not a valid solid");
  return solid;
}

function teeOrWyeSolid(cad: OcctKernel, own: OwnShape, plan: PipeFittingPlan): ShapeHandle {
  const { xOffset, junctionY, runHeight, branchTotalLength, angleRad, junctionAngleRad } = plan;
  const { a, b, c } = plan.ends;
  const sinJ = Math.sin(junctionAngleRad);
  const cosJ = Math.cos(junctionAngleRad);

  const run = hollowPiece(
    cad, own, { x: xOffset, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: -1, y: 0, z: 0 },
    [...a.outerProfile, ...outward(b.outerProfile, runHeight)],
    [...a.innerProfile, ...outward(b.innerProfile, runHeight)],
  );

  // The two seam planes: halfway between the branch collar and the run's lower part, and halfway to its upper part.
  const low = { x: Math.cos(junctionAngleRad / 2), y: -Math.sin(junctionAngleRad / 2) };
  const up = { x: -low.y, y: low.x };
  // Keep straight tee/wye corner reach identical to 1.219.0 so released STEP output stays byte-identical.
  const reach = plan.curvedBranch
    ? 2 * (runHeight + branchTotalLength + plan.width + plan.depth)
    : 2 * (runHeight + branchTotalLength + plan.depth);
  const at = (alongLow: number, alongUp: number): Vec3 => ({
    x: xOffset + low.x * alongLow + up.x * alongUp,
    y: junctionY + low.y * alongLow + up.y * alongUp,
    z: -reach,
  });
  const square = [at(0, 0), at(reach, 0), at(reach, reach), at(0, reach)];
  const squareEdges = square.map((p, i) => own(cad.makeLineEdge(p, square[(i + 1) % 4])));
  const corner = own(cad.extrude(own(cad.makeFace(own(cad.makeWire(squareEdges)))), 0, 0, 2 * reach));

  const onSeamPlane = (centre: Vec3) => {
    const x = centre.x - xOffset;
    const y = centre.y - junctionY;
    return Math.abs(x * low.x + y * low.y) < 1e-3 || Math.abs(x * up.x + y * up.y) < 1e-3;
  };
  const openRun = splitAtJoint(cad, own, own(cad.cut(run, corner)), onSeamPlane);

  if (!plan.curvedBranch) {
    const branch = hollowPiece(
      cad, own, { x: xOffset, y: junctionY, z: 0 }, { x: sinJ, y: cosJ, z: 0 }, { x: cosJ, y: -sinJ, z: 0 },
      [{ s: -BRANCH_ROOT, r: plan.bodyOuterRadius }, ...outward(c.outerProfile, branchTotalLength)],
      [{ s: -BRANCH_ROOT, r: plan.bodyInnerRadius }, ...outward(c.innerProfile, branchTotalLength)],
    );
    const trimmedBranch = splitAtJoint(cad, own, own(cad.intersect(branch, corner)), onSeamPlane);
    return sewOneSolid(cad, own, [...openRun.rest, ...trimmedBranch.rest], `pipe fitting ${plan.type}`);
  }

  // Curved branch: straight slanted collar trimmed by corner -> torus bend revolved from collar end annulus -> end C.
  const collar = hollowPiece(
    cad, own, { x: xOffset, y: junctionY, z: 0 }, { x: sinJ, y: cosJ, z: 0 }, { x: cosJ, y: -sinJ, z: 0 },
    [{ s: -BRANCH_ROOT, r: plan.bodyOuterRadius }, { s: plan.juncC, r: plan.bodyOuterRadius }],
    [{ s: -BRANCH_ROOT, r: plan.bodyInnerRadius }, { s: plan.juncC, r: plan.bodyInnerRadius }],
  );
  const trimmedCollar = own(cad.intersect(collar, corner));
  const bendStart: Vec3 = { x: xOffset + plan.bendStart[0], y: plan.bendStart[1], z: 0 };
  const collarEndFaces: ShapeHandle[] = [];
  const collarRest: ShapeHandle[] = [];
  for (const face of cad.getSubShapes(trimmedCollar, "face").map(own)) {
    if (cad.surfaceType(face) === "plane") {
      const centre = cad.getSurfaceCenterOfMass(face);
      if (onSeamPlane(centre)) continue;
      if (near(centre, bendStart)) {
        collarEndFaces.push(face);
        continue;
      }
    }
    collarRest.push(face);
  }
  if (collarEndFaces.length !== 1) {
    throw new Error(`The pipe fitting ${plan.type} curved branch came out with ${collarEndFaces.length} collar faces`);
  }

  const bendAxis = {
    point: { x: xOffset + plan.bendCenter[0], y: plan.bendCenter[1], z: 0 },
    direction: { x: 0, y: 0, z: -1 },
  };
  const bend = splitAtJoint(
    cad,
    own,
    own(cad.revolve(collarEndFaces[0], bendAxis, angleRad - junctionAngleRad)),
    () => true,
  );

  const sinOut = Math.sin(angleRad);
  const cosOut = Math.cos(angleRad);
  const bendEnd: Vec3 = { x: xOffset + plan.bendEnd[0], y: plan.bendEnd[1], z: 0 };
  const rimAt = plan.branchOutStraight + c.totalEndLength;
  const outerC = plan.branchOutStraight > EPS
    ? [{ s: 0, r: plan.bodyOuterRadius }, ...outward(c.outerProfile, rimAt)]
    : outward(c.outerProfile, rimAt);
  const innerC = plan.branchOutStraight > EPS
    ? [{ s: 0, r: plan.bodyInnerRadius }, ...outward(c.innerProfile, rimAt)]
    : outward(c.innerProfile, rimAt);
  const pieceC = hollowPiece(
    cad, own, bendEnd, { x: sinOut, y: cosOut, z: 0 }, { x: cosOut, y: -sinOut, z: 0 },
    outerC, innerC,
  );
  const endC = splitAtJoint(cad, own, pieceC, (centre) => near(centre, bendEnd));

  return sewOneSolid(cad, own, [...openRun.rest, ...collarRest, ...bend.rest, ...endC.rest], `pipe fitting ${plan.type}`);
}

/** Cross or double wye: cuts both mirrored branch wedges from the run (splitting it into two touching halves) and sews both branches. */
function crossOrDoubleWyeSolid(cad: OcctKernel, own: OwnShape, plan: PipeFittingPlan): ShapeHandle {
  const { xOffset, junctionY, runHeight, branchTotalLength, branchDTotalLength, angleRad } = plan;
  const { a, b, c, d } = plan.ends;
  const sinA = Math.sin(angleRad);
  const cosA = Math.cos(angleRad);

  const run = hollowPiece(
    cad, own, { x: xOffset, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: -1, y: 0, z: 0 },
    [...a.outerProfile, ...outward(b.outerProfile, runHeight)],
    [...a.innerProfile, ...outward(b.innerProfile, runHeight)],
  );

  const reach = 2 * (runHeight + Math.max(branchTotalLength, branchDTotalLength) + plan.width + plan.depth);
  const makeWedge = (sign: 1 | -1) => {
    const low = { x: sign * Math.cos(angleRad / 2), y: -Math.sin(angleRad / 2) };
    const up = { x: sign * Math.sin(angleRad / 2), y: Math.cos(angleRad / 2) };
    const at = (alongLow: number, alongUp: number): Vec3 => ({
      x: xOffset + low.x * alongLow + up.x * alongUp,
      y: junctionY + low.y * alongLow + up.y * alongUp,
      z: -reach,
    });
    const square = sign > 0
      ? [at(0, 0), at(reach, 0), at(reach, reach), at(0, reach)]
      : [at(0, 0), at(0, reach), at(reach, reach), at(reach, 0)];
    const edges = square.map((p, i) => own(cad.makeLineEdge(p, square[(i + 1) % 4])));
    const solid = own(cad.extrude(own(cad.makeFace(own(cad.makeWire(edges)))), 0, 0, 2 * reach));
    const onPlane = (centre: Vec3) => {
      const x = centre.x - xOffset;
      const y = centre.y - junctionY;
      return Math.abs(x * low.x + y * low.y) < 1e-3 || Math.abs(x * up.x + y * up.y) < 1e-3;
    };
    return { solid, onPlane };
  };

  const wedgeC = makeWedge(1);
  const wedgeD = makeWedge(-1);

  // Cutting both wedges splits the run into lower and upper pieces touching at (xOffset, junctionY, ±r); collect faces from both.
  const cutRunC = own(cad.cut(run, wedgeC.solid));
  const cutRunCD = own(cad.cut(cutRunC, wedgeD.solid));
  const openRun = splitAtJoint(cad, own, cutRunCD, (centre) => wedgeC.onPlane(centre) || wedgeD.onPlane(centre));

  const branchC = hollowPiece(
    cad, own, { x: xOffset, y: junctionY, z: 0 }, { x: sinA, y: cosA, z: 0 }, { x: cosA, y: -sinA, z: 0 },
    [{ s: -BRANCH_ROOT, r: plan.bodyOuterRadius }, ...outward(c.outerProfile, branchTotalLength)],
    [{ s: -BRANCH_ROOT, r: plan.bodyInnerRadius }, ...outward(c.innerProfile, branchTotalLength)],
  );
  const trimmedC = splitAtJoint(cad, own, own(cad.intersect(branchC, wedgeC.solid)), wedgeC.onPlane);

  const branchD = hollowPiece(
    cad, own, { x: xOffset, y: junctionY, z: 0 }, { x: -sinA, y: cosA, z: 0 }, { x: cosA, y: sinA, z: 0 },
    [{ s: -BRANCH_ROOT, r: plan.bodyOuterRadius }, ...outward(d.outerProfile, branchDTotalLength)],
    [{ s: -BRANCH_ROOT, r: plan.bodyInnerRadius }, ...outward(d.innerProfile, branchDTotalLength)],
  );
  const trimmedD = splitAtJoint(cad, own, own(cad.intersect(branchD, wedgeD.solid)), wedgeD.onPlane);

  return sewOneSolid(cad, own, [...openRun.rest, ...trimmedC.rest, ...trimmedD.rest], `pipe fitting ${plan.type}`);
}

/** Double elbow: builds both full mirrored elbows (A+B and A+C), clips each to its half-space across x = xOffset, drops the plane faces, and sews. */
function doubleElbowSolid(cad: OcctKernel, own: OwnShape, plan: PipeFittingPlan): ShapeHandle {
  const { xOffset, bendRadius, angleRad } = plan;
  const { a, b, c } = plan.ends;
  const sinA = Math.sin(angleRad);
  const cosA = Math.cos(angleRad);
  const bendStart: Vec3 = { x: xOffset, y: a.totalEndLength, z: 0 };
  const reach = 2 * (plan.width + plan.height + plan.depth + 20);
  const onMidPlane = (centre: Vec3) => Math.abs(centre.x - xOffset) < 1e-3;

  const halfFaces = (sign: 1 | -1, outEnd: PipeFittingEndPlan): ShapeHandle[] => {
    const pieceA = hollowPiece(
      cad, own, { x: xOffset, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 },
      a.outerProfile, a.innerProfile,
    );
    const endA = splitAtJoint(cad, own, pieceA, (centre) => near(centre, bendStart));
    if (endA.joint.length !== 1) throw new Error(`The pipe fitting double elbow came out with ${endA.joint.length} joint faces`);

    const bendAxis = {
      point: { x: xOffset + sign * bendRadius, y: bendStart.y, z: 0 },
      direction: { x: 0, y: 0, z: -sign },
    };
    const bend = splitAtJoint(cad, own, own(cad.revolve(endA.joint[0], bendAxis, angleRad)), () => true);

    const bendEnd: Vec3 = { x: xOffset + sign * bendRadius * (1 - cosA), y: bendStart.y + bendRadius * sinA, z: 0 };
    const pieceOut = hollowPiece(
      cad, own, bendEnd, { x: sign * sinA, y: cosA, z: 0 }, { x: cosA, y: -sign * sinA, z: 0 },
      outward(outEnd.outerProfile, outEnd.totalEndLength), outward(outEnd.innerProfile, outEnd.totalEndLength),
    );
    const endOut = splitAtJoint(cad, own, pieceOut, (centre) => near(centre, bendEnd));
    const fullElbow = sewOneSolid(cad, own, [...endA.rest, ...bend.rest, ...endOut.rest], "pipe fitting double elbow half");

    const halfBox = own(cad.makeBoxFromCorners(
      { x: sign > 0 ? xOffset : xOffset - reach, y: -reach, z: -reach },
      { x: sign > 0 ? xOffset + reach : xOffset, y: reach, z: reach },
    ));
    const clipped = own(cad.intersect(fullElbow, halfBox));
    return splitAtJoint(cad, own, clipped, onMidPlane).rest;
  };

  const rightFaces = halfFaces(1, b);
  const leftFaces = halfFaces(-1, c);
  return sewOneSolid(cad, own, [...rightFaces, ...leftFaces], "pipe fitting double elbow");
}

export function pipeFittingSolid(cad: OcctKernel, fields: PipeFittingFields = {}): ShapeHandle {
  return withSolidHandles(cad, (own) => {
    const plan = pipeFittingPlan(fields);
    if (plan.type === "elbow") return elbowSolid(cad, own, plan);
    if (plan.type === "coupler") return couplerSolid(cad, own, plan);
    if (plan.type === "doubleElbow") return doubleElbowSolid(cad, own, plan);
    if (pipeFittingHasEndD(plan.type)) return crossOrDoubleWyeSolid(cad, own, plan);
    return teeOrWyeSolid(cad, own, plan);
  });
}
