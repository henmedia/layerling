import { describe, expect, it } from "vitest";
import { cadModifierProfileForShape, cadProfileForShapeKind } from "@/lib/cadProfileExtrusion";
import type { CadModifierProfileLoop } from "@/lib/cadModifierTypes";
import { roundedPolygonOutline } from "@/lib/roundedPolygonGeometry";
import type { WorkplaneShape } from "@/types/layerling";

/** Densely sampled extent of the outlines along z or x (independent of the code under test). */
function sampledExtent(loops: CadModifierProfileLoop[], axis: "x" | "z") {
  let low = Infinity;
  let high = -Infinity;
  for (const loop of loops) {
    let from = { x: loop.x, z: loop.z };
    for (const segment of loop.segments) {
      for (let step = 0; step <= 2000; step += 1) {
        const t = step / 2000;
        let value: number;
        if (segment.kind === "line") value = from[axis] + (segment[axis] - from[axis]) * t;
        else if (segment.kind === "arc") {
          const angle = segment.start + (segment.end - segment.start) * t;
          value = axis === "x" ? segment.cx + segment.rx * Math.cos(angle) : segment.cz + segment.rz * Math.sin(angle);
        } else {
          let row = [from[axis], ...segment.controls.map((control) => control[axis]), segment[axis]];
          while (row.length > 1) row = row.slice(1).map((v, i) => row[i] + (v - row[i]) * t);
          value = row[0];
        }
        low = Math.min(low, value);
        high = Math.max(high, value);
      }
      from = { x: segment.x, z: segment.z };
    }
  }
  return { low, high };
}

/** The trim outline's kept end (top at curve.keep) and far end (top at curve.end). */
function trimEnds(shape: WorkplaneShape) {
  const profile = cadModifierProfileForShape(shape);
  if (!profile?.trim) return null;
  const segments = profile.trim.loops[0].segments;
  // [far+margin bottom, far+margin end, far end, kept end, kept-margin keep, start]
  return { far: segments[2].x, kept: segments[3].x };
}

const base: WorkplaneShape = { id: "s", name: "s", kind: "polygon", x: 0, z: 0, width: 20, depth: 20, height: 20, color: "#888888", sides: 3, slopeEnd: 2, slopeSide: "front" } as WorkplaneShape;

describe("round 35, 19: the exact sloped prism spans the slope over the real outline, as the display does", () => {
  it("a triangle whose corner fillet shortens it: the far end sits on the outline's real tip", () => {
    const shape = { ...base, cornerFillet: 4 } as WorkplaneShape;
    const loops = cadProfileForShapeKind(shape)!.loops;
    const extent = sampledExtent(loops, "z");
    expect(extent.high - extent.low).toBeLessThan(19);
    // The display's outline (which slopeMesh spans the slope over) reaches as far.
    const shown = roundedPolygonOutline(20, 20, 3, 4);
    const shownLow = Math.min(...shown.map((point) => point.y));
    const shownHigh = Math.max(...shown.map((point) => point.y));
    expect(shownHigh - shownLow).toBeCloseTo(extent.high - extent.low, 1);
    expect(Math.abs(shownHigh + shownLow)).toBeCloseTo(Math.abs(extent.high + extent.low), 1);
    const ends = trimEnds(shape);
    expect(ends).toBeTruthy();
    const { far, kept } = ends!;
    expect(Math.min(far, kept)).toBeCloseTo(extent.low, 4);
    expect(Math.max(far, kept)).toBeCloseTo(extent.high, 4);
  });

  it("bodies that fill their width or depth keep the old ends exactly", () => {
    let checked = 0;
    for (const shape of [
      { ...base, sides: 4 },
      { ...base, kind: "cylinder", sides: undefined },
      { ...base, kind: "ellipse", sides: undefined, slopeSide: "left" },
      { ...base, kind: "heart", sides: undefined },
    ] as WorkplaneShape[]) {
      const alongWidth = shape.slopeSide === "left" || shape.slopeSide === "right";
      const extent = sampledExtent(cadProfileForShapeKind(shape.kind === "cylinder" ? { ...shape, kind: "ellipse" } : shape)!.loops, alongWidth ? "x" : "z");
      const own = alongWidth ? shape.width! : shape.depth!;
      if (Math.abs(extent.low + own / 2) > 1e-6 || Math.abs(extent.high - own / 2) > 1e-6) continue;
      const ends = trimEnds(shape);
      if (!ends) continue;
      checked += 1;
      const { far, kept } = ends;
      expect(Math.abs(far)).toBe(own / 2);
      expect(Math.abs(kept)).toBe(own / 2);
      expect(far).toBe(-kept);
    }
    expect(checked).toBeGreaterThanOrEqual(2);
  });
});
