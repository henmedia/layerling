import { describe, expect, it } from "vitest";
import { resizedCopy } from "@/lib/duplicateResize";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";

const ALL_ASSETS = [...toolbarShapeAssets, ...libraryShapeAssets];

describe("Audit gp48-28: pipe clamp keeps inner measures on non-proportional duplicate resize", () => {
  const makePipeClamp = () =>
    canonicalizeShape({
      ...makeShapeFromAsset(ALL_ASSETS.find((asset) => asset.kind === "pipeClamp")!, 0, 0),
      id: "clamp-1",
      x: 0,
      z: 0,
      elevation: 0,
    });

  it("keeps diameter, wall, gap and ear length when resized along one side only", () => {
    const start = makePipeClamp();
    const copy = canonicalizeShape(resizedCopy(start, { width: 1.5, depth: 1, height: 1 }));
    expect(copy.pipeClampDiameter).toBe(start.pipeClampDiameter);
    expect(copy.pipeClampWall).toBe(start.pipeClampWall);
    expect(copy.pipeClampEarLength).toBe(start.pipeClampEarLength);
    expect(copy.pipeClampGap).toBe(start.pipeClampGap);
    expect(shapeWidth(copy)).toBeCloseTo(shapeWidth(start), 4);
    expect(shapeDepth(copy)).toBeCloseTo(shapeDepth(start), 4);
  });

  it("keeps inner measures while growing height when only height changes", () => {
    const start = makePipeClamp();
    const copy = canonicalizeShape(resizedCopy(start, { width: 1, depth: 1, height: 1.5 }));
    expect(copy.pipeClampDiameter).toBe(start.pipeClampDiameter);
    expect(copy.pipeClampWall).toBe(start.pipeClampWall);
    expect(copy.height).toBeCloseTo(start.height * 1.5, 4);
  });

  it("still scales inner measures on proportional duplicate resize", () => {
    const start = makePipeClamp();
    const copy = canonicalizeShape(resizedCopy(start, { width: 1.5, depth: 1.5, height: 1.5 }));
    expect(copy.pipeClampDiameter).toBeCloseTo((start.pipeClampDiameter ?? 20) * 1.5, 3);
    expect(copy.height).toBeCloseTo(start.height * 1.5, 3);
  });
});
