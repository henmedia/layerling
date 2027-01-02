import { readFileSync } from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { cadBrepTransformForShape, cadTransformToMatrix } from "@/lib/cadBakeMetadata";
import { shapeFromCadMesh } from "@/lib/editorSketchCad";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { quaternionForShape } from "@/lib/geometryRotation";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { sketchPartAxes } from "@/lib/sketchOutlineParts";
import { bakedSketchPose, movedWithEditedOutline, placedLikeExisting, sketchBodyAnchor, sketchPoseOf } from "@/lib/sketchPlacement";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { mirrorSign } from "@/lib/workplaneShapes";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/*
 * GP34: a chamfer, a hollowing or a deleted face bakes a sketch body's turn, mirror and place into its exact body. Only
 * an extrusion that was not mirrored kept where its sketch lay (#1006); a sweep, a revolve and a mirrored body, finished
 * after an edit, went to another place and lost their turn or mirror.
 */
const outline: SketchProfile = {
  points: [[30, 40], [50, 40], [50, 46], [34, 46]].map(([x, z], index) => ({ id: `p${index}`, x, z })),
  segments: [0, 1, 2, 3].map((index) => ({ id: `s${index}`, startId: `p${index}`, endId: `p${(index + 1) % 4}` })),
};
type Vec = [number, number, number];
/** The body's own solid in its own frame (sketch coordinates): lopsided, so a wrong turn or mirror shows. */
const FRAME = { x: 40, z: 43, elevation: 0, width: 20, depth: 6, height: 8 };
const LOCAL: Vec[] = [[30, 0, 40], [50, 0, 40], [50, 0, 46], [30, 0, 46], [30, 8, 40], [34, 8, 40], [34, 8, 46], [30, 8, 46]];
const FACES = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0];

const body = (patch: Partial<WorkplaneShape>): WorkplaneShape => ({
  id: "b", name: "B", kind: "mesh", color: "#fff", x: 100, z: 50, elevation: 3, rotation: 0, width: 20, depth: 6, height: 8, size: 20,
  sketchProfile: outline, cadBrep: "exact", cadBrepFrame: { ...FRAME }, ...patch,
} as WorkplaneShape);

/** Where the body's own points stand in the world. */
function world(shape: WorkplaneShape, points = LOCAL): THREE.Vector3[] {
  const middle = new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
  return points.map(([x, y, z]) => new THREE.Vector3(
    (x - FRAME.x) * mirrorSign(shape.mirrorX), (y - FRAME.height / 2) * mirrorSign(shape.mirrorY), (z - FRAME.z) * mirrorSign(shape.mirrorZ),
  ).applyQuaternion(quaternionForShape(shape)).add(middle));
}
function bake(shape: WorkplaneShape, standing = world(shape)) {
  const baked = shapeFromCadMesh(shape, new Float32Array(standing.flatMap((point) => point.toArray())), new Float32Array(0), new Uint32Array(FACES), "chamfered")!;
  return { ...baked, edgeTreatments: [{ kind: "chamfer", amount: 1, edgeCount: 1 }] } as unknown as WorkplaneShape;
}
/** Finish as the editor does it: the body built anew in the sketch's own frame, put where the edited one stands. */
function finished(baked: WorkplaneShape) {
  const existing = sketchPoseOf(baked);
  const rebuilt = { ...body({}), sketchOperation: baked.sketchOperation, sketchRevolve: baked.sketchRevolve, x: FRAME.x, z: FRAME.z, elevation: 0 };
  // A revolve keeps its axis instead (revolveAxisShift), which the same profile does not move.
  if (baked.sketchOperation === "revolve") return placedLikeExisting(rebuilt, existing);
  return movedWithEditedOutline(placedLikeExisting(rebuilt, existing), existing, sketchBodyAnchor(existing), { x: FRAME.x, z: FRAME.z }, sketchPartAxes(existing));
}
function expectSamePlaces(actual: THREE.Vector3[], wanted: THREE.Vector3[]) {
  // The baked mesh is held in single precision.
  actual.forEach((point, index) => expect(point.distanceTo(wanted[index])).toBeLessThan(1e-4));
}

const revolve = { sketchOperation: "revolve", sketchRevolve: { startAngle: 0, sweepAngle: 90, sides: 64, quality: 5 } } as Partial<WorkplaneShape>;
const cases: Array<[string, Partial<WorkplaneShape>]> = [
  ["a sweep that was moved", { sketchOperation: "sweep" }],
  ["a sweep turned about the vertical", { sketchOperation: "sweep", rotation: 35 }],
  ["a sweep on a side wall", { sketchOperation: "sweep", rotationX: 90, rotation: 20 }],
  ["a tilted revolve", { ...revolve, rotationZ: -90 }],
  ["a revolve turned about the vertical", { ...revolve, rotation: 120 }],
  ["a mirrored extrusion", { sketchOperation: "extrude", mirrorX: true }],
  ["a mirrored and turned extrusion", { sketchOperation: "extrude", mirrorZ: true, rotation: 200 }],
  ["an extrusion turned upside down by a mirror", { sketchOperation: "extrude", mirrorY: true, rotationX: 30 }],
  ["an extrusion, as before", { sketchOperation: "extrude", rotation: 35, rotationX: 12 }],
];

