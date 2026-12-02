import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { resizeAnchorPointForFrame, resizeShapeAlongFrameNormal, resizeShapeFromFrameHandle, resizeSignsForHandle, type TransformDragState } from "@/components/workplane/viewportResize";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import { withOwnSizeScaled } from "@/lib/alignSize";
import { mcpFootprintSizePatch } from "@/lib/mcpShapeSettings";
import { worldBoxOfShapes } from "@/lib/scaleByPercent";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { canonicalizeShape, keepsRoundFootprint, shapeDepth, shapeTaperDimensions, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// Round 17, points 2, 7 and 8: bodies that are round across stay round whichever way they are sized, and the
// measures that hang on a footprint follow it.
function made(kind: string, overrides: Partial<WorkplaneShape> = {}, customization = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.kind === kind)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }, customization), id: kind, x: 0, z: 0, elevation: 0, ...overrides } as WorkplaneShape);
}

const box = { id: "box", name: "box", kind: "box", color: "#d41721", x: 60, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, rotationX: 0, rotationZ: 0 } as WorkplaneShape;

/** One body pulled by one of its own handles, as in the editor. */
function pull(shape: WorkplaneShape, handleKey: string, by: THREE.Vector3) {
  const frame = selectionFrameForShapes([shape], [shape.id])!;
  const signs = resizeSignsForHandle(handleKey);
  const start = frame.center.clone().add(new THREE.Vector3((signs.x * frame.width) / 2, 0, (signs.z * frame.depth) / 2));
  const transform = {
    startShape: shape,
    items: [{ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: new THREE.Quaternion() }],
    selectionFrame: frame,
    scaleStartPoint: start,
    scaleSigns: signs,
    scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
  } as unknown as TransformDragState;
  return canonicalizeShape({ ...shape, ...resizeShapeFromFrameHandle(transform, start.clone().add(by), handleKey, false, false, 0, 1000) } as WorkplaneShape);
}

describe("one list of bodies that are round across (point 7)", () => {
  it("holds the knurl and the round gear, and not the rack", () => {
    expect(keepsRoundFootprint(made("knurl"))).toBe(true);
    expect(keepsRoundFootprint({ kind: "gear", gearProfile: "involute" })).toBe(true);
    expect(keepsRoundFootprint({ kind: "gear", gearProfile: "involute", gearType: "rack" })).toBe(false);
    expect(keepsRoundFootprint(made("box"))).toBe(false);
  });

  it("lets a knurl grow from its side handle and keeps its far side where it was", () => {
    const knurl = made("knurl", { width: 20, depth: 20, size: 20 });
    const grown = pull(knurl, "near", new THREE.Vector3(0, 0, 10));
    expect(shapeWidth(grown)).toBeCloseTo(30, 6);
    expect(shapeDepth(grown)).toBeCloseTo(30, 6);
    // The far side stays at z = -10: the middle moved by half of what was added.
    expect(grown.z).toBeCloseTo(5, 6);
  });

  it("keeps a lying cylinder round when the height of a selection with it is pulled", () => {
    const lying = made("cylinder", { width: 20, depth: 20, size: 20, height: 40, rotationX: 90, elevation: 0 });
    const shapes = [lying, box];
    const frame = selectionFrameForShapes(shapes, shapes.map((shape) => shape.id))!;
    const bottom = worldBoxOfShapes([lying]).min.y;
    const patch = resizeShapeAlongFrameNormal(lying, frame, frame.height * 2, false);
    const grown = canonicalizeShape({ ...lying, ...patch } as WorkplaneShape);
    expect(shapeWidth(grown)).toBeCloseTo(40, 6);
    expect(shapeDepth(grown)).toBeCloseTo(40, 6);
    expect(grown.height).toBeCloseTo(40, 6);
    // The selection grows from its floor, so the lying body's bottom moves up as its middle does: 10 becomes 20.
    expect(worldBoxOfShapes([grown]).min.y).toBeCloseTo(bottom * 2, 6);
  });
});

