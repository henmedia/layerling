import { describe, expect, it } from "vitest";
import { restoreGroupedChildren } from "@/lib/editorBooleans";
import { restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { modelSplitPlane, splitShapeFromWorldPositions, swapSplitPlane, type SplitRotation } from "@/lib/modelSplit";
import { applyOffsetResultsToShapes, finishOffsetCopy } from "@/lib/offsetCopy";
import { withHoleMode } from "@/lib/workplaneShapes";
import type { EdgeTreatmentHistoryEntry, WorkplaneShape } from "@/types/layerling";

function box(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "box",
    name: "Box",
    kind: "box",
    color: "#d41721",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    locked: false,
    hidden: false,
    ...overrides,
  };
}

function entry(before: WorkplaneShape): EdgeTreatmentHistoryEntry {
  return { id: "history-1", createdAt: 1, feature: { kind: "chamfer", amount: 1, edgeCount: 1 }, before };
}

function holeGroup(): WorkplaneShape {
  return withHoleMode(box({
    id: "group",
    name: "Group",
    kind: "mesh",
    width: 40,
    size: 40,
    groupedBaseWidth: 40,
    groupedBaseDepth: 20,
    groupedBaseHeight: 20,
    groupedShapes: [box({ id: "left", x: -10 }), box({ id: "right", x: 10 })],
  }), true);
}

describe("round 35, fork A: offset copy and edge treatment history", () => {
  it("1.1 a hole group offset as a solid copy opens into solids, not holes", () => {
    const before = holeGroup();
    expect(before.groupedShapes?.every((child) => child.hole)).toBe(true);
    // As offsetShape bakes it: one mesh, its picture the hole group; the solid copy only switches the outer body.
    const baked = box({ id: "offset", kind: "mesh", hole: true, width: 44, size: 44, edgeTreatmentHistory: [entry(before)] });
    const solidCopy = finishOffsetCopy(baked, "solid");
    expect(solidCopy.hole).toBeFalsy();
    const restored = restoreShapeBeforeEdgeTreatment(solidCopy, solidCopy.edgeTreatmentHistory![0]);
    expect(restored.hole).toBeFalsy();
    expect(restored.groupedShapes?.map((child) => Boolean(child.hole))).toEqual([false, false]);
    const opened = restoreGroupedChildren(restored);
    expect(opened.length).toBe(2);
    expect(opened.every((part) => !part.hole)).toBe(true);
  });

  it("1.1 a treated solid group switched to a hole keeps its parts holes when opened", () => {
    const before = box({ id: "group", kind: "mesh", width: 40, size: 40, groupedShapes: [box({ id: "a", x: -10 }), box({ id: "b", x: 10 })] });
    const treated = withHoleMode(box({ id: "group", kind: "mesh", width: 40, size: 40, edgeTreatmentHistory: [entry(before)] }), true);
    const restored = restoreShapeBeforeEdgeTreatment(treated, treated.edgeTreatmentHistory![0]);
    expect(restored.hole).toBe(true);
    expect(restored.groupedShapes?.every((child) => child.hole)).toBe(true);
  });

  it("1.1 a mixed group keeps which part is a hole when nothing was switched", () => {
    const before = box({ id: "group", kind: "mesh", width: 40, size: 40, groupedShapes: [box({ id: "body" }), box({ id: "bore", hole: true })] });
    const treated = box({ id: "group", kind: "mesh", width: 40, size: 40, edgeTreatmentHistory: [entry(before)] });
    const restored = restoreShapeBeforeEdgeTreatment(treated, treated.edgeTreatmentHistory![0]);
    expect(restored.groupedShapes?.map((child) => Boolean(child.hole))).toEqual([false, true]);
  });

  it("1.2 locks, links and pins set or cleared after the step come back as they are now", () => {
    const before = box({ moldOf: { master: "gone", group: "m", part: "half" } as unknown as WorkplaneShape["moldOf"], supportRibFor: "old" });
    const treated = box({
      kind: "mesh",
      shapeLocked: true,
      lidFor: { body: "jar", options: {} },
      finish: "wood",
      transparent: true,
      pinnedSizes: ["width"],
      edgeTreatmentHistory: [entry(before)],
    });
    const restored = restoreShapeBeforeEdgeTreatment(treated, treated.edgeTreatmentHistory![0]);
    expect(restored.shapeLocked).toBe(true);
    expect(restored.lidFor).toEqual({ body: "jar", options: {} });
    expect(restored.finish).toBe("wood");
    expect(restored.transparent).toBe(true);
    expect(restored.pinnedSizes).toEqual(["width"]);
    expect(restored.moldOf).toBeUndefined();
    expect(restored.supportRibFor).toBeUndefined();
    expect(restored.kind).toBe("box");
  });

  it("1.4 an offset copy does not pin the original's sizes again; an offset in place keeps them", () => {
    const offset = box({ id: "copy", kind: "mesh", pinnedSizes: ["width", "height"] });
    expect(finishOffsetCopy(offset, "hole").pinnedSizes).toBeUndefined();
    expect(finishOffsetCopy(offset, "solid").pinnedSizes).toBeUndefined();
    expect(finishOffsetCopy(offset, null).pinnedSizes).toEqual(["width", "height"]);
    const original = box({ id: "original", pinnedSizes: ["width"] });
    const next = applyOffsetResultsToShapes([original], [{ target: original, offset: finishOffsetCopy(offset, "hole") }], "hole");
    expect(next[0].pinnedSizes).toEqual(["width"]);
  });
});

