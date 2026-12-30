import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { colorSeparatedExportMeshes } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  kernel.runtime = Promise.resolve(runtime);
});

const box = (id: string, color: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id, name: id, kind: "box", color, x: 0, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 2, rotation: 0, ...extra,
});

function meshVolume(mesh: { vertices: [number, number, number][]; faces: [number, number, number][] }) {
  let sum = 0;
  for (const [i0, i1, i2] of mesh.faces) {
    const a = mesh.vertices[i0];
    const b = mesh.vertices[i1];
    const c = mesh.vertices[i2];
    sum += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return Math.abs(sum);
}

describe("3-level nested multicolor enclosure (A ⊂ B ⊂ C)", () => {
  it("keeps all three bodies and cuts nested pockets instead of erasing the innermost body", async () => {
    const inner = box("inner", "#ff0000", { width: 4, depth: 4, height: 4, elevation: 8 });
    const middle = box("middle", "#00ff00", { width: 10, depth: 10, height: 10, elevation: 5 });
    const outer = box("outer", "#0000ff", { width: 20, depth: 20, height: 20, elevation: 0 });
    const shapes = [inner, middle, outer];
    const result = await colorSeparatedExportMeshes(shapes, shapes.map(meshForShape));
    expect(result.gescheitert).toBe(0);
    expect(result.meshes).toHaveLength(3);
    expect(result.quellen).toEqual([0, 1, 2]);
    const volumes = result.meshes.map(meshVolume);
    expect(volumes[0]).toBeCloseTo(64, 0);
    expect(volumes[1]).toBeCloseTo(936, 0);
    expect(volumes[2]).toBeCloseTo(7000, 0);
  });

  it("handles reverse order (outer, middle, inner) without losing any body", async () => {
    const outer = box("outer", "#0000ff", { width: 20, depth: 20, height: 20, elevation: 0 });
    const middle = box("middle", "#00ff00", { width: 10, depth: 10, height: 10, elevation: 5 });
    const inner = box("inner", "#ff0000", { width: 4, depth: 4, height: 4, elevation: 8 });
    const shapes = [outer, middle, inner];
    const result = await colorSeparatedExportMeshes(shapes, shapes.map(meshForShape));
    expect(result.gescheitert).toBe(0);
    expect(result.meshes).toHaveLength(3);
    const volumes = result.meshes.map(meshVolume);
    expect(volumes[0]).toBeCloseTo(7000, 0);
    expect(volumes[1]).toBeCloseTo(936, 0);
    expect(volumes[2]).toBeCloseTo(64, 0);
  });

  // Known limitation: same-color overlapping bodies are unioned before color separation, so an outer body of the same
  // color absorbs the inner core before the intermediate different-color shell cuts it away.
  it.fails("keeps inner core when inner and outer share the same color around a middle shell of another color", async () => {
    const inner = box("inner", "#ff0000", { width: 4, depth: 4, height: 4, elevation: 8 });
    const middle = box("middle", "#00ff00", { width: 10, depth: 10, height: 10, elevation: 5 });
    const outer = box("outer", "#ff0000", { width: 20, depth: 20, height: 20, elevation: 0 });
    const shapes = [inner, middle, outer];
    const result = await colorSeparatedExportMeshes(shapes, shapes.map(meshForShape));
    expect(result.gescheitert).toBe(0);
    const totalRed = result.meshes
      .filter((_, i) => shapes[result.quellen[i]].color === "#ff0000")
      .reduce((sum, mesh) => sum + meshVolume(mesh), 0);
    const totalGreen = result.meshes
      .filter((_, i) => shapes[result.quellen[i]].color === "#00ff00")
      .reduce((sum, mesh) => sum + meshVolume(mesh), 0);
    expect(totalRed).toBeCloseTo(7064, 0);
    expect(totalGreen).toBeCloseTo(936, 0);
  });

  it("cuts two overlapping enclosed bodies cleanly inside an outer plate (#906 pattern)", async () => {
    const left = box("left", "#ff0000", { x: -2, width: 6, depth: 4, height: 4, elevation: 8 });
    const right = box("right", "#00ff00", { x: 2, width: 6, depth: 4, height: 4, elevation: 8 });
    const plate = box("plate", "#0000ff", { width: 20, depth: 20, height: 20, elevation: 0 });
    const shapes = [left, right, plate];
    const result = await colorSeparatedExportMeshes(shapes, shapes.map(meshForShape));
    expect(result.gescheitert).toBe(0);
    expect(result.meshes).toHaveLength(3);
    // left (96) overlaps right (96) by 2x4x4=32, so later right keeps 96, left keeps 64, plate loses 160 -> 7840.
    const volumes = result.meshes.map(meshVolume);
    expect(volumes[0]).toBeCloseTo(64, 0);
    expect(volumes[1]).toBeCloseTo(96, 0);
    expect(volumes[2]).toBeCloseTo(7840, 0);
  });
});
