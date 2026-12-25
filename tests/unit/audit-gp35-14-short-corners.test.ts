import { describe, expect, it } from "vitest";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import { applySketchChamfer, applySketchCorners, applySketchFillet } from "@/lib/sketchFilletChamfer";
import type { SketchProfile } from "@/types/layerling";

function square(size: number): SketchProfile {
  return {
    points: [
      { id: "p0", x: 0, z: 0, mode: "corner" },
      { id: "p1", x: size, z: 0, mode: "corner" },
      { id: "p2", x: size, z: size, mode: "corner" },
      { id: "p3", x: 0, z: size, mode: "corner" },
    ],
    segments: [
      { id: "s0", startId: "p0", endId: "p1", kind: "line" },
      { id: "s1", startId: "p1", endId: "p2", kind: "line" },
      { id: "s2", startId: "p2", endId: "p3", kind: "line" },
      { id: "s3", startId: "p3", endId: "p0", kind: "line" },
    ],
  };
}

describe("Audit gp35-14: applySketchCorners on short shared sides (0.05..0.11 mm)", () => {
  it.each(["chamfer", "fillet"] as const)("applies %s to all 4 corners of a 0.08 mm square instead of skipping 2", (kind) => {
    let seq = 0;
    const mk = (prefix: string) => `${prefix}-${++seq}`;
    const result = applySketchCorners(square(0.08), ["p0", "p1", "p2", "p3"], kind, 0.03, mk);
    expect(result).not.toBeNull();
    expect(result!.applied).toBe(4);
    expect(result!.skipped).toBe(0);
    expect(result!.profile.points).toHaveLength(8);
    expect(result!.profile.segments).toHaveLength(8);
    expect(cadSketchRegions(result!.profile)).toHaveLength(1);
  });

  it("still rejects corners whose original sides are shorter than 0.05 mm", () => {
    let seq = 0;
    const mk = (prefix: string) => `${prefix}-${++seq}`;
    const tiny = square(0.04);
    expect(applySketchChamfer(tiny, "p0", 0.01, mk)).toBeNull();
    expect(applySketchFillet(tiny, "p0", 0.01, mk)).toBeNull();
    expect(applySketchCorners(tiny, ["p0", "p1", "p2", "p3"], "chamfer", 0.01, mk)).toBeNull();
  });
});
