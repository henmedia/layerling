import { describe, expect, it } from "vitest";
import { patchKeepingWorldCenter, patchWithResizeAnchor } from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import { centerKeptOnce, withCenterKeptOnce } from "@/lib/keepProportions";
import type { WorkplaneShape } from "@/types/layerling";

/** The hole from Discussion #2000: an ellipse lying on its side in a flute, 25.9 mm above the plate. */
function lyingHole(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "hole",
    name: "Ellipse",
    kind: "ellipse",
    color: "#ff9e2c",
    x: 0.04,
    z: 4.84,
    elevation: 25.9 - 0.99,
    size: 11.9,
    width: 11.9,
    depth: 2,
    height: 1.98,
    rotation: 0,
    rotationX: 89.5,
    hole: true,
    locked: false,
    hidden: false,
    ...overrides,
  } as WorkplaneShape;
}

function frameCentre(shape: WorkplaneShape) {
  return selectionFrameForShapes([shape], [shape.id])!.center;
}

describe("Alt+Enter keeps the middle in all three directions (Discussion #2000)", () => {
  it("a hole lying on its side stays centred as it gets wider", () => {
    const before = lyingHole();
    const sized = { depth: 4.5, height: 4.5 };
    // Without Alt the bottom edge stays put, so the middle climbs.
    const plain = { ...before, ...patchWithResizeAnchor(before, sized, "depth", null) };
    expect(frameCentre(plain).y - frameCentre(before).y).toBeGreaterThan(1);

    const after = { ...before, ...patchKeepingWorldCenter(before, sized) };
    const a = frameCentre(before);
    const b = frameCentre(after);
    expect(b.x).toBeCloseTo(a.x, 6);
    expect(b.y).toBeCloseTo(a.y, 6);
    expect(b.z).toBeCloseTo(a.z, 6);
    expect(shapeCenter(after).distanceTo(shapeCenter(before))).toBeLessThan(1e-6);
    expect(after.depth).toBe(4.5);
    expect(after.height).toBe(4.5);
  });

  it("also keeps the middle of a body standing upright when it gets lower", () => {
    const before = lyingHole({ rotationX: 0, rotation: 30 });
    const after = { ...before, ...patchKeepingWorldCenter(before, { height: 0.5, width: 20 }) };
    expect(frameCentre(after).distanceTo(frameCentre(before))).toBeLessThan(1e-6);
  });

  it("marks only the one change confirmed with Alt+Enter in a size field", () => {
    expect(centerKeptOnce()).toBe(false);
    expect(withCenterKeptOnce(() => centerKeptOnce())).toBe(true);
    expect(centerKeptOnce()).toBe(false);
  });
});
