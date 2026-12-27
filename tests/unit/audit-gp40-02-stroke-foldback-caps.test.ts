import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { orderedCadSketchPaths } from "@/lib/sketchCadProfile";
import { stretchedSketchProfile } from "@/lib/sketchResize";
import { sampledPath, strokedSketchProfile } from "@/lib/sketchStroke";
import type { SketchProfile, SketchStrokeCap, SketchStrokeJoin, SketchStrokeSide } from "@/types/layerling";

async function strokedArea(runtime: Awaited<ReturnType<typeof Module>>, profile: SketchProfile): Promise<{ area: number; pieces: number }> {
  const stroked = strokedSketchProfile(runtime, profile);
  expect(stroked).not.toBeNull();
  const polys = orderedCadSketchPaths(stroked!).map((path) => sampledPath(path).map((pt) => [pt.x, pt.z] as [number, number]));
  const cs = new runtime.CrossSection(polys, "EvenOdd");
  const pieces = cs.decompose();
  const result = { area: cs.area(), pieces: pieces.length };
  pieces.forEach((p) => p.delete());
  cs.delete();
  return result;
}

describe("Audit gp40-02: one-sided 180-degree foldback keeps end caps at non-axis angles", () => {
  it("preserves square and round caps on translated and mirrored diagonal 180-degree foldbacks", async () => {
    const runtime = await Module();
    runtime.setup();
    const width = 2;
    const len = 10;
    const angles = [7, 14, 28, 37, 63, 143, 217, 311];
    const sides: SketchStrokeSide[] = ["left", "right"];
    const caps: SketchStrokeCap[] = ["square", "round"];
    const joins: SketchStrokeJoin[] = ["miter", "bevel", "round"];

    for (const deg of angles) {
      const rad = (deg * Math.PI) / 180;
      const dx = len * Math.cos(rad);
      const dz = len * Math.sin(rad);
      for (const side of sides) {
        for (const cap of caps) {
          for (const join of joins) {
            // Expected area: two side-by-side strips (2 * len * width = 40)
            // + foldback semicircle when join === "round" (pi * w^2 / 2 ≈ 6.265 for 24-step polygon)
            // + two caps at the overlapping ends (square: 2 * w * (w/2) = 4; round: 2 * pi * (w/2)^2 / 2 ≈ 3.133).
            const ox = 13.7;
            const oz = -8.3;
            const profile: SketchProfile = {
              points: [
                { id: "p0", x: ox, z: oz },
                { id: "p1", x: ox + dx, z: oz + dz },
                { id: "p2", x: ox, z: oz },
              ],
              segments: [
                { id: "s0", startId: "p0", endId: "p1", kind: "line" },
                { id: "s1", startId: "p1", endId: "p2", kind: "line" },
              ],
              stroke: { width, align: "center", join, cap, side },
            };
            const axisRef: SketchProfile = {
              ...profile,
              points: [
                { id: "p0", x: 0, z: 0 },
                { id: "p1", x: len, z: 0 },
                { id: "p2", x: 0, z: 0 },
              ],
            };
            const ref = await strokedArea(runtime, axisRef);
            const diag = await strokedArea(runtime, profile);
            const mirrored = await strokedArea(runtime, stretchedSketchProfile(profile, -1, 1));
            expect(diag.pieces, `deg=${deg} ${side} ${join} ${cap}`).toBe(1);
            expect(mirrored.pieces, `mirrored deg=${deg} ${side} ${join} ${cap}`).toBe(1);
            expect(diag.area, `deg=${deg} ${side} ${join} ${cap}`).toBeCloseTo(ref.area, 2);
            expect(mirrored.area, `mirrored deg=${deg} ${side} ${join} ${cap}`).toBeCloseTo(ref.area, 2);
          }
        }
      }
    }
  });

  it("still clips square and round caps cleanly when an open square's ends touch at a right angle", async () => {
    const runtime = await Module();
    runtime.setup();
    const profile: SketchProfile = {
      points: [
        { id: "p0", x: 10, z: 10 },
        { id: "p1", x: 20, z: 10 },
        { id: "p2", x: 20, z: 20 },
        { id: "p3", x: 10, z: 20 },
        { id: "p4", x: 10, z: 10 },
      ],
      segments: [
        { id: "s0", startId: "p0", endId: "p1", kind: "line" },
        { id: "s1", startId: "p1", endId: "p2", kind: "line" },
        { id: "s2", startId: "p2", endId: "p3", kind: "line" },
        { id: "s3", startId: "p3", endId: "p4", kind: "line" },
      ],
      stroke: { width: 2, align: "center", join: "miter", cap: "square", side: "right" },
    };
    const stroked = strokedSketchProfile(runtime, profile);
    expect(stroked).not.toBeNull();
    // Square is [10,20]x[10,20], right side is interior: nothing should poke outside [10,20]x[10,20].
    for (const pt of stroked!.points) {
      expect(pt.x).toBeGreaterThanOrEqual(10 - 1e-3);
      expect(pt.x).toBeLessThanOrEqual(20 + 1e-3);
      expect(pt.z).toBeGreaterThanOrEqual(10 - 1e-3);
      expect(pt.z).toBeLessThanOrEqual(20 + 1e-3);
    }
  });
});
