import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { cad, displayMesh, gear } from "./helpers/gearHarness";

describe("ratchet gear exact CAD solid (Discussion #2707)", () => {
  it.each<[string, Partial<WorkplaneShape>]>([
    ["6 teeth clockwise with round bore", { teeth: 6, ratchetDirection: "clockwise", ratchetToothDepth: 0.45, centerHoleSize: 6 }],
    ["6 teeth anticlockwise without bore", { teeth: 6, ratchetDirection: "anticlockwise", ratchetToothDepth: 0.45, centerHoleSize: 0 }],
    ["16 teeth clockwise with D-bore", { teeth: 16, ratchetDirection: "clockwise", ratchetToothDepth: 0.5, centerHoleSize: 6, boreForm: "d" }],
    ["48 teeth anticlockwise shallow teeth", { teeth: 48, ratchetDirection: "anticlockwise", ratchetToothDepth: 0.25, centerHoleSize: 10 }],
    ["120 teeth clockwise fine teeth", { teeth: 120, ratchetDirection: "clockwise", ratchetToothDepth: 0.45, centerHoleSize: 10 }],
  ])("builds valid exact OCCT solid matching display mesh: %s", (_name, extra) => {
    const shape = gear({
      gearType: "ratchet",
      width: 40,
      depth: 40,
      size: 40,
      height: 8,
      ...extra,
    });
    const part = cadModifierProfileForShape(shape);
    expect(part).not.toBeNull();
    const solid = profileExtrusionSolid(cad, part!);
    try {
      expect(cad.isValid(solid)).toBe(true);
      const expected = displayMesh(shape);
      expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
      expect(Math.abs(cad.getVolume(solid) - expected.volume) / expected.volume).toBeLessThan(0.01);
    } finally {
      cad.release(solid);
    }
  });

  it("allows edge filleting on a ratchet wheel exact solid", () => {
    const shape = gear({
      gearType: "ratchet",
      teeth: 12,
      width: 40,
      depth: 40,
      size: 40,
      height: 8,
      ratchetToothDepth: 0.45,
      ratchetDirection: "clockwise",
      centerHoleSize: 8,
    });
    const part = cadModifierProfileForShape(shape);
    expect(part).not.toBeNull();
    const solid = profileExtrusionSolid(cad, part!);
    try {
      const edges = cad.getSubShapes(solid, "edge");
      expect(edges.length).toBeGreaterThan(0);
      const filleted = cad.fillet(solid, edges, 0.2);
      try {
        expect(cad.isValid(filleted)).toBe(true);
        expect(cad.getVolume(filleted)).toBeGreaterThan(0);
        expect(cad.getVolume(filleted)).toBeLessThan(cad.getVolume(solid));
      } finally {
        cad.release(filleted);
      }
    } finally {
      cad.release(solid);
    }
  });
});
