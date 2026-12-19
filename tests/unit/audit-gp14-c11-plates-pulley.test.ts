import { describe, expect, it } from "vitest";
import { plateCenterX, plateCenterZ, plateCount, plateIndexAt } from "@/lib/buildPlates";
import { pulleyFromSize, pulleyMeasures } from "@/lib/pulleyGeometry";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// Audit gp14-c11: mutation checks of the code of the last two days found these paths unguarded by any test.

const names = (count: number) => Array.from({ length: count }, () => "");

describe("plateIndexAt in rows whose last row is not full (audit gp14-c11)", () => {
  it("never names a plate that is not there: the empty place of the last row gives the nearest plate", () => {
    const five = { width: 200, depth: 100, plates: names(5), platesPerRow: 4 };
    // Row 1, column 1 would be plate 5, of only five (0 to 4).
    const index = plateIndexAt(five, plateCenterX(five, 1), plateCenterZ(five, 4));
    expect(index).toBeLessThan(plateCount(five));
    // Plate 1 lies one row pitch away, plate 4 a whole plate pitch.
    expect(index).toBe(1);
    const three = { width: 200, depth: 100, plates: names(3), platesPerRow: 2 };
    for (let column = 0; column < 4; column += 1) {
      for (let row = 0; row < 4; row += 1) {
        const at = plateIndexAt(three, column * 110, row * 60);
        expect(at).toBeGreaterThanOrEqual(0);
        expect(at).toBeLessThan(3);
      }
    }
  });
});

function pulley(overrides: Partial<WorkplaneShape>): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "pulley")!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, 0, 0), id: "p", x: 0, z: 0, elevation: 0, ...overrides } as WorkplaneShape);
}

describe("a pulley sized by its height (audit gp14-c11)", () => {
  it("gives a thin rope back from the height it makes (the inverse below 4 mm)", () => {
    for (const rope of [1.5, 2, 3, 3.6]) {
      const start = pulley({ pulleyGroove: "round", pulleyDiameter: 24, pulleyRopeDiameter: 4 });
      const target = pulley({ pulleyGroove: "round", pulleyDiameter: 24, pulleyRopeDiameter: rope });
      const sized = pulleyFromSize(start, { height: pulleyMeasures(target).height });
      expect(sized.pulleyRopeDiameter).toBeCloseTo(rope, 6);
    }
  });

  it("counts the thrust rings in the height, so the groove gets what is dragged", () => {
    const cases: Array<[Partial<WorkplaneShape>, keyof WorkplaneShape, number]> = [
      [{ pulleyGroove: "gt2", pulleyBeltWidth: 6 }, "pulleyBeltWidth", 9],
      [{ pulleyGroove: "v", pulleyGrooveWidth: 6 }, "pulleyGrooveWidth", 8],
      [{ pulleyGroove: "round", pulleyDiameter: 24, pulleyRopeDiameter: 4 }, "pulleyRopeDiameter", 6],
    ];
    for (const [base, key, wanted] of cases) {
      const start = pulley({ ...base, pulleyThrustRing: true, pulleyThrustRingHeight: 1 });
      expect(pulleyMeasures(start).thrustRingHeight).toBeGreaterThan(0);
      const target = pulley({ ...base, [key]: wanted, pulleyThrustRing: true, pulleyThrustRingHeight: 1 });
      const sized = pulleyFromSize(start, { height: pulleyMeasures(target).height }) as Record<string, number>;
      expect(sized[key]).toBeCloseTo(wanted, 6);
    }
  });
});
