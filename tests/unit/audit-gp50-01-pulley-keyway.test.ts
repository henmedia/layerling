import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { canonicalizeShape, shapeWidth } from "@/lib/workplaneShapes";
import { pulleyFromSize, pulleyOutsideDiameter } from "@/lib/pulleyGeometry";
import { pulleySizeStep } from "@/lib/pulleyBelts";
import { groupOpensAsDrawn } from "@/lib/editorBooleans";
import { normalizeBoreFlat, normalizeBoreKeyWidth } from "@/lib/shaftBore";

describe("audit gp50-01: HTD 8M chordal sizing and DIN 6885-1 > 130 mm", () => {
  it("picks the closest tooth count across HTD 8M's 27->28 chordal jump and keeps uniformly stretched groups open", () => {
    const child = canonicalizeShape({
      id: "htd8-27",
      name: "Pulley",
      kind: "pulley",
      color: "#888888",
      x: 0,
      z: 0,
      elevation: 0,
      rotation: 0,
      width: 1,
      depth: 1,
      size: 1,
      height: 1,
      pulleyGroove: "htd8",
      teeth: 27,
      pulleyBeltWidth: 10,
      pulleyFlange: 1,
      pulleyFlangeRise: 1.5,
      pulleyHubHeight: 6,
      pulleyHubDiameter: 20,
      centerHoleSize: 10,
      boreForm: "keyway",
    } as WorkplaneShape);

    // 27T OD = 67.383 (+3 = 70.383), 28T OD = 70.079 (+3 = 73.079). 71.70 is closer to 27T (1.317) than 28T (1.379).
    const sized = pulleyFromSize(child, { width: 71.7 });
    expect(sized.teeth).toBe(27);
    expect(Math.abs(pulleyOutsideDiameter(27, "htd8") - 68.7)).toBeLessThan(Math.abs(pulleyOutsideDiameter(28, "htd8") - 68.7));

    // pulleySizeStep includes HTD 8M's 0.15 mm chordal jump so uniformly stretched groups stay open across 27..34T.
    expect(pulleySizeStep({ pulleyGroove: "htd8" })).toBeCloseTo(8 / Math.PI + 0.15, 9);
    const w0 = shapeWidth(child);
    const h0 = child.height;
    for (let targetW = 70.4; targetW <= 76.0; targetW += 0.1) {
      const group: WorkplaneShape = {
        id: "g1",
        name: "Group",
        kind: "box",
        color: "#888888",
        x: 0,
        z: 0,
        elevation: 0,
        rotation: 0,
        width: targetW,
        depth: targetW,
        size: targetW,
        height: h0,
        groupOperation: "union",
        groupBaseWidth: w0,
        groupBaseDepth: w0,
        groupBaseHeight: h0,
        groupedShapes: [child],
      };
      expect(groupOpensAsDrawn(group)).toBe(true);
    }
  });

  it("follows DIN 6885-1 above 130 mm shaft diameter", () => {
    const expected: Array<[number, number, number]> = [
      [130, 32, 7.4],
      [131, 36, 8.4],
      [150, 36, 8.4],
      [160, 40, 9.4],
      [200, 45, 10.4],
      [230, 50, 11.4],
      [260, 56, 12.4],
      [290, 63, 12.4],
      [291, 70, 14.4],
      [330, 70, 14.4],
      [331, 80, 15.4],
      [380, 80, 15.4],
      [381, 90, 17.4],
      [440, 90, 17.4],
      [500, 100, 19.5],
    ];
    for (const [diameter, width, depth] of expected) {
      expect(normalizeBoreKeyWidth(undefined, diameter)).toBe(width);
      expect(normalizeBoreFlat(undefined, diameter, "keyway")).toBe(depth);
    }
  });
});
