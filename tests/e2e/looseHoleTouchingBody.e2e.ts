import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { exportBodiesWithLooseHoles, exportSolidVolume, groupedShape, unionOverlappingExportMeshes } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { closedMeshVolume } from "@/lib/cadProfileExtrusion";

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));
beforeAll(async () => {
  kernel.runtime = manifoldModule().then((runtime) => { runtime.setup(); rememberManifoldRuntime(runtime); return runtime; });
  await kernel.runtime;
});

const SIDES = 128, BLOCK = 20 * 20 * 10;
const block = (id: string, x: number) => ({ id, name: "Box", kind: "box", color: "#cf101b", x, z: 0, elevation: 0, rotation: 0, width: 20, depth: 20, size: 20, height: 10 } as WorkplaneShape);
const hole = (d: number, x: number) => ({ id: "hole", name: "Cylinder", kind: "cylinder", color: "#999999", x, z: 0, elevation: -1, rotation: 0, width: d, depth: d, size: d, height: 12, sides: SIDES, hole: true } as WorkplaneShape);
const holeVolume = (d: number) => ((SIDES / 2) * (d / 2) ** 2 * Math.sin((2 * Math.PI) / SIDES)) * 10;

describe("a loose hole in a body that touches another body", () => {
  it("control: one block, one hole", async () => {
    const r = await exportSolidVolume([block("a", 0), hole(8, 0)]);
    console.log("control", r.volumeMm3, "expected", BLOCK - holeVolume(8));
    expect(Math.abs(BLOCK - holeVolume(8) - r.volumeMm3)).toBeLessThan(2);
  });
  it.each([20, 15])("second block at x=%s: the hole stays cut in the export", async (xb) => {
    const shapes = [block("a", 0), block("b", xb), hole(8, 0)];
    const expected = 20 * 10 * (20 + xb) - holeVolume(8);
    const { solids, meshes, cut } = await exportBodiesWithLooseHoles(shapes);
    const cutVol = meshes.map((m) => Math.abs(closedMeshVolume(m.vertices, m.faces)));
    const joined = await unionOverlappingExportMeshes(solids, meshes, cut);
    const outVol = joined.meshes.reduce((s, m) => s + Math.abs(closedMeshVolume(m.vertices, m.faces)), 0);
    console.log(`xb=${xb} cut flags`, cut, "per-body volume after hole cut", cutVol.map((v) => v.toFixed(1)), "exported STL volume", outVol.toFixed(1), "expected", expected.toFixed(1), "merged bodies", joined.meshes.length);
    expect(Math.abs(outVol - expected)).toBeLessThan(2);
  });
});

import { colorSeparatedExportMeshes } from "@/lib/editorBooleans";
describe("the same in a 3MF/OBJ export (colour-separated)", () => {
  it("a same-colour touching body keeps the hole too", async () => {
    const shapes = [block("a", 0), block("b", 20), hole(8, 0)];
    const { solids, meshes, cut } = await exportBodiesWithLooseHoles(shapes);
    const joined = await colorSeparatedExportMeshes(solids, meshes, cut);
    const outVol = joined.meshes.reduce((s, m) => s + Math.abs(closedMeshVolume(m.vertices, m.faces)), 0);
    expect(Math.abs(outVol - (8000 - holeVolume(8)))).toBeLessThan(2);
  });
});

/**
 * A plain group is the loose pile of its parts' surfaces. Taken into the kernel as it is, it counts twice where the
 * parts overlap, and a loose hole took only one of the two away: the hole was missing from the file, and next to
 * another body the pile was written with both shells. The mesh is made one body first now, as a grouped cut does it.
 */
describe("a loose hole in a plain group whose parts overlap", () => {
  const pile = () => ({ ...groupedShape([block("b1", -5), block("b2", 5)])!, id: "pile", groupOperation: "group" as const });
  const boxHole = { id: "cutter", name: "Box", kind: "box", color: "#999999", x: 0, z: 0, elevation: -1, rotation: 0, width: 10, depth: 10, size: 10, height: 12, hole: true } as WorkplaneShape;
  const written = async (shapes: WorkplaneShape[], join: typeof unionOverlappingExportMeshes) => {
    const { solids, meshes, cut } = await exportBodiesWithLooseHoles(shapes);
    return (await join(solids, meshes, cut)).meshes.reduce((sum, mesh) => sum + Math.abs(closedMeshVolume(mesh.vertices, mesh.faces)), 0);
  };

  it("cuts the hole where the parts lie in one another", async () => {
    expect(Math.abs((await exportSolidVolume([pile(), boxHole])).volumeMm3 - 5000)).toBeLessThan(2);
    expect(Math.abs((await written([pile(), boxHole], unionOverlappingExportMeshes)) - 5000)).toBeLessThan(2);
    expect(Math.abs((await written([pile(), boxHole], colorSeparatedExportMeshes)) - 5000)).toBeLessThan(2);
  });

  it("writes the group once when a body next to it was cut by a hole", async () => {
    const shapes = [pile(), block("c", 25), hole(8, 25)];
    expect(Math.abs((await written(shapes, unionOverlappingExportMeshes)) - (6000 + BLOCK - holeVolume(8)))).toBeLessThan(2);
  });

  it("cuts a mesh one triangle short like a whole one (#791)", async () => {
    // A box of 20 x 10 x 20 with every side in a grid, as an imported mesh; one triangle of the top is left out.
    const N = 10;
    const positions: number[] = [];
    const side = (origin: number[], u: number[], v: number[], leaveOut = false) => {
      for (let i = 0; i < N; i += 1) for (let j = 0; j < N; j += 1) {
        const at = (a: number, b: number) => [0, 1, 2].map((k) => origin[k] + (u[k] * a) / N + (v[k] * b) / N);
        const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
        if (!(leaveOut && i === 1 && j === 1)) positions.push(...a, ...b, ...c);
        positions.push(...a, ...c, ...d);
      }
    };
    const body = (short: boolean) => {
      positions.length = 0;
      side([-10, 10, -10], [0, 0, 20], [20, 0, 0], short);
      side([-10, 0, -10], [20, 0, 0], [0, 0, 20]);
      side([-10, 0, -10], [0, 10, 0], [20, 0, 0]);
      side([-10, 0, 10], [20, 0, 0], [0, 10, 0]);
      side([-10, 0, -10], [0, 0, 20], [0, 10, 0]);
      side([10, 0, -10], [0, 10, 0], [0, 0, 20]);
      return {
        id: "mesh", name: "Part", kind: "mesh", color: "#cf101b", x: 0, z: 0, elevation: 0, rotation: 0, width: 20, depth: 20, size: 20, height: 10,
        importedMesh: { positions: [...positions], baseWidth: 20, baseDepth: 20, baseHeight: 10, triangleCount: positions.length / 9, sourceFormat: "stl" },
      } as WorkplaneShape;
    };
    const whole = await exportBodiesWithLooseHoles([body(false), boxHole]);
    const short = await exportBodiesWithLooseHoles([body(true), boxHole]);
    const volume = (result: typeof whole) => Math.abs(closedMeshVolume(result.meshes[0].vertices, result.meshes[0].faces));
    expect(Math.abs(volume(whole) - 3000)).toBeLessThan(2);
    expect(short.holeCutsFailed).toBe(0);
    expect(short.cut).toEqual([true]);
    expect(volume(short)).toBeCloseTo(volume(whole), 6);
  });
});
