import { describe, expect, it, vi } from "vitest";
import { JoinType, type OcctKernel, type ShapeHandle } from "occt-wasm";
import { shellSolid } from "@/lib/cadShell";

describe("Audit gp35-42: shellByRevolution skips offsetWire2D on B-spline wires", () => {
  it("does not invoke offsetWire2D on a revolution section wire containing B-spline edges and releases all handles", () => {
    let nextHandle = 100;
    const allocated = new Set<number>();
    const released = new Set<number>();
    const alloc = () => {
      const id = nextHandle++;
      allocated.add(id);
      return id as ShapeHandle;
    };

    const solid = 1 as ShapeHandle;
    const revFace = 2 as ShapeHandle;
    const bsplineWire = 300 as ShapeHandle;
    const polyWire = 400 as ShapeHandle;
    const polyOrigFace = 450 as ShapeHandle;
    const finalResult = 500 as ShapeHandle;
    let makeWireCalls = 0;
    const offsetWire2D = vi.fn((wire: ShapeHandle) => {
      if (wire === bsplineWire) throw new Error("slow B-spline offsetWire2D should have been skipped");
      return alloc();
    });

    const cad = {
      getBoundingBox: vi.fn(() => ({ xmin: -20, xmax: 20, ymin: 0, ymax: 40, zmin: -20, zmax: 20 })),
      getSubShapes: vi.fn((shape: ShapeHandle, type: string) => {
        if (shape === solid && type === "face") return [revFace];
        if (shape === solid && type === "edge") return [];
        if (shape === bsplineWire && type === "edge") return [alloc()];
        if (type === "edge") return [alloc(), alloc()];
        if (type === "solid") return [alloc()];
        if (type === "wire") return [alloc()];
        return [];
      }),
      subShapeCount: vi.fn(() => 1),
      surfaceType: vi.fn(() => "revolution"),
      getSurfaceCenterOfMass: vi.fn(() => ({ x: 0, y: 20, z: 0 })),
      uvBounds: vi.fn(() => ({ uMin: 0, uMax: 1, vMin: 0, vMax: 1 })),
      uvFromPoint: vi.fn(() => ({ u: 0.5, v: 0.5 })),
      surfaceNormal: vi.fn(() => ({ x: 1, y: 0, z: 0 })),
      pointOnSurface: vi.fn(() => ({ x: 10, y: 20, z: 0 })),
      getSurfaceArea: vi.fn((h: ShapeHandle) => (h === revFace || h === polyOrigFace ? 800 : 500)),
      getVolume: vi.fn((shape: ShapeHandle) => (shape === finalResult ? 10000 : 30000)),
      sectionPlane: vi.fn(() => alloc()),
      curveType: vi.fn(() => "bspline"),
      curveParameters: vi.fn(() => ({ first: 0, last: 1 })),
      curvePointAtParam: vi.fn(() => ({ x: 10, y: 20, z: 0 })),
      makeWire: vi.fn(() => {
        makeWireCalls += 1;
        const h = makeWireCalls === 1 ? bsplineWire : polyWire;
        allocated.add(h as number);
        return h;
      }),
      makeFace: vi.fn((wire: ShapeHandle) => {
        if (wire === polyWire) {
          allocated.add(polyOrigFace as number);
          return polyOrigFace;
        }
        return alloc();
      }),
      makeBox: vi.fn(() => alloc()),
      translate: vi.fn(() => alloc()),
      common: vi.fn(() => alloc()),
      revolve: vi.fn(() => alloc()),
      wireframe: vi.fn(() => ({
        edgeCount: 1,
        pointCount: 12,
        edgeGroups: new Int32Array([0, 4, 0]),
        points: new Float32Array([0, 0, 0, 20, 0, 0, 20, 40, 0, 0, 0, 0]),
      })),
      makeLineEdge: vi.fn(() => alloc()),
      offsetWire2D,
      isWire: vi.fn(() => true),
      isSolid: vi.fn(() => true),
      isValid: vi.fn(() => true),
      cut: vi.fn(() => {
        allocated.add(finalResult as number);
        return finalResult;
      }),
      copy: vi.fn(() => alloc()),
      offset: vi.fn(() => { throw new Error("no 3d offset"); }),
      getShapeType: vi.fn(() => "solid"),
      release: vi.fn((h: ShapeHandle) => {
        released.add(h as number);
      }),
    } as unknown as OcctKernel;

    const result = shellSolid(cad, solid, 1.5, "none", "round");
    expect(result).toBe(finalResult);
    // offsetWire2D must NEVER have been called on the B-spline wire (only on the sampled polygon wire).
    const calledWires = offsetWire2D.mock.calls.map((call) => call[0]);
    expect(calledWires).not.toContain(bsplineWire);
    expect(calledWires).toContain(polyWire);
    expect(offsetWire2D.mock.calls.every((call) => call[2] === JoinType.Intersection)).toBe(true);

    // Release result and verify every allocated handle was freed.
    cad.release(result);
    for (const h of allocated) {
      expect(released.has(h), `leaked handle ${h}`).toBe(true);
    }
  });
});
