import * as THREE from "three";
import { IndexedMesh } from "@/lib/enclosureMesh";
import { loadedManifoldRuntime, requestManifoldRuntime } from "@/lib/manifoldHandle";
import { pipeClampDoubleGeometry } from "@/lib/pipeClampDouble";
import { normalizePipeClampDiameter2, normalizePipeClampParts, pipeClampBoreSegments, pipeClampHexPoints, pipeClampPClipBoreSegments, pipeClampPlan, type PipeClampBoreSegment, type PipeClampFields, type PipeClampPlan } from "@/lib/pipeClampPlan";

/* The pipe clamp's display mesh; its measures are in pipeClampPlan.ts. */

export * from "@/lib/pipeClampPlan";

type Pt2 = { x: number; z: number };

/** Sample a circular arc around (0, 0) from `from` to `to` (radians), excluding endpoints. */
function sampleArc(radius: number, from: number, to: number, circleSides: number): Pt2[] {
  const span = Math.abs(to - from);
  const steps = Math.max(2, Math.ceil((span / (2 * Math.PI)) * circleSides));
  const points: Pt2[] = [];
  for (let i = 1; i < steps; i += 1) {
    const angle = from + ((to - from) * i) / steps;
    points.push({ x: radius * Math.cos(angle), z: radius * Math.sin(angle) });
  }
  return points;
}

/** Sample a list of bore segments into outline points, without the two end points (the caller has them). */
function boreOutlineFromSegments(rIn: number, segments: PipeClampBoreSegment[], circleSides: number): Pt2[] {
  const points: Pt2[] = [];
  segments.forEach((segment, index) => {
    if (segment.kind === "arc") {
      points.push(...sampleArc(rIn, segment.from, segment.to, circleSides));
      if (index < segments.length - 1) points.push({ x: rIn * Math.cos(segment.to), z: rIn * Math.sin(segment.to) });
    } else {
      points.push({ x: segment.to[0], z: segment.to[1] });
    }
  });
  return points;
}

/**
 * The bore from angle `from` to angle `to` as outline points, without the two end points (the caller has them): the
 * arc's samples, and where the clamp has flexible slots (Discussion #2725) their corners in between.
 */
function boreOutline(plan: PipeClampPlan, from: number, to: number, circleSides: number): Pt2[] {
  return boreOutlineFromSegments(plan.rIn, pipeClampBoreSegments(plan, from, to), circleSides);
}

/** Triangulate a 2D polygon with optional holes and push triangles to `mesh` with outward normal. */
function pushPlanarCap(
  mesh: IndexedMesh,
  outerIds: number[],
  outer2d: THREE.Vector2[],
  holeIdsList: number[][],
  hole2dList: THREE.Vector2[][],
  normal: [number, number, number],
) {
  const allIds = [...outerIds, ...holeIdsList.flat()];
  const tris = THREE.ShapeUtils.triangulateShape(outer2d, hole2dList);
  const p = mesh.positions;
  for (const [ia, ib, ic] of tris) {
    const a = allIds[ia], b = allIds[ib], c = allIds[ic];
    const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2];
    const bx = p[b * 3] - ax, by = p[b * 3 + 1] - ay, bz = p[b * 3 + 2] - az;
    const cx = p[c * 3] - ax, cy = p[c * 3 + 1] - ay, cz = p[c * 3 + 2] - az;
    const nx = by * cz - bz * cy;
    const ny = bz * cx - bx * cz;
    const nz = bx * cy - by * cx;
    if (nx * normal[0] + ny * normal[1] + nz * normal[2] >= 0) mesh.tri(a, b, c);
    else mesh.tri(a, c, b);
  }
}

