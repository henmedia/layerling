import * as THREE from "three";
import { multicolorChoiceOf } from "@/lib/groupColors";
import { meshForShape } from "@/lib/editorMeshCore";
import { quaternionForShape, readableEulerDegrees, rotationPatchFromQuaternion } from "@/lib/geometryRotation";
import { noteAnchorFromWorld, noteAnchorWorld } from "@/lib/noteAnchoring";
import { restoreGroupedChildren } from "@/lib/editorBooleans";
import type { PlacementWorkplane } from "@/lib/placementWorkplane";
import { facetOfCurvedSurface } from "@/lib/protractor";
import { carryShapePivot, nearestFaceTriangle, planarFaceTriangles, shapeIsTurned } from "@/lib/rotationPivot";
import { roundFaceTriangles } from "@/lib/roundFaceAxis";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { groupHeld, holdsShapeLock } from "@/lib/shapeLock";
import { cleanNearZero, cleanRotationDegrees, meshYawDegrees, shapeDepth, shapeHasShapeDeform, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneNote, WorkplaneShape } from "@/types/layerling";

/*
 * "Take as zero" (Discussion #2067): a mesh that was turned until it lay right keeps that turn in its
 * points, so its angles read 0 and its frame and handles stand along the plate again. Nothing moves.
 * "Align frame to face": the inverse — pick a flat face of a mesh or plain group, and the frame turns
 * to follow that face while the body itself stays where it stands.
 */

type Triple = { x: number; y: number; z: number };
type Point2 = { x: number; y: number };

export type AlignedFrame = {
  rotation: number;
  rotationX: number;
  rotationZ: number;
};

export type FrameFromFaceResult =
  | { ok: true; frame: AlignedFrame }
  | { ok: false; reason: "noFace" | "curved" };

/**
 * Whether the body is a plain mesh whose turn can go into its points. A shape with measures of its own, a group, text
 * and an exact body (STEP, Make exact) would lose what they are; paint, a texture, a wrap and edge work keep places in
 * the body's own frame.
 */
export function canTakeRotationAsZero(shape: WorkplaneShape) {
  return shape.kind === "mesh"
    && Boolean(shape.importedMesh && shape.importedMesh.positions.length >= 9 && !shape.importedMesh.brepStep)
    && !shape.groupedShapes?.length
    && !shape.cadBrep && !shape.cadPrimitiveFrame && !shape.parametricSource && !shape.energyChainPart
    && !shape.sketchProfile && !shape.sketchPose && !shape.imagePlate && !shape.previewOnly
    && !shape.edgeTreatments?.length && !shape.edgeTreatmentHistory?.length
    && !shape.paint?.length && !shape.surfaceTexture && !shape.cylinderWrap && !shape.moldOf
    && !shapeHasShapeDeform(shape);
}

/**
 * Whether the body is a plain group that can take its rotation as zero by being grouped again where it stands
 * (Discussion #2321): its parts keep their measures and come back turned the way they stand, and the new group's
 * frame lies along the plate. A locked group, a bundle, a hull, an intersection, a loft and a group with edge work,
 * paint, a texture, a wrap or a taper would lose what they are. A mirrored group is fine: its parts come back mirrored.
 */
export function canTakeGroupRotationAsZero(shape: WorkplaneShape) {
  // Grouping leaves a locked part out, so a group holding one is not built again.
  return (shape.groupedShapes?.length ?? 0) >= 2 && !shape.groupedShapes?.some((part) => part.locked)
    && (shape.groupOperation ?? "group") === "group"
    && !groupHeld(shape)
    // A part of locked shape inside: the group's box changes with its new frame, which the lock refuses on commit.
    && !holdsShapeLock(shape)
    // A QR code, SBC board, fan, folding handle or tool insert is made again from its card in its own frame: with the turn in its parts it would lose it.
    && !shape.layeredText && !shape.layeredIcon && !shape.qrCode && !shape.sbcBoard && !shape.fan && !shape.stepperMotor && !shape.linearRail && !shape.linearCarriage && !shape.foldingHandle && !shape.frenchCleat && !shape.drawerCabinet && !shape.energyChain && !shape.toolInsert && !shape.lightLetters
    && !shape.edgeTreatments?.length && !shape.edgeTreatmentHistory?.length
    && !shape.paint?.length && !shape.surfaceTexture && !shape.cylinderWrap && !shape.moldOf
    && !shape.previewOnly
    && !shapeHasShapeDeform(shape);
}