describe("a tapered round body scaled by one size stays round (point 8)", () => {
  it("scales its taper both ways with Size alike", () => {
    const tapered = made("cylinder", { width: 20, depth: 20, size: 20, taperBottomWidth: 20, taperBottomDepth: 20, taperTopWidth: 10, taperTopDepth: 10 });
    for (const size of ["width", "depth"] as const) {
      const grown = withOwnSizeScaled(tapered, size, 2);
      expect(shapeTaperDimensions(grown)).toEqual({ topWidth: 20, topDepth: 20, bottomWidth: 40, bottomDepth: 40 });
      expect(shapeWidth(grown)).toBe(40);
      expect(shapeDepth(grown)).toBe(40);
    }
  });
});

describe("cone defaults and update_object's sizes (point 2)", () => {
  it("keeps a base radius of 0, a cone on its tip", () => {
    const settings = normalizeShapeCustomizations({ cone: { baseRadius: 0, topRadius: 10, height: 20 } });
    expect(settings.cone?.baseRadius).toBe(0);
  });

  it("makes a cone given only its radii as wide as its base, or its top on its tip", () => {
    const wide = makeShapeFromAsset(libraryShapeAssets.find((entry) => entry.kind === "cone")!, { x: 0, z: 0 }, { baseRadius: 20 });
    expect([shapeWidth(wide), shapeDepth(wide)]).toEqual([40, 40]);
    const onTip = makeShapeFromAsset(libraryShapeAssets.find((entry) => entry.kind === "cone")!, { x: 0, z: 0 }, { baseRadius: 0, topRadius: 10 });
    expect([shapeWidth(onTip), shapeDepth(onTip), onTip.baseRadius]).toEqual([20, 20, 0]);
  });

  it("moves a cone's radii with a new width, and leaves what the call gives itself", () => {
    const cone = made("cone", { width: 20, depth: 20, size: 20, baseRadius: 10, topRadius: 4 });
    expect(mcpFootprintSizePatch(cone, { width: 40, size: 40 }, { width: 40 })).toEqual({ baseRadius: 20, topRadius: 8 });
    expect(mcpFootprintSizePatch(cone, { width: 40, size: 40, topRadius: 2 }, { width: 40, topRadius: 2 })).toEqual({ baseRadius: 20 });
    expect(mcpFootprintSizePatch(cone, { baseRadius: 15 }, { baseRadius: 15 })).toEqual({ width: 30, depth: 30, size: 30 });
    const onTip = { ...cone, baseRadius: 0, topRadius: 10 };
    expect(mcpFootprintSizePatch(onTip, { width: 40, size: 40 }, { width: 40 })).toEqual({ topRadius: 20 });
  });

  it("moves a taper, a pyramid's top and a lean, and leaves a plain box and a star's points alone", () => {
    const tapered = made("cylinder", { width: 20, depth: 20, size: 20, taperBottomWidth: 20, taperBottomDepth: 20, taperTopWidth: 10, taperTopDepth: 10 });
    expect(mcpFootprintSizePatch(tapered, { width: 40, size: 40 }, { width: 40 })).toEqual({ taperTopWidth: 20, taperBottomWidth: 40, taperTopDepth: 20, taperBottomDepth: 40 });
    const pyramid = made("pyramid", { width: 20, depth: 20, size: 20, topWidth: 8, topDepth: 6 });
    expect(mcpFootprintSizePatch(pyramid, { width: 40, depth: 30, size: 40 }, { width: 40, depth: 30 })).toEqual({ topWidth: 16, topDepth: 9 });
    const leaning = { ...box, extrudeTopOffsetX: 5, extrudeTopOffsetZ: -2 };
    expect(mcpFootprintSizePatch(leaning, { width: 40, size: 40 }, { width: 40 })).toEqual({ extrudeTopOffsetX: 10 });
    expect(mcpFootprintSizePatch(box, { width: 40, size: 40 }, { width: 40 })).toEqual({});
    expect(mcpFootprintSizePatch(made("star"), { width: 40, size: 40 }, { width: 40 })).toEqual({});
  });
});
