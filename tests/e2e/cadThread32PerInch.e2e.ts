import { describe, expect, it } from "vitest";
import { cadModifierThreadForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { threadPartSolid } from "@/lib/threadSolid";
import { THREAD_SIZES, threadSizeById } from "@/lib/threadGeometry";
import { cad, displayMesh, thread } from "./helpers/threadHarness";

/*
 * At 32 threads per inch the pitch is 0.79375 mm: every height of the thread's inner faces lies right between two
 * ten-thousandths, and rounding noise kept some of them in the body, which then did not close (found with PR #3186).
 * With 16 and 48 threads per inch it happened too. The STEP export (`retrySew`) pairs them by distance; the editor keeps such a thread on its mesh, as saved fillets
 * count that mesh's edges.
 */
describe("threads with 32 turns per inch in the STEP export", () => {
  const sizes = THREAD_SIZES.filter((size) => Math.abs(25.4 / size.pitch - 32) < 1e-6).map((size) => size.id);

  it("covers the coarse, fine and extra-fine sizes", () => {
    expect(sizes).toEqual(["#6-32 UNC", "#8-32 UNC", "#10-32 UNF", "#12-32 UNEF", '1/4"-32 UNEF', '5/16"-32 UNEF', '3/8"-32 UNEF']);
  });

  it.each([...sizes, '3/8"-16 UNC', '3/4"-16 UNF', "#4-48 UNF"].flatMap((id) => (["rod", "screw", "nut", "bore"] as const).map((role) => [id, role] as const)))("builds %s as a %s", (id, role) => {
    const size = threadSizeById(id)!;
    const shape = thread({ threadRole: role, hole: role === "bore", threadDiameter: size.diameter, threadPitch: size.pitch, height: role === "nut" ? size.nutHeight : size.headHeight + 8 });
    const before = cad.shapeCount;
    const solid = threadPartSolid(cad, cadModifierThreadForShape(shape)!, { retrySew: true });
    try {
      expect(cad.isValid(solid)).toBe(true);
      expect(cad.subShapeCount(solid, "solid")).toBe(1);
      const mesh = displayMesh(shape);
      const expected = cadProfileExpectation(mesh.vertices, mesh.faces);
      expect(Math.abs(cad.getVolume(solid) - expected.volume) / expected.volume).toBeLessThan(0.01);
    } finally {
      cad.release(solid);
    }
    expect(cad.shapeCount).toBe(before);
  });
});
