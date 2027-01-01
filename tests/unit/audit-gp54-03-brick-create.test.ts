import { describe, expect, it } from "vitest";
import { brickCreatePatch } from "@/lib/brickEdit";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";
import { shapeGeometrySignature } from "@/components/workplane/viewportShapeObjects";

describe("audit gp54-03: brickCreatePatch clears default/inapplicable underside fits", () => {
  const brickAsset = libraryShapeAssets.find((entry) => entry.id === "brick")!;

  it("clears brickPlayBore: 0 and brickWall: 1.2 so created bricks match default bricks", () => {
    const plainStart = makeShapeFromAsset(brickAsset, { x: 0, z: 0 });
    const plain = { ...plainStart, ...brickCreatePatch(plainStart, {}) };

    const zeroStart = makeShapeFromAsset(brickAsset, { x: 0, z: 0 }, { brickPlayBore: 0, brickWall: 1.2 });
    const zero = { ...zeroStart, ...brickCreatePatch(zeroStart, {}) };

    expect(zero.brickPlayBore).toBeUndefined();
    expect(zero.brickWall).toBeUndefined();
    expect(workplaneShapesEqual(plain, { ...zero, id: plain.id })).toBe(true);
    expect(shapeGeometrySignature(plain)).toBe(shapeGeometrySignature(zero));
  });

  it("strips brickPlayBore, brickPlayUnder, brickPlayPins and brickWall from a gear created with kept fits", () => {
    const start = makeShapeFromAsset(brickAsset, { x: 0, z: 0 }, {
      brickType: "gear",
      brickPlayUnder: 0.1,
      brickPlayPins: 0.15,
      brickPlayBore: 0.2,
      brickWall: 1.5,
    });
    const created = { ...start, ...brickCreatePatch(start, {}) };
    expect(created.brickPlayUnder).toBeUndefined();
    expect(created.brickPlayPins).toBeUndefined();
    expect(created.brickPlayBore).toBeUndefined();
    expect(created.brickWall).toBeUndefined();
  });
});
