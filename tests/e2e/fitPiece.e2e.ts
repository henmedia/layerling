import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { checkClearance, clearancePairKey } from "@/lib/clearanceCheck";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { fitPairOf, fitPiece } from "@/lib/fitPiece";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { sceneShape } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** The pieces of Check clearance (Discussion #3128) are exact bodies in a STEP file: round stays round, against the real kernel. */
const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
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
        raw = await OcctKernel.init({ wasm });
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(raw));
        return brep;
      })()),
  };
});

beforeAll(async () => {
  kernel.runtime = manifoldModule().then((runtime) => {
    runtime.setup();
    rememberManifoldRuntime(runtime);
    return runtime;
  });
  await kernel.runtime;
});

const part = (id: string, given: Partial<WorkplaneShape>) => sceneShape({ id, name: id, color: "#c00", kind: "box", x: 0, z: 0, elevation: 0, rotation: 0, width: 60, depth: 60, height: 10, ...given });

describe("a fit piece in a STEP file", () => {
  it.each([0, 27])("is two exact bodies, the parts turned by %s degrees", async (rotation) => {
    const { exportShapesToStep } = await import("@/lib/stepExport");
    const made = await buildGroupedShapeFromSelection([part("solid", {}), part("bore", { kind: "cylinder", width: 20.4, depth: 20.4, height: 30, elevation: -5, hole: true })], 1_000_000);
    const plate = canonicalizeShape({ ...made.group!, groupOperation: "group", id: "plate", name: "Plate", rotation });
    const shapes = [plate, part("peg", { kind: "cylinder", width: 20, depth: 20, height: 30, elevation: -5, rotation })];
    const result = await checkClearance(shapes);
    const [entry] = [...result.tight, ...result.fine];
    const fit = await fitPiece(shapes, fitPairOf(result, clearancePairKey(entry.a, entry.b))!, { make: true });
    if (fit.refused !== null) throw new Error(fit.refused);
    const file = await exportShapesToStep(fit.pieces!);
    expect(file.exportedCount).toBe(2);
    const text = await file.blob.text();
    expect(text.match(/MANIFOLD_SOLID_BREP\(/g)).toHaveLength(2);
    // The hole's wall and the peg's are cylinders of their own size, not flats.
    const radii = [...text.matchAll(/CYLINDRICAL_SURFACE\('[^']*',#\d+,([\d.E+-]+)\)/g)].map(([, radius]) => Number(radius).toFixed(2));
    expect([...new Set(radii)].sort()).toEqual(["10.00", "10.20"]);
    expect(text.match(/ADVANCED_FACE\(/g)!.length).toBeLessThan(15);
  });
});
