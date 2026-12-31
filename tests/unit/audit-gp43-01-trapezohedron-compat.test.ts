import { describe, expect, it } from "vitest";
import {
  createTrapezohedronGeometry,
  trapezohedronData,
  trapezohedronDefaultDimensions,
  trapezohedronFaces,
} from "@/lib/trapezohedronShape";

describe("Audit gp43-01: untruncated trapezohedron bit-identical to 1.217.0", () => {
  it("keeps exact 1.217.0 float64 belt heights and vertex coordinates when topFlat and bottomFlat are omitted or 0", () => {
    for (let sides = 3; sides <= 24; sides += 1) {
      const def = trapezohedronDefaultDimensions(sides);
      for (const [width, height, depth] of [
        [def.width, def.height, def.depth],
        [31.5, 13.2, 18.7],
        [20, 0.2, 17.32],
        [10, 300, 10],
      ]) {
        const halfHeight = height / 2;
        const t = Math.tan(Math.PI / (2 * sides));
        const offsetY = halfHeight * t * t;
        const expectedUpperY = halfHeight + offsetY;
        const expectedLowerY = halfHeight - offsetY;

        const data = trapezohedronData(width, height, depth, sides);
        for (let k = 0; k < 2 * sides; k += 1) {
          expect(data.vertices[k].y).toBe(k % 2 === 0 ? expectedUpperY : expectedLowerY);
        }

        const facesDefault = trapezohedronFaces(width, height, depth, sides);
        const facesZero = trapezohedronFaces(width, height, depth, sides, 0, 0);
        expect(facesZero).toEqual(facesDefault);

        const gDefault = createTrapezohedronGeometry(width, height, depth, sides);
        const gZero = createTrapezohedronGeometry(width, height, depth, sides, 0, 0);
        expect(Array.from(gZero.getAttribute("position").array)).toEqual(
          Array.from(gDefault.getAttribute("position").array),
        );
        gDefault.dispose();
        gZero.dispose();
      }
    }
  });
});
