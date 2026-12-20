import { describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(id: string, color: string, x: number, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color,
    x,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    ...overrides,
  };
}

describe("Audit gp22-06: grouping a multicolor group with a group-level finish keeps that finish on its parts", () => {
  it("preserves group-level finish when a multicolor group is grouped with another solid", async () => {
    const red = makeBox("red", "#ff0000", -20);
    const green = makeBox("green", "#00ff00", 0);
    const first = await buildGroupedShapeFromSelection([red, green], 100_000);
    expect(first.group).not.toBeNull();
    const woodGroup: WorkplaneShape = { ...first.group!, multicolor: true, finish: "wood" };

    const blue = makeBox("blue", "#0000ff", 30);
    const combined = await buildGroupedShapeFromSelection([woodGroup, blue], 100_000);
    expect(combined.group).not.toBeNull();

    const parts = combined.group!.groupedShapes ?? [];
    const redPart = parts.find((part) => part.color === "#ff0000");
    const greenPart = parts.find((part) => part.color === "#00ff00");
    const bluePart = parts.find((part) => part.color === "#0000ff");

    expect(redPart?.finish).toBe("wood");
    expect(greenPart?.finish).toBe("wood");
    expect(bluePart?.finish).toBeUndefined();
  });

  it("keeps an inner child's own finish over the multicolor group's finish", async () => {
    const red = makeBox("red", "#ff0000", -20, { finish: "metal" });
    const green = makeBox("green", "#00ff00", 0);
    const first = await buildGroupedShapeFromSelection([red, green], 100_000);
    expect(first.group).not.toBeNull();
    const woodGroup: WorkplaneShape = { ...first.group!, multicolor: true, finish: "wood" };

    const blue = makeBox("blue", "#0000ff", 30);
    const combined = await buildGroupedShapeFromSelection([woodGroup, blue], 100_000);
    expect(combined.group).not.toBeNull();

    const parts = combined.group!.groupedShapes ?? [];
    expect(parts.find((part) => part.color === "#ff0000")?.finish).toBe("metal");
    expect(parts.find((part) => part.color === "#00ff00")?.finish).toBe("wood");
    expect(parts.find((part) => part.color === "#0000ff")?.finish).toBeUndefined();
  });
});
