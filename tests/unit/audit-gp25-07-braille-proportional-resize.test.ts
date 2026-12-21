import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { brailleNaturalSize, type BrailleFields } from "@/lib/braille";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { resizeKeepingProportionsFromHeight } from "@/components/workplane/viewportResize";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp25-07: resizeKeepingProportionsFromHeight stopped shrinking at the minimum size for
 * pulley, bearing and gridfinity, but omitted braille. Shrinking a selection containing a Braille
 * plaque past its dot-grid minimum shrank sibling bodies into the clamped plaque and distorted proportions.
 */

function makeBraille(fields: BrailleFields, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "braille")!;
  const base = { ...makeShapeFromAsset(asset), ...fields } as WorkplaneShape;
  const size = brailleNaturalSize(base);
  return canonicalizeShape({ ...base, width: size.width, depth: size.depth, height: size.height, size: Math.max(size.width, size.depth), ...extra });
}

describe("Audit gp25-07: proportional height resize stops at Braille minimum plate size", () => {
  it("clamps proportional shrink of a selection containing a Braille plaque at its dot-grid limit without overlapping siblings", () => {
    const plaque = makeBraille({ brailleText: "Hi", braillePlateWidth: 60, braillePlateDepth: 30, braillePlateThickness: 4 }, { id: "plaque", x: 0, z: 0, elevation: 0 });
    const box = sceneShape({ id: "box", name: "Box", kind: "box", color: "#888888", x: 50, z: 0, elevation: 0, width: 20, depth: 20, height: 10 });
    const frame = selectionFrameForShapes([plaque, box], [plaque.id, box.id])!;
    const items = [plaque, box].map((s) => ({
      id: s.id,
      startShape: s,
      startCenter: new THREE.Vector3(s.x, (s.elevation ?? 0) + s.height / 2, s.z),
    }));

    // Request height = 1.0 (factor = 0.1), well below Braille's gridWidth / width = 16 / 60 = 0.2667.
    const patches = resizeKeepingProportionsFromHeight(items, frame, 1.0, false, 500, 500)!;
    expect(patches).toBeTruthy();
    const afterPlaque = canonicalizeShape({ ...plaque, ...patches[0].patch });
    const afterBox = canonicalizeShape({ ...box, ...patches[1].patch });

    // Stops at factor = 16 / 60: plaque stays at gridWidth (16) and keeps proportion on depth (8) and height (1.2); box stays disjoint to the right.
    expect(afterPlaque.width).toBeCloseTo(16, 3);
    expect(afterPlaque.depth).toBeCloseTo(8, 3);
    expect(afterPlaque.height).toBeCloseTo(1.2, 3);
    expect(afterBox.width).toBeCloseTo(20 * (16 / 60), 3);
    expect(afterPlaque.x + afterPlaque.width / 2).toBeLessThan(afterBox.x - afterBox.width / 2);
  });

  it("still grows a Braille plaque proportionally and does not lock sibling shrinking for dots-only Braille", () => {
    const plaque = makeBraille({ brailleText: "Hi", braillePlateWidth: 60, braillePlateDepth: 30, braillePlateThickness: 4 }, { id: "plaque", x: 0, z: 0, elevation: 0 });
    const frame = selectionFrameForShapes([plaque], [plaque.id])!;
    const grown = resizeKeepingProportionsFromHeight(
      [{ id: plaque.id, startShape: plaque, startCenter: new THREE.Vector3(0, plaque.height / 2, 0) }],
      frame,
      9.0,
      false,
      500,
      500,
    )!;
    const afterGrown = canonicalizeShape({ ...plaque, ...grown[0].patch });
    expect(afterGrown.width).toBeCloseTo(120, 3);
    expect(afterGrown.depth).toBeCloseTo(60, 3);
    expect(afterGrown.height).toBeCloseTo(9, 3);
    expect(afterGrown.brailleDotDiameter).toBe(1.5);

    // Dots-only Braille (fixed size) selected with a box does not block shrinking the box.
    const dots = makeBraille({ brailleText: "Hi", braillePlate: false }, { id: "dots", x: 0, z: 0, elevation: 0 });
    const box = sceneShape({ id: "box2", name: "Box2", kind: "box", color: "#888888", x: 40, z: 0, elevation: 0, width: 20, depth: 20, height: 10 });
    const multiFrame = selectionFrameForShapes([dots, box], [dots.id, box.id])!;
    const multiItems = [dots, box].map((s) => ({
      id: s.id,
      startShape: s,
      startCenter: new THREE.Vector3(s.x, (s.elevation ?? 0) + s.height / 2, s.z),
    }));
    const shrunk = resizeKeepingProportionsFromHeight(multiItems, multiFrame, 5.0, false, 500, 500)!;
    const afterBox = canonicalizeShape({ ...box, ...shrunk[1].patch });
    expect(afterBox.height).toBeCloseTo(5, 3);
  });
});