/** Whether the body's turn can be taken as zero: a plain mesh, or a plain group. */
export function canTakeAnyRotationAsZero(shape: WorkplaneShape) {
  return canTakeRotationAsZero(shape) || canTakeGroupRotationAsZero(shape);
}

const ZERO_FRAME: AlignedFrame = { rotation: 0, rotationX: 0, rotationZ: 0 };

function canonicalFrame(frame: AlignedFrame): AlignedFrame {
  return {
    rotation: cleanRotationDegrees(frame.rotation),
    rotationX: cleanRotationDegrees(frame.rotationX),
    rotationZ: cleanRotationDegrees(frame.rotationZ),
  };
}

/** The parts of a group where they stand, to be grouped again with a frame along the plate; null when it cannot be done. */
export function groupPartsForRotationAsZero(shape: WorkplaneShape): WorkplaneShape[] | null {
  if (!canTakeGroupRotationAsZero(shape) || !shapeIsTurned(shape)) return null;
  // A hidden group's parts come back shown: hidden, they were left out of the new cut and the group lost its body.
  const parts = restoreGroupedChildren(shape.hidden ? { ...shape, hidden: false } : shape);
  return parts.length ? parts : null;
}

/**
 * The parts of a plain group counter-rotated by `frame` around the group's middle, ready to be grouped again so the
 * rebuilt group's frame matches `frame` once turned back. Works even when the group currently reads 0/0/0.
 */
export function groupPartsForAlignedFrame(shape: WorkplaneShape, frame: AlignedFrame): { parts: WorkplaneShape[]; pivot: Triple; frame: AlignedFrame } | null {
  if (!canTakeGroupRotationAsZero(shape)) return null;
  const restored = restoreGroupedChildren(shape.hidden ? { ...shape, hidden: false } : shape);
  if (!restored.length) return null;
  const targetFrame = canonicalFrame(frame);
  const pivot: Triple = { x: shape.x, y: (shape.elevation ?? 0) + shape.height / 2, z: shape.z };
  if (targetFrame.rotation === 0 && targetFrame.rotationX === 0 && targetFrame.rotationZ === 0) {
    return { parts: restored, pivot, frame: targetFrame };
  }
  const pivotVec = new THREE.Vector3(pivot.x, pivot.y, pivot.z);
  const inverse = quaternionForShape(targetFrame).invert();
  const parts = restored.map((part) => {
    const center = new THREE.Vector3(part.x, (part.elevation ?? 0) + part.height / 2, part.z);
    const nextCenter = pivotVec.clone().add(center.sub(pivotVec).applyQuaternion(inverse));
    const euler = readableEulerDegrees(inverse.clone().multiply(quaternionForShape(part)));
    return {
      ...part,
      x: cleanNearZero(nextCenter.x, 1e-9),
      z: cleanNearZero(nextCenter.z, 1e-9),
      elevation: cleanNearZero(nextCenter.y - part.height / 2, 1e-9),
      rotation: cleanNearZero(euler.y, 1e-9),
      rotationX: cleanNearZero(euler.x, 1e-9),
      rotationZ: cleanNearZero(euler.z, 1e-9),
    };
  });
  return { parts, pivot, frame: targetFrame };
}

/**
 * The group built again from its parts, carrying what the group itself had: its id, so notes and the selection stay
 * with it, its name, colour, hole and pivot. A mirror of the group is in its parts now, and a taper of its own it cannot have.
 */
