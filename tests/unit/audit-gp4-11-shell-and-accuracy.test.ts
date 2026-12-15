import { describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { meshTreatedBody } from "@/lib/cadMeshAccuracy";
import { cadTreatmentLostFaces } from "@/lib/cadLostFaces";
import { offsetSolid } from "@/lib/cadShell";

describe("audit gp4-11: cadMeshAccuracy, cadLostFaces, and cadShell", () => {
  it("enforces MAX_REFINED_TRIANGLES on the first tighter angle when capped.angular >= deflection.angular", () => {
    let nextHandle = 100;
    const released: number[] = [];
    const cad = {
      copy: () => (++nextHandle) as unknown as ShapeHandle,
      release: (h: ShapeHandle) => { released.push(h as unknown as number); },
      getSubShapes: () => [201 as unknown as ShapeHandle],
      surfaceType: () => "torus",
      tessellate: (_shape: ShapeHandle, opts: { angularDeflection: number }) => {
        // Initial mesh at 0.16 has 1000 tris and strays; tighter mesh at 0.1 exceeds 400_000 tris.
        const triangleCount = opts.angularDeflection < 0.15 ? 450_000 : 1_000;
        // Build a closed single-face-less-check mesh that triggers straying via surface check failure (throw non-fatal).
        return {
          positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]),
          normals: new Float32Array(12),
          indices: new Uint32Array([0, 1, 2, 0, 2, 3, 0, 3, 1, 1, 3, 2]),
          triangleCount,
        };
      },
      // Throw a non-fatal error in surface sampling so straysWith() returns true on kept.
      pointOnSurface: () => { throw new Error("cannot sample"); },
    } as unknown as OcctKernel;

    const comp = 1 as unknown as ShapeHandle;
    const res = meshTreatedBody(cad, [comp], comp, { linear: 0.05, angular: 0.16 }, { linear: 0.05, angular: 0.16 });
    // Must reject the 450,000-triangle tighter mesh and keep the original 1,000-triangle mesh.
    expect(res.result).toBe(comp);
    expect(res.mesh.triangleCount).toBe(1_000);
    expect(released).toContain(101);
  });

  it("queries subShapesIndexed(solid, edge, 'vertex') only once per reached edge in cadTreatmentLostFaces", () => {
    const subShapesIndexed = vi.fn((shape: ShapeHandle, sub: ShapeHandle, type: string) => {
      if (type === "edge") return new Int32Array([0]);
      if (type === "vertex") return new Int32Array([0, 1]);
      if (type === "face") return new Int32Array([0, -1]); // face 1 is lost
      return new Int32Array([]);
    });
    const cad = {
      getSubShapes: (_shape: ShapeHandle, type: string) => {
        if (type === "edge") return [10 as unknown as ShapeHandle];
        if (type === "face") return [20, 21] as unknown as ShapeHandle[];
        if (type === "vertex") return [30, 31] as unknown as ShapeHandle[];
        return [];
      },
      subShapesIndexed,
      ancestorsIndexed: (_shape: ShapeHandle, from: string, to: string) => {
        if (from === "vertex" && to === "edge") return { offsets: new Int32Array([0, 1, 2]), values: new Int32Array([0, 0]) };
        if (from === "vertex" && to === "face") return { offsets: new Int32Array([0, 1, 2]), values: new Int32Array([0, 0]) };
        return { offsets: new Int32Array([0]), values: new Int32Array([]) };
      },
      vertexPosition: () => ({ x: 0, y: 0, z: 0 }),
      curveParameters: () => ({ first: 0, last: 1 }),
      curvePointAtParam: () => ({ x: 0, y: 0, z: 0 }),
      makeCompound: () => 99 as unknown as ShapeHandle,
      distanceBetween: () => 100, // beyond reach -> lost
      release: () => undefined,
    } as unknown as OcctKernel;

    const lost = cadTreatmentLostFaces(cad, 1 as unknown as ShapeHandle, [10 as unknown as ShapeHandle], 2 as unknown as ShapeHandle, 5);
    expect(lost).toBe(1);
    const vertexCalls = subShapesIndexed.mock.calls.filter((call) => call[2] === "vertex");
    expect(vertexCalls).toHaveLength(1);
  });

  it("releases offset candidate handle in checkedOffset when getBoundingBox throws", () => {
    let nextHandle = 500;
    const released: number[] = [];
    const cad = {
      getVolume: () => 1000,
      getBoundingBox: (h: ShapeHandle) => {
        if ((h as unknown as number) > 500) throw new Error("non-fatal bbox error");
        return { xmin: 0, xmax: 10, ymin: 0, ymax: 10, zmin: 0, zmax: 10 };
      },
      offset: () => (++nextHandle) as unknown as ShapeHandle,
      getShapeType: () => "solid",
      isSolid: () => true,
      isValid: () => true,
      getSubShapes: () => [501 as unknown as ShapeHandle],
      subShapeCount: () => 1,
      release: (h: ShapeHandle) => { released.push(h as unknown as number); },
    } as unknown as OcctKernel;

    expect(() => offsetSolid(cad, 1 as unknown as ShapeHandle, 1, false, "round")).toThrow();
    expect(released).toContain(501);
  });
});
