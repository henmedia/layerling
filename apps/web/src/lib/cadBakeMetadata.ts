import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";
import type { CadModifierPrimitivePart } from "@/lib/cadModifierTypes";
import { meshYawDegrees, mirrorSign, preservesEdgeTreatmentSize, resizedImportedCoordinates, shapeDepth, shapeHasShapeDeform, shapeWidth } from "@/lib/workplaneShapes";
import { drawnRound, ROUND_FROM_SIDES, ROUND_FROM_SPHERE_STEPS, ROUND_FROM_TORUS_SIDES, ROUND_FROM_TORUS_STEPS } from "@/lib/roundness";
import { shapeDrillPointAngle } from "@/lib/drillPoint";
import { shapeCornerReliefDiameter } from "@/lib/cornerRelief";
import { shapeBoxFrame } from "@/lib/boxFrame";
import { shapeCylinderSlice } from "@/lib/cylinderAngle";
import { torusTessellation } from "@/lib/torusTessellation";
import { roundSideCount } from "@/lib/roundSideCount";
import { sphereTessellation } from "@/lib/sphereTessellation";
import { MAX_TORUS_ANGLE, normalizeTorusAngle, torusCavityRadius, torusTubeRatio, torusTubeThickness } from "@/lib/torusShape";

export type BakedCadMetadataFrame = {
  centerX: number;
  minY: number;
  centerZ: number;
  width: number;
  depth: number;
  height: number;
  yawDegrees: number;
};

export function cadTransformToMatrix(transform: number[] | undefined) {
  if (!transform || transform.length !== 12 || !transform.every(Number.isFinite)) {
    return new THREE.Matrix4();
  }

  return new THREE.Matrix4().set(
    transform[0], transform[1], transform[2], transform[3],
    transform[4], transform[5], transform[6], transform[7],
    transform[8], transform[9], transform[10], transform[11],
    0, 0, 0, 1,
  );
}

export function cadTransformFromMatrix(matrix: THREE.Matrix4) {
  const elements = matrix.elements;
  return [
    elements[0], elements[4], elements[8], elements[12],
    elements[1], elements[5], elements[9], elements[13],
    elements[2], elements[6], elements[10], elements[14],
  ];
}

function isIdentityCadTransform(transform: number[]) {
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  return transform.every((value, index) => Math.abs(value - identity[index]) < 1e-9);
}

function allFinitePositive(values: number[]) {
  return values.every((value) => Number.isFinite(value) && value > 0);
}

/**
 * The exact body a STEP import brought along, placed where the shape stands,
 * or null. The importer keeps it in the shape's own frame - centred in x and
 * z, its bottom at y = 0, at the size it came in - so it takes the same
 * resize, mirror, turn and lift that transformMesh gives the display mesh.
 * A taper, twist or lean, or a resize that keeps treated edges their size,
 * bends the mesh in ways no transform does: those keep the mesh.
 */
export function importedStepPartForShape(shape: WorkplaneShape): { step: string; brepTransform?: number[] } | null {
  const mesh = shape.importedMesh;
  const step = mesh?.brepStep;
  if (shape.kind !== "mesh" || !mesh || !step || shape.cadBrep || shape.groupedShapes?.length) return null;
  if (shapeHasShapeDeform(shape) || preservesEdgeTreatmentSize(shape)) return null;
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  const height = shape.height;
  if (!allFinitePositive([width, depth, height, mesh.baseWidth, mesh.baseDepth, mesh.baseHeight])) return null;
  const centerY = height / 2;
  const matrix = new THREE.Matrix4()
    .makeTranslation(shape.x, (shape.elevation ?? 0) + centerY, shape.z)
    .multiply(new THREE.Matrix4().makeRotationFromEuler(
      new THREE.Euler(
        THREE.MathUtils.degToRad(shape.rotationX ?? 0),
        THREE.MathUtils.degToRad(meshYawDegrees(shape)),
        THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
        "XYZ",
      ),
    ))
    .multiply(new THREE.Matrix4().makeScale(mirrorSign(shape.mirrorX), mirrorSign(shape.mirrorY), mirrorSign(shape.mirrorZ)))
    .multiply(new THREE.Matrix4().makeTranslation(0, -centerY, 0))
    .multiply(new THREE.Matrix4().makeScale(width / mesh.baseWidth, height / mesh.baseHeight, depth / mesh.baseDepth));
  const transform = cadTransformFromMatrix(matrix);
  return { step, brepTransform: isIdentityCadTransform(transform) ? undefined : transform };
}