export function groupTakenAsZero(before: WorkplaneShape, rebuilt: WorkplaneShape): WorkplaneShape {
  return groupAlignedToFrame(before, rebuilt, ZERO_FRAME, { x: rebuilt.x, y: (rebuilt.elevation ?? 0) + rebuilt.height / 2, z: rebuilt.z });
}

/**
 * Turns a rebuilt group (built in the counter-rotated frame) back by `frame` around `pivot`, carrying everything
 * `before` had (id, name, colour, hole, pivot, pinned sizes) while dropping old formulas.
 */
export function groupAlignedToFrame(before: WorkplaneShape, rebuilt: WorkplaneShape, frame: AlignedFrame, pivot: Triple): WorkplaneShape {
  const targetFrame = canonicalFrame(frame);
  const turn = quaternionForShape(targetFrame);
  const pivotVec = new THREE.Vector3(pivot.x, pivot.y, pivot.z);
  const rebuiltCenter = new THREE.Vector3(rebuilt.x, (rebuilt.elevation ?? 0) + rebuilt.height / 2, rebuilt.z);
  const worldCenter = pivotVec.clone().add(rebuiltCenter.sub(pivotVec).applyQuaternion(turn));
  return carryShapePivot(before, carryPreservedShapeMetadata(before, {
    ...rebuilt,
    id: before.id,
    name: before.name,
    color: before.color,
    hole: before.hole || rebuilt.hole,
    transparent: before.transparent,
    hidden: before.hidden,
    groupResize: before.groupResize,
    edgeResizeMode: before.edgeResizeMode,
    supportRibFor: before.supportRibFor,
    breakawayBase: before.breakawayBase,
    stencilBridge: before.stencilBridge,
    groupOperation: "group",
    // Built again, the group is not a new one: it keeps the colours it showed (#1029).
    ...multicolorChoiceOf(before),
    // Its pinned sizes stay too (Discussions #2458, #2464).
    pinnedSizes: before.pinnedSizes,
    pinnedSelections: before.pinnedSelections,
    x: cleanNearZero(worldCenter.x, 1e-9),
    z: cleanNearZero(worldCenter.z, 1e-9),
    elevation: cleanNearZero(worldCenter.y - rebuilt.height / 2, 1e-9),
    rotation: targetFrame.rotation,
    rotationX: targetFrame.rotationX,
    rotationZ: targetFrame.rotationZ,
    formulas: undefined,
  }));
}

/** The body where it stands, with its turn in its mesh; null when it cannot be done or there is no turn. */
export function rotationTakenAsZero(shape: WorkplaneShape): WorkplaneShape | null {
  if (!shapeIsTurned(shape)) return null;
  return shapeAlignedToFrame(shape, ZERO_FRAME);
}

/**
 * Re-expresses a plain mesh in a new frame (`frame`) without moving any world vertex.
 * Works even when the shape currently has 0/0/0 rotation (e.g. a fresh split part).
 */
