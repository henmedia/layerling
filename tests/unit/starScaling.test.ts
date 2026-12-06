import { describe, expect, it } from "vitest";
import { scaledHorizontalShapePatch } from "@/lib/scaleByPercent";
import { restoreGroupedChildren, groupedShape } from "@/lib/editorBooleans";
import { createStarGeometry, starSettingsForSize } from "@/lib/starGeometry";
import type { WorkplaneShape } from "@/types/layerling";

function star(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "star", name: "Star", kind: "star", color: "#ffcc00",
    x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 5,
    rotation: 0, locked: false, hidden: false,
    starPoints: 5, starInnerSize: 8, starOuterFillet: 1, starInnerFillet: 0.5,
    ...overrides,
  };
}

// #761: a star scaled with a handle kept its inner size, so it got more or less pointy.
describe("scaling a star", () => {
  it("keeps the shape when the outer size changes from outside", () => {
    expect(starSettingsForSize(star(), 10, 10)).toEqual({ starInnerSize: 4, starOuterFillet: 0.5, starInnerFillet: 0.25 });
    expect(starSettingsForSize(star(), 20, 20)).toEqual({});
  });

  it("stretches the inner size with a percentage scale", () => {
    const patch = scaledHorizontalShapePatch(star(), 1.5, 1.5);
    expect(patch.width).toBeCloseTo(30);
    expect(patch.starInnerSize).toBeCloseTo(12);
  });

  it("stretches it when a made-larger group is ungrouped", () => {
    const group = groupedShape([star({ id: "a" }), star({ id: "b", x: 40 })]);
    if (!group) throw new Error("did not group");
    const doubled = { ...group, width: (group.width ?? group.size) * 2, depth: group.depth * 2, size: group.size * 2 };
    const parts = restoreGroupedChildren(doubled);
    expect(parts[0].width).toBeCloseTo(40);
    expect(parts[0].starInnerSize).toBeCloseTo(16);
  });
});

function volumeOf(shape: WorkplaneShape) {
  const position = createStarGeometry({ ...shape, width: shape.width ?? shape.size }).getAttribute("position");
  let volume = 0;
  for (let i = 0; i + 2 < position.count; i += 3) {
    const ax = position.getX(i), ay = position.getY(i), az = position.getZ(i);
    const bx = position.getX(i + 1), by = position.getY(i + 1), bz = position.getZ(i + 1);
    const cx = position.getX(i + 2), cy = position.getY(i + 2), cz = position.getZ(i + 2);
    volume += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  return volume / 6;
}

// The inner size and the roundings are measures of the star's larger side: the star is drawn in a circle of that
// size and squeezed along the other. Taken from the smaller side, a star 40 x 20 with an inner size of 28 came out
// of 200 % with 39.8 instead of 56 (2.77 times the volume instead of 4), and a square star pulled to twice its
// width kept its inner size, so it got more pointed and even lost volume.
describe("scaling a star that is not square", () => {
  const flat = () => star({ size: 40, width: 40, depth: 20, starInnerSize: 28, starOuterFillet: 2, starInnerFillet: 1 });

  it("keeps the shape at 200 %, whichever side is the longer one", () => {
    for (const source of [flat(), { ...flat(), width: 20, depth: 40 }]) {
      const patch = scaledHorizontalShapePatch(source, 2, 2);
      expect(patch.starInnerSize).toBeCloseTo(56);
      expect(patch.starOuterFillet).toBeCloseTo(4);
      expect(patch.starInnerFillet).toBeCloseTo(2);
      expect(volumeOf({ ...source, ...patch }) / volumeOf(source)).toBeCloseTo(4, 6);
    }
  });

  it("leaves the settings alone while the larger side stays", () => {
    expect(starSettingsForSize(flat(), 40, 21)).toEqual({});
    expect(starSettingsForSize(flat(), 40, 5)).toEqual({});
    expect(starSettingsForSize(star(), 20, 10)).toEqual({});
  });

  it("stretches a square star along one side without changing its points", () => {
    const wider = scaledHorizontalShapePatch(star(), 2, 1);
    expect(wider).toMatchObject({ width: 40, depth: 20, starInnerSize: 16, starOuterFillet: 2, starInnerFillet: 1 });
    expect(volumeOf({ ...star(), ...wider }) / volumeOf(star())).toBeCloseTo(2, 6);

    const flatter = scaledHorizontalShapePatch(star(), 1, 0.5);
    expect(flatter.starInnerSize).toBeUndefined();
    expect(volumeOf({ ...star(), ...flatter }) / volumeOf(star())).toBeCloseTo(0.5, 6);

    // And back again: the star is the one it was.
    const back = scaledHorizontalShapePatch({ ...star(), ...wider }, 0.5, 1);
    expect(back).toMatchObject({ width: 20, depth: 20, starInnerSize: 8, starOuterFillet: 1, starInnerFillet: 0.5 });
  });
});