/** Add a ring extrusion from y = 0 to y = H for a 2D outline, omitting vertical walls on open seam edges. */
function addRingExtrusion(
  mesh: IndexedMesh,
  outline: Pt2[],
  xShift: number,
  zShift: number,
  H: number,
  openSeamKey: (a: Pt2, b: Pt2) => boolean,
  seamVertices: Map<string, [number, number]>,
) {
  const keyOf = (pt: Pt2) => `${Math.round(pt.x * 1e5)},${Math.round(pt.z * 1e5)}`;
  const bottom: number[] = [];
  const top: number[] = [];
  const pts2d: THREE.Vector2[] = [];

  for (const pt of outline) {
    const b = mesh.point(pt.x + xShift, 0, pt.z + zShift);
    const t = mesh.point(pt.x + xShift, H, pt.z + zShift);
    bottom.push(b);
    top.push(t);
    pts2d.push(new THREE.Vector2(pt.x + xShift, pt.z + zShift));
    seamVertices.set(keyOf(pt), [b, t]);
  }

  // Top (+Y) and bottom (-Y) caps.
  pushPlanarCap(mesh, top, pts2d, [], [], [0, 1, 0]);
  pushPlanarCap(mesh, bottom, pts2d, [], [], [0, -1, 0]);

  // Side walls (skip open seam edges where ear blocks attach).
  const n = outline.length;
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    if (openSeamKey(outline[i], outline[j])) continue;
    mesh.quad(bottom[i], bottom[j], top[j], top[i]);
  }
}

/**
 * Add one rectangular ear block between z = seamZ and z = endZ, x between xInner and xOuter,
 * sharing its 4 seam vertices with the ring extrusion, with the clearance hole and optional pocket along X.
 */