export function shapeAlignedToFrame(shape: WorkplaneShape, frame: AlignedFrame): WorkplaneShape | null {
  if (!canTakeRotationAsZero(shape)) return null;
  const mesh = meshForShape(shape);
  if (mesh.faces.length < 1) return null;

  const targetFrame = canonicalFrame(frame);
  const newTurn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(
    THREE.MathUtils.degToRad(targetFrame.rotationX),
    THREE.MathUtils.degToRad(targetFrame.rotation),
    THREE.MathUtils.degToRad(targetFrame.rotationZ),
    "XYZ",
  ));
  const inverseTurn = newTurn.clone().transpose();

  const box = new THREE.Box3();
  const point = new THREE.Vector3();
  const alignedVertices: Array<[number, number, number]> = new Array(mesh.vertices.length);
  for (let i = 0; i < mesh.vertices.length; i += 1) {
    const [x, y, z] = mesh.vertices[i];
    point.set(x, y, z).applyMatrix4(inverseTurn);
    alignedVertices[i] = [point.x, point.y, point.z];
    box.expandByPoint(point);
  }
  const size = box.getSize(new THREE.Vector3());
  if (![size.x, size.y, size.z].every((value) => Number.isFinite(value) && value > 0)) return null;
  const middle = box.getCenter(new THREE.Vector3());
  const worldCenter = middle.clone().applyMatrix4(newTurn);

  const positions: number[] = [];
  mesh.faces.forEach((face) => face.forEach((index) => {
    const [x, y, z] = alignedVertices[index];
    positions.push(x - middle.x, y - box.min.y, z - middle.z);
  }));

  // The place and size stay exact: rounding them would move or stretch the body a little.
  return carryShapePivot(shape, {
    ...shape,
    x: cleanNearZero(worldCenter.x, 1e-9),
    z: cleanNearZero(worldCenter.z, 1e-9),
    elevation: cleanNearZero(worldCenter.y - size.y / 2, 1e-9),
    width: size.x,
    depth: size.z,
    height: size.y,
    size: Math.max(size.x, size.z),
    rotation: targetFrame.rotation,
    rotationX: targetFrame.rotationX,
    rotationZ: targetFrame.rotationZ,
    mirrorX: undefined,
    mirrorY: undefined,
    mirrorZ: undefined,
    // Formulas were typed for the angles and measures it had before.
    formulas: undefined,
    cadDisplayEdges: undefined,
    cadDisplayEdgesVersion: undefined,
    energyChainPart: undefined,
    importedMesh: {
      positions,
      normals: turnedNormals(shape, inverseTurn),
      baseWidth: size.x,
      baseDepth: size.z,
      baseHeight: size.y,
      triangleCount: mesh.faces.length,
      sourceFormat: "json",
    },
  });
}