describe("round 35, fork A: split", () => {
  const corners = (w: number, h: number, d: number): Array<[number, number, number]> => {
    const points: Array<[number, number, number]> = [];
    for (const x of [0, w]) for (const y of [0, h]) for (const z of [0, d]) points.push([x, y, z]);
    return points;
  };
  // What the editor does when an angle is set: the plane turns about the pivot (LayerlingEditor changeSplitRotation).
  const turn = (points: Array<[number, number, number]>, state: { axis: "z"; rotation: SplitRotation; position: number; pivot: [number, number, number] }, rotation: SplitRotation) => {
    const centered = modelSplitPlane(points, state.axis, undefined, rotation)!;
    const position = centered.normal[0] * state.pivot[0] + centered.normal[1] * state.pivot[1] + centered.normal[2] * state.pivot[2];
    const plane = modelSplitPlane(points, state.axis, position, rotation)!;
    return { ...state, rotation, position: plane.position };
  };

  it("2.1 tilting back after Swap sides puts the plane where it was, as without the swap", () => {
    const points = corners(60, 30, 40);
    const moved = modelSplitPlane(points, "z", 38)!;
    let state = { axis: "z" as const, rotation: [0, 0] as SplitRotation, position: moved.position, pivot: moved.origin };
    state = turn(points, state, [30, 0]);
    const swapped = swapSplitPlane(points, state)!;
    expect(swapped.pivot).toEqual(state.pivot);
    const back = turn(points, { ...state, ...swapped }, [180, 0]);
    const plain = turn(points, state, [0, 0]);
    const a = modelSplitPlane(points, "z", back.position, back.rotation)!;
    const b = modelSplitPlane(points, "z", plain.position, plain.rotation)!;
    for (let i = 0; i < 3; i += 1) {
      expect(a.normal[i]).toBeCloseTo(-b.normal[i], 9);
      expect(a.origin[i]).toBeCloseTo(b.origin[i], 9);
    }
    expect(Math.abs(b.position)).toBeCloseTo(38, 9);
    // The old swap took the plane's middle as the new pivot: tilted back, the plane stood elsewhere.
    const oldPivot = modelSplitPlane(points, "z", swapped.position, swapped.rotation)!.origin;
    const oldBack = turn(points, { ...state, ...swapped, pivot: oldPivot }, [180, 0]);
    expect(Math.abs(Math.abs(oldBack.position) - 38)).toBeGreaterThan(1);
  });

  it("2.1 a plane held at the part's end by a tilt stays in the same place when swapped", () => {
    const points = corners(60, 40, 30);
    const end = modelSplitPlane(points, "z", 1e9)!;
    let state = { axis: "z" as const, rotation: [0, 0] as SplitRotation, position: end.position, pivot: end.origin };
    state = turn(points, state, [60, 0]);
    const before = modelSplitPlane(points, "z", state.position, state.rotation)!;
    const swapped = swapSplitPlane(points, state)!;
    const after = modelSplitPlane(points, "z", swapped.position, swapped.rotation)!;
    expect(after.position).toBeCloseTo(-before.position, 9);
    for (let i = 0; i < 3; i += 1) expect(after.normal[i]).toBeCloseTo(-before.normal[i], 9);
    const twice = swapSplitPlane(points, { ...state, ...swapped })!;
    expect(twice.rotation).toEqual(state.rotation);
    expect(twice.position).toBeCloseTo(state.position, 9);
  });

  it("36.1 split parts keep the body's look", () => {
    const source = box({ finish: "metal", transparent: true });
    const part = splitShapeFromWorldPositions(source, [0, 0, 0, 1, 0, 0, 0, 1, 0], "part", "Part")!;
    expect(part.finish).toBe("metal");
    expect(part.transparent).toBe(true);
    const plain = splitShapeFromWorldPositions(box(), [0, 0, 0, 1, 0, 0, 0, 1, 0], "part", "Part")!;
    expect("finish" in plain).toBe(false);
    expect("transparent" in plain).toBe(false);
  });
});
