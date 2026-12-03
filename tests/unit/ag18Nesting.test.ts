import { describe, expect, it } from "vitest";
import { buildHoneycombHoles } from "@/lib/honeycombGeometry";
import { cookieCutterBridges } from "@/lib/cookieCutter";
import type { SketchProfile } from "@/types/layerling";

describe("honeycomb on a long narrow plate (Runde 18)", () => {
  it("fills a 20 x 200 plate to both ends, not only 67 mm round the middle", () => {
    const holes = buildHoneycombHoles(20, 200, 4, 1, 2);
    const zs = holes.flat().map((point) => point.y);
    expect(holes).toHaveLength(157);
    expect(Math.max(...zs)).toBeGreaterThan(92);
    expect(Math.min(...zs)).toBeLessThan(-92);
  });

  it("leaves a square plate as it was", () => {
    expect(buildHoneycombHoles(70, 70, 4, 1, 2)).toHaveLength(203);
  });
});

describe("cookie cutter bars for rings in rings (Runde 18)", () => {
  const circles = (...radii: number[]): SketchProfile => {
    const profile: SketchProfile = { points: [], segments: [] };
    const sides = 48;
    radii.forEach((radius, ring) => {
      for (let index = 0; index < sides; index += 1) {
        const angle = (index / sides) * Math.PI * 2;
        profile.points.push({ id: `c${ring}-${index}`, x: radius * Math.cos(angle), z: radius * Math.sin(angle), mode: "corner" });
        profile.segments.push({ id: `s${ring}-${index}`, startId: `c${ring}-${index}`, endId: `c${ring}-${(index + 1) % sides}`, kind: "line" });
      }
    });
    return profile;
  };
  const barLengths = (profile: SketchProfile) => {
    const lengths: number[] = [];
    for (let bar = 0; ; bar += 1) {
      const corners = profile.points.filter((point) => point.id.startsWith(`b${bar}-`));
      if (!corners.length) break;
      lengths.push(Math.hypot(corners[1].x - corners[0].x, corners[1].z - corners[0].z));
    }
    return lengths;
  };

  it("holds the dot in the middle of a bullseye to the ring right round it, not across the rings between", () => {
    // Rings 40/30 and 20/12 and a dot of 6: the dot's bar runs 6 mm to the hole of 12, not 24 mm to the hole of 30.
    const lengths = barLengths(cookieCutterBridges(circles(40, 30, 20, 12, 6), 1.2, 2, 1)!);
    expect(lengths.length).toBeGreaterThanOrEqual(4);
    expect(Math.max(...lengths)).toBeLessThan(13);
  });
});
