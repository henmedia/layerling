import { readFileSync } from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { shapeFromCadMesh } from "@/lib/editorSketchCad";
import { quaternionForShape } from "@/lib/geometryRotation";
import { noteAnchorWorld } from "@/lib/noteAnchoring";
import { revolveBodyStandsUpright } from "@/lib/placementWorkplane";
import { revolveAxisOffset, revolveAxisShift } from "@/lib/revolveAxis";
import { sketchOutlineBounds } from "@/lib/sketchKeyring";
import { placeSketchShape, sketchPoseOf } from "@/lib/sketchPlacement";
import { mirrorSign } from "@/lib/workplaneShapes";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/*
 * Decided 24.12.2026: a revolve standing at a slant keeps its foot where it stands when the bottom of its outline is
 * moved in the sketch, the body does not wander. An upright one moves with the drawing (Discussion #2344).
 */
/** From `low` to `high` above the sketch's ground line, `radius` wide. */
const outline = (low: number, high: number, radius = 10): SketchProfile => ({
  points: [[0, -low], [-radius, -low], [-radius, -high], [0, -high]].map(([x, z], index) => ({ id: `p${index}`, x, z })),
  segments: [0, 1, 2, 3].map((index) => ({ id: `s${index}`, kind: "line" as const, startId: `p${index}`, endId: `p${(index + 1) % 4}` })),
});
const size = { 360: { width: 20, depth: 20 }, 90: { width: 10, depth: 10 } };
const revolve = (profile: SketchProfile, sweepAngle: 360 | 90, patch: Partial<WorkplaneShape> = {}): WorkplaneShape => {
  const bounds = sketchOutlineBounds(profile)!;
  return {
    id: "r", name: "R", kind: "mesh", color: "#fff", x: 0, z: 0, elevation: 0, rotation: 0, ...size[sweepAngle], height: bounds.maxZ - bounds.minZ, size: 20,
    cadBrep: "exact", cadBrepFrame: { x: 0, z: 0, elevation: 0, ...size[sweepAngle], height: bounds.maxZ - bounds.minZ },
    sketchProfile: profile, sketchOperation: "revolve", sketchRevolve: { startAngle: 0, sweepAngle, sides: 64, quality: 5 }, ...patch,
  } as WorkplaneShape;
};
/** Where the axis comes out of the body's foot. */
function foot(shape: WorkplaneShape) {
  const axis = revolveAxisOffset(shape.sketchProfile!, shape.sketchRevolve);
  const mirror = new THREE.Vector3(mirrorSign(shape.mirrorX), 1, mirrorSign(shape.mirrorZ));
  return new THREE.Vector3(axis.x, -shape.height / 2, axis.z).multiply(mirror).applyQuaternion(quaternionForShape(shape))
    .add(new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z));
}
/** As Finish does it (LayerlingEditor, finishSketch): put like the old body, the axis put back, an upright one moved with its bottom. */
function finished(edited: WorkplaneShape, profile: SketchProfile, sweepAngle: 360 | 90) {
  const existing = sketchPoseOf(edited);
  const built = revolve(profile, sweepAngle);
  const placed = placeSketchShape(built, null as never, existing);
  const shift = revolveAxisShift(existing, { profile: existing.sketchProfile!, settings: existing.sketchRevolve! }, { profile, settings: existing.sketchRevolve! });
  const elevationShift = revolveBodyStandsUpright(existing) && !existing.mirrorY
    ? sketchOutlineBounds(existing.sketchProfile!)!.maxZ - sketchOutlineBounds(profile)!.maxZ
    : 0;
  return { ...placed, x: placed.x + shift.x, z: placed.z + shift.z, elevation: (placed.elevation ?? 0) + shift.y + elevationShift };
}
/** The body with an edge treatment, which bakes its turn and mirror in. */
function treated(before: WorkplaneShape): WorkplaneShape {
  const corners = [-0.5, 0.5].flatMap((x) => [-0.5, 0.5].flatMap((y) => [-0.5, 0.5].map((z) => noteAnchorWorld(before, [x, y, z]))));
  const faces = [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3];
  return shapeFromCadMesh(before, new Float32Array(corners.flatMap(({ x, y, z }) => [x, y, z])), new Float32Array(0), new Uint32Array(faces), "filleted")!;
}

const tilts: Array<[string, Partial<WorkplaneShape>]> = [
  ["on a side wall", { rotationZ: -90 }],
  ["at a slant", { rotationX: 40, rotationZ: 15 }],
  ["at a slant and turned", { rotationX: 20, rotation: 65 }],
  ["at a slant and mirrored", { rotationX: 35, mirrorX: true }],
];

describe("the foot of a tilted revolve moved in the sketch (gp33-83)", () => {
  it.each(tilts)("%s: the foot stays where it stands", (_name, tilt) => {
    for (const sweepAngle of [360, 90] as const) {
      const before = revolve(outline(0, 20), sweepAngle, { x: 20, z: 5, elevation: 7, ...tilt });
      // The bottom alone up and down, the whole drawing up, and a wider foot.
      for (const next of [outline(6, 20), outline(-4, 20), outline(6, 26), outline(3, 20, 14)]) {
        const after = finished(before, next, sweepAngle);
        expect(foot(after).distanceTo(foot(before))).toBeLessThan(1e-9);
        // And again, back to where the drawing was: the body has not wandered off.
        const back = finished(after as WorkplaneShape, outline(0, 20), sweepAngle);
        expect(Math.hypot(back.x - before.x, back.z - before.z, (back.elevation ?? 0) - before.elevation!)).toBeLessThan(1e-9);
        expect(foot(finished(treated(before), next, sweepAngle)).distanceTo(foot(before))).toBeLessThan(1e-3);
      }
    }
  });

  it("an upright one still moves with its bottom", () => {
    const before = revolve(outline(0, 20), 360, { x: 20, z: 5, elevation: 7, rotation: 30 });
    expect(finished(before, outline(6, 20), 360).elevation).toBeCloseTo(13, 9);
  });

  it("Finish moves only an upright body with its bottom", () => {
    const editor = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = editor.indexOf("let elevationShift = 0;");
    const body = editor.slice(start, editor.indexOf("elevationShift,\n", start));
    expect(start).toBeGreaterThan(0);
    expect(body.match(/elevationShift = /g)).toHaveLength(2);
    expect(body).toMatch(/if \(revolveBodyStandsUpright\(existing\) && !existing\.mirrorY\) \{[\s\S]*elevationShift = beforeBounds\.maxZ - afterBounds\.maxZ;/);
  });
});
