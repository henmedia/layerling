import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { groupedShape } from "@/lib/editorBooleans";
import { keptPartsGroup, placeKeptPartsGroup } from "@/lib/groupKeepParts";
import { withRebasedPaint } from "@/lib/paintMesh";
import type { PaintStroke, WorkplaneShape } from "@/types/layerling";

function boxPositions(w: number, h: number, d: number): number[] {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(0, h / 2, 0);
  const nonIdx = g.toNonIndexed();
  const pos = Array.from(nonIdx.getAttribute("position").array);
  g.dispose();
  nonIdx.dispose();
  return pos;
}

function box(id: string, x: number, z: number, width: number, depth: number, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#3f8fd2", x, z, elevation: 0, rotation: 0, width, depth, height: 4, size: Math.max(width, depth), ...overrides };
}

describe("audit gp45-08: keepParts resize preserves and rebases group paint", () => {
  it("rebases face paint onto the rebuilt mesh and does not rotate paint on a turned group", async () => {
    const plate = box("plate", 0, 0, 100, 60);
    const hole = { ...box("hole", -40, 0, 6, 6), kind: "cylinder" as const, hole: true };
    const baseGroup = groupedShape([plate, hole])!;
    const oldPos = boxPositions(100, 4, 60);
    const oldTriCount = oldPos.length / 9;
    // The +x end face triangles (x === +50) in BoxGeometry are triangles 0 and 1.
    const rightTris: number[] = [];
    for (let t = 0; t < oldTriCount; t += 1) {
      if (oldPos[t * 9] > 49.9 && oldPos[t * 9 + 3] > 49.9 && oldPos[t * 9 + 6] > 49.9) rightTris.push(t);
    }
    expect(rightTris).toEqual([0, 1]);

    const faceStroke: PaintStroke = {
      mode: "faces",
      color: "#e03131",
      size: [100, 4, 60],
      faces: [0, 2],
      faceCount: oldTriCount,
    };

    const resizedRotated: WorkplaneShape = {
      ...baseGroup,
      id: "painted-group",
      kind: "mesh",
      importedMesh: { positions: oldPos, baseWidth: 100, baseDepth: 60, baseHeight: 4, triangleCount: oldTriCount, sourceFormat: "json" },
      width: 140,
      depth: 60,
      height: 4,
      size: 140,
      rotation: 90,
      rotationPivot: [0.5, 0, 0],
      groupResize: "keepParts",
      paint: [faceStroke],
    };

    // Rebuilt mesh has reversed triangle order and a different triangle count (as after a boolean rebuild).
    const rawNew = boxPositions(140, 4, 60);
    const revNew: number[] = [];
    for (let t = rawNew.length / 9 - 1; t >= 0; t -= 1) {
      for (let k = 0; k < 9; k += 1) revNew.push(rawNew[t * 9 + k]);
    }
    const last = revNew.splice(revNew.length - 9, 9);
    const mx = (last[0] + last[3]) / 2, my = (last[1] + last[4]) / 2, mz = (last[2] + last[5]) / 2;
    revNew.push(last[0], last[1], last[2], mx, my, mz, last[6], last[7], last[8]);
    revNew.push(mx, my, mz, last[3], last[4], last[5], last[6], last[7], last[8]);
    const newTriCount = revNew.length / 9;
    expect(newTriCount).toBe(oldTriCount + 1);

    let seenRotation = -1;
    const result = await keptPartsGroup(resizedRotated, async (original, parts) => {
      seenRotation = original.rotation;
      const filed: WorkplaneShape = {
        ...groupedShape(parts)!,
        id: original.id,
        name: original.name,
        kind: "mesh",
        importedMesh: { positions: revNew, baseWidth: 140, baseDepth: 60, baseHeight: 4, triangleCount: newTriCount, sourceFormat: "json" },
        groupOperation: "group",
      };
      const painted = original.paint?.length ? withRebasedPaint(original, filed) : filed;
      return { group: painted, mergeWarning: "" };
    });

    if (!result.group) throw new Error(result.failure);
    expect(seenRotation).toBe(0);
    expect(result.group.rotation).toBe(90);
    expect(result.group.paint).toHaveLength(1);

    const placedFaces = result.group.paint![0];
    expect(placedFaces.mode).toBe("faces");
    expect(placedFaces.faceCount).toBe(result.group.importedMesh!.triangleCount);
    const pos = result.group.importedMesh!.positions;
    const paintedIndices: number[] = [];
    for (let i = 0; i + 1 < (placedFaces.faces?.length ?? 0); i += 2) {
      for (let k = 0; k < placedFaces.faces![i + 1]; k += 1) paintedIndices.push(placedFaces.faces![i] + k);
    }
    expect(paintedIndices.length).toBeGreaterThanOrEqual(2);
    for (const tri of paintedIndices) {
      const avgX = (pos[tri * 9] + pos[tri * 9 + 3] + pos[tri * 9 + 6]) / 3;
      expect(avgX).toBeCloseTo(70, 3);
    }
  });

  it("rebases circle strokes in the unturned frame when a turned group shifts center on rebuild", async () => {
    const plate = box("plate", 0, 0, 100, 60);
    const hole = { ...box("hole", -40, 0, 6, 6), kind: "cylinder" as const, hole: true };
    const baseGroup = groupedShape([plate, hole])!;
    const circleStroke: PaintStroke = {
      mode: "circle",
      color: "#2f9e44",
      size: [100, 4, 60],
      point: [-30, 4, 0],
      normal: [0, 1, 0],
      diameter: 10,
    };
    const resizedRotated: WorkplaneShape = {
      ...baseGroup,
      id: "circle-group",
      width: 140,
      depth: 60,
      height: 4,
      size: 140,
      rotation: 90,
      groupResize: "keepParts",
      paint: [circleStroke],
    };
    const result = await keptPartsGroup(resizedRotated, async (original, parts) => {
      const filed: WorkplaneShape = {
        ...groupedShape(parts)!,
        id: original.id,
        name: original.name,
        groupOperation: "group",
        x: original.x + 2,
      };
      return { group: withRebasedPaint(original, filed), mergeWarning: "" };
    });
    if (!result.group) throw new Error(result.failure);
    expect(result.group.rotation).toBe(90);
    expect(result.group.paint).toHaveLength(1);
    const placedCircle = result.group.paint![0];
    expect(placedCircle.size).toEqual([140, 4, 60]);
    expect(placedCircle.point![0]).toBeCloseTo(-44, 3);
    expect(placedCircle.point![1]).toBeCloseTo(4, 3);
    expect(placedCircle.point![2]).toBeCloseTo(0, 3);
  });

  it("keeps existing paint when a custom rebuild does not return paint", () => {
    const group = groupedShape([box("plate", 0, 0, 100, 60)])!;
    const stroke: PaintStroke = { mode: "circle", color: "#ff0000", size: [100, 4, 60], point: [0, 4, 0], normal: [0, 1, 0], diameter: 5 };
    const resized: WorkplaneShape = { ...group, width: 120, size: 120, paint: [stroke] };
    const rebuilt: WorkplaneShape = { ...group, width: 120, size: 120, paint: undefined };
    const placed = placeKeptPartsGroup(rebuilt, resized);
    expect(placed.paint).toEqual([stroke]);
  });
});
