import { cadShapeFromSketchProfile, shapeFromRevolvedSketchProfile } from "@/lib/editorSketchCad";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import type { WorkplaneShape } from "@/types/layerling";

/** How much of its own box a body fills. */
function filledShare({ importedMesh: mesh }: WorkplaneShape) {
  if (!mesh?.positions?.length) return null;
  return Math.abs(analyzeTriangleSoup(mesh.positions).volume) / (mesh.baseWidth * mesh.baseDepth * mesh.baseHeight);
}

/**
 * Refuses a sketch body whose sketch is read otherwise now than when the body was built. Up to 1.213.0 a bar drawn across a U
 * was a hole of it; it is a body beside it now. Such a body built again only because it was resized, or because its design
 * was stored between a resize and the rebuild, would turn into another one on its own: it keeps its shape until its sketch
 * is changed. A sketch without such a bar is let through at once; one with it is built as the body stands, to compare.
 */
export async function assertSketchReadAsBuilt(shape: WorkplaneShape) {
  const profile = shape.sketchProfile;
  if (!profile) return;
  const across: Array<{ inner: number; outer: number }> = [];
  try {
    cadSketchRegions(profile, across);
  } catch {
    // Open lines alone, built as a line: nothing lies across anything.
    return;
  }
  if (across.length === 0) return;
  const now = (shape.sketchOperation ?? (shape.sketchRevolve ? "revolve" : "extrude")) === "revolve"
    ? await shapeFromRevolvedSketchProfile(profile, shape.sketchRevolve ?? {})
    : await cadShapeFromSketchProfile(profile, shape.cadBrepFrame?.height ?? shape.height);
  // A chamfer or a hollowing takes some of the body away, which says nothing about its sketch: as it was before the first.
  const before = shape.edgeTreatmentHistory?.[0]?.before;
  const [was, is] = [(before && filledShare(before)) ?? filledShare(shape), filledShare(now)];
  if (was === null || is === null || Math.abs(was - is) > 0.01 * is) throw new Error("The sketch is read otherwise than when this body was built");
}
