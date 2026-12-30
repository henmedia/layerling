import { describe, expect, it } from "vitest";
import { sizedShapesForSelection, withOwnSizeScaled } from "@/lib/alignSize";
import { latchSizedPatch } from "@/lib/latchShape";
import { mcpLatchSizePatch } from "@/lib/mcpShapeSettings";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { ShapeKind, WorkplaneShape } from "@/types/layerling";

const allAssets = [...toolbarShapeAssets, ...libraryShapeAssets];

function makeShape(kind: ShapeKind, patch: Partial<WorkplaneShape> = {}, id = `s-${kind}`): WorkplaneShape {
  const asset = allAssets.find((entry) => entry.kind === kind)!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, 0, 0),
    id,
    x: 0,
    z: 0,
    elevation: 0,
    ...patch,
  });
}

describe("Audit gp48-19: latch MCP sizing and egg/latch/hinge alignSize clamping", () => {
  it("mcpLatchSizePatch matches latchSizedPatch for box width, depth, and height requests", () => {
    const latch = makeShape("latch");
    for (const [label, req] of [
      ["shrink width", { width: shapeWidth(latch) * 0.4 }],
      ["grow width", { width: shapeWidth(latch) * 2.5 }],
      ["depth ignored (fixed)", { depth: shapeDepth(latch) * 0.4 }],
      ["shrink height", { height: latch.height * 0.4 }],
      ["grow height", { height: latch.height * 2.5 }],
    ] as Array<[string, Partial<WorkplaneShape>]>) {
      const mcp = canonicalizeShape({ ...latch, ...mcpLatchSizePatch(latch, req, req as Record<string, unknown>) });
      const sized = canonicalizeShape({ ...latch, ...latchSizedPatch(latch, req) });
      expect(shapeWidth(mcp), label).toBeCloseTo(shapeWidth(sized), 4);
      expect(shapeDepth(mcp), label).toBeCloseTo(shapeDepth(sized), 4);
      expect(mcp.height, label).toBeCloseTo(sized.height, 4);
      expect(mcp.latchWidth, label).toBeCloseTo(sized.latchWidth ?? 0, 4);
      expect(mcp.latchSpacing, label).toBeCloseTo(sized.latchSpacing ?? 0, 4);
    }

    // Explicit latchWidth wins over width in the same call.
    const explicit = canonicalizeShape({
      ...latch,
      ...mcpLatchSizePatch(latch, { latchWidth: 20, width: 50 }, { latchWidth: 20, width: 50 }),
    });
    expect(explicit.latchWidth).toBe(20);
  });

  it("withOwnSizeScaled and sizedShapesForSelection clamp egg halves and latch without falling back to raw uniform stretch", () => {
    const halves = makeShape("egg", { eggParts: "screw", eggWidest: 0.55, eggNeck: 8 });
    const shrunkHalves = withOwnSizeScaled(halves, "width", 0.4);
    // Clamps to minimum halves width (2 * 20 + 6 = 46 mm), instead of snapping back to 96 mm.
    expect(shapeWidth(shrunkHalves)).toBeCloseTo(46, 2);
    expect(shapeDepth(shrunkHalves)).toBeCloseTo(20, 2);

    const smallBox = makeShape("box", { x: 200, width: 30, depth: 10, height: 10 }, "anchor");
    const alignedHalves = sizedShapesForSelection([halves, smallBox], [halves.id, smallBox.id], [halves, smallBox], smallBox.id, "x", "center").nextShapes[0];
    expect(shapeWidth(alignedHalves)).toBeCloseTo(46, 2);

    const latch = makeShape("latch");
    const shrunkLatch = withOwnSizeScaled(latch, "width", 0.4);
    const expectedLatch = canonicalizeShape({ ...latch, ...latchSizedPatch(latch, { width: shapeWidth(latch) * 0.4 }) });
    expect(shapeWidth(shrunkLatch)).toBeCloseTo(shapeWidth(expectedLatch), 4);
    expect(shapeDepth(shrunkLatch)).toBeCloseTo(shapeDepth(expectedLatch), 4);
    expect(shrunkLatch.height).toBeCloseTo(expectedLatch.height, 4);
    expect(shrunkLatch.latchWidth).toBeCloseTo(expectedLatch.latchWidth ?? 0, 4);

    // Depth-only align on a latch keeps its fixed depth instead of scaling width and depth uniformly.
    const depthLatch = withOwnSizeScaled(latch, "depth", 0.4);
    expect(shapeWidth(depthLatch)).toBeCloseTo(shapeWidth(latch), 4);
    expect(shapeDepth(depthLatch)).toBeCloseTo(shapeDepth(latch), 4);

    // Hinge width clamp must not scale its orthogonal depth.
    const hinge = makeShape("hinge");
    const shrunkHinge = withOwnSizeScaled(hinge, "width", 0.05);
    expect(shapeDepth(shrunkHinge)).toBeCloseTo(shapeDepth(hinge), 4);
  });
});