function addEarBlock(
  mesh: IndexedMesh,
  plan: PipeClampPlan,
  side: -1 | 1,
  zSign: -1 | 1,
  seamVertices: Map<string, [number, number]>,
  holeSides: number,
) {
  const { halfGap, earOuterX, rOut, earOuterZ, zScrew, xShift, zShift, height: H, screwYs, fastener, sinkHead, nutPocket, headDepth, nutDepth } = plan;
  const seamRawZ = zSign * rOut;
  const endRawZ = zSign * earOuterZ;
  const seamZ = seamRawZ + zShift;
  const endZ = endRawZ + zShift;
  const screwZ = zSign * zScrew + zShift;

  const xInnerRaw = plan.parts === "strap" ? plan.rIn : side * halfGap;
  const xOuterRaw = plan.parts === "strap" ? plan.rIn - plan.earThickness : side * earOuterX;
  const xInner = xInnerRaw + xShift;
  const xOuter = xOuterRaw + xShift;
  const keyOf = (x: number, z: number) => `${Math.round(x * 1e5)},${Math.round(z * 1e5)}`;
  const [innerSeamB, innerSeamT] = seamVertices.get(keyOf(xInnerRaw, seamRawZ))!;
  const [outerSeamB, outerSeamT] = seamVertices.get(keyOf(xOuterRaw, seamRawZ))!;

  const innerEndB = mesh.point(xInner, 0, endZ);
  const innerEndT = mesh.point(xInner, H, endZ);
  const outerEndB = mesh.point(xOuter, 0, endZ);
  const outerEndT = mesh.point(xOuter, H, endZ);

  // Outer Z end face, top (+Y) face, bottom (-Y) face.
  mesh.quad(innerEndB, outerEndB, outerEndT, innerEndT);
  mesh.quad(innerSeamT, outerSeamT, outerEndT, innerEndT);
  mesh.quad(innerSeamB, innerEndB, outerEndB, outerSeamB);

  const rShaft = fastener.shaft / 2;
  const circleLoopAt = (x: number, r: number, yCentre: number) => {
    const ids: number[] = [];
    const pts: THREE.Vector2[] = [];
    for (let k = 0; k < holeSides; k += 1) {
      const a = (2 * Math.PI * k) / holeSides;
      const y = yCentre + r * Math.cos(a);
      const z = screwZ + r * Math.sin(a);
      ids.push(mesh.point(x, y, z));
      pts.push(new THREE.Vector2(y, z));
    }
    return { ids, pts };
  };

  const hexLoopAt = (x: number, yCentre: number) => {
    const raw = pipeClampHexPoints(yCentre, screwZ, fastener.nutAcrossFlats, fastener.nutAcrossCorners);
    const ids = raw.map(([y, z]) => mesh.point(x, y, z));
    const pts = raw.map(([y, z]) => new THREE.Vector2(y, z));
    return { ids, pts };
  };

  const connectRings = (ringA: number[], ringB: number[]) => {
    const m = ringA.length;
    for (let k = 0; k < m; k += 1) {
      const next = (k + 1) % m;
      mesh.quad(ringA[k], ringA[next], ringB[next], ringB[k]);
    }
  };

  // Inner X face (facing the gap, normal = -side along X) always has the clearance holes, one per row of screws.
  const innerShafts = screwYs.map((y) => circleLoopAt(xInner, rShaft, y));
  const innerRectIds = [innerSeamB, innerEndB, innerEndT, innerSeamT];
  const innerRect2d = [
    new THREE.Vector2(0, seamZ),
    new THREE.Vector2(0, endZ),
    new THREE.Vector2(H, endZ),
    new THREE.Vector2(H, seamZ),
  ];
  pushPlanarCap(mesh, innerRectIds, innerRect2d, innerShafts.map((loop) => loop.ids), innerShafts.map((loop) => loop.pts), [-side, 0, 0]);

  const outerRectIds = [outerSeamB, outerEndB, outerEndT, outerSeamT];
  const outerRect2d = [
    new THREE.Vector2(0, seamZ),
    new THREE.Vector2(0, endZ),
    new THREE.Vector2(H, endZ),
    new THREE.Vector2(H, seamZ),
  ];

  // Left ear (side === -1) holds the optional round head counterbore; right ear (side === +1) holds the optional hex nut pocket.
  if (side === -1 && sinkHead && headDepth > 0) {
    const xSeat = xOuter + headDepth; // towards gap (less negative X)
    const outerHeads = screwYs.map((y) => circleLoopAt(xOuter, fastener.headDiameter / 2, y));
    pushPlanarCap(mesh, outerRectIds, outerRect2d, outerHeads.map((loop) => loop.ids), outerHeads.map((loop) => loop.pts), [side, 0, 0]);
    screwYs.forEach((y, row) => {
      const seatHead = circleLoopAt(xSeat, fastener.headDiameter / 2, y);
      const seatShaft = circleLoopAt(xSeat, rShaft, y);
      connectRings(outerHeads[row].ids, seatHead.ids);
      pushPlanarCap(mesh, seatHead.ids, seatHead.pts, [seatShaft.ids], [seatShaft.pts], [side, 0, 0]);
      connectRings(seatShaft.ids, innerShafts[row].ids);
    });
  } else if (side === 1 && nutPocket && nutDepth > 0) {
    const xSeat = xOuter - nutDepth; // towards gap (smaller positive X)
    const outerNuts = screwYs.map((y) => hexLoopAt(xOuter, y));
    pushPlanarCap(mesh, outerRectIds, outerRect2d, outerNuts.map((loop) => loop.ids), outerNuts.map((loop) => loop.pts), [side, 0, 0]);
    screwYs.forEach((y, row) => {
      const seatNut = hexLoopAt(xSeat, y);
      const seatShaft = circleLoopAt(xSeat, rShaft, y);
      connectRings(outerNuts[row].ids, seatNut.ids);
      pushPlanarCap(mesh, seatNut.ids, seatNut.pts, [seatShaft.ids], [seatShaft.pts], [side, 0, 0]);
      connectRings(seatShaft.ids, innerShafts[row].ids);
    });
  } else {
    const outerShafts = screwYs.map((y) => circleLoopAt(xOuter, rShaft, y));
    pushPlanarCap(mesh, outerRectIds, outerRect2d, outerShafts.map((loop) => loop.ids), outerShafts.map((loop) => loop.pts), [side, 0, 0]);
    outerShafts.forEach((loop, row) => connectRings(loop.ids, innerShafts[row].ids));
  }
}

