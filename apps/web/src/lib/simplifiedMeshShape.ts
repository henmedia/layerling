import * as THREE from "three";
import { quaternionForShape } from "@/lib/geometryRotation";
import { canPaintShape } from "@/lib/paint";
import { canonicalizeShape, preservesEdgeTreatmentSize, resizedImportedMeshPositions, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import { withPaintOnCoarserMesh } from "@/lib/pieceOfPaintedBody";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * The triangles Simplify works on. A body whose fillets kept their size while it was resized (edgeResizeMode
 * "preserve") is drawn from its mesh stretched round them; the simplified mesh loses that, so it is simplified as it
 * stands and keeps its fillets and bores round (Antigravity round 28). Any other body as its mesh is stored.
 */
export function meshSimplifySourcePositions(shape: WorkplaneShape): number[] | undefined {
  if (!shape.importedMesh) return undefined;
  return preservesEdgeTreatmentSize(shape) ? resizedImportedMeshPositions(shape) : shape.importedMesh.positions;
}

/**
 * How the preview of Simplify holds the mesh: turned and mirrored as the body lies on the workplane (#3238), with
 * `center` (the middle of the stored mesh) at the origin. `stretch` brings the stored mesh to the body's size.
 */
export function simplifyPreviewPose(
  shape: Pick<WorkplaneShape, "rotation" | "rotationX" | "rotationZ" | "mirrorX" | "mirrorY" | "mirrorZ">,
  stretch: readonly [number, number, number],
  center: THREE.Vector3,
) {
  const quaternion = quaternionForShape(shape);
  const scale = new THREE.Vector3(
    stretch[0] * (shape.mirrorX ? -1 : 1),
    stretch[1] * (shape.mirrorY ? -1 : 1),
    stretch[2] * (shape.mirrorZ ? -1 : 1),
  );
  return { quaternion, scale, position: center.clone().multiply(scale).applyQuaternion(quaternion).negate() };
}

/** Whether a body simplified has nothing left of the paint it showed before (withPaintOnCoarserMesh): the message says so. */
export function simplifiedWithoutItsPaint(before: WorkplaneShape, simplified: WorkplaneShape): boolean {
  return Boolean(before.paint?.length) && !simplified.paint?.length && canPaintShape(before);
}

/**
 * The body with its mesh replaced by a simplified one (`positions`, from meshSimplifySourcePositions), or null when
 * that is no reduction. What comes out is a plain mesh: the file it was imported from, its exact B-Rep, the parts of a
 * group, the edge history, the settings of a turned parametric body or a QR code, the sketch it was built from and a surface texture all describe the mesh that was - they
 * do not come along, or the next load, export, regroup or resize would bring the old triangles back. Paint read from a
 * file names the old triangles too: it goes over where it fits, else it stays out (withPaintOnCoarserMesh).
 */
export function simplifiedMeshShape(shape: WorkplaneShape, positions: number[]): WorkplaneShape | null {
  const source = shape.importedMesh;
  const triangleCount = Math.floor(positions.length / 9);
  if (!source || triangleCount < 4 || triangleCount >= source.triangleCount) return null;
  // Simplified as it stands: the mesh is at the body's size now.
  const asStanding = preservesEdgeTreatmentSize(shape);
  return withPaintOnCoarserMesh(shape, canonicalizeShape({
    ...shape,
    kind: "mesh",
    importedMesh: {
      positions,
      baseWidth: asStanding ? shapeWidth(shape) : source.baseWidth,
      baseDepth: asStanding ? shapeDepth(shape) : source.baseDepth,
      baseHeight: asStanding ? shape.height : source.baseHeight,
      triangleCount,
      sourceFormat: "json",
    },
    groupedShapes: undefined,
    groupOperation: undefined,
    groupedBaseWidth: undefined,
    groupedBaseDepth: undefined,
    groupedBaseHeight: undefined,
    groupResize: undefined,
    multicolor: undefined,
    multicolorFromPaint: undefined,
    // A turned thread, vase or gear (and a QR code) would show its settings card, and changing a value would build the
    // whole mesh again in place of the simplified one (Antigravity round 29).
    parametricSource: undefined,
    qrCode: undefined,
    fan: undefined,
    stepperMotor: undefined,
    linearRail: undefined,
    linearCarriage: undefined,
    foldingHandle: undefined,
    frenchCleat: undefined,
    drawerCabinet: undefined,
    sbcBoard: undefined,
    toolInsert: undefined,
    lightLetters: undefined,
    lithophane: undefined,
    lithophaneStand: undefined,
    vase: undefined,
    pictureFrame: undefined,
    energyChain: undefined,
    energyChainPart: undefined,
    edgeTreatments: undefined,
    edgeTreatmentHistory: undefined,
    edgeResizeMode: undefined,
    cadBrep: undefined,
    cadBrepFrame: undefined,
    cadPrimitiveFrame: undefined,
    cadDisplayEdges: undefined,
    cadDisplayEdgesVersion: undefined,
    sketchProfile: undefined,
    sketchOperation: undefined,
    sketchRevolve: undefined,
    sketchPose: undefined,
    surfaceTexture: undefined,
    // A mesh is no texture mask (offersSurfaceTextureMask): the flag would stay on it unseen (Antigravity round 35).
    surfaceTextureMask: undefined,
    keepShapeZone: undefined,
    surfaceTextureLayers: undefined,
  }));
}
