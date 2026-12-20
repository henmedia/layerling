import { describe, expect, it } from "vitest";
import { groupChildAppearance } from "@/components/workplane/viewportShapeObjects";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    x: 0,
    z: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    elevation: 0,
    ...extra,
  };
}

describe("audit gp19-28: groupChildAppearance propagates group.finish", () => {
  it("applies group.finish to children of a single-color group and clears stale child finish", () => {
    const plainChild = makeBox("plain", { color: "#ff0000" });
    const woodChild = makeBox("wood", { color: "#00ff00", finish: "wood" });

    const metalGroup = makeBox("g-metal", {
      color: "#c9a446",
      finish: "metal",
      multicolor: false,
      groupedShapes: [plainChild, woodChild],
    });
    expect(groupChildAppearance(metalGroup, plainChild).finish).toBe("metal");
    expect(groupChildAppearance(metalGroup, woodChild).finish).toBe("metal");

    const standardGroup = makeBox("g-std", {
      color: "#3b82f6",
      multicolor: false,
      groupedShapes: [plainChild, woodChild],
    });
    expect(groupChildAppearance(standardGroup, plainChild).finish).toBeUndefined();
    expect(groupChildAppearance(standardGroup, woodChild).finish).toBeUndefined();
  });

  it("lets a bundle or multicolor group fall back to group.finish while keeping a child's own finish", () => {
    const plainChild = makeBox("plain", { color: "#ff0000" });
    const woodChild = makeBox("wood", { color: "#00ff00", finish: "wood" });

    const metalBundle = makeBox("b-metal", {
      groupOperation: "bundle",
      finish: "metal",
      groupedShapes: [plainChild, woodChild],
    });
    expect(groupChildAppearance(metalBundle, plainChild).finish).toBe("metal");
    expect(groupChildAppearance(metalBundle, woodChild).finish).toBe("wood");

    const plainBundle = makeBox("b-plain", {
      groupOperation: "bundle",
      groupedShapes: [plainChild, woodChild],
    });
    expect(groupChildAppearance(plainBundle, plainChild).finish).toBeUndefined();
    expect(groupChildAppearance(plainBundle, woodChild).finish).toBe("wood");
  });
});
