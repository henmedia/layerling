import { describe, expect, it } from "vitest";
import { tapeShapeTopologyKey } from "@/components/workplane/viewportShapeObjects";
import type { WorkplaneShape } from "@/types/layerling";

function baseBox(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "box-1",
    kind: "box",
    name: "Box",
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    color: "#3b82f6",
    ...overrides,
  };
}

describe("tapeShapeTopologyKey cornerRelief and twistPivot handling (Audit gp5-15)", () => {
  it("changes when cornerRelief is enabled, resized, or toggled via hole on a box", () => {
    const plainHole = tapeShapeTopologyKey(baseBox({ hole: true }));
    const reliefSmall = tapeShapeTopologyKey(baseBox({ hole: true, cornerRelief: 0.5 }));
    const reliefLarge = tapeShapeTopologyKey(baseBox({ hole: true, cornerRelief: 1.5 }));
    const solidWithRelief = tapeShapeTopologyKey(baseBox({ hole: false, cornerRelief: 0.5 }));
    const plainSolid = tapeShapeTopologyKey(baseBox({ hole: false }));

    expect(reliefSmall).not.toBe(plainHole);
    expect(reliefLarge).not.toBe(reliefSmall);
    expect(reliefSmall).not.toBe(solidWithRelief);
    // Corner relief is ignored on a solid box, so the topology key stays unchanged.
    expect(solidWithRelief).toBe(plainSolid);
  });

  it("changes when rotationPivot moves on a twisted shape, and stays stable on pure resize or without twist", () => {
    const twistedCenter = tapeShapeTopologyKey(baseBox({ extrudeTwist: 45 }));
    const twistedOffsetA = tapeShapeTopologyKey(baseBox({ extrudeTwist: 45, rotationPivot: [0.25, 0, 0] }));
    const twistedOffsetB = tapeShapeTopologyKey(baseBox({ extrudeTwist: 45, rotationPivot: [-0.25, 0, 0.25] }));
    const twistedOffsetAResized = tapeShapeTopologyKey(baseBox({ extrudeTwist: 45, rotationPivot: [0.25, 0, 0], width: 40, depth: 30 }));

    expect(twistedOffsetA).not.toBe(twistedCenter);
    expect(twistedOffsetB).not.toBe(twistedOffsetA);
    // Normalized pivot stays the same on pure resize so tape attachments can follow.
    expect(twistedOffsetAResized).toBe(twistedOffsetA);

    // Without twist, rotationPivot does not change geometry topology.
    const untwisted = tapeShapeTopologyKey(baseBox());
    const untwistedPivot = tapeShapeTopologyKey(baseBox({ rotationPivot: [0.25, 0, 0] }));
    expect(untwistedPivot).toBe(untwisted);
  });
});
