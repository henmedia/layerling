import { describe, expect, it } from "vitest";
import { boxFrameOwnOpeningRadius } from "@/lib/boxFrame";
import { cadBoxFrame } from "@/lib/cadBoxFrame";
import { createCoveGeometry } from "@/lib/coveGeometry";
import { createCurvedConeGeometry } from "@/lib/curvedCone";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { createFinishingWasherGeometry } from "@/lib/finishingWasherGeometry";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import type { OcctKernel, ShapeHandle } from "@/lib/brepKernel";
import type { WorkplaneShape } from "@/types/layerling";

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

function makeShape(kind: WorkplaneShape["kind"], overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: `test-${kind}`,
    name: kind,
    kind,
    color: "#888888",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    ...overrides,
  };
}

describe("audit gp2-09 edge cases (A-F generators)", () => {
  it("guards non-finite boxFrameInnerRadius in boxFrameOwnOpeningRadius", () => {
    const shape = makeShape("box", { boxFrameInnerOwn: true, boxFrameInnerRadius: Number.NaN });
    expect(boxFrameOwnOpeningRadius(shape, "top")).toBe(0);
    expect(boxFrameOwnOpeningRadius(shape, "front")).toBe(0);
    expect(boxFrameOwnOpeningRadius(shape, "side")).toBe(0);
  });

  it("releases invalid fillet handles before throwing in cadBoxFrame", () => {
    let nextId = 1;
    const allocated: number[] = [];
    const released: number[] = [];
    const makeHandle = () => {
      const id = nextId++;
      allocated.push(id);
      return id as unknown as ShapeHandle;
    };
    const invalidFilletIds = new Set<number>();
    const cad = {
      makeLineEdge: makeHandle,
      makeArcEdge: makeHandle,
      makeWire: makeHandle,
      makeFace: makeHandle,
      extrude: makeHandle,
      cut: makeHandle,
      translate: makeHandle,
      rotate: makeHandle,
      getSubShapes: () => [makeHandle()],
      getBoundingBox: () => ({ xmin: 0, xmax: 10, ymin: 0, ymax: 0, zmin: 0, zmax: 10 }),
      fillet: () => {
        const h = makeHandle();
        invalidFilletIds.add(h as unknown as number);
        return h;
      },
      isSolid: (h: ShapeHandle) => !invalidFilletIds.has(h as unknown as number),
      isValid: (h: ShapeHandle) => !invalidFilletIds.has(h as unknown as number),
      getVolume: (h: ShapeHandle) => (invalidFilletIds.has(h as unknown as number) ? 0 : 100),
      release: (h: ShapeHandle) => {
        released.push(h as unknown as number);
      },
    } as unknown as OcctKernel;

    expect(() => cadBoxFrame(cad, 20, 20, 20, { x: 10, y: 10, z: 0, topEnd: 2, bottomEnd: 2 })).toThrow();
    for (const id of invalidFilletIds) {
      expect(released).toContain(id);
    }
  });

  it("clamps non-positive depth in createCoveGeometry to a positive watertight volume", () => {
    for (const depth of [0, -5]) {
      const geom = createCoveGeometry(20, 20, depth);
      const pts = nonIndexedPositions(geom);
      expect(pts.every(Number.isFinite)).toBe(true);
      const analysis = analyzeTriangleSoup(pts);
      expect(analysis.boundaryEdges).toBe(0);
      expect(analysis.nonManifoldEdges).toBe(0);
      expect(analysis.volume).toBeGreaterThan(0);
      geom.dispose();
    }
  });

  it("clamps non-positive depth in createCurvedConeGeometry and uses a line segment in CAD for cylindrical curvedCone", () => {
    for (const depth of [0, -10]) {
      const geom = createCurvedConeGeometry(20, 20, depth, 0.4, -0.5, 24);
      const pts = nonIndexedPositions(geom);
      expect(pts.every(Number.isFinite)).toBe(true);
      const analysis = analyzeTriangleSoup(pts);
      expect(analysis.boundaryEdges).toBe(0);
      expect(analysis.nonManifoldEdges).toBe(0);
      expect(analysis.volume).toBeGreaterThan(0);
      geom.dispose();
    }

    for (const overrides of [
      { curvedConeTop: 1, curvedConeBend: -1 },
      { curvedConeTop: 1, curvedConeBend: 1 },
      { curvedConeTop: 0.3, curvedConeBend: 0 },
    ]) {
      const profile = cadModifierProfileForShape(makeShape("curvedCone", { sides: 32, ...overrides }));
      expect(profile).not.toBeNull();
      const side = profile!.loops[0].segments[1];
      expect(side.kind).toBe("line");
    }
  });

  it("does not inflate Z extent of tiny finishingWasher when width < 0.1", () => {
    const geom = createFinishingWasherGeometry({ width: 0.02, depth: 0.1, height: 2, sides: 24 });
    geom.computeBoundingBox();
    const box = geom.boundingBox!;
    expect(box.max.x - box.min.x).toBeCloseTo(0.1, 4);
    expect(box.max.z - box.min.z).toBeCloseTo(0.1, 4);
    geom.dispose();
  });
});
