import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import { shellSolidOutward } from "@/lib/cadShell";
import { CANNOT_HOLLOW_OUTWARD_MESSAGE, SHELL_SIDES } from "@/lib/shellLimits";

describe("shellSolidOutward with five open sides", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
  });

  it("builds the single remaining closed side as a valid plate for both sharp and round edges", () => {
    const mark = cad.checkpoint();
    try {
      const box = cad.makeBoxFromCorners({ x: -10, y: 0, z: -15 }, { x: 10, y: 20, z: 15 });
      const wall = 2;
      const expectedVolumes: Record<(typeof SHELL_SIDES)[number], number> = {
        top: 20 * 30 * wall,
        bottom: 20 * 30 * wall,
        front: 20 * 20 * wall,
        back: 20 * 20 * wall,
        left: 30 * 20 * wall,
        right: 30 * 20 * wall,
      };
      for (const closedSide of SHELL_SIDES) {
        const openSides = SHELL_SIDES.filter((side) => side !== closedSide);
        for (const edges of ["sharp", "round"] as const) {
          const plate = shellSolidOutward(cad, box, wall, openSides, edges);
          expect(cad.isSolid(plate), `${closedSide}/${edges}`).toBe(true);
          expect(cad.isValid(plate), `${closedSide}/${edges}`).toBe(true);
          expect(cad.getVolume(plate), `${closedSide}/${edges}`).toBeCloseTo(expectedVolumes[closedSide], 2);
          // Plate must not overlap the cavity (the original box).
          expect(Math.abs(cad.getVolume(cad.common(plate, box))), `${closedSide}/${edges}`).toBeLessThan(1e-3);
        }
      }
      // All six sides open still refuses.
      expect(() => shellSolidOutward(cad, box, wall, [...SHELL_SIDES], "sharp")).toThrow(CANNOT_HOLLOW_OUTWARD_MESSAGE);
    } finally {
      cad.releaseSince(mark);
    }
  });
});
