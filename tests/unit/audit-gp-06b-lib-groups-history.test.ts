import { describe, expect, it } from "vitest";
import { groupedShape } from "@/lib/editorBooleans";
import { groupRoundHoles, isRoundHole, opensForHoles, withHoleDiameters } from "@/lib/groupHoles";
import { groupNeedsThreadRecut, placeRecutGroup } from "@/lib/groupThreadRecut";
import { lidGroupBody, lidGroupBodyResized } from "@/lib/lidGroup";
import { describeHistoryStep } from "@/lib/historyStepDescription";
import type { EditorHistoryEntry, WorkplaneShape } from "@/types/layerling";

function box(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, ...overrides };
}

function holeCylinder(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "cylinder", hole: true, color: "#888888", x: 0, z: 0, elevation: 0, size: 6, width: 6, depth: 6, height: 12, rotation: 0, ...overrides };
}

describe("groupHoles fixes", () => {
  it("excludes hidden holes from isRoundHole and keeps children visible when rebuilding a hidden group", async () => {
    const visibleHole = holeCylinder("h1");
    const hiddenHole = holeCylinder("h2", { hidden: true, x: 5 });
    const group = { ...groupedShape([box("b1"), visibleHole, hiddenHole])!, hidden: true };

    expect(isRoundHole(hiddenHole)).toBe(false);
    const holes = groupRoundHoles(group);
    expect(holes).toHaveLength(1);
    expect(holes[0].path).toEqual([1]);

    let rebuiltParts: WorkplaneShape[] = [];
    const rebuilt = await withHoleDiameters(group, { all: 8 }, async (original, parts) => {
      rebuiltParts = parts;
      return { ...original, groupedShapes: parts };
    });
    expect(rebuilt).not.toBeNull();
    expect(rebuiltParts[0].hidden).toBeFalsy();
    expect(rebuiltParts[1].hidden).toBeFalsy();
    expect(rebuiltParts[1].width).toBe(8);
    expect(rebuiltParts[2].hidden).toBe(true);
  });

  it("refuses opensForHoles on deformed or cylinder-wrapped groups", () => {
    const group = groupedShape([box("b1"), holeCylinder("h1")])!;
    expect(opensForHoles(group)).toBe(true);
    expect(opensForHoles({ ...group, extrudeTwist: 30 })).toBe(false);
    expect(opensForHoles({ ...group, cylinderWrap: { radius: 20, span: 90, axis: "y" } as WorkplaneShape["cylinderWrap"] })).toBe(false);
  });
});

describe("groupThreadRecut fixes", () => {
  it("skips recut when cylinderWrap is set and preserves shapeLocked/surfaceTextureMask/keepShapeZone", () => {
    const thread: WorkplaneShape = { ...box("t1"), kind: "thread", width: 8, depth: 8, size: 8 };
    const base = groupedShape([box("b1"), thread])!;
    const stretched: WorkplaneShape = { ...base, width: base.width * 1.5 };

    expect(groupNeedsThreadRecut(stretched)).toBe(true);
    expect(groupNeedsThreadRecut({ ...stretched, cylinderWrap: { radius: 20, span: 90, axis: "y" } as WorkplaneShape["cylinderWrap"] })).toBe(false);

    const original: WorkplaneShape = { ...stretched, shapeLocked: true, surfaceTextureMask: true, keepShapeZone: true };
    const placed = placeRecutGroup(base, original);
    expect(placed.shapeLocked).toBe(true);
    expect(placed.surfaceTextureMask).toBe(true);
    expect(placed.keepShapeZone).toBe(true);
  });
});

describe("lidGroup fixes", () => {
  it("lidGroupBody and lidGroupBodyResized preserve listFolder, finish, transparent, formulas, and shapeLocked", () => {
    const hollowBox = box("hollow", {
      width: 40,
      depth: 30,
      height: 20,
      shell: { wallThickness: 2, openFace: "top", keepBottom: true } as WorkplaneShape["shell"],
    });
    const hinge = box("hinge", { width: 10, depth: 5, height: 6, z: -17.5 });
    const group: WorkplaneShape = {
      ...groupedShape([hollowBox, hinge])!,
      listFolder: "Boxes",
      finish: "matte",
      transparent: true,
      formulas: { width: "40" },
      shapeLocked: true,
    };

    const body = lidGroupBody(group, (child) => child.id === "hollow" || child.name === "hollow");
    expect(body?.listFolder).toBe("Boxes");
    expect(body?.finish).toBe("matte");
    expect(body?.transparent).toBe(true);
    expect(body?.formulas).toEqual({ width: "40" });
    expect(body?.shapeLocked).toBe(true);

    const resized = lidGroupBodyResized({ ...group, width: group.width + 10 }, (child) => child.id === "hollow" || child.name === "hollow");
    expect(resized?.listFolder).toBe("Boxes");
    expect(resized?.finish).toBe("matte");
    expect(resized?.transparent).toBe(true);
    expect(resized?.formulas).toEqual({ width: "40" });
    expect(resized?.shapeLocked).toBe(true);
  });
});

describe("historyStepDescription reference point fix", () => {
  it("reports historyStep.pointChanged when editing a reference point alongside an unchanged note", () => {
    const note = { id: "n1", text: "Hello", x: 0, y: 0, z: 0 };
    const pointBefore = { id: "p1", kind: "point" as const, text: "P1", x: 1, y: 0, z: 1 };
    const pointAfter = { id: "p1", kind: "point" as const, text: "P1", x: 5, y: 0, z: 1 };
    const before: EditorHistoryEntry = { shapes: [], selectedIds: [], notes: [note, pointBefore], fingerprint: "before" };
    const after: EditorHistoryEntry = { shapes: [], selectedIds: [], notes: [note, pointAfter], fingerprint: "after" };

    expect(describeHistoryStep(before, after).key).toBe("historyStep.pointChanged");
  });
});
