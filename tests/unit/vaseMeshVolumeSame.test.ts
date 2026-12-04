import { describe, expect, it } from "vitest";
import { meshVolume } from "@/lib/vase/vase-geometry.mjs";

// Antigravity full check 04.12.2026, block 4.6: the volume read in place gives the very same number as before.
function before(positions: Float32Array | Float64Array) {
  let v = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.subarray(i, i + 9);
    v += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  return v / 6;
}

describe("the volume of a vase's mesh", () => {
  it("is to the last bit what it was, for 32- and 64-bit positions", () => {
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 200 - 100;
    for (const Kind of [Float32Array, Float64Array]) {
      const positions = new Kind(9 * 50_000);
      for (let i = 0; i < positions.length; i += 1) positions[i] = random();
      expect(Object.is(meshVolume(positions), before(positions))).toBe(true);
    }
  });

  it("takes a plain list as well", () => {
    expect(meshVolume([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1])).toBe(0);
  });
});
