import { describe, expect, it } from "vitest";
import { TORUS_MAX_TUBE_RATIO, torusTubeRatio } from "@/lib/torusShape";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit 10: torusTubeRatio upper clamp", () => {
  it("clamps legacy height/outer fallback and explicit values to TORUS_MAX_TUBE_RATIO (1)", () => {
    expect(torusTubeRatio({ width: 10, depth: 10, height: 20 })).toBe(TORUS_MAX_TUBE_RATIO);
    expect(torusTubeRatio({ width: 20, depth: 20, height: 10, torusTubeRatio: 2.5 })).toBe(TORUS_MAX_TUBE_RATIO);
    const canon = canonicalizeShape({
      id: "torus-tall",
      name: "Torus",
      kind: "torus",
      color: "#888888",
      x: 0,
      z: 0,
      elevation: 0,
      size: 10,
      width: 10,
      depth: 10,
      height: 25,
      rotation: 0,
    } as WorkplaneShape);
    expect(canon.torusTubeRatio).toBeLessThanOrEqual(TORUS_MAX_TUBE_RATIO);
  });
});
