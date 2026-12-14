import { describe, expect, it, vi } from "vitest";
import { createCurvedConeGeometry } from "@/lib/curvedCone";
import { buildHoneycombHoles, createHoneycombGeometry } from "@/lib/honeycombGeometry";
import { createGearGeometry, gearShaftBore, normalizeGearCenterHoleSize } from "@/lib/gearGeometry";
import { internalGearLoops } from "@/lib/cadProfileExtrusion";
import { createFlatSpringGeometry } from "@/lib/flatSpringGeometry";
import { moved } from "@/lib/cadLid";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import type { OcctKernel, ShapeHandle } from "@/lib/brepKernel";

function nonIndexedPositions(geometry: { index: { array: ArrayLike<number> } | null; getAttribute: (name: string) => { array: ArrayLike<number> } }) {
  const pos = geometry.getAttribute("position").array;
  if (!geometry.index) return Array.from(pos);
  const out: number[] = [];
  const idx = geometry.index.array;
  for (let i = 0; i < idx.length; i += 1) {
    const base = idx[i] * 3;
    out.push(pos[base], pos[base + 1], pos[base + 2]);
  }
  return out;
}

describe("audit gp2-09 performance parity (curvedCone, honeycomb, gear, flatSpring, cadLid)", () => {
  it("produces watertight curvedCone with identical triangle count, bounds, and unit normals", () => {
    const geom = createCurvedConeGeometry(40, 60, 50, 0.25, -0.8, 64);
    const pos = geom.getAttribute("position");
    const norm = geom.getAttribute("normal");
    expect(pos.count / 3).toBe(6272);
    geom.computeBoundingBox();
    const box = geom.boundingBox!;
    expect(box.min.x).toBeCloseTo(-20, 4);
    expect(box.max.x).toBeCloseTo(20, 4);
    expect(box.min.y).toBeCloseTo(0, 4);
    expect(box.max.y).toBeCloseTo(60, 4);
    expect(box.min.z).toBeCloseTo(-25, 4);
    expect(box.max.z).toBeCloseTo(25, 4);
    for (let i = 0; i < norm.count; i += 1) {
      const len = Math.hypot(norm.getX(i), norm.getY(i), norm.getZ(i));
      expect(len).toBeCloseTo(1, 4);
    }
    const analysis = analyzeTriangleSoup(nonIndexedPositions(geom));
    expect(analysis.boundaryEdges).toBe(0);
    expect(analysis.nonManifoldEdges).toBe(0);
    expect(analysis.volume).toBeGreaterThan(0);
    geom.dispose();
  });

  it("preserves honeycomb hole count and watertightness", () => {
    const holes = buildHoneycombHoles(160, 160, 5, 1.5, 2);
    expect(holes.length).toBe(661);
    const geom = createHoneycombGeometry({ width: 40, depth: 40, height: 4, cellSize: 6, wallThickness: 1.5, borderThickness: 2 });
    const analysis = analyzeTriangleSoup(nonIndexedPositions(geom));
    expect(analysis.boundaryEdges).toBe(0);
    expect(analysis.nonManifoldEdges).toBe(0);
    expect(analysis.volume).toBeGreaterThan(0);
    geom.dispose();
  });

  it("preserves internalGearLoops output, gearShaftBore, and wormWheel watertightness", () => {
    const loopsRound = internalGearLoops(80, 80, { teeth: 60, gearProfile: "round" });
    expect(loopsRound.length).toBe(2);
    const loopsInvolute = internalGearLoops(80, 80, { teeth: 24, gearProfile: "involute" });
    expect(loopsInvolute.length).toBe(2);

    const bore = gearShaftBore({ centerHoleSize: 6 }, 40, 40, { gearType: "spur", gearProfile: "involute", teeth: 20 });
    expect(bore?.radius).toBeCloseTo(3, 5);
    expect(normalizeGearCenterHoleSize(6, 40, 40, undefined, { gearType: "spur", gearProfile: "involute", teeth: 20 })).toBeCloseTo(6, 5);

    const ww = createGearGeometry({ width: 40, depth: 40, height: 12, gearType: "wormWheel", teeth: 20, wormThroated: false });
    const analysis = analyzeTriangleSoup(nonIndexedPositions(ww));
    expect(analysis.boundaryEdges).toBe(0);
    expect(analysis.nonManifoldEdges).toBe(0);
    expect(analysis.volume).toBeGreaterThan(0);
    ww.dispose();
  });

  it("handles narrow zigzag flatSpring without NaN or Infinity", () => {
    const geom = createFlatSpringGeometry({ width: 1, depth: 2, height: 2, springPattern: "zigzag", springTurns: 6, springWire: 1 });
    const pts = nonIndexedPositions(geom);
    expect(pts.length).toBeGreaterThan(0);
    expect(pts.every(Number.isFinite)).toBe(true);
    geom.dispose();
  });

  it("calls cad.makeFace only once in cadLid.moved when distance is zero", () => {
    const makeFace = vi.fn(() => 1 as unknown as ShapeHandle);
    const getSurfaceArea = vi.fn(() => 100);
    const cad = { makeFace, getSurfaceArea } as unknown as OcctKernel;
    const out = moved(cad, 99 as unknown as ShapeHandle, 0);
    expect(out).toBe(1);
    expect(makeFace).toHaveBeenCalledTimes(1);
    expect(getSurfaceArea).not.toHaveBeenCalled();
  });
});