export function cadModifierPrimitiveForAnalyticShape(shape: WorkplaneShape): CadModifierPrimitivePart | null {
  if (shape.importedMesh || shape.groupedShapes?.length || shapeHasShapeDeform(shape)) {
    return null;
  }

  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  const height = shape.height;
  if (!allFinitePositive([width, depth, height])) {
    return null;
  }

  const centerY = height / 2;
  const matrix = new THREE.Matrix4()
    .makeTranslation(shape.x, (shape.elevation ?? 0) + centerY, shape.z)
    .multiply(new THREE.Matrix4().makeRotationFromEuler(
      new THREE.Euler(
        THREE.MathUtils.degToRad(shape.rotationX ?? 0),
        THREE.MathUtils.degToRad(shape.rotation ?? 0),
        THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
        "XYZ",
      ),
    ))
    .multiply(new THREE.Matrix4().makeScale(mirrorSign(shape.mirrorX), mirrorSign(shape.mirrorY), mirrorSign(shape.mirrorZ)))
    .multiply(new THREE.Matrix4().makeTranslation(0, -centerY, 0));

  const transform = cadTransformFromMatrix(matrix);
  const finalTransform = isIdentityCadTransform(transform) ? undefined : transform;

  if (shape.kind === "box") {
    // A box hole with corner relief (Discussion #2296) is its outline pushed up (cadProfileExtrusion.ts).
    if (shapeCornerReliefDiameter(shape) > 0) return null;
    // A box with a rounded radius (only older files carry one) is drawn round: it keeps its mesh.
    if ((shape.radius ?? 0) > 0) return null;
    // An open frame stays the kernel's box, with the opening cut through it in all three directions.
    const frame = shapeBoxFrame(shape);
    return {
      kind: "box",
      width,
      depth,
      height,
      ...(frame ? { frame } : {}),
      transform: finalTransform,
    };
  }

  // A Rounded box made a frame is the kernel's frame too, its outline rounded at the corners.
  if (shape.kind === "roundedBox") {
    const frame = shapeBoxFrame(shape);
    if (frame) return { kind: "box", width, depth, height, frame, transform: finalTransform };
  }

  if (shape.kind === "cylinder") {
    // A drilled hole ends in a cone (Discussion #621): it is turned from its section in cadProfileExtrusion.ts.
    if (Math.abs(width - depth) > 1e-4 || shapeDrillPointAngle(shape) !== undefined) {
      return null;
    }
    // A slice of a cylinder is its outline pushed up (cadProfileExtrusion.ts).
    if (shapeCylinderSlice(shape) !== undefined) return null;
    // A cylinder drawn with few sides is a prism (a hexagon bar, say), not a
    // round cylinder: cadProfileExtrusion.ts builds it from the display's corners.
    if (!drawnRound(shape.sides, ROUND_FROM_SIDES, Math.round(roundSideCount(shape.sides, width, depth)), width, depth)) {
      return null;
    }
    const radius = width / 2;
    if (!Number.isFinite(radius) || radius <= 0) {
      return null;
    }
    return {
      kind: "cylinder",
      radius,
      width,
      depth,
      height,
      transform: finalTransform,
    };
  }

  if (shape.kind === "cone") {
    if (Math.abs(width - depth) > 1e-4) {
      return null;
    }
    // A base radius of 0 is a cone standing on its tip, as its mesh is drawn (THREE.CylinderGeometry(top, 0)): the
    // top radius then counts in millimetres. Taken as "no base radius" it became a full cylinder of the width.
    const baseRadius = shape.baseRadius === 0 ? 0 : width / 2;
    const topScale = shape.baseRadius ? (shape.topRadius ?? 0) / shape.baseRadius : 0;
    const topRadius = Math.max(0, shape.baseRadius ? baseRadius * topScale : (shape.topRadius ?? 0));
    if (!Number.isFinite(baseRadius) || baseRadius < 0 || !Number.isFinite(topRadius) || topRadius < 0 || !(baseRadius > 0 || topRadius > 0)) {
      return null;
    }
    // Drawn with few sides it is a pyramid, and its display mesh already has the flat faces.
    const widest = Math.max(baseRadius, topRadius) * 2;
    if (!drawnRound(shape.sides, ROUND_FROM_SIDES, Math.floor(roundSideCount(shape.sides, width, depth)), widest, widest)) {
      return null;
    }
    return {
      kind: "cone",
      baseRadius,
      topRadius,
      width,
      depth,
      height,
      transform: finalTransform,
    };
  }

  if (shape.kind === "sphere") {
    if (Math.abs(width - depth) > 0.05 || Math.abs(depth - height) > 0.05) {
      return null;
    }
    const radius = width / 2;
    if (!Number.isFinite(radius) || radius <= 0) {
      return null;
    }
    // A ball of few steps is drawn faceted, like a cylinder of few sides.
    if (!drawnRound(shape.steps, ROUND_FROM_SPHERE_STEPS, sphereTessellation(shape.steps).widthSegments, width, width)) {
      return null;
    }
    const centeredMatrix = new THREE.Matrix4()
      .makeTranslation(shape.x, (shape.elevation ?? 0) + centerY, shape.z)
      .multiply(new THREE.Matrix4().makeRotationFromEuler(
        new THREE.Euler(
          THREE.MathUtils.degToRad(shape.rotationX ?? 0),
          THREE.MathUtils.degToRad(shape.rotation ?? 0),
          THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
          "XYZ",
        ),
      ))
      .multiply(new THREE.Matrix4().makeScale(mirrorSign(shape.mirrorX), mirrorSign(shape.mirrorY), mirrorSign(shape.mirrorZ)));
    const centeredTransform = cadTransformFromMatrix(centeredMatrix);
    return {
      kind: "sphere",
      radius,
      width,
      depth,
      height,
      transform: isIdentityCadTransform(centeredTransform) ? undefined : centeredTransform,
    };
  }

  if (shape.kind === "torus") {
    if (Math.abs(width - depth) > 1e-4) {
      return null;
    }
    const tubeRadius = height / 2;
    // A tube wider than the ring is a spindle torus, and a ring of nothing a sphere (#2187).
    const majorRadius = Math.max(0, width / 2 - tubeRadius);
    if (!Number.isFinite(tubeRadius) || tubeRadius <= 0 || !Number.isFinite(majorRadius) || width / 2 - tubeRadius < -1e-6) {
      return null;
    }
    // Only a round tube is an exact torus; one the height squashes or stretches is drawn as a mesh (#981).
    if (Math.abs(torusTubeThickness(width, depth, torusTubeRatio(shape)) - height) > 1e-4) {
      return null;
    }
    // A torus of few sides or steps is drawn faceted, like a cylinder of few sides.
    const { ringSides, tubeSteps } = torusTessellation(shape, width, depth, height);
    if (
      !drawnRound(shape.sides, ROUND_FROM_TORUS_SIDES, ringSides, width, depth)
      || !drawnRound(shape.steps, ROUND_FROM_TORUS_STEPS, tubeSteps, height, height)
    ) {
      return null;
    }
    const centeredMatrix = new THREE.Matrix4()
      .makeTranslation(shape.x, (shape.elevation ?? 0) + centerY, shape.z)
      .multiply(new THREE.Matrix4().makeRotationFromEuler(
        new THREE.Euler(
          THREE.MathUtils.degToRad(shape.rotationX ?? 0),
          THREE.MathUtils.degToRad(shape.rotation ?? 0),
          THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
          "XYZ",
        ),
      ))
      .multiply(new THREE.Matrix4().makeScale(mirrorSign(shape.mirrorX), mirrorSign(shape.mirrorY), mirrorSign(shape.mirrorZ)));
    const centeredTransform = cadTransformFromMatrix(centeredMatrix);
    // Part of the tube's cut, or a hollow tube like a swim ring: still the kernel's exact surfaces, turned from the cut.
    const sectionAngle = normalizeTorusAngle(shape.torusAngle);
    const ringAngle = normalizeTorusAngle(shape.torusRingAngle);
    const cavityRadius = torusCavityRadius(tubeRadius, shape.torusHollow, shape.torusWall);
    return {
      kind: "torus",
      majorRadius,
      minorRadius: tubeRadius,
      ...(sectionAngle < MAX_TORUS_ANGLE ? { sectionAngle } : {}),
      ...(ringAngle < MAX_TORUS_ANGLE ? { ringAngle } : {}),
      ...(cavityRadius > 0 ? { cavityRadius } : {}),
      width,
      depth,
      height,
      transform: isIdentityCadTransform(centeredTransform) ? undefined : centeredTransform,
    };
  }

  return null;
}