/** The wall strap's stand-off plate (Discussion #2730): a closed box of its own beside the strap, with the ears' clearance holes. */
function addSpacerPlate(mesh: IndexedMesh, plan: PipeClampPlan, holeSides: number) {
  const { spacer, xShift, zShift, height: H, screwYs, fastener } = plan;
  if (!spacer) return;
  const z0 = spacer.zMin + zShift;
  const z1 = spacer.zMax + zShift;
  const corners: Array<[number, number]> = [[0, z0], [0, z1], [H, z1], [H, z0]];
  const faceAt = (x: number, normalX: -1 | 1) => {
    const rim = corners.map(([y, z]) => mesh.point(x, y, z));
    const holes = spacer.screwZs.flatMap((screwZ) => screwYs.map((yScrew) => {
      const pts = Array.from({ length: holeSides }, (_, k) => {
        const a = (2 * Math.PI * k) / holeSides;
        return new THREE.Vector2(yScrew + (fastener.shaft / 2) * Math.cos(a), screwZ + zShift + (fastener.shaft / 2) * Math.sin(a));
      });
      return { pts, ids: pts.map((point) => mesh.point(x, point.x, point.y)) };
    }));
    pushPlanarCap(mesh, rim, corners.map(([y, z]) => new THREE.Vector2(y, z)), holes.map((hole) => hole.ids), holes.map((hole) => hole.pts), [normalX, 0, 0]);
    return [rim, ...holes.map((hole) => hole.ids)];
  };
  const near = faceAt(spacer.xNear + xShift, -1);
  const far = faceAt(spacer.xFar + xShift, 1);
  near.forEach((loop, l) => {
    loop.forEach((id, k) => {
      const next = (k + 1) % loop.length;
      mesh.quad(id, loop[next], far[l][next], far[l][k]);
    });
  });
}

/**
 * Add one rounded P-clip tab block between z = -rOut and z = -earOuterZ, x between xLeftRaw and xRightRaw,
 * sharing its 4 seam vertices with the ring extrusion, with rounded end corners and coaxial plain clearance holes.
 */
