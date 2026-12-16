import { describe, expect, it } from "vitest";
import { tapeShapeTopologyKey } from "@/components/workplane/viewportShapeObjects";
import type { WorkplaneShape } from "@/types/layerling";

function baseShape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "shape-1",
    kind: "cylinder",
    name: "Cylinder",
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 30,
    color: "#3b82f6",
    ...overrides,
  };
}

describe("tapeShapeTopologyKey flare handling (Audit gp5-07)", () => {
  it("changes when flareBottom, flareTop, or flareChamfer changes on a shape that takes flare", () => {
    const plain = tapeShapeTopologyKey(baseShape());
    const bottomFillet = tapeShapeTopologyKey(baseShape({ flareBottom: 3 }));
    const bottomLarger = tapeShapeTopologyKey(baseShape({ flareBottom: 5 }));
    const bottomChamfer = tapeShapeTopologyKey(baseShape({ flareBottom: 3, flareChamfer: true }));
    const topFillet = tapeShapeTopologyKey(baseShape({ flareTop: 2 }));

    expect(bottomFillet).not.toBe(plain);
    expect(bottomLarger).not.toBe(bottomFillet);
    expect(bottomChamfer).not.toBe(bottomFillet);
    expect(topFillet).not.toBe(plain);
    expect(topFillet).not.toBe(bottomFillet);
  });

  it("stays unchanged when flare is zero or ignored by the shape kind", () => {
    const plain = tapeShapeTopologyKey(baseShape());
    expect(tapeShapeTopologyKey(baseShape({ flareBottom: 0, flareTop: 0 }))).toBe(plain);

    const conePlain = tapeShapeTopologyKey(baseShape({ kind: "cone" }));
    const coneWithFlare = tapeShapeTopologyKey(baseShape({ kind: "cone", flareBottom: 3 }));
    expect(coneWithFlare).toBe(conePlain);
  });
});
