import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { OcctKernel } from "occt-wasm";
import { isClosedSolid, offsetSolid } from "@/lib/cadShell";

const occtDir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));

/**
 * Exact 2-face open cylinder returned by OCCT BRepOffset_MakeOffset (-0.4 mm, JoinType.Arc) on a
 * filleted cylinder body (gp46-04 Seed 75): OCCT dropped the bottom cap and 50 boss faces yet still
 * marked the solid valid (`isValid=true`, 1 solid, 1 shell, 2 faces). Its cylinder wire is
 * `-9 0 -7 0 +7 0 *`, leaving the seam edge dead-ending at a degree-1 vertex (`z = -17.3`).
 */
const OPEN_OFFSET_CYLINDER_BREP = `
CASCADE Topology V3, (c) Open Cascade
Locations 0
Curve2ds 4
1 0 37.600000000000001 1 0 
2 0 0 1 0 -0 1 18.600000000000001
1 6.2831853071795862 -0 0 1 
1 0 -0 0 1 
Curves 2
2 0 17.700000047683719 19.899999952316286 0 2.2204460492503131e-16 1 1 0 -0 -0 1 -2.2204460492503131e-16 18.600000000000001
1 18.600000000000001 17.700000047683709 -17.700000047683716 0 2.2204460492503131e-16 1 
Polygon3D 0
PolygonOnTriangulations 0
Surfaces 2
2 0 17.700000047683712 -17.700000047683716 0 2.2204460492503131e-16 1 1 0 -0 -0 1 -2.2204460492503131e-16 18.600000000000001
1 0 17.700000047683719 19.899999952316286 0 2.2204460492503131e-16 1 1 0 -0 -0 1 -2.2204460492503131e-16 
Triangulations 0

TShapes 10
Ve
1.00000010658141e-07
18.6 17.7000000476837 19.8999999523163
0 0

0101101
*
Ed
 1e-07 1 1 0
1  1 0 0 6.28318530717959
2  1 1 0 0 6.28318530717959
2  2 2 0 0 6.28318530717959
0

0101100
+10 0 -10 0 *
Ve
1.00000010658141e-07
18.6 17.7000000476837 -17.3000000476837
0 0

0101101
*
Ed
 1e-07 1 1 0
1  2 0 0.399999999999999 37.6
3  3 4CN 1 0 0.399999999999999 37.6
0

0101000
-10 0 +8 0 *
Wi

0101100
-9 0 -7 0 +7 0 *
Fa
0  1e-07 1 0

0101000
+6 0 *
Wi

0101100
+9 0 *
Fa
0  1e-07 2 0

0111000
+4 0 *
Sh

0101100
+5 0 +3 0 *
So

1100100
+2 0 *

+1 0 
`;

describe("Audit gp46-04: isClosedSolid rejects open offset solids with dangling seam vertices", () => {
  it("rejects the 2-face open cylinder while accepting valid closed primitives and poles", async () => {
    const cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });
    try {
      const broken = cad.fromBREP(OPEN_OFFSET_CYLINDER_BREP);
      // OCCT considers this half-open shell valid with 1 solid and 1 shell:
      expect(cad.isValid(broken)).toBe(true);
      expect(cad.subShapeCount(broken, "solid")).toBe(1);
      expect(cad.subShapeCount(broken, "face")).toBe(2);
      // isClosedSolid MUST reject it because the seam edge terminates at a degree-1 dead-end vertex:
      expect(isClosedSolid(cad, broken)).toBe(false);

      // Valid closed solids — including cones, spheres, tori, and offset results — must stay accepted:
      const box = cad.makeBox(20, 20, 20);
      const cyl = cad.makeCylinder(10, 20);
      const cone = cad.makeCone(10, 0, 20);
      const frustum = cad.makeCone(10, 4, 20);
      const sphere = cad.makeSphere(10);
      const torus = cad.makeTorus(12, 4);
      for (const solid of [box, cyl, cone, frustum, sphere, torus]) {
        expect(isClosedSolid(cad, solid)).toBe(true);
      }

      const shrunkBox = offsetSolid(cad, box, 1, true, "round");
      expect(cad.getVolume(shrunkBox)).toBeCloseTo(18 * 18 * 18, 1);
      const shrunkCyl = offsetSolid(cad, cyl, 1, true, "round");
      expect(cad.getVolume(shrunkCyl)).toBeCloseTo(Math.PI * 9 * 9 * 18, 1);
      const grownCone = offsetSolid(cad, cone, 1, false, "round");
      expect(isClosedSolid(cad, grownCone)).toBe(true);
      expect(cad.getVolume(grownCone)).toBeGreaterThan(cad.getVolume(cone));
      const shrunkSphere = offsetSolid(cad, sphere, 1, true, "round");
      expect(cad.getVolume(shrunkSphere)).toBeCloseTo((4 / 3) * Math.PI * 9 ** 3, 1);
    } finally {
      cad.releaseAll();
    }
  });
});