/** 2D convex hull (Andrew's monotone chain), returning counter-clockwise vertices. */
function convexHull2D(points: Point2[]): Point2[] {
  if (points.length <= 2) return points.slice();
  const sorted = points.slice().sort((a, b) => (a.x !== b.x ? a.x - b.x : a.y - b.y));
  const unique: Point2[] = [];
  for (const p of sorted) {
    const last = unique[unique.length - 1];
    if (!last || Math.abs(p.x - last.x) > 1e-9 || Math.abs(p.y - last.y) > 1e-9) {
      unique.push(p);
    }
  }
  if (unique.length <= 2) return unique;
  const cross = (o: Point2, a: Point2, b: Point2) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: Point2[] = [];
  for (const p of unique) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 1e-12) lower.pop();
    lower.push(p);
  }
  const upper: Point2[] = [];
  for (let i = unique.length - 1; i >= 0; i -= 1) {
    const p = unique[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 1e-12) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

/**
 * Computes the aligned frame (Euler angles) for a clicked flat face of a body:
 * - One axis lies along the face normal.
 * - The other two follow the minimum-area enclosing rectangle of the face's points (or, for a round face where
 *   every direction has nearly the same bounding area, the direction closest to the world / active workplane).
 * - Among the 24 right-handed axis assignments, picks the one closest to straight (0/0/0).
 */
export function frameAlignedToFace(
  positions: ArrayLike<number>,
  point: Triple,
  normal: Triple,
  workplane?: PlacementWorkplane,
): FrameFromFaceResult {
  const triangleCount = Math.floor(positions.length / 9);
  const n = new THREE.Vector3(normal.x, normal.y, normal.z);
  if (triangleCount === 0 || n.lengthSq() < 1e-12) return { ok: false, reason: "noFace" };
  n.normalize();

  const hit = nearestFaceTriangle(positions, point, n);
  if (hit < 0) return { ok: false, reason: "noFace" };
  const face = planarFaceTriangles(positions, hit);
  if (!face) return { ok: false, reason: "noFace" };
  if (face.triangles.length < 2 && facetOfCurvedSurface(positions, face.triangles)) {
    return { ok: false, reason: "curved" };
  }
  const wall = roundFaceTriangles(positions, hit);
  if (wall && wall.triangles.length > face.triangles.length) {
    return { ok: false, reason: "curved" };
  }

  // Area-weighted average normal of the planar face (oriented to match `n`).
  const faceNormal = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const edgeAB = new THREE.Vector3();
  const edgeAC = new THREE.Vector3();
  const triCross = new THREE.Vector3();
  for (const tri of face.triangles) {
    const o = tri * 9;
    a.set(positions[o], positions[o + 1], positions[o + 2]);
    b.set(positions[o + 3], positions[o + 4], positions[o + 5]);
    c.set(positions[o + 6], positions[o + 7], positions[o + 8]);
    edgeAB.subVectors(b, a);
    edgeAC.subVectors(c, a);
    triCross.crossVectors(edgeAB, edgeAC);
    if (triCross.dot(n) < 0) triCross.negate();
    faceNormal.add(triCross);
  }
  if (faceNormal.lengthSq() < 1e-18) faceNormal.copy(n);
  else faceNormal.normalize();

  // Reference axes in the face plane: prefer the placed workplane if given, otherwise world X/Z/Y.
  const refAxes = workplane
    ? [
      new THREE.Vector3(workplane.xAxis.x, workplane.xAxis.y, workplane.xAxis.z).normalize(),
      new THREE.Vector3(workplane.zAxis.x, workplane.zAxis.y, workplane.zAxis.z).normalize(),
      new THREE.Vector3(workplane.normal.x, workplane.normal.y, workplane.normal.z).normalize(),
    ]
    : [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)];

  let e1 = new THREE.Vector3();
  let bestRefLenSq = -1;
  for (const ref of refAxes) {
    const proj = ref.clone().addScaledVector(faceNormal, -ref.dot(faceNormal));
    const lenSq = proj.lengthSq();
    if (lenSq > bestRefLenSq + 1e-9) {
      bestRefLenSq = lenSq;
      e1 = proj;
    }
  }
  if (bestRefLenSq < 1e-12) {
    e1 = Math.abs(faceNormal.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    e1.addScaledVector(faceNormal, -e1.dot(faceNormal));
  }
  e1.normalize();
  const e2 = new THREE.Vector3().crossVectors(faceNormal, e1).normalize();

  // Project all vertices of the face onto (e1, e2) and compute the 2D convex hull.
  const pts2d: Point2[] = [];
  for (const tri of face.triangles) {
    const o = tri * 9;
    for (let k = 0; k < 3; k += 1) {
      const px = positions[o + k * 3];
      const py = positions[o + k * 3 + 1];
      const pz = positions[o + k * 3 + 2];
      pts2d.push({
        x: px * e1.x + py * e1.y + pz * e1.z,
        y: px * e2.x + py * e2.y + pz * e2.z,
      });
    }
  }
  const hull = convexHull2D(pts2d);

  // Find the minimum-area bounding rectangle direction in the (e1, e2) plane.
  let chosenDx = 1;
  let chosenDy = 0;
  if (hull.length >= 3) {
    const boxArea = (dx: number, dy: number) => {
      let minU = Infinity;
      let maxU = -Infinity;
      let minV = Infinity;
      let maxV = -Infinity;
      for (const p of hull) {
        const u = p.x * dx + p.y * dy;
        const v = -p.x * dy + p.y * dx;
        if (u < minU) minU = u;
        if (u > maxU) maxU = u;
        if (v < minV) minV = v;
        if (v > maxV) maxV = v;
      }
      return (maxU - minU) * (maxV - minV);
    };

    const candidates: Array<{ dx: number; dy: number; area: number; angle: number }> = [];
    let minArea = Infinity;
    let maxArea = 0;
    for (let i = 0; i < hull.length; i += 1) {
      const p0 = hull[i];
      const p1 = hull[(i + 1) % hull.length];
      const ex = p1.x - p0.x;
      const ey = p1.y - p0.y;
      const len = Math.hypot(ex, ey);
      if (len < 1e-9) continue;
      const dx = ex / len;
      const dy = ey / len;
      const area = boxArea(dx, dy);
      candidates.push({ dx, dy, area, angle: Math.atan2(dy, dx) });
      if (area < minArea) minArea = area;
      if (area > maxArea) maxArea = area;
    }

    if (candidates.length > 0 && minArea > 0) {
      // Sample mid-angles and +45° from each candidate so a square or regular polygon is not mistaken for a circle.
      for (let i = 0; i < candidates.length; i += 1) {
        const cur = candidates[i];
        const next = candidates[(i + 1) % candidates.length];
        const midAngle = cur.angle + Math.atan2(Math.sin(next.angle - cur.angle), Math.cos(next.angle - cur.angle)) * 0.5;
        const midArea = boxArea(Math.cos(midAngle), Math.sin(midAngle));
        if (midArea > maxArea) maxArea = midArea;
        const diagAngle = cur.angle + Math.PI / 4;
        const diagArea = boxArea(Math.cos(diagAngle), Math.sin(diagAngle));
        if (diagArea > maxArea) maxArea = diagArea;
      }

      // A round face (e.g. cylinder cap, >= 24 sides) has nearly identical bounding area in every direction.
      // Use the reference direction (1, 0) = e1 instead of an arbitrary facet edge.
      if (maxArea <= minArea * 1.02) {
        chosenDx = 1;
        chosenDy = 0;
      } else {
        // Among tied minimum-area edges, prefer the one closest to the reference axes (e1 / e2).
        let bestAlignment = -1;
        for (const cand of candidates) {
          if (cand.area > minArea * (1 + 1e-6)) continue;
          const alignment = Math.max(Math.abs(cand.dx), Math.abs(cand.dy));
          if (alignment > bestAlignment + 1e-9) {
            bestAlignment = alignment;
            chosenDx = cand.dx;
            chosenDy = cand.dy;
          }
        }
      }
    }
  }

  const axisB = e1.clone().multiplyScalar(chosenDx).addScaledVector(e2, chosenDy).normalize();
  const axisC = new THREE.Vector3().crossVectors(faceNormal, axisB).normalize();
  const axes = [faceNormal, axisB, axisC];

  // Pick the right-handed assignment of (ux, uy, uz) whose rotation is closest to straight (identity).
  const basisMatrix = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  let bestFrame: AlignedFrame = ZERO_FRAME;
  let bestTrace = -Infinity;
  let bestUp = -Infinity;
  let bestTilt = Infinity;
  let bestYaw = Infinity;

  for (let ix = 0; ix < 3; ix += 1) {
    for (const sx of [1, -1]) {
      const ux = axes[ix].clone().multiplyScalar(sx);
      for (let iy = 0; iy < 3; iy += 1) {
        if (iy === ix) continue;
        for (const sy of [1, -1]) {
          const uy = axes[iy].clone().multiplyScalar(sy);
          const uz = new THREE.Vector3().crossVectors(ux, uy);
          const trace = ux.x + uy.y + uz.z;
          const up = uy.y;
          basisMatrix.makeBasis(ux, uy, uz);
          quat.setFromRotationMatrix(basisMatrix);
          const euler = readableEulerDegrees(quat);
          const tilt = Math.abs(euler.x) + Math.abs(euler.z);
          const yaw = Math.abs(euler.y);

          const better = trace > bestTrace + 1e-7
            || (Math.abs(trace - bestTrace) <= 1e-7 && (
              up > bestUp + 1e-7
              || (Math.abs(up - bestUp) <= 1e-7 && (
                tilt < bestTilt - 1e-6
                || (Math.abs(tilt - bestTilt) <= 1e-6 && yaw < bestYaw - 1e-6)
              ))
            ));
          if (better) {
            bestTrace = trace;
            bestUp = up;
            bestTilt = tilt;
            bestYaw = yaw;
            bestFrame = rotationPatchFromQuaternion(quat);
          }
        }
      }
    }
  }

  return { ok: true, frame: bestFrame };
}

/** Convenience: align a plain mesh's frame directly to a picked flat face in world space. */
export function meshAlignedToFace(
  shape: WorkplaneShape,
  point: Triple,
  normal: Triple,
  workplane?: PlacementWorkplane,
): { ok: true; shape: WorkplaneShape; frame: AlignedFrame } | { ok: false; reason: "unsupported" | "noFace" | "curved" } {
  if (!canTakeRotationAsZero(shape)) return { ok: false, reason: "unsupported" };
  const mesh = meshForShape(shape);
  if (mesh.faces.length < 1) return { ok: false, reason: "noFace" };
  const positions = new Float64Array(mesh.faces.length * 9);
  let offset = 0;
  for (const [a, b, c] of mesh.faces) {
    const va = mesh.vertices[a];
    const vb = mesh.vertices[b];
    const vc = mesh.vertices[c];
    positions[offset++] = va[0]; positions[offset++] = va[1]; positions[offset++] = va[2];
    positions[offset++] = vb[0]; positions[offset++] = vb[1]; positions[offset++] = vb[2];
    positions[offset++] = vc[0]; positions[offset++] = vc[1]; positions[offset++] = vc[2];
  }
  const read = frameAlignedToFace(positions, point, normal, workplane);
  if (!read.ok) return read;
  const aligned = shapeAlignedToFrame(shape, read.frame);
  if (!aligned) return { ok: false, reason: "noFace" };
  return { ok: true, shape: aligned, frame: read.frame };
}

/** The mesh's own shading, turned with it into the new frame; undefined when it has none. */
function turnedNormals(shape: WorkplaneShape, inverseNewTurn?: THREE.Matrix4) {
  const mesh = shape.importedMesh;
  // meshForShape may turn the corners of a mirrored body's triangles round: its normals are made new.
  if (!mesh?.normals || mesh.normals.length !== mesh.positions.length || shape.mirrorX || shape.mirrorY || shape.mirrorZ) return undefined;
  const turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(
    THREE.MathUtils.degToRad(shape.rotationX ?? 0),
    THREE.MathUtils.degToRad(meshYawDegrees(shape)),
    THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
    "XYZ",
  ));
  if (inverseNewTurn) turn.premultiply(inverseNewTurn);
  // A stretched body's normals go with the inverse of the stretch.
  const stretch: Triple = { x: shapeWidth(shape) / mesh.baseWidth, y: shape.height / mesh.baseHeight, z: shapeDepth(shape) / mesh.baseDepth };
  const normals: number[] = [];
  const normal = new THREE.Vector3();
  for (let i = 0; i + 2 < mesh.normals.length; i += 3) {
    normal.set(mesh.normals[i] / stretch.x, mesh.normals[i + 1] / stretch.y, mesh.normals[i + 2] / stretch.z).normalize().transformDirection(turn);
    normals.push(normal.x, normal.y, normal.z);
  }
  return normals;
}

