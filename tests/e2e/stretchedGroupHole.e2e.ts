import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import manifoldModule from "manifold-3d";
import type { ManifoldSolid } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { buildGroupedShapeFromSelection, multicolorExportSolids, shapeToManifoldSolid } from "@/lib/editorBooleans";
import { canonicalizeShape } from "@/lib/workplaneShapes";

(globalThis as unknown as { window: unknown }).window = {
  location: { href: pathToFileURL(resolve("apps/web/public") + "/").href },
};

const kernel = vi.hoisted(() => ({ runtime: null as unknown }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: async () => kernel.runtime,
}));

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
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
let brepApi: Awaited<ReturnType<typeof import("@/lib/brepKernel").loadBrepWithOcct>>;
let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  brepApi = await loadBrepWithOcct();
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  kernel.runtime = runtime;
});

/*
 * A group stretched unevenly over a part that stands turned in it is drawn with that part sheared. Set as a hole, or cut
 * itself, it was opened into its parts first, which take the new size square: the hole was up to 40 % off what was drawn,
 * in the editor and in the STEP file alike.
 */
const PLATE = { width: 160, depth: 160, height: 90 };

function body(id: string, kind: WorkplaneShape["kind"], fields: Partial<WorkplaneShape>) {
  return canonicalizeShape({ id, name: id, kind, color: "#888888", x: 0, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, ...fields } as WorkplaneShape);
}

const group = async (parts: WorkplaneShape[]) => (await buildGroupedShapeFromSelection(parts, 500_000)).group!;
const stretch = (shape: WorkplaneShape, fields: Partial<WorkplaneShape> = {}) => canonicalizeShape({ ...shape, width: shape.width! * 1.6, depth: shape.depth! * 0.8, height: shape.height * 1.2, rotation: 25, mirrorX: true, ...fields });

function volume(shape: WorkplaneShape): number {
  const created: ManifoldSolid[] = [];
  const solid = shapeToManifoldSolid(runtime, shape, created)!;
  const value = solid.volume();
  new Set([...created, solid]).forEach((one) => one.delete());
  return value;
}

async function stepVolume(shape: WorkplaneShape) {
  const result = await exportShapesToStep([shape]);
  expect(result.skipped).toEqual([]);
  const back = await brepApi.importSTEP(result.blob);
  const measured = back.ok ? brepApi.measureVolume(back.value) : null;
  return measured?.ok ? measured.value : Number.NaN;
}

const off = (value: number, expected: number) => Math.abs(value - expected) / expected;

describe("a group stretched unevenly over a turned part", () => {
  const parts: Record<string, (hole: boolean) => Promise<WorkplaneShape[]>> = {
    turned: async (hole) => [body("bar", "box", { width: 30, depth: 10, rotation: 40, hole }), body("foot", "box", { x: 12, z: 6, hole })],
    tilted: async (hole) => [body("peg", "cylinder", { width: 12, depth: 12, size: 12, height: 24, rotationX: 35, hole }), body("foot", "box", { x: 10, hole })],
    "in a group inside": async (hole) => [
      { ...(await group([body("bar", "box", { width: 30, depth: 10, rotation: 40, hole }), body("foot", "box", { x: 12, z: 6, hole })])), rotation: 30 },
      body("far", "box", { x: -18, hole }),
    ],
  };

  for (const [name, make] of Object.entries(parts)) for (const hole of [false, true]) {
    it(`cuts as it is drawn, ${name}, its parts ${hole ? "holes" : "solids"}, and so does the STEP file`, async () => {
      const tool = stretch(await group(await make(hole)), { hole: true, elevation: 20 });
      const drawn = volume({ ...tool, hole: false });
      const plate = body("plate", "box", { ...PLATE, size: PLATE.width });
      const full = PLATE.width * PLATE.depth * PLATE.height;
      const cut = await group([plate, tool]);
      expect(off(full - volume(cut), drawn)).toBeLessThan(0.002);
      expect(off(full - await stepVolume(cut), drawn)).toBeLessThan(0.005);
    }, 60_000);
  }

  it("keeps its shape and its parts' colours when something is cut out of it", async () => {
    const [bar, foot] = await parts.turned(false);
    const tool = stretch(await group([{ ...bar, color: "#ff0000" }, { ...foot, color: "#0000ff" }]), { multicolor: true });
    const drawn = volume(tool);
    const cut = await group([tool, body("pin", "cylinder", { x: tool.x, z: tool.z, width: 3, depth: 3, size: 3, height: 60, elevation: -20, hole: true })]);
    const pin = Math.PI * 1.5 * 1.5 * tool.height;
    expect(off(volume(cut), drawn - pin)).toBeLessThan(0.002);
    expect(cut.multicolor).toBe(true);
    const solids = multicolorExportSolids(cut)!;
    const colors = new Set(solids.map((part) => part.color));
    expect(colors).toEqual(new Set(["#ff0000", "#0000ff"]));
  });
});
