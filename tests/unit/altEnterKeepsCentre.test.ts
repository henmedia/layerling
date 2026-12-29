import { describe, expect, it } from "vitest";
import { diameterKeepsAxis, patchKeepingWorldCenter, patchKeepingWorldCenterWhenResized, patchWithResizeAnchor, selectionWorldYBounds } from "@/components/workplane/viewportResize";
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

describe("the diameter of a round body lying on its side grows round its axis (Discussion #2616)", () => {
  const lying = (kind: string, extra: Partial<WorkplaneShape> = {}) => ({ id: kind, name: kind, kind, color: "#888888", x: 0, z: 0, elevation: 15, size: 20, width: 20, depth: 20, height: 40, rotation: 0, rotationX: 90, ...extra }) as WorkplaneShape;

  it("keeps the axis of a cylinder and a tube on their side, without a key", () => {
    for (const kind of ["cylinder", "tube", "cone", "ellipse", "ring"]) {
      const before = lying(kind);
      const sized = { width: 30, depth: 30, size: 30 };
      expect(diameterKeepsAxis(before, sized, "width")).toBe(true);
      const after = { ...before, ...patchKeepingWorldCenter(before, sized) };
      expect(frameCentre(after).distanceTo(frameCentre(before))).toBeLessThan(1e-6);
    }
  });

  it("leaves a standing body, a box, a length and a size kept in proportion as they were", () => {
    expect(diameterKeepsAxis(lying("cylinder", { rotationX: 0 }), { width: 30, depth: 30 }, "width")).toBe(false);
    expect(diameterKeepsAxis(lying("box"), { width: 30 }, "width")).toBe(false);
    expect(diameterKeepsAxis(lying("cylinder"), { height: 50 }, "height")).toBe(false);
    expect(diameterKeepsAxis(lying("cylinder"), { width: 30, depth: 30, height: 60 }, "width")).toBe(false);
  });

  it("keeps the picked side of an upright body turned about the vertical or upside down (Antigravity, round 1)", () => {
    expect(diameterKeepsAxis(lying("cylinder", { rotationX: 0, rotation: 45 }), { width: 30, depth: 30 }, "width")).toBe(false);
    expect(diameterKeepsAxis(lying("cylinder", { rotationX: 180 }), { width: 30, depth: 30 }, "width")).toBe(false);
    expect(diameterKeepsAxis(lying("cylinder", { rotationX: 30 }), { width: 30, depth: 30 }, "width")).toBe(true);
  });

  it("leaves a body resting on the plate on it instead of sinking through (Antigravity, round 1)", () => {
    const resting = lying("cylinder");
    const bottom = selectionWorldYBounds(selectionFrameForShapes([resting], [resting.id])!).min;
    const onPlate = { ...resting, elevation: resting.elevation! - bottom } as WorkplaneShape;
    expect(selectionWorldYBounds(selectionFrameForShapes([onPlate], [onPlate.id])!).min).toBeCloseTo(0, 6);
    expect(diameterKeepsAxis(onPlate, { width: 30, depth: 30 }, "width")).toBe(false);
    // On a level workplane raised to 20 mm it stays there too; floating above it, it keeps its axis (Antigravity, round 2).
    const raised = { ...onPlate, elevation: onPlate.elevation! + 20 } as WorkplaneShape;
    expect(diameterKeepsAxis(raised, { width: 30, depth: 30 }, "width", [0, 20])).toBe(false);
    expect(diameterKeepsAxis(raised, { width: 30, depth: 30 }, "width", [0])).toBe(true);
  });
});

describe("The switch Grow from the middle on a change without a named axis (Discussion #2671)", () => {
  it("keeps the middle when the extent changes and leaves a colour change alone", () => {
    const before = lyingHole();
    const grown = patchKeepingWorldCenterWhenResized(before, { depth: 4.5, height: 4.5 });
    expect(grown).not.toBeNull();
    const after = { ...before, ...grown };
    expect(frameCentre(after).y).toBeCloseTo(frameCentre(before).y, 6);
    expect(patchKeepingWorldCenterWhenResized(before, { color: "#123456" })).toBeNull();
    expect(patchKeepingWorldCenterWhenResized(before, { x: 3, depth: 4.5 })).toBeNull();
  });
});