function addPClipTab(
  mesh: IndexedMesh,
  plan: PipeClampPlan,
  xLeftRaw: number,
  xRightRaw: number,
  seamVertices: Map<string, [number, number]>,
  circleSides: number,
  holeSides: number,
) {
  const { rOut, earOuterZ, zScrew, tabCornerRadius: rC, xShift, zShift, height: H, screwYs, fastener } = plan;
  const seamRawZ = -rOut;
  const seamZ = seamRawZ + zShift;
  const endZ = -earOuterZ + zShift;
  const zArc = endZ + rC;
  const screwZ = -zScrew + zShift;

  const xLeft = xLeftRaw + xShift;
  const xRight = xRightRaw + xShift;
  const keyOf = (x: number, z: number) => `${Math.round(x * 1e5)},${Math.round(z * 1e5)}`;
  const [leftSeamB, leftSeamT] = seamVertices.get(keyOf(xLeftRaw, seamRawZ))!;
  const [rightSeamB, rightSeamT] = seamVertices.get(keyOf(xRightRaw, seamRawZ))!;

  const cornerSteps = Math.max(4, Math.ceil(circleSides / 4));
  const midProfile: Array<[number, number]> = [];
  if (seamZ - zArc > 1e-6) midProfile.push([0, zArc]);
  for (let i = 1; i <= cornerSteps; i += 1) {
    const a = (Math.PI / 2) * (i / cornerSteps);
    midProfile.push([rC * (1 - Math.cos(a)), zArc - rC * Math.sin(a)]);
  }
  const hasFlatEnd = H - 2 * rC > 1e-6;
  for (let i = hasFlatEnd ? 0 : 1; i <= cornerSteps; i += 1) {
    const a = (Math.PI / 2) * (i / cornerSteps);
    midProfile.push([H - rC + rC * Math.sin(a), zArc - rC * Math.cos(a)]);
  }

  const leftIds: number[] = [leftSeamB];
  const rightIds: number[] = [rightSeamB];
  const pts2d: THREE.Vector2[] = [new THREE.Vector2(0, seamZ)];
  for (const [y, z] of midProfile) {
    leftIds.push(mesh.point(xLeft, y, z));
    rightIds.push(mesh.point(xRight, y, z));
    pts2d.push(new THREE.Vector2(y, z));
  }
  leftIds.push(leftSeamT);
  rightIds.push(rightSeamT);
  pts2d.push(new THREE.Vector2(H, seamZ));

  const rShaft = fastener.shaft / 2;
  const circleLoopAt = (x: number, yCentre: number) => {
    const ids: number[] = [];
    const pts: THREE.Vector2[] = [];
    for (let k = 0; k < holeSides; k += 1) {
      const a = (2 * Math.PI * k) / holeSides;
      const y = yCentre + rShaft * Math.cos(a);
      const z = screwZ + rShaft * Math.sin(a);
      ids.push(mesh.point(x, y, z));
      pts.push(new THREE.Vector2(y, z));
    }
    return { ids, pts };
  };

  const leftHoles = screwYs.map((y) => circleLoopAt(xLeft, y));
  const rightHoles = screwYs.map((y) => circleLoopAt(xRight, y));
  pushPlanarCap(mesh, leftIds, pts2d, leftHoles.map((h) => h.ids), leftHoles.map((h) => h.pts), [-1, 0, 0]);
  pushPlanarCap(mesh, rightIds, pts2d, rightHoles.map((h) => h.ids), rightHoles.map((h) => h.pts), [1, 0, 0]);

  // Perimeter walls around bottom, rounded end and top (skip closing edge at z = seamZ, which opens into the ring).
  for (let k = 0; k < leftIds.length - 1; k += 1) {
    mesh.quad(leftIds[k], leftIds[k + 1], rightIds[k + 1], rightIds[k]);
  }

  // Clearance hole cylinder walls through the tab.
  leftHoles.forEach((lh, row) => {
    const rh = rightHoles[row];
    for (let k = 0; k < holeSides; k += 1) {
      const next = (k + 1) % holeSides;
      mesh.quad(lh.ids[k], rh.ids[k], rh.ids[next], lh.ids[next]);
    }
  });
}

