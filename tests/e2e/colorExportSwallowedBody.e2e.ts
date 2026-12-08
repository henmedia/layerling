import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { colorSeparatedExportMeshes } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { closedMeshVolume } from "@/lib/cadProfileExtrusion";

/**
 * Colours are bodies of their own in a 3MF, and where two colours overlap the later shape wins and cuts its place out
 * of the earlier one (Discussion #79). An earlier body that lies entirely inside a later one of another colour was cut
 * to nothing and vanished from the file without a word (#906: a text inside a plate). It stays whole now, and the
 * later body takes its pocket.
 */
const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));
beforeAll(async () => {
  kernel.runtime = manifoldModule().then((runtime) => { runtime.setup(); rememberManifoldRuntime(runtime); return runtime; });
  await kernel.runtime;
});

const box = (id: string, color: string, x: number, size: number, height: number): WorkplaneShape => (
  { id, name: id, kind: "box", color, x, z: 0, elevation: 0, rotation: 0, width: size, depth: size, size, height, locked: false, hidden: false } as WorkplaneShape
);
const volumeOf = (mesh: { vertices: [number, number, number][]; faces: [number, number, number][] }) => Math.abs(closedMeshVolume(mesh.vertices, mesh.faces));

async function separate(shapes: WorkplaneShape[]) {
  const meshes = shapes.map(meshForShape);
  const result = await colorSeparatedExportMeshes(shapes, meshes, shapes.map(() => false));
  return result.meshes.map((mesh, index) => ({ name: shapes[result.quellen[index]].name, volume: volumeOf(mesh) }));
}

describe("a body inside a body of another colour in the colour-separated export", () => {
  const PLATE = 40 * 40 * 10;
  const INSET = 10 * 10 * 4;

  it("keeps an earlier body that lies entirely inside a later one, and the later one takes its pocket", async () => {
    const bodies = await separate([box("inset", "#ffffff", 0, 10, 4), box("plate", "#cf101b", 0, 40, 10)]);
    expect(bodies.map((body) => body.name).sort()).toEqual(["inset", "plate"]);
    expect(bodies.find((body) => body.name === "inset")!.volume).toBeCloseTo(INSET, 3);
    expect(bodies.find((body) => body.name === "plate")!.volume).toBeCloseTo(PLATE - INSET, 3);
  });

  it("writes the same two bodies when the inner one comes last", async () => {
    const bodies = await separate([box("plate", "#cf101b", 0, 40, 10), box("inset", "#ffffff", 0, 10, 4)]);
    expect(bodies.find((body) => body.name === "inset")!.volume).toBeCloseTo(INSET, 3);
    expect(bodies.find((body) => body.name === "plate")!.volume).toBeCloseTo(PLATE - INSET, 3);
  });

  it("keeps an earlier body that sits a hair above the later one's floor, not a skin without volume (Issue #2316)", async () => {
    // A text face down on the plate, inside the cover: its foot 6e-9 mm above the cover's floor, as nudging and grouping
    // leave it. Cut, it left a skin of no thickness on the floor: a slicer dropped it as an object with zero volume.
    const inset = { ...box("inset", "#111111", 0, 10, 0.4), elevation: 5.960465121468417e-9 };
    const bodies = await separate([inset, box("cover", "#cf101b", 0, 40, 5)]);
    expect(bodies.map((body) => body.name).sort()).toEqual(["cover", "inset"]);
    expect(bodies.find((body) => body.name === "inset")!.volume).toBeCloseTo(10 * 10 * 0.4, 3);
    expect(bodies.find((body) => body.name === "cover")!.volume).toBeCloseTo(40 * 40 * 5 - 10 * 10 * 0.4, 3);
  });

  it("keeps no floor skin when the earlier body sits one float32 step off the later one's floor, high up (Issue #2316)", async () => {
    // After a pass through a Float32Array a face at 20 mm stands 1.9e-6 mm off: on a grid of a millionth of a
    // millimetre that was two planes, and the cover kept a closed skin of 2 nm under the pocket.
    const failures: string[] = [];
    for (const floor of [20, 50, 100, 200]) {
      const step = 2 ** (Math.floor(Math.log2(floor)) - 23);
      for (const offset of [step, -step, 2 * step, -2 * step, 0]) {
        const inset = { ...box("inset", "#111111", 0, 10, 0.4), elevation: floor + offset };
        const cover = { ...box("cover", "#cf101b", 0, 40, 5), elevation: floor };
        const shapes = [inset, cover];
        const meshes = shapes.map(meshForShape);
        const result = await colorSeparatedExportMeshes(shapes, meshes, shapes.map(() => false));
        const coverMesh = result.meshes[result.quellen.findIndex((source) => shapes[source].name === "cover")];
        const insetMesh = result.meshes[result.quellen.findIndex((source) => shapes[source].name === "inset")];
        const heights = new Set(coverMesh.vertices.map(([, y]) => Math.round(y * 1e9)));
        const nearFloor = [...heights].filter((y) => Math.abs(y / 1e9 - floor) < 1e-3).length;
        if (Math.abs(volumeOf(insetMesh) - 40) > 1e-2 || nearFloor !== 1 || coverMesh.faces.length !== 28) {
          failures.push(`${floor}${offset >= 0 ? "+" : ""}${offset}: inset ${volumeOf(insetMesh).toFixed(4)}, ${nearFloor} floor planes, ${coverMesh.faces.length} triangles`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it("keeps a thin wall of a hundredth of a millimetre high up as two planes", async () => {
    // The cut plane snap only joins faces a few float32 steps apart: a wall of 0.01 mm at 200 mm stays a wall.
    const inset = { ...box("inset", "#111111", 0, 10, 0.4), elevation: 200.01 };
    const cover = { ...box("cover", "#cf101b", 0, 40, 5), elevation: 200 };
    const shapes = [inset, cover];
    const result = await colorSeparatedExportMeshes(shapes, shapes.map(meshForShape), shapes.map(() => false));
    const coverMesh = result.meshes[result.quellen.findIndex((source) => shapes[source].name === "cover")];
    // Manifold hands back float32 values: heights as tenths of a micrometre.
    const heights = new Set(coverMesh.vertices.map(([, y]) => Math.round(y * 1e4)));
    expect([...heights].sort((a, b) => a - b)).toEqual([2000000, 2000100, 2004100, 2050000]);
  });

  it("still cuts an earlier body that only reaches into a later one", async () => {
    // The first box runs half way into the second: its overlap goes to the later body, as before.
    const bodies = await separate([box("first", "#ffffff", 0, 20, 10), box("second", "#cf101b", 10, 20, 10)]);
    expect(bodies.find((body) => body.name === "first")!.volume).toBeCloseTo(20 * 20 * 10 - 10 * 20 * 10, 3);
    expect(bodies.find((body) => body.name === "second")!.volume).toBeCloseTo(20 * 20 * 10, 3);
  });
});
