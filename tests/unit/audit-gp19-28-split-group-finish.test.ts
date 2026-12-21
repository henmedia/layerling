import { describe, expect, it } from "vitest";
import { groupedShape, splitShapeIfCrossed, splitShapesByPlane } from "@/lib/editorBooleans";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(id: string, x: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    x,
    z: 0,
    size: 10,
    width: 10,
    depth: 10,
    height: 10,
    rotation: 0,
    elevation: 0,
    ...extra,
  };
}

const rebuild = async (group: WorkplaneShape, parts: WorkplaneShape[]) => ({ ...group, groupedShapes: parts });

describe("audit gp19-28: single-part group split/stretch clears child finish when group has none", () => {
  it("clears part.finish when splitting a single-color group with no finish into single-part halves", async () => {
    const left = makeBox("left", -15, { color: "#ff0000", finish: "wood" });
    const right = makeBox("right", 15, { color: "#00ff00", finish: "metal" });
    const base = groupedShape([left, right]);
    expect(base).not.toBeNull();
    const group: WorkplaneShape = {
      ...base!,
      color: "#3b82f6",
      multicolor: false,
      finish: undefined,
    };
    const result = await splitShapesByPlane([group], { axis: "x", normal: [1, 0, 0], position: 0 }, () => true, splitShapeIfCrossed, undefined, undefined, rebuild);
    expect(result.status).toBe("done");
    if (result.status !== "done") return;
    const parts = result.replacements.get(group.id) ?? [];
    expect(parts.length).toBe(2);
    for (const part of parts) {
      expect(part.color).toBe("#3b82f6");
      expect(part.finish).toBeUndefined();
    }
  });

  it("clears part.finish when shortening a single-color group with no finish removes one part", async () => {
    const left = makeBox("left", -15, { color: "#ff0000", finish: "wood" });
    const right = makeBox("right", 15, { color: "#00ff00", finish: "metal" });
    const base = groupedShape([left, right]);
    expect(base).not.toBeNull();
    const group: WorkplaneShape = {
      ...base!,
      color: "#3b82f6",
      multicolor: false,
      finish: undefined,
    };
    // Shorten by 25 mm across x = 0 so right (at x in [10, 20]) is removed and only left remains
    const result = await splitShapesByPlane([group], { axis: "x", normal: [1, 0, 0], position: 0 }, () => true, splitShapeIfCrossed, undefined, -25, rebuild);
    expect(result.status).toBe("done");
    if (result.status !== "done") return;
    const parts = result.replacements.get(group.id) ?? [];
    expect(parts.length).toBe(1);
    expect(parts[0].color).toBe("#3b82f6");
    expect(parts[0].finish).toBeUndefined();
  });

  it("keeps part.finish for a multicolor group and applies group.finish when set on a single-color group", async () => {
    const left = makeBox("left", -15, { color: "#ff0000", finish: "wood" });
    const right = makeBox("right", 15, { color: "#00ff00" });
    const base = groupedShape([left, right])!;

    const multi: WorkplaneShape = { ...base, multicolor: true, finish: "stone" };
    const multiRes = await splitShapesByPlane([multi], { axis: "x", normal: [1, 0, 0], position: 0 }, () => true, splitShapeIfCrossed, undefined, undefined, rebuild);
    expect(multiRes.status).toBe("done");
    if (multiRes.status === "done") {
      const parts = multiRes.replacements.get(multi.id) ?? [];
      expect(parts.map((p) => p.finish).sort()).toEqual(["stone", "wood"]);
    }

    const singleStone: WorkplaneShape = { ...base, multicolor: false, finish: "stone" };
    const stoneRes = await splitShapesByPlane([singleStone], { axis: "x", normal: [1, 0, 0], position: 0 }, () => true, splitShapeIfCrossed, undefined, undefined, rebuild);
    expect(stoneRes.status).toBe("done");
    if (stoneRes.status === "done") {
      const parts = stoneRes.replacements.get(singleStone.id) ?? [];
      expect(parts.every((p) => p.finish === "stone")).toBe(true);
    }
  });
});
