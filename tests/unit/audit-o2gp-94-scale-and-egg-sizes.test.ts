import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { measuredShapesExtent } from "@/components/workplane/ViewportOverlays";
import { scaleShapesByPercentKeepingZones } from "@/lib/keepShapeZone";
import { allowsTypedAboveSliderMax, SELECTION_SIZE_IDS } from "@/lib/selectionSizes";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const bottomOf = (shapes: readonly WorkplaneShape[]) =>
  measuredShapesExtent(shapes, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3()).min.y;

function made(kind: string, id: string, over: Partial<WorkplaneShape>): WorkplaneShape {
  const shape = canonicalizeShape({ ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === kind)!), id, x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 40, size: 20, ...over } as WorkplaneShape);
  // Set down on the plate by its real end, as "Drop to workplane" does.
  return { ...shape, elevation: (shape.elevation ?? 0) - bottomOf([shape]) };
}

function scaled(shapes: WorkplaneShape[], percent: number, mode: "each" | "together") {
  const result = scaleShapesByPercentKeepingZones(shapes, percent, mode, () => 10000, shapes, bottomOf);
  if (!result.ok) throw new Error(result.reason);
  const patches = new Map(result.patches.map((entry) => [entry.id, entry.patch]));
  return shapes.map((shape) => canonicalizeShape({ ...shape, ...patches.get(shape.id) } as WorkplaneShape));
}

// A tilted round body ends above the lowest corner of the box turned with it: grown from that corner, a post standing
// on the plate floated above it at 200 % and sank into it at 50 %.
describe("Scale by percent keeps what stands on the plate there", () => {
  const tilts: Array<Partial<WorkplaneShape>> = [{ rotationX: 45 }, { rotationX: 30, rotationZ: 20 }, { rotationX: 90, rotation: 30 }, {}];
  for (const kind of ["cylinder", "cone", "sphere", "box"]) for (const mode of ["each", "together"] as const) {
    it(`${kind}, ${mode}`, () => {
      for (const tilt of tilts) for (const percent of [50, 200]) {
        const next = scaled([made(kind, "a", tilt)], percent, mode);
        expect(Math.abs(bottomOf(next)), JSON.stringify({ tilt, percent })).toBeLessThan(0.06);
      }
    });
  }

  // Neck, spacing and the least and largest size do not grow with an egg: its bottom is set by hand, and must be the real one too.
  it.each([
    ["halves", { eggParts: "screw", rotationZ: 45 }, [40, 50, 150, 200]],
    ["at the largest size", { eggWidth: 600, eggHeight: 800, width: 600, depth: 600, height: 800, rotationX: 45 }, [200]],
    ["at the least size", { eggWidth: 2, eggHeight: 2, width: 2, depth: 2, height: 2, rotationX: 45 }, [20]],
  ] as Array<[string, Partial<WorkplaneShape>, number[]]>)("a tilted egg, %s", (_name, over, percents) => {
    for (const mode of ["each", "together"] as const) for (const percent of percents) {
      const next = scaled([made("egg", "a", over)], percent, mode);
      expect(Math.abs(bottomOf(next)), `${mode} ${percent}`).toBeLessThan(0.06);
    }
  });

  it("a tilted post beside an upright box, together", () => {
    const next = scaled([made("cylinder", "a", { rotationX: 45 }), made("box", "b", { x: 60 })], 200, "together");
    for (const shape of next) expect(Math.abs(bottomOf([shape])), shape.id).toBeLessThan(0.06);
  });
});

describe("The egg's sizes are sizes like the others", () => {
  it("several eggs share them, and both take a typed value beyond the slider", () => {
    for (const id of ["eggWidth", "eggHeight"]) {
      expect(SELECTION_SIZE_IDS.has(id), id).toBe(true);
      expect(allowsTypedAboveSliderMax(id), id).toBe(true);
    }
  });
});