export function cadModifierPrimitiveForAnalyticBox(shape: WorkplaneShape): CadModifierPrimitivePart | null {
  if (shape.kind !== "box") return null;
  return cadModifierPrimitiveForAnalyticShape(shape);
}

export function cadModifierPrimitiveForBakedShape(shape: WorkplaneShape): CadModifierPrimitivePart | null {
  if (shapeHasShapeDeform(shape)) {
    return null;
  }
  const primitive = shape.cadPrimitiveFrame;
  const frame = primitive?.frame;
  if (!primitive || (primitive.kind !== "box" && primitive.kind !== "cylinder" && primitive.kind !== "cone" && primitive.kind !== "sphere" && primitive.kind !== "torus") || !frame) {
    return null;
  }

  if (!allFinitePositive([
    primitive.width,
    primitive.depth,
    primitive.height,
    frame.width,
    frame.depth,
    frame.height,
    shapeWidth(shape),
    shapeDepth(shape),
    shape.height,
  ])) {
    return null;
  }

  const centerY = shape.height / 2;
  const scaleX = shapeWidth(shape) / frame.width;
  const scaleY = shape.height / frame.height;
  const scaleZ = shapeDepth(shape) / frame.depth;
  const mirrorX = mirrorSign(shape.mirrorX);
  const mirrorY = mirrorSign(shape.mirrorY);
  const mirrorZ = mirrorSign(shape.mirrorZ);
  const matrix = new THREE.Matrix4()
    .makeTranslation(shape.x, (shape.elevation ?? 0) + centerY, shape.z)
    .multiply(new THREE.Matrix4().makeRotationFromEuler(
      new THREE.Euler(
        THREE.MathUtils.degToRad(shape.rotationX ?? 0),
        THREE.MathUtils.degToRad(shape.rotation ?? 0),
        THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
        "XYZ",
      ),
    ))
    .multiply(new THREE.Matrix4().makeTranslation(0, -mirrorY * centerY, 0))
    .multiply(new THREE.Matrix4().makeScale(mirrorX * scaleX, mirrorY * scaleY, mirrorZ * scaleZ))
    .multiply(new THREE.Matrix4().makeTranslation(-frame.x, -frame.elevation, -frame.z))
    .multiply(cadTransformToMatrix(frame.sourceTransform));

  const transform = cadTransformFromMatrix(matrix);
  const finalTransform = isIdentityCadTransform(transform) ? undefined : transform;

  if (primitive.kind === "box") {
    return {
      kind: "box",
      width: primitive.width,
      depth: primitive.depth,
      height: primitive.height,
      ...(primitive.boxFrame ? { frame: primitive.boxFrame } : {}),
      transform: finalTransform,
    };
  }

  if (primitive.kind === "cylinder") {
    const radius = primitive.radius ?? primitive.width / 2;
    return {
      kind: "cylinder",
      radius,
      width: primitive.width,
      depth: primitive.depth,
      height: primitive.height,
      transform: finalTransform,
    };
  }

  if (primitive.kind === "cone") {
    const baseRadius = primitive.baseRadius ?? primitive.width / 2;
    const topRadius = primitive.topRadius ?? 0;
    return {
      kind: "cone",
      baseRadius,
      topRadius,
      width: primitive.width,
      depth: primitive.depth,
      height: primitive.height,
      transform: finalTransform,
    };
  }

  if (primitive.kind === "sphere") {
    const radius = primitive.radius ?? primitive.width / 2;
    return {
      kind: "sphere",
      radius,
      width: primitive.width,
      depth: primitive.depth,
      height: primitive.height,
      transform: finalTransform,
    };
  }

  if (primitive.kind === "torus") {
    const tubeRadius = primitive.minorRadius ?? primitive.height / 2;
    const majorRadius = primitive.majorRadius ?? (primitive.width / 2 - tubeRadius);
    return {
      kind: "torus",
      majorRadius,
      minorRadius: tubeRadius,
      ...(primitive.sectionAngle !== undefined ? { sectionAngle: primitive.sectionAngle } : {}),
      ...(primitive.ringAngle !== undefined ? { ringAngle: primitive.ringAngle } : {}),
      ...(primitive.cavityRadius !== undefined ? { cavityRadius: primitive.cavityRadius } : {}),
      width: primitive.width,
      depth: primitive.depth,
      height: primitive.height,
      transform: finalTransform,
    };
  }

  return null;
}