/** Notes pinned to the body stay on their spot while its frame changes under them. */
export function notesOnNewFrame(notes: WorkplaneNote[], before: WorkplaneShape, after: WorkplaneShape): WorkplaneNote[] {
  if (!notes.some((note) => note.anchor?.shapeId === before.id)) return notes;
  return notes.map((note) => note.anchor?.shapeId === before.id
    ? { ...note, anchor: { shapeId: after.id, normalized: noteAnchorFromWorld(after, noteAnchorWorld(before, note.anchor.normalized)) } }
    : note);
}

/**
 * The notes of a body built anew under its own id. Where the rebuild gave it another turn or mirror - an edge treatment
 * taken back gives a body its turn back, one laid again bakes the turn in - its own directions change under the pins, so
 * they are pinned again where they stood. With the same turn a pin stays the share of the body's size it was.
 */
export function notesOnRebuiltBody(notes: WorkplaneNote[], before: WorkplaneShape, after: WorkplaneShape): WorkplaneNote[] {
  const mirrored = (["mirrorX", "mirrorY", "mirrorZ"] as const).some((axis) => Boolean(before[axis]) !== Boolean(after[axis]));
  if (!mirrored && quaternionForShape(before).angleTo(quaternionForShape(after)) < 1e-6) return notes;
  return notesOnNewFrame(notes, before, after);
}
