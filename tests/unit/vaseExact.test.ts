import { describe, expect, it } from "vitest";
import { floorLayout, normalizeParams } from "@/lib/vase/vase-geometry.mjs";
import { vaseExactBlocker, vaseExactSection } from "@/lib/vaseExact";

/*
 * The plain round vase's half-section (Discussion #1007): every piece runs through the radius the vase core builds, and
 * anything not turned the same all round is named as the reason it stays a mesh.
 */

/** The radius of the section's pieces at height z, walked from the given start in the given direction. */
function chainRadius(start: { x: number; z: number }, segments: ReturnType<typeof pieces>, z: number) {
  let from = start;
  for (const segment of segments) {
    const low = Math.min(from.z, segment.z);
    const high = Math.max(from.z, segment.z);
    if (z >= low - 1e-9 && z <= high + 1e-9 && high - low > 1e-9) {
      const s = (z - from.z) / (segment.z - from.z);
      if (segment.kind === "line") return from.x + (segment.x - from.x) * s;
      if (segment.kind === "bezier") {
        const [c0, c1] = segment.controls;
        const u = 1 - s;
        return u * u * u * from.x + 3 * u * u * s * c0.x + 3 * u * s * s * c1.x + s * s * s * segment.x;
      }
    }
    from = segment;
  }
  return Number.NaN;
}

function pieces(vase: Record<string, unknown>) {
  const section = vaseExactSection({ width: 90, depth: 90, height: 180, vase });
  expect(section).not.toBeNull();
  return section!.loop.segments;
}

describe("the vase's exact half-section", () => {
  it("follows the outer wall the core builds exactly, and the inner one within its tolerance", () => {
    for (const profile of ["flasche", "bauchig", "schale", "fass", "topfKlassik"]) {
      const vase = { profile, body: "hohl", wall: 2, bottom: 3 };
      const segments = pieces(vase);
      const core = floorLayout(normalizeParams({ ...vase, height: 180, diameter: 90 })).shape;
      // The outer wall: from the edge of the bottom up to the rim.
      const top = segments.findIndex((segment) => segment.z >= 180 - 1e-9);
      const outer = segments.slice(1, top + 1);
      const inner = segments.slice(top + 1, -2);
      for (let k = 0; k <= 90; k += 1) {
        const z = (180 * k) / 90;
        expect(Math.abs(chainRadius(segments[0], outer, z) - core.R(z))).toBeLessThan(1e-6);
        if (z >= 3) expect(Math.abs(chainRadius(segments[top], inner, z) - core.innerAt(0, z))).toBeLessThan(0.021);
      }
    }
  });

  it("closes a solid vase over the axis and a vase without a bottom as a ring", () => {
    const solid = pieces({ profile: "fass" });
    expect(solid.at(-2)).toMatchObject({ kind: "line", x: 0, z: 180 });
    expect(solid.at(-1)).toMatchObject({ kind: "line", x: 0, z: 0 });
    const open = vaseExactSection({ width: 90, depth: 90, height: 180, vase: { profile: "trichter", body: "hohl", bottom: 0 } });
    expect(open?.loop.segments.every((segment) => segment.x > 0)).toBe(true);
  });

  it("names what keeps a vase on its mesh", () => {
    expect(vaseExactBlocker(normalizeParams({}))).toBeNull();
    expect(vaseExactBlocker(normalizeParams({ section: "vieleck" }))).toBe("section");
    expect(vaseExactBlocker(normalizeParams({ effect: "rillen" }))).toBe("effect");
    expect(vaseExactBlocker(normalizeParams({ body: "hohl", lidMode: "schnapp" }))).toBe("lidMode");
    expect(vaseExactBlocker(normalizeParams({ baseEdge: "fase" }))).toBe("edges");
    expect(vaseExactSection({ width: 90, depth: 90, height: 180, vase: { twist: 90, section: "vieleck" } })).toBeNull();
  });
});