export function bakedBoxSelectionFrame(shape: WorkplaneShape) {
  const primitive = cadModifierPrimitiveForBakedShape(shape);
  if (!primitive || primitive.kind !== "box") {
    return null;
  }
  const matrix = cadTransformToMatrix(primitive.transform);
  const xVector = new THREE.Vector3(primitive.width, 0, 0).applyMatrix3(new THREE.Matrix3().setFromMatrix4(matrix));
  const yVector = new THREE.Vector3(0, primitive.height, 0).applyMatrix3(new THREE.Matrix3().setFromMatrix4(matrix));
  const zVector = new THREE.Vector3(0, 0, primitive.depth).applyMatrix3(new THREE.Matrix3().setFromMatrix4(matrix));
  const width = xVector.length();
  const height = yVector.length();
  const depth = zVector.length();
  if (![width, height, depth].every((value) => Number.isFinite(value) && value > 0.001)) {
    return null;
  }

  const xAxis = xVector.normalize();
  const yAxis = yVector.normalize();
  const zAxis = zVector.normalize();
  const center = new THREE.Vector3(0, primitive.height / 2, 0).applyMatrix4(matrix);
  const basisZ = xAxis.clone().cross(yAxis).dot(zAxis) < 0 ? zAxis.clone().negate() : zAxis;
  const basis = new THREE.Matrix4().makeBasis(xAxis, yAxis, basisZ);
  return {
    center,
    quaternion: new THREE.Quaternion().setFromRotationMatrix(basis),
    xAxis,
    yAxis,
    zAxis,
    width,
    height,
    depth,
  };
}

