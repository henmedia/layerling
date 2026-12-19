import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  protractorFaceFromWorld,
  protractorFaceNormalWorld,
  protractorReading,
  pruneProtractorModel,
  type ProtractorModel,
} from "@/components/workplane/viewportProtractor";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";

describe("audit gp14-11: protractor face normal stays in world space when its body is gone", () => {
  it("does not fall back to the unrotated local normal when the measured body is removed", () => {
    const rotated = new THREE.Group();
    rotated.rotation.y = Math.PI / 4; // 45 degrees
    rotated.userData.tapeDimensions = [20, 20, 20];
    rotated.updateMatrixWorld(true);

    const upright = new THREE.Group();
    upright.userData.tapeDimensions = [20, 20, 20];
    upright.updateMatrixWorld(true);

    const records = new Map<string, { object: THREE.Object3D }>([
      ["rot", { object: rotated }],
      ["up", { object: upright }],
    ]);
    const state = { shapeRecords: records } as unknown as ThreeState;

    const worldNormalA = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 4);
    const worldNormalB = new THREE.Vector3(1, 0, 0);
    const faceA = protractorFaceFromWorld(state, "rot", new THREE.Vector3(10, 10, 0), worldNormalA, "f1");
    const faceB = protractorFaceFromWorld(state, "up", new THREE.Vector3(40, 10, 0), worldNormalB, "f2");
    const model: ProtractorModel = { kind: "faces", points: [], faces: [faceA, faceB], hoverPoint: null, hoverFace: null };

    // Live: 45 degrees between the two faces.
    expect(protractorReading(state, model)?.angle).toBeCloseTo(45, 5);

    // Body removed (delete / group / boolean / split / undo): must not revert to local [1, 0, 0] (0 degrees).
    records.delete("rot");
    const afterDeleteNormal = protractorFaceNormalWorld(state, faceA);
    expect(afterDeleteNormal.distanceTo(worldNormalA)).toBeLessThan(1e-6);
    expect(protractorReading(state, model)?.angle).toBeCloseTo(45, 5);

    // Undo brings the body back and rotates it to 60 degrees: live tracking resumes.
    rotated.rotation.y = Math.PI / 3;
    rotated.updateMatrixWorld(true);
    records.set("rot", { object: rotated });
    expect(protractorReading(state, model)?.angle).toBeCloseTo(60, 5);
  });

  it("pruneProtractorModel drops points/faces on deleted bodies and clears hover on deleted or hidden bodies", () => {
    const faceAlive = { point: { id: "f1", x: 0, y: 0, z: 0, attachment: { shapeId: "a", normalized: [0, 0, 0] as [number, number, number] } }, normal: [1, 0, 0] as [number, number, number] };
    const faceGone = { point: { id: "f2", x: 10, y: 0, z: 0, attachment: { shapeId: "b", normalized: [0, 0, 0] as [number, number, number] } }, normal: [0, 1, 0] as [number, number, number] };
    const freePoint = { id: "p0", x: 0, y: 0, z: 0 };
    const gonePoint = { id: "p1", x: 5, y: 0, z: 0, attachment: { shapeId: "b", normalized: [0, 0, 0] as [number, number, number] } };
    const hiddenHover = { id: "h1", x: 1, y: 0, z: 0, attachment: { shapeId: "c", normalized: [0, 0, 0] as [number, number, number] } };

    const model: ProtractorModel = {
      kind: "faces",
      points: [freePoint, gonePoint],
      faces: [faceAlive, faceGone],
      hoverPoint: hiddenHover,
      hoverFace: faceGone,
      view: { normal: "y", eye: null },
    };

    // Nothing removed/hidden -> same reference returned.
    const unchanged = pruneProtractorModel(model, [{ id: "a" }, { id: "b" }, { id: "c" }]);
    expect(unchanged).toBe(model);

    // Body "b" deleted and body "c" hidden -> gone points/faces and hidden hover are pruned; free point and live face stay.
    const pruned = pruneProtractorModel(model, [{ id: "a" }, { id: "c", hidden: true }]);
    expect(pruned.points).toEqual([freePoint]);
    expect(pruned.faces).toEqual([faceAlive]);
    expect(pruned.hoverPoint).toBeNull();
    expect(pruned.hoverFace).toBeNull();
    expect(pruned.view).toEqual({ normal: "y", eye: null });

    // If all points are removed, straight-view lock clears too.
    const allPointsGone = pruneProtractorModel(
      { kind: "points", points: [gonePoint], faces: [], hoverPoint: null, hoverFace: null, view: { normal: "y", eye: null } },
      [{ id: "a" }],
    );
    expect(allPointsGone.points).toEqual([]);
    expect(allPointsGone.view).toBeNull();
  });
});
