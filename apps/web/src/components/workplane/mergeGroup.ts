import type { WorkplaneShape } from "@/types/layerling";
import { coloredGroupAsPaintedBody, readyForGroupColors, withGroupColorsAsPaint } from "@/components/workplane/groupColorsAsPaint";
import { manifoldMeshToPositions, targetsToManifoldSolid } from "@/lib/editorBooleans";
import { getManifoldRuntime } from "@/lib/editorMeshCore";
import { groupShowsPartColors } from "@/lib/groupColors";
import { madeToKeep } from "@/lib/manifoldHandle";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { carryShapePivot } from "@/lib/rotationPivot";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { preservesEdgeTreatmentSize, resizedImportedMeshPositions, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";

/** What makes a body a group, or keeps the group a body was before a step: cleared, only the body itself stays. */
const NO_GROUP = {
  groupedShapes: undefined,
  groupOperation: undefined,
  groupedBaseWidth: undefined,
  groupedBaseDepth: undefined,
  groupedBaseHeight: undefined,
  groupResize: undefined,
  multicolor: undefined,
  multicolorFromPaint: undefined,
  // Both would bring the parts back: the history holds the group as it was, the settings build the body from it again.
  edgeTreatments: undefined,
  edgeTreatmentHistory: undefined,
  edgeResizeMode: undefined,
  parametricSource: undefined,
  qrCode: undefined,
  fan: undefined,
  foldingHandle: undefined,
  frenchCleat: undefined,
  drawerCabinet: undefined,
  sbcBoard: undefined,
  stepperMotor: undefined,
  linearRail: undefined,
  linearCarriage: undefined,
  toolInsert: undefined,
  lightLetters: undefined,
  lithophane: undefined,
  lithophaneStand: undefined,
  vase: undefined,
  pictureFrame: undefined,
  energyChain: undefined,
  energyChainPart: undefined,
  cutAsDrawn: undefined,
  // What a hull, a loft or a blend is built with.
  hullKeepHoles: undefined,
  sketchLoftSmooth: undefined,
  blendRadius: undefined,
  blendDetail: undefined,
} as const;

/**
 * A body resized after a fillet keeps the radius: its mesh is stretched segment by segment, which the step it is told by
 * (edgeResizeMode) goes with. So the mesh is brought to the size first; the exact body is of the old size and goes.
 */
function atItsSize(shape: WorkplaneShape): WorkplaneShape {
  const mesh = shape.importedMesh;
  if (!mesh || !preservesEdgeTreatmentSize(shape)) return shape;
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  if (width === mesh.baseWidth && depth === mesh.baseDepth && shape.height === mesh.baseHeight) return shape;
  return {
    ...shape,
    importedMesh: { ...mesh, positions: resizedImportedMeshPositions(shape), normals: undefined, baseWidth: width, baseDepth: depth, baseHeight: shape.height },
    cadBrep: undefined,
    cadBrepFrame: undefined,
    cadPrimitiveFrame: undefined,
    cadDisplayEdges: undefined,
    cadDisplayEdgesVersion: undefined,
  };
}

/** Whether there is a group to merge: one with parts, or one a fillet or the like has since made a body of. */
export function canMergeGroup(shape: WorkplaneShape | null | undefined): boolean {
  if (!shape || shape.groupOperation === "bundle") return false;
  return Boolean(shape.groupedShapes?.length || shape.edgeTreatmentHistory?.some(({ before }) => before.groupedShapes?.length));
}

/**
 * The group as one body without its parts (Discussion #3139): it looks the same, colours included, but there is nothing
 * to ungroup or to build again. A group cut into one mesh keeps that mesh (and its exact body); one whose parts still
 * lie in it one over the other is joined first. Null where the parts make no closed body.
 */
export async function mergedGroupBody(shape: WorkplaneShape, signal?: AbortSignal): Promise<WorkplaneShape | null> {
  await readyForGroupColors([shape], { signal });
  if (shape.importedMesh) return { ...atItsSize(madeToKeep(() => coloredGroupAsPaintedBody(shape))), ...NO_GROUP };
  const runtime = await getManifoldRuntime();
  const made = madeToKeep(() => {
    const created: NonNullable<ReturnType<typeof targetsToManifoldSolid>>[] = [];
    try {
      // A group of holes only is joined like any other and stays a hole.
      const solid = targetsToManifoldSolid(runtime, [{ ...shape, hole: false, hidden: false }], created);
      return solid ? splitShapeFromWorldPositions(shape, manifoldMeshToPositions(solid.getMesh()), shape.id, shape.name) : null;
    } finally {
      new Set(created).forEach((part) => part.delete());
    }
  });
  if (!made) return null;
  const body = carryShapePivot(shape, carryPreservedShapeMetadata(shape, made));
  return { ...(groupShowsPartColors(shape) ? madeToKeep(() => withGroupColorsAsPaint(shape, body)) : body), ...NO_GROUP };
}
