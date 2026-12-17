import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import type { WorkplaneShape } from "@/types/layerling";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { groupedWithMagnets, lidForShapes, normalizeLidOptions, type LidOptions } from "@/lib/lidTool";
import { sceneShape } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";

/*
 * A lid with magnets on a Gridfinity bin (issue #2792): the bin draws in at its foot, so the corner posts came as one
 * mesh cut to the bin's hull. That mesh of four bodies was left out of the STEP file, and it filled the foot's hollow
 * profile in the corners. The posts are upright exact pieces now that stand on the bin's floor.
 */

(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let kernel: NonNullable<ReturnType<typeof import("@/lib/brepKernel").occtKernel>>;

beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  kernel = occtKernel()!;
});

const bin = (extra: Partial<WorkplaneShape> = {}) =>
  sceneShape({ id: "bin", name: "Bin", kind: "gridfinity", color: "#4f7fa8", x: 0, z: 0, elevation: 0, width: 83.5, depth: 41.5, height: 42, gridfinityType: "bin", gridfinityLip: false, gridfinityMagnets: false, gridfinityWallThickness: 1.6, ...extra });

async function binWithLid(body: WorkplaneShape, options: Partial<LidOptions>) {
  const made = await lidForShapes([body], normalizeLidOptions({ type: "plug", thickness: 6, ...options }));
  expect(made.error).toBeUndefined();
  const built = await groupedWithMagnets([body], made.magnets!, (shapes) => buildGroupedShapeFromSelection(shapes, 2_000_000));
  if (!built.group) throw new Error("no group");
  return { posts: made.magnets!.posts, group: canonicalizeShape({ ...built.group, groupOperation: "group", name: "Bin" }) };
}

/** The volume of a shape as the editor draws it. */
function drawnVolume(shape: WorkplaneShape) {
  const { vertices, faces } = meshForShape(shape);
  return faces.reduce((sum, [p, q, r]) => {
    const a = vertices[p], b = vertices[q], c = vertices[r];
    return sum + (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }, 0);
}

describe("a lid's corner posts in a Gridfinity bin", () => {
  it.each([
    ["magnets", {}, { magnets: true }],
    ["screws", {}, { cornerScrews: true }],
    ["the usual thin wall and a stacking lip", { gridfinityLip: true, gridfinityWallThickness: undefined }, { magnets: true }],
    ["magnets, and magnet holes in the bin's foot", { gridfinityMagnets: true }, { magnets: true }],
  ] as const)("are exact pieces standing on its floor and all in the STEP file: %s", async (_name, extra, options) => {
    const { posts, group } = await binWithLid(bin(extra), options);
    expect(posts.map((post) => post.kind)).toEqual(["cylinder", "box", "cylinder", "box", "cylinder", "box", "cylinder", "box"]);
    for (const post of posts) {
      // Above the foot, which is 4.75 mm high, and up to the rim.
      expect(post.elevation ?? 0).toBeGreaterThan(4.5);
      expect(post.elevation ?? 0).toBeLessThan(5);
      expect((post.elevation ?? 0) + post.height).toBeCloseTo(group.height, 3);
    }
    const { blob, exportedCount, skipped } = await exportShapesToStep([group]);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBe(1);
    const read = kernel.importStep(await blob.text());
    expect(kernel.isValid(read)).toBe(true);
    expect(kernel.subShapeCount(read, "solid")).toBe(1);
    const drawn = drawnVolume(group);
    expect(Math.abs(kernel.getVolume(read) - drawn) / drawn).toBeLessThan(0.003);
  }, 120_000);

  /** An open box 60 x 60 as a mesh, `height` tall, whose foot of 50 x 50 widens to the full size from `low` to `high`. */
  async function footedBox(height: number, low: number, high: number, floor: number) {
    const manifold = (await import("manifold-3d")).default;
    const runtime = await manifold();
    runtime.setup();
    const block = (size: number, from: number, to: number) => runtime.Manifold.cube([size, to - from, size], true).translate([0, (from + to) / 2, 0]);
    const body = runtime.Manifold.union([block(50, 0, low), runtime.Manifold.hull([block(50, 0, low), block(60, high, high + 0.01)]), block(60, high, height)])
      .subtract(block(57, floor, height + 1));
    const { vertProperties, triVerts, numProp } = body.getMesh();
    const positions = Array.from(triVerts).flatMap((index) => Array.from(vertProperties.slice(index * numProp, index * numProp + 3)));
    return { id: "box", name: "Box", kind: "mesh", color: "#4f7fa8", x: 0, z: 0, elevation: 0, rotation: 0, size: 60, width: 60, depth: 60, height,
      importedMesh: { positions, baseWidth: 60, baseDepth: 60, baseHeight: height, triangleCount: positions.length / 9, sourceFormat: "stl" } } as WorkplaneShape;
  }
  const postsIn = async (body: WorkplaneShape, options: Partial<LidOptions>) => {
    const made = await lidForShapes([body], normalizeLidOptions({ type: "plug", thickness: 6, ...options }));
    expect(made.error).toBeUndefined();
    return made.magnets!.posts.map((post) => post.kind);
  };

  it("stay one mesh cut to the body where there is no floor for them to stand on, or too little room above it", async () => {
    // The floor ends above the slope: the posts stand on it.
    expect(await postsIn(await footedBox(30, 1, 5, 7), { magnets: true })).toContain("cylinder");
    // The floor ends within the slope: above it there is only the opening.
    expect(await postsIn(await footedBox(30, 1, 5, 3), { magnets: true })).toEqual(["mesh"]);
    // The screws' holes reach down past the foot: they would pierce the floor beside it.
    expect(await postsIn(await footedBox(12, 7, 8, 9), { cornerScrews: true })).toEqual(["mesh"]);
  }, 60_000);
});
