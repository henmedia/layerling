import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { shellClearanceRoom, shellSolidOutward } from "@/lib/cadShell";
import { initOffsetSidewaysKernel } from "./helpers/offsetSidewaysHarness";

const FIXTURE = join(dirname(fileURLToPath(import.meta.url)), "../fixtures/smooth-loft-sideways-3296.brep.gz");

/** Lowest and highest point of the mesh; the kernel's box of a free surface is wider than the surface. */
function meshHeights(cad: OcctKernel, solid: ShapeHandle) {
  const { positions } = cad.tessellate(cad.copy(solid), { linearDeflection: 0.05, angularDeflection: 0.16 });
  let low = Infinity;
  let high = -Infinity;
  for (let i = 1; i < positions.length; i += 3) {
    low = Math.min(low, positions[i]);
    high = Math.max(high, positions[i]);
  }
  return { low, high };
}

describe("hollowing a smooth loft outward (Issue #3296)", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    cad = await initOffsetSidewaysKernel();
  });

  it("grows a wall round the loft, and the room for a clearance, with the bottom open", () => {
    const loft = cad.fromBREP(gunzipSync(readFileSync(FIXTURE)).toString("utf8"));
    const wall = shellSolidOutward(cad, loft, 3, ["bottom"]);
    expect(cad.isValid(wall)).toBe(true);
    expect(cad.getVolume(wall) / 620_709).toBeCloseTo(1, 4);
    expect(meshHeights(cad, wall).low).toBeCloseTo(0, 4);
    const room = shellClearanceRoom(cad, loft, 3, ["bottom"]);
    expect(cad.isValid(room)).toBe(true);
    // The loft (9 302 462 mm3) and the wall round it fill that room.
    expect(cad.getVolume(room) / (9_302_462 + 620_709)).toBeCloseTo(1, 4);
  });
});
