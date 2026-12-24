// @vitest-environment node
import type { ManifoldToplevel } from "manifold-3d";
import { describe, expect, it } from "vitest";
import { closedMeshSolid } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { drawnMeshVolume } from "@/lib/touchingShells";
import { canonicalizeShape } from "@/lib/workplaneShapes";

/*
 * GP33-84: when the kernel's memory gives out while a mesh is read again, every solid made so far is freed. The kernel is
 * a stand-in that counts them.
 */
const mesh = meshForShape(canonicalizeShape({ ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "box")!, { x: 0, z: 0, elevation: 0 }, { width: 20, depth: 20, height: 20 }), id: "box" }));
const whole = drawnMeshVolume(mesh);

/** A kernel whose readings have these volumes in turn; "fault" runs out of memory. `normals` is what a solid answers with when asked for them. */
function countingKernel(readings: (number | "fault")[], normals?: (made: (volume: number) => object) => object) {
  const alive = new Set<object>();
  const fault = () => new WebAssembly.RuntimeError("memory access out of bounds");
  const made = (volume: number, more: object = {}) => {
    const solid: object = { volume: () => volume, numTri: () => 12, status: () => "NoError", delete: () => { expect(alive.delete(solid)).toBe(true); }, translate: () => made(volume), ...more };
    alive.add(solid);
    if (normals) Object.assign(solid, { calculateNormals: () => normals(made) });
    return solid;
  };
  const runtime = {
    Mesh: class { constructor() { alive.add(this); } merge() {} delete() { expect(alive.delete(this)).toBe(true); } },
    Manifold: { ofMesh: () => { const next = readings.shift(); if (typeof next !== "number") throw fault(); return made(next); } },
  };
  return { alive, runtime: runtime as unknown as ManifoldToplevel, fault };
}

describe("gp33-84: a kernel out of memory", () => {
  it("gp33-84 leaves neither the first reading nor a better one behind", () => {
    const { alive, runtime } = countingKernel([whole * 0.5, whole * 0.9, "fault"]);
    expect(() => closedMeshSolid(runtime, mesh)).toThrow("memory access out of bounds");
    expect(alive.size).toBe(0);
  });

  it("gp33-84 leaves no solid made to ask for its faces behind", () => {
    const { alive, runtime, fault } = countingKernel([whole], (made) => Object.assign(made(whole), { getMesh: () => { throw fault(); } }));
    expect(() => closedMeshSolid(runtime, mesh)).toThrow("memory access out of bounds");
    expect(alive.size).toBe(0);
  });
});