export function cadBrepTransformForShape(shape: WorkplaneShape) {
  const frame = shape.cadBrepFrame;
  if (!frame) return undefined;
  const oldCenter = new THREE.Vector3(frame.x, frame.elevation + frame.height / 2, frame.z);
  const currentCenter = new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
  const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(
    THREE.MathUtils.degToRad(shape.rotationX ?? 0),
    THREE.MathUtils.degToRad(shape.rotation ?? 0),
    THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
    "XYZ",
  ));
  const scale = new THREE.Vector3(
    shapeWidth(shape) / Math.max(0.001, frame.width) * mirrorSign(shape.mirrorX),
    shape.height / Math.max(0.001, frame.height) * mirrorSign(shape.mirrorY),
    shapeDepth(shape) / Math.max(0.001, frame.depth) * mirrorSign(shape.mirrorZ),
  );
  const matrix = new THREE.Matrix4()
    .compose(currentCenter, rotation, scale)
    .multiply(new THREE.Matrix4().makeTranslation(-oldCenter.x, -oldCenter.y, -oldCenter.z))
    .multiply(cadTransformToMatrix(frame.sourceTransform));
  const result = cadTransformFromMatrix(matrix);
  return isIdentityCadTransform(result) ? undefined : result;
}

function bakeCadDisplayEdgesForShape(shape: WorkplaneShape, frame: BakedCadMetadataFrame) {
  if (!shape.cadDisplayEdges?.length) {
    return undefined;
  }

  const centerY = shape.height / 2;
  const matrix = new THREE.Matrix4().makeRotationFromEuler(
    new THREE.Euler(
      THREE.MathUtils.degToRad(shape.rotationX ?? 0),
      THREE.MathUtils.degToRad(frame.yawDegrees),
      THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
      "XYZ",
    ),
  );
  const xMirror = mirrorSign(shape.mirrorX);
  const yMirror = mirrorSign(shape.mirrorY);
  const zMirror = mirrorSign(shape.mirrorZ);
  const bakedEdges = shape.cadDisplayEdges.flatMap((edge) => {
    if (edge.points.length < 6) {
      return [];
    }

    const resizedPoints = resizedImportedCoordinates(shape, edge.points);
    const points: number[] = [];
    for (let index = 0; index + 2 < resizedPoints.length; index += 3) {
      const vertex = new THREE.Vector3(
        resizedPoints[index] * xMirror,
        (resizedPoints[index + 1] - centerY) * yMirror,
        resizedPoints[index + 2] * zMirror,
      ).applyMatrix4(matrix);
      const x = vertex.x + shape.x - frame.centerX;
      const y = vertex.y + (shape.elevation ?? 0) + centerY - frame.minY;
      const z = vertex.z + shape.z - frame.centerZ;
      if ([x, y, z].every(Number.isFinite)) {
        points.push(x, y, z);
      }
    }

    return points.length >= 6 ? [{ points }] : [];
  });

  return bakedEdges.length > 0 ? bakedEdges : undefined;
}

