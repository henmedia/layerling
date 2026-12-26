import { describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { cadMeshStraysFromFaces, meshTreatedBody } from "@/lib/cadMeshAccuracy";

/*
 * An egg hollowed outward took half a minute, nearly all of it asking the kernel how far each triangle lies from its
 * surface: also after the last angle, where nothing hangs on the answer, and at 5 to 7 ms a time on an offset surface.
 */

/** A dome of radius 10 (u round, v up) under one triangle whose middle lies `off` inside it. */
function domeKernel(off: number, options: { surface?: string; noPoints?: boolean } = {}) {
  const radius = 10;
  const at = (u: number, v: number, r = radius) => ({ x: r * Math.cos(u) * Math.cos(v), y: r * Math.sin(v), z: r * Math.sin(u) * Math.cos(v) });
  const middle = at(0.7, 0.4, radius - off);
  const positions = new Float32Array([middle.x - 0.01, middle.y, middle.z, middle.x + 0.01, middle.y, middle.z, middle.x, middle.y, middle.z]);
  let handle = 10;
  const projectPointOnFace = vi.fn((_face: ShapeHandle, p: { x: number; y: number; z: number }) => {
    const length = Math.hypot(p.x, p.y, p.z);
    return { x: (p.x / length) * radius, y: (p.y / length) * radius, z: (p.z / length) * radius };
  });
  const cad = {
    getSubShapes: () => [2 as unknown as ShapeHandle],
    surfaceType: () => options.surface ?? "offset",
    uvBounds: () => ({ uMin: 0, uMax: Math.PI * 2, vMin: 0, vMax: Math.PI / 2 }),
    pointOnSurface: (_face: ShapeHandle, u: number, v: number) => {
      if (options.noPoints) throw new Error("no value here");
      return at(u, v);
    },
    tessellate: vi.fn(() => ({ positions, indices: new Uint32Array([0, 1, 2]), normals: new Float32Array(9), triangleCount: 1 })),
    copy: () => (handle += 1) as unknown as ShapeHandle,
    sewAndSolidify: () => { throw new Error("not here"); },
    projectPointOnFace,
    release: vi.fn(),
  };
  return { cad: cad as unknown as OcctKernel, projectPointOnFace, tessellate: cad.tessellate };
}

const OPTIONS = { linearDeflection: 0.05, angularDeflection: 0.16 };

describe("Audit gp35r-B: the check of a mesh against its surfaces", () => {
  it("lets a point of an offset surface nearby stand for the kernel's projection", () => {
    const { cad, projectPointOnFace } = domeKernel(0.02);
    expect(cadMeshStraysFromFaces(cad, 1 as unknown as ShapeHandle, OPTIONS)).toBe(false);
    expect(projectPointOnFace).not.toHaveBeenCalled();
  });

  it("asks the kernel where no such point is found, and believes it", () => {
    const { cad, projectPointOnFace } = domeKernel(0.06);
    expect(cadMeshStraysFromFaces(cad, 1 as unknown as ShapeHandle, OPTIONS)).toBe(true);
    expect(projectPointOnFace).toHaveBeenCalledTimes(1);
    const silent = domeKernel(0.02, { noPoints: true });
    expect(cadMeshStraysFromFaces(silent.cad, 1 as unknown as ShapeHandle, OPTIONS)).toBe(false);
    expect(silent.projectPointOnFace).toHaveBeenCalledTimes(1);
  });

  it("leaves every other surface to the kernel as before", () => {
    const { cad, projectPointOnFace } = domeKernel(0.02, { surface: "torus" });
    expect(cadMeshStraysFromFaces(cad, 1 as unknown as ShapeHandle, OPTIONS)).toBe(false);
    expect(projectPointOnFace).toHaveBeenCalledTimes(1);
  });

  it("does not check the last angle's mesh, which is kept either way", () => {
    const { cad, projectPointOnFace } = domeKernel(0.06);
    const body = 1 as unknown as ShapeHandle;
    const deflection = { linear: 0.05, angular: 0.16 };
    const meshed = meshTreatedBody(cad, [body], body, deflection, deflection);
    expect(meshed.deflection.angular).toBe(0.05);
    // At 0.16 and 0.1, not at 0.05.
    expect(projectPointOnFace).toHaveBeenCalledTimes(2);
  });
});
