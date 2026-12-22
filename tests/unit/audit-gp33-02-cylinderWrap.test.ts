import Module, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { wrapMeshAroundCylinder, type CylinderWrapInput } from "@/lib/cylinderWrap";
import { solidWrapBender } from "@/lib/cylinderWrapSolid";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await Module();
  runtime.setup();
});

function boxMesh(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): CylinderWrapInput {
  const solid = runtime.Manifold.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0]);
  const mesh = solid.getMesh();
  const vertices: CylinderWrapInput["vertices"] = [];
  for (let i = 0; i < mesh.vertProperties.length; i += mesh.numProp) {
    vertices.push([mesh.vertProperties[i], mesh.vertProperties[i + 1], mesh.vertProperties[i + 2]]);
  }
  const faces: CylinderWrapInput["faces"] = [];
  for (let i = 0; i < mesh.triVerts.length; i += 3) {
    faces.push([mesh.triVerts[i], mesh.triVerts[i + 1], mesh.triVerts[i + 2]]);
  }
  solid.delete();
  return { vertices, faces };
}

describe("Audit gp33-02: cylinderWrap & cylinderWrapSolid", () => {
  it("rethrows WebAssembly memory faults instead of swallowing them in solidWrapBender", () => {
    const box = boxMesh(0, 30, 0, 2, 0, 10);
    for (const fault of [
      new WebAssembly.RuntimeError("memory access out of bounds"),
      new Error("unreachable"),
      new Error("out of memory"),
      new Error("std::bad_alloc"),
    ]) {
      const deleted: number[] = [];
      const fakeManifold = {
        ...runtime.Manifold,
        ofMesh: () => ({
          status: () => "NoError",
          isEmpty: () => false,
          decompose: () => { throw fault; },
          delete: () => { deleted.push(1); },
        }),
      };
      const faultyRuntime = { ...runtime, Manifold: fakeManifold } as unknown as ManifoldToplevel;
      expect(() => wrapMeshAroundCylinder(box, { diameter: 60 }, solidWrapBender(faultyRuntime))).toThrow(fault);
      expect(deleted.length).toBe(1);
    }

    // Secondary trap during cleanup must not mask the original WebAssembly memory fault.
    const origFault = new WebAssembly.RuntimeError("memory access out of bounds");
    const trapCleanupRuntime = {
      ...runtime,
      Manifold: {
        ...runtime.Manifold,
        ofMesh: () => ({
          status: () => "NoError",
          isEmpty: () => false,
          decompose: () => { throw origFault; },
          delete: () => { throw new WebAssembly.RuntimeError("unreachable"); },
        }),
      },
    } as unknown as ManifoldToplevel;
    expect(() => wrapMeshAroundCylinder(box, { diameter: 60 }, solidWrapBender(trapCleanupRuntime))).toThrow(origFault);

    // Non-fatal kernel errors still fall back cleanly to cutAcrossArc and free handles.
    const deleted: number[] = [];
    const nonFatalRuntime = {
      ...runtime,
      Manifold: {
        ...runtime.Manifold,
        ofMesh: () => ({
          status: () => "NoError",
          isEmpty: () => false,
          decompose: () => { throw new Error("Manifold geometry rejected"); },
          delete: () => { deleted.push(1); },
        }),
      },
    } as unknown as ManifoldToplevel;
    const fallback = wrapMeshAroundCylinder(box, { diameter: 60 }, solidWrapBender(nonFatalRuntime));
    const plain = wrapMeshAroundCylinder(box, { diameter: 60 });
    expect(fallback).toEqual(plain);
    expect(deleted.length).toBe(1);
  });
});
