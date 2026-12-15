import { describe, expect, it } from "vitest";
import { normalizeOverhangAngle } from "@/lib/overhangLimits";
import { bedOverhangs } from "@/lib/printBed";
import type { WorkplaneShape } from "@/types/layerling";

describe("third whole-project check, held-back points", () => {
  it("takes an overhang angle written as text like the other check options", () => {
    expect(normalizeOverhangAngle("50")).toBe(50);
    expect(normalizeOverhangAngle(" 60 ")).toBe(60);
    expect(normalizeOverhangAngle("")).toBe(45);
    expect(normalizeOverhangAngle("abc")).toBe(45);
    expect(normalizeOverhangAngle("90")).toBe(70);
  });

  it("measures an upright cylinder-wrapped body on a square plate by its wrapped mesh, not its full cylinder box", () => {
    // A small arc wrapped around a 220 mm cylinder centred at z = -90: the full cylinder box reaches z = -200
    // (100 mm past a 200 x 200 plate), while the actual arc vertices sit at world z in [5, 15], x in [-10, 10].
    const wrappedArc: WorkplaneShape = {
      id: "wrapped-arc",
      name: "Wrapped arc",
      kind: "mesh",
      color: "#3b82f6",
      x: 0,
      z: -90,
      elevation: 0,
      size: 220,
      width: 220,
      depth: 220,
      height: 10,
      rotation: 0,
      importedMesh: {
        positions: [
          -10, 0, 95,
          10, 0, 95,
          0, 10, 105,
        ],
        baseWidth: 220,
        baseDepth: 220,
        baseHeight: 10,
        triangleCount: 1,
        sourceFormat: "json",
      },
      cylinderWrap: { diameter: 200 },
    };
    expect(bedOverhangs([wrappedArc], 200, 200, 200)).toEqual([]);

    // Moved forward so the actual arc vertices reach world z = 115 (15 mm past the front edge at +100):
    const overhangingArc: WorkplaneShape = { ...wrappedArc, id: "wrapped-arc-over", z: 10 };
    const overhangs = bedOverhangs([overhangingArc], 200, 200, 200);
    expect(overhangs).toHaveLength(1);
    expect(overhangs[0].front).toBeCloseTo(15, 3);
    expect(overhangs[0].back).toBe(0);
  });
});