/** Build the closed, watertight display mesh for the pipe clamp (standing on y = 0, centred in x and z). */
export function pipeClampMesh(fields: PipeClampFields, sides = 64) {
  const plan = pipeClampPlan(fields);
  const { rIn, rOut, halfGap, earOuterX, xShift, zShift, height: H, parts } = plan;
  const mesh = new IndexedMesh();
  const circleSides = Math.max(24, Math.round(sides));
  const holeSides = Math.max(16, Math.round(circleSides / 2));

  const zIn = Math.sqrt(Math.max(0, rIn * rIn - halfGap * halfGap));
  const isSeamAt = (targetZ: number) => (a: Pt2, b: Pt2) =>
    Math.abs(a.z - targetZ) < 1e-6 &&
    Math.abs(b.z - targetZ) < 1e-6 &&
    Math.abs(Math.abs(a.x) - halfGap) < 1e-6 !== Math.abs(Math.abs(b.x) - halfGap) < 1e-6;

  if (parts === "onePiece") {
    const seamVertices = new Map<string, [number, number]>();
    const outline: Pt2[] = [];
    // Right gap wall to seam at z = -rOut, then open seam across right ear to x = earOuterX.
    outline.push({ x: halfGap, z: -zIn });
    outline.push({ x: halfGap, z: -rOut });
    outline.push({ x: earOuterX, z: -rOut });

    if (earOuterX < rOut - 1e-3) {
      const zJoin = Math.sqrt(rOut * rOut - earOuterX * earOuterX);
      const aRight = Math.atan2(-zJoin, earOuterX);
      const aLeft = Math.atan2(-zJoin, -earOuterX) + 2 * Math.PI;
      outline.push({ x: earOuterX, z: -zJoin });
      outline.push(...sampleArc(rOut, aRight, aLeft, circleSides));
      outline.push({ x: -earOuterX, z: -zJoin });
    } else if (earOuterX > rOut + 1e-3) {
      const alpha = Math.acos(rOut / earOuterX);
      outline.push({ x: earOuterX, z: 0 });
      outline.push({ x: rOut * Math.cos(alpha), z: rOut * Math.sin(alpha) });
      outline.push(...sampleArc(rOut, alpha, Math.PI - alpha, circleSides));
      outline.push({ x: -rOut * Math.cos(alpha), z: rOut * Math.sin(alpha) });
      outline.push({ x: -earOuterX, z: 0 });
    } else {
      outline.push({ x: rOut, z: 0 });
      outline.push(...sampleArc(rOut, 0, Math.PI, circleSides));
      outline.push({ x: -rOut, z: 0 });
    }

    // Left ear seam back to left gap wall, down to inner bore, and inner bore arc back to right gap wall.
    outline.push({ x: -earOuterX, z: -rOut });
    outline.push({ x: -halfGap, z: -rOut });
    outline.push({ x: -halfGap, z: -zIn });
    const aInLeft = Math.atan2(-zIn, -halfGap) + 2 * Math.PI;
    const aInRight = Math.atan2(-zIn, halfGap);
    outline.push(...boreOutline(plan, aInLeft, aInRight, circleSides));

    addRingExtrusion(mesh, outline, xShift, zShift, H, isSeamAt(-rOut), seamVertices);
    addEarBlock(mesh, plan, -1, -1, seamVertices, holeSides);
    addEarBlock(mesh, plan, 1, -1, seamVertices, holeSides);
  } else if (parts === "strap") {
    // Wall strap (Discussion #2648): wall plane tangent to the pipe bore at x = +rIn, 180° arch on the -X side,
    // straight legs from x = 0 to the wall plane, and wall-mounting ear(s) at z = ±rOut..±earOuterZ (or +Z only when singleEar is on).
    const xWall = rIn;
    const xEarOuter = rIn - plan.earThickness;
    const isStrapSeamAt = (targetZ: number) => (a: Pt2, b: Pt2) =>
      Math.abs(a.z - targetZ) < 1e-6 &&
      Math.abs(b.z - targetZ) < 1e-6 &&
      ((Math.abs(a.x - xWall) < 1e-6 && Math.abs(b.x - xEarOuter) < 1e-6) ||
        (Math.abs(b.x - xWall) < 1e-6 && Math.abs(a.x - xEarOuter) < 1e-6));
    const openSeam = plan.singleEar
      ? isStrapSeamAt(rOut)
      : (a: Pt2, b: Pt2) => isStrapSeamAt(-rOut)(a, b) || isStrapSeamAt(rOut)(a, b);
    const seamVertices = new Map<string, [number, number]>();
    const outline: Pt2[] = [];

    outline.push({ x: xWall, z: -rOut });
    if (plan.singleEar) {
      // No ear on the -Z side: the straight leg ends square at the wall plane and meets the outer arch at x = 0.
      outline.push({ x: 0, z: -rOut });
      if (xEarOuter > 1e-4) {
        outline.push(...sampleArc(rOut, 1.5 * Math.PI, 0.5 * Math.PI, circleSides));
        outline.push({ x: 0, z: rOut });
      } else if (xEarOuter > -rOut + 1e-3) {
        if (xEarOuter < -1e-4) {
          const zJoin = Math.sqrt(rOut * rOut - xEarOuter * xEarOuter);
          const aOut = Math.atan2(zJoin, -xEarOuter);
          outline.push(...sampleArc(rOut, 1.5 * Math.PI, Math.PI - aOut, circleSides));
          outline.push({ x: xEarOuter, z: zJoin });
        } else {
          outline.push(...sampleArc(rOut, 1.5 * Math.PI, 0.5 * Math.PI, circleSides));
        }
      } else {
        outline.push(...sampleArc(rOut, 1.5 * Math.PI, Math.PI, circleSides));
        outline.push({ x: -rOut, z: 0 });
        if (xEarOuter < -rOut - 1e-3) outline.push({ x: xEarOuter, z: 0 });
      }
    } else {
      outline.push({ x: xEarOuter, z: -rOut });
      if (xEarOuter > 1e-4) {
        outline.push({ x: 0, z: -rOut });
        outline.push(...sampleArc(rOut, 1.5 * Math.PI, 0.5 * Math.PI, circleSides));
        outline.push({ x: 0, z: rOut });
      } else if (xEarOuter > -rOut + 1e-3) {
        if (xEarOuter < -1e-4) {
          const zJoin = Math.sqrt(rOut * rOut - xEarOuter * xEarOuter);
          const aOut = Math.atan2(zJoin, -xEarOuter);
          outline.push({ x: xEarOuter, z: -zJoin });
          outline.push(...sampleArc(rOut, Math.PI + aOut, Math.PI - aOut, circleSides));
          outline.push({ x: xEarOuter, z: zJoin });
        } else {
          outline.push(...sampleArc(rOut, 1.5 * Math.PI, 0.5 * Math.PI, circleSides));
        }
      }
    }
    outline.push({ x: xEarOuter, z: rOut });
    outline.push({ x: xWall, z: rOut });
    outline.push({ x: xWall, z: rIn });
    outline.push({ x: 0, z: rIn });
    outline.push(...boreOutline(plan, 0.5 * Math.PI, 1.5 * Math.PI, circleSides));
    outline.push({ x: 0, z: -rIn });
    outline.push({ x: xWall, z: -rIn });

    addRingExtrusion(mesh, outline, xShift, zShift, H, openSeam, seamVertices);
    if (!plan.singleEar) addEarBlock(mesh, plan, -1, -1, seamVertices, holeSides);
    addEarBlock(mesh, plan, -1, 1, seamVertices, holeSides);
    addSpacerPlate(mesh, plan, holeSides);
  } else if (parts === "pClip") {
    // P-clip (Discussion #2648): full ring with wall plane at x = +rOut, slit rIn - gap < x < rIn (z < 0),
    // lower tab in [rIn, rOut] and upper tab in [rIn - gap - wall, rIn - gap], both extending to -earOuterZ with rounded ends.
    const xUIn = rIn - plan.gap;
    const xUOut = rIn - plan.gap - plan.wall;
    const zUIn = -Math.sqrt(Math.max(0, rIn * rIn - xUIn * xUIn));
    const zUOut = -Math.sqrt(Math.max(0, rOut * rOut - xUOut * xUOut));
    const aUOut = Math.atan2(zUOut, xUOut) + 2 * Math.PI;
    const isTabSeam = (x0: number, x1: number) => (a: Pt2, b: Pt2) =>
      Math.abs(a.z + rOut) < 1e-6 &&
      Math.abs(b.z + rOut) < 1e-6 &&
      ((Math.abs(a.x - x0) < 1e-6 && Math.abs(b.x - x1) < 1e-6) ||
        (Math.abs(b.x - x0) < 1e-6 && Math.abs(a.x - x1) < 1e-6));
    const openSeam = (a: Pt2, b: Pt2) => isTabSeam(rIn, rOut)(a, b) || isTabSeam(xUOut, xUIn)(a, b);
    const seamVertices = new Map<string, [number, number]>();
    const outline: Pt2[] = [];

    outline.push({ x: rIn, z: 0 });
    outline.push({ x: rIn, z: -rOut });
    outline.push({ x: rOut, z: -rOut });
    outline.push({ x: rOut, z: 0 });
    outline.push(...sampleArc(rOut, 0, aUOut, circleSides));
    if (zUOut > -rOut + 1e-6) outline.push({ x: xUOut, z: zUOut });
    outline.push({ x: xUOut, z: -rOut });
    outline.push({ x: xUIn, z: -rOut });
    outline.push({ x: xUIn, z: zUIn });
    outline.push(...boreOutlineFromSegments(rIn, pipeClampPClipBoreSegments(plan), circleSides));

    addRingExtrusion(mesh, outline, xShift, zShift, H, openSeam, seamVertices);
    addPClipTab(mesh, plan, rIn, rOut, seamVertices, circleSides, holeSides);
    addPClipTab(mesh, plan, xUOut, xUIn, seamVertices, circleSides, holeSides);
  } else {
    // Two separate halves (side = -1 and +1).
    const aIn = Math.atan2(zIn, halfGap);
    const openSeam = (a: Pt2, b: Pt2) => isSeamAt(-rOut)(a, b) || isSeamAt(rOut)(a, b);
    for (const side of [-1, 1] as const) {
      const seamVertices = new Map<string, [number, number]>();
      const outline: Pt2[] = [];
      outline.push({ x: side * halfGap, z: -rOut });
      outline.push({ x: side * earOuterX, z: -rOut });
      if (earOuterX < rOut - 1e-3) {
        const zJoin = Math.sqrt(rOut * rOut - earOuterX * earOuterX);
        const aOut = Math.atan2(zJoin, earOuterX);
        outline.push({ x: side * earOuterX, z: -zJoin });
        if (side === 1) outline.push(...sampleArc(rOut, -aOut, aOut, circleSides));
        else outline.push(...sampleArc(rOut, Math.PI + aOut, Math.PI - aOut, circleSides));
        outline.push({ x: side * earOuterX, z: zJoin });
      }
      outline.push({ x: side * earOuterX, z: rOut });
      outline.push({ x: side * halfGap, z: rOut });
      outline.push({ x: side * halfGap, z: zIn });
      if (side === 1) outline.push(...boreOutline(plan, aIn, -aIn, circleSides));
      else outline.push(...boreOutline(plan, Math.PI - aIn, Math.PI + aIn, circleSides));
      outline.push({ x: side * halfGap, z: -zIn });

      addRingExtrusion(mesh, outline, xShift, zShift, H, openSeam, seamVertices);
      addEarBlock(mesh, plan, side, -1, seamVertices, holeSides);
      addEarBlock(mesh, plan, side, 1, seamVertices, holeSides);
    }
  }

  return { mesh, plan };
}

/**
 * Whether the clamp is built by Manifold, so that it is drawn again once Manifold has loaded: the clamp for two pipes
 * (Discussion #2613). Until then, and where Manifold cannot build it, the first ring is drawn alone.
 */
export function pipeClampNeedsKernel(fields: PipeClampFields) {
  const parts = normalizePipeClampParts(fields.pipeClampParts);
  return parts !== "strap" && parts !== "pClip" && normalizePipeClampDiameter2(fields.pipeClampDiameter2) > 0;
}

export function createPipeClampGeometry(fields: PipeClampFields, sides = 64): THREE.BufferGeometry {
  if (pipeClampNeedsKernel(fields)) {
    const runtime = loadedManifoldRuntime();
    if (!runtime) requestManifoldRuntime();
    else {
      const double = pipeClampDoubleGeometry(runtime, pipeClampPlan(fields), sides);
      if (double) return double;
    }
    return pipeClampMesh({ ...fields, pipeClampDiameter2: 0 }, sides).mesh.geometry(30);
  }
  return pipeClampMesh(fields, sides).mesh.geometry(30);
}
