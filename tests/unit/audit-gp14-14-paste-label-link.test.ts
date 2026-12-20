import { describe, expect, it } from "vitest";
import { cloneWorkplaneShapesWithFreshIds } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const box = (id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id,
  name: id,
  kind: "box",
  color: "#e06d53",
  x: 0,
  z: 0,
  elevation: 0,
  size: 20,
  width: 20,
  depth: 20,
  height: 20,
  rotation: 0,
  ...extra,
});

describe("Audit gp14-14: pasting a Gridfinity swappable label across designs", () => {
  it("drops dangling gridfinityLabelOf/Shelf/OwnText when the bin is absent from the target design, while keeping it in the same design or when pasted with its bin", () => {
    const bin = box("bin-1", { kind: "gridfinity" });
    const label = box("lbl-1", {
      gridfinityLabelOf: "bin-1",
      gridfinityLabelShelf: "front",
      gridfinityLabelOwnText: "M3",
    });

    const [otherDesign] = cloneWorkplaneShapesWithFreshIds([label], "paste", new Set(["other-shape"]));
    expect(otherDesign.gridfinityLabelOf).toBeUndefined();
    expect(otherDesign.gridfinityLabelShelf).toBeUndefined();
    expect(otherDesign.gridfinityLabelOwnText).toBeUndefined();

    const [sameDesign] = cloneWorkplaneShapesWithFreshIds([label], "paste", new Set(["bin-1", "lbl-1"]));
    expect(sameDesign).toMatchObject({
      gridfinityLabelOf: "bin-1",
      gridfinityLabelShelf: "front",
      gridfinityLabelOwnText: "M3",
    });

    const [copiedBin, copiedLabel] = cloneWorkplaneShapesWithFreshIds([bin, label], "paste", new Set(["other-shape"]));
    expect(copiedLabel.gridfinityLabelOf).toBe(copiedBin.id);
    expect(copiedLabel.gridfinityLabelShelf).toBe("front");
    expect(copiedLabel.gridfinityLabelOwnText).toBe("M3");
  });
});
