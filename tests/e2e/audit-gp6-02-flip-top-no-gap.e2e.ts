import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { lidForSolid, normalizeLidOptions } from "@/lib/lidTool";

describe("Audit gp6-02: a flip-top on a lid with no gap", () => {
  it.each([0, 0.05, 0.1])("keeps flap and plate apart and in one piece by the hinge at gap %s", async (gap) => {
    const kernel = await Module();
    kernel.setup();
    const outer = kernel.Manifold.cylinder(40, 20, 20, 192).rotate([-90, 0, 0]);
    const cavity = kernel.Manifold.cylinder(40, 18, 18, 192).rotate([-90, 0, 0]).translate([0, 2, 0]);
    const pot = outer.subtract(cavity);
    const options = normalizeLidOptions({ type: "screw", thickness: 2, gap, wall: 1.6, threadPitch: 3, threadTurns: 2, flipTop: true, flipTopOpening: 8 });
    const result = lidForSolid(kernel, pot, options);
    if ("error" in result) throw new Error(JSON.stringify(result.error));
    const pieces = result.lid.decompose();
    expect(pieces.map((piece) => piece.volume()).filter((volume) => Math.abs(volume) > 1e-6)).toHaveLength(1);
    expect(pieces).toHaveLength(1);
    [...pieces, result.lid, pot, cavity, outer].forEach((solid) => solid.delete());
  });
});