describe("a sketch body baked by an edge treatment stands where it stood once its sketch is finished (gp34-69)", () => {
  it.each(cases)("%s", (_name, patch) => {
    const before = body(patch);
    const baked = bake(before);
    expect([baked.rotation, baked.rotationX, baked.rotationZ, baked.mirrorX]).toEqual([0, 0, 0, undefined]);
    expectSamePlaces(world(finished(baked)), world(before));
    // Moved after the treatment, and treated once more.
    const moved = { ...baked, x: baked.x + 7, z: baked.z - 4, elevation: (baked.elevation ?? 0) + 2 };
    const wanted = world(before).map((point) => point.add(new THREE.Vector3(7, 2, -4)));
    expectSamePlaces(world(finished(moved)), wanted);
    expectSamePlaces(world(finished(bake(moved, wanted))), wanted);
  });

  it("follows a turn and two mirrors made after the treatment", () => {
    for (const later of [{ rotation: 70, rotationX: 15 }, { mirrorX: true, mirrorZ: true, rotation: 10 }]) {
      const before = body({ sketchOperation: "extrude", rotation: 35, mirrorX: true });
      const baked = bake(before);
      const after = { ...baked, ...later } as WorkplaneShape;
      const matrix = cadTransformToMatrix(cadBrepTransformForShape(after));
      expectSamePlaces(world(finished(after)), world(before).map((point) => point.applyMatrix4(matrix)));
    }
  });

  it("makes up no place where it is not known: stretched, or treated in an older version", () => {
    expect(bakedSketchPose(body({ sketchOperation: "sweep", width: 30 }))).toBeUndefined();
    expect(bakedSketchPose(body({ ...revolve, height: 9 }))).toBeUndefined();
    expect(bakedSketchPose(body({ sketchOperation: "sweep", cadBrep: undefined }))).toBeUndefined();
    const { sketchPose: _pose, ...old } = bake(body({ sketchOperation: "sweep", rotation: 35 }));
    expect(bakedSketchPose(old as WorkplaneShape)).toBeUndefined();
    expect(sketchPoseOf(old as WorkplaneShape)).toBe(old);
  });

  it("keeps its sketch's place, the mirror included, in a design saved and opened again", async () => {
    const shapes = [{ sketchOperation: "extrude", mirrorX: true, rotation: 200 }, { sketchOperation: "sweep", rotationX: 90, rotation: 20 }, { ...revolve, rotationZ: -90 }]
      .map((patch, index) => ({ ...bake(body(patch as Partial<WorkplaneShape>)), id: `b${index}` }));
    const bytes = await exportLylProject({
      projectName: "Poses", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0,
      assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const opened = await importLylProject(bytes);
    expect(opened.shapes).toHaveLength(3);
    opened.shapes.forEach((shape, index) => {
      expect(shape.sketchPose).toBeDefined();
      expect(shape.sketchPose).toEqual(JSON.parse(JSON.stringify(shapes[index].sketchPose)));
      expectSamePlaces(world(finished(shape)), world(finished(shapes[index])));
    });
    expect(sketchPoseOf(opened.shapes[0]).mirrorX).toBe(true);
  });

  it("a fill, a revolve's settings and an outline sent by the AI build the body in its sketch's place too", () => {
    const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const block = (start: string) => editor.slice(editor.indexOf(start), editor.indexOf("\n  }, []);", editor.indexOf(start)));
    const fill = block("const rebuildSketchBodyFill = useCallback");
    expect(fill).toContain("cadShapeFromSketchProfile(source, height ?? pose.height, pose, geometryAbortRef.current?.signal)");
    expect(fill).toContain("placeSketchShape(extrusion, placementWorkplaneRef.current, pose)");
    const settings = block("const revolvedShapeWithSettings = useCallback");
    expect(settings).toContain("rotationZ: pose.rotationZ");
    expect(settings).not.toContain("current.rotation");
    expect(editor).toContain("heightBuilt ?? (switchingToExtrude && params.height === undefined ? 10 : poseSource.height);");
    // What those take from the pose: a chamfered 8 mm body on a side wall reaches 20 mm up.
    const baked = bake(body({ sketchOperation: "extrude", rotationZ: 90 }));
    expect([baked.height, baked.rotationZ]).toEqual([20, 0]);
    expect([sketchPoseOf(baked).height, sketchPoseOf(baked).rotationZ]).toEqual([8, 90]);
  });

  it("a body built anew from its sketch keeps no pose of the one before", () => {
    const source = readFileSync(path.resolve("apps/web/src/lib/editorSketchCad.ts"), "utf8");
    const sweep = source.indexOf("export async function cadShapeFromSketchSweep");
    expect(source.slice(sweep, source.indexOf("\n}\n", sweep))).toContain('sketchOperation: "sweep" as const, sketchPose: undefined }');
    const turned = source.indexOf("async function cadShapeFromSketchRevolve");
    expect(source.slice(turned, source.indexOf("\n}\n", turned))).toContain("sketchPose: undefined");
  });
});
