import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cadModifierBaseDeflection } from "@/lib/cadModifierRuntime";
import { mouldingArc, mouldingProfileFromSketch, mouldingProfilePoints } from "@/lib/mouldingProfile";
import type { SketchProfile } from "@/types/layerling";

function mkSketch(points: SketchProfile["points"], curved: string[] = []): SketchProfile {
  return {
    points,
    segments: points.map((point, i) => ({
      id: `s${i}`,
      startId: point.id,
      endId: points[(i + 1) % points.length].id,
      kind: curved.includes(`s${i}`) ? ("bezier" as const) : ("line" as const),
    })),
  };
}

describe("audit gp39-01: mouldingProfileFromSketch curves", () => {
  it("never emits zero-length sides or 360-degree arcs when a curve tangent turns back", () => {
    const cases: SketchProfile[] = [
      // 180-degree backward handles (both ends)
      mkSketch([
        { id: "a", x: 0, z: 0 },
        { id: "b", x: 10, z: 0, handleOut: { x: 10, z: -5 } },
        { id: "c", x: 10, z: 10, handleIn: { x: 10, z: 15 } },
        { id: "d", x: 0, z: 10 },
      ], ["s1"]),
      // Single backward handle collinear with chord
      mkSketch([
        { id: "a", x: 0, z: 0 },
        { id: "b", x: 10, z: 0, handleOut: { x: 10, z: -8 } },
        { id: "c", x: 10, z: 10, handleIn: { x: 10, z: 5 } },
        { id: "d", x: 0, z: 10 },
      ], ["s1"]),
      // Smooth U-turn hook slightly offset in x (non-self-intersecting)
      mkSketch([
        { id: "a", x: 0, z: 0 },
        { id: "b", x: 10, z: 0, handleOut: { x: 10.5, z: -5 } },
        { id: "c", x: 10, z: 10, handleIn: { x: 10.5, z: 15 } },
        { id: "d", x: 0, z: 10 },
      ], ["s1"]),
      // Symmetric S-curve with parallel tangents perpendicular to chord
      mkSketch([
        { id: "a", x: 0, z: 0 },
        { id: "b", x: 10, z: 0, handleOut: { x: 16, z: 0 } },
        { id: "c", x: 10, z: 10, handleIn: { x: 4, z: 10 } },
        { id: "d", x: 0, z: 10 },
      ], ["s1"]),
    ];

    for (const sk of cases) {
      const profile = mouldingProfileFromSketch(sk, 5, 6);
      expect(profile.sides.length).toBeGreaterThanOrEqual(2);
      let prev = profile.start;
      for (const side of profile.sides) {
        expect(Number.isFinite(side.to[0]) && Number.isFinite(side.to[1])).toBe(true);
        expect(Math.hypot(side.to[0] - prev[0], side.to[1] - prev[1])).toBeGreaterThanOrEqual(1e-6);
        if (side.kind === "arc") {
          expect(Number.isFinite(side.via[0]) && Number.isFinite(side.via[1])).toBe(true);
          const { radius, turn } = mouldingArc(prev, side.via, side.to);
          expect(Number.isFinite(radius)).toBe(true);
          expect(Math.abs(turn)).toBeLessThan(Math.PI);
        }
        prev = side.to;
      }
      expect(Math.hypot(prev[0] - profile.start[0], prev[1] - profile.start[1])).toBeLessThan(1e-6);
      const pts = mouldingProfilePoints(profile);
      const w = Math.max(...pts.map(([p]) => p)) - Math.min(...pts.map(([p]) => p));
      const h = Math.max(...pts.map(([, q]) => q)) - Math.min(...pts.map(([, q]) => q));
      expect(w).toBeCloseTo(5, 1);
      expect(h).toBeCloseTo(6, 1);
    }
  });

  it("keeps circular Bezier curves as two clean arcs", () => {
    const k = 0.5522847498;
    const quarter = mkSketch([
      { id: "a", x: 0, z: 0 },
      { id: "b", x: 4, z: 0, handleOut: { x: 4, z: 4 * k } },
      { id: "c", x: 0, z: 4, handleIn: { x: 4 * k, z: 4 } },
    ], ["s1"]);
    const profile = mouldingProfileFromSketch(quarter, 5, 5);
    expect(profile.sides.filter((side) => side.kind === "arc")).toHaveLength(2);
  });

  it("initializes moulding tessellation amount from moulding width/height on startEdgeModifier", () => {
    const src = fs.readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = src.indexOf("const startEdgeModifier = useCallback(");
    expect(start).toBeGreaterThan(-1);
    const setCall = src.indexOf("setEdgeModifier({", start);
    expect(setCall).toBeGreaterThan(start);
    const block = src.slice(setCall - 220, setCall + 500);
    expect(block).toContain("readMouldingSettings(");
    expect(block).toContain("amount: moulding ? Math.min(moulding.width, moulding.height) : amount");
    // A 0.2 mm moulding needs 0.01 mm linear deflection, not the 0.05 mm deflection of defaultAmount=1.
    expect(cadModifierBaseDeflection("standard", 0.2).linear).toBeCloseTo(0.01, 6);
    expect(cadModifierBaseDeflection("standard", 1).linear).toBeCloseTo(0.05, 6);
  });
});