function bakeCadPrimitiveFrameForShapeTransform(shape: WorkplaneShape, frame: BakedCadMetadataFrame) {
  const primitive = cadModifierPrimitiveForBakedShape(shape) ?? cadModifierPrimitiveForAnalyticShape(shape);
  if (!primitive) {
    return undefined;
  }

  return {
    kind: primitive.kind,
    width: primitive.width,
    depth: primitive.depth,
    height: primitive.height,
    ...(primitive.kind === "cylinder" ? { radius: primitive.radius } : {}),
    ...(primitive.kind === "box" && primitive.frame ? { boxFrame: primitive.frame } : {}),
    ...(primitive.kind === "cone" ? { baseRadius: primitive.baseRadius, topRadius: primitive.topRadius } : {}),
    ...(primitive.kind === "sphere" ? { radius: primitive.radius } : {}),
    ...(primitive.kind === "torus" ? {
      majorRadius: primitive.majorRadius,
      minorRadius: primitive.minorRadius,
      ...(primitive.sectionAngle !== undefined ? { sectionAngle: primitive.sectionAngle } : {}),
      ...(primitive.ringAngle !== undefined ? { ringAngle: primitive.ringAngle } : {}),
      ...(primitive.cavityRadius !== undefined ? { cavityRadius: primitive.cavityRadius } : {}),
    } : {}),
    frame: {
      x: frame.centerX,
      z: frame.centerZ,
      elevation: frame.minY,
      width: frame.width,
      depth: frame.depth,
      height: frame.height,
      ...(primitive.transform ? { sourceTransform: primitive.transform } : {}),
    },
  };
}

export function bakeCadMetadataForShapeTransform(shape: WorkplaneShape, frame: BakedCadMetadataFrame) {
  if (shapeHasShapeDeform(shape)) {
    return {
      cadDisplayEdges: undefined,
      cadDisplayEdgesVersion: undefined,
      cadBrep: undefined,
      cadBrepFrame: undefined,
      cadPrimitiveFrame: undefined,
    };
  }
  const cadDisplayEdges = bakeCadDisplayEdgesForShape(shape, frame);
  const sourceTransform = cadBrepTransformForShape(shape);
  const cadPrimitiveFrame = bakeCadPrimitiveFrameForShapeTransform(shape, frame);
  const cadBrepFrame = shape.cadBrep && shape.cadBrepFrame
    ? {
        x: frame.centerX,
        z: frame.centerZ,
        elevation: frame.minY,
        width: frame.width,
        depth: frame.depth,
        height: frame.height,
        ...(sourceTransform ? { sourceTransform } : {}),
      }
    : undefined;
  return {
    cadDisplayEdges,
    cadDisplayEdgesVersion: cadDisplayEdges ? (2 as const) : undefined,
    cadBrep: cadBrepFrame ? shape.cadBrep : undefined,
    cadBrepFrame,
    cadPrimitiveFrame,
  };
}
