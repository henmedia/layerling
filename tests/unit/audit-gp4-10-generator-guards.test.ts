import { describe, expect, it } from "vitest";
import { createParaboloidGeometry } from "@/lib/roundBodyGeometry";
import { buildRoundedRectContour, createRoundedBoxGeometry } from "@/lib/roundedBoxGeometry";
import { createRoundedPolygonGeometry } from "@/lib/roundedPolygonGeometry";
import { createScrewHoleGeometry } from "@/lib/screwHoleGeometry";
import { createSkadisGeometry, skadisBoxSize } from "@/lib/skadisGeometry";
import { createProfiledTubeGeometry } from "@/lib/tubeProfile";
import { vaseExactSection } from "@/lib/vaseExact";
import { fittedVaseMesh } from "@/lib/vaseShape";
import { normalizeParams } from "@/lib/vase/vase-geometry.mjs";

function expectFiniteGeometry(geometry: { getAttribute(name: string): { count: number; array: ArrayLike<number> }; dispose(): void }) {
  const pos = geometry.getAttribute("position");
  expect(pos.count).toBeGreaterThan(0);
  for (let i = 0; i < pos.array.length; i += 1) {
    expect(Number.isFinite(pos.array[i])).toBe(true);
  }
  geometry.dispose();
}

describe("audit gp4-10: non-finite guards across M-Z and vase generators", () => {
  it("guards non-finite dimensions in skadisPartPlan and skadisBoxSize", () => {
    const box = skadisBoxSize({ skadisPart: "bin", width: Number.NaN, height: Number.NaN, depth: Number.NaN });
    expect(Number.isFinite(box.width) && box.width > 0).toBe(true);
    expect(Number.isFinite(box.height) && box.height > 0).toBe(true);
    expect(Number.isFinite(box.depth) && box.depth > 0).toBe(true);
    expectFiniteGeometry(createSkadisGeometry({ skadisPart: "bin", width: Number.NaN, height: Number.NaN, depth: Number.NaN }));
  });

  it("guards non-finite dimensions and steps in createParaboloidGeometry", () => {
    expectFiniteGeometry(createParaboloidGeometry(Number.NaN, Number.NaN, Number.NaN, Number.POSITIVE_INFINITY));
  });

  it("guards non-finite dimensions and quality in roundedBoxGeometry", () => {
    const contour = buildRoundedRectContour(Number.NaN, Number.NaN, Number.NaN, Number.POSITIVE_INFINITY);
    expect(contour.length).toBeGreaterThanOrEqual(4);
    for (const p of contour) {
      expect(Number.isFinite(p.x)).toBe(true);
      expect(Number.isFinite(p.z)).toBe(true);
    }
    expectFiniteGeometry(createRoundedBoxGeometry({ width: Number.NaN, depth: Number.NaN, height: Number.NaN, topBottomFillet: 2 }));
  });

  it("guards non-finite dimensions in createRoundedPolygonGeometry", () => {
    expectFiniteGeometry(createRoundedPolygonGeometry(Number.NaN, Number.NaN, Number.NaN, 6, 2));
  });

  it("guards non-finite dimensions and sides in createScrewHoleGeometry", () => {
    expectFiniteGeometry(createScrewHoleGeometry({
      kind: "counterbore",
      width: Number.NaN,
      depth: Number.NaN,
      height: Number.NaN,
      sides: Number.POSITIVE_INFINITY,
    }));
  });

  it("guards non-finite dimensions, sides, and negative height in createProfiledTubeGeometry", () => {
    expectFiniteGeometry(createProfiledTubeGeometry(Number.NaN, -5, Number.NaN, Number.NaN, Number.NaN, "hexagon", "round"));
  });

  it("guards non-finite frame dimensions in vaseShape, vaseExact, and normalizeParams(null)", () => {
    expect(() => normalizeParams(null as unknown as Record<string, unknown>)).not.toThrow();
    const fitted = fittedVaseMesh({ width: Number.NaN, depth: Number.NaN, height: Number.NaN });
    expect(fitted.vertices.length).toBeGreaterThan(0);
    for (let i = 0; i < fitted.vertices.length; i += 1) {
      expect(Number.isFinite(fitted.vertices[i])).toBe(true);
    }
    const exact = vaseExactSection({ width: Number.NaN, depth: Number.NaN, height: Number.NaN, vase: { quality: "entwurf" } });
    expect(exact).not.toBeNull();
    for (const v of exact!.local.elements) expect(Number.isFinite(v)).toBe(true);
  });
});
