import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import { groupedShape } from "@/lib/editorBooleans";
import { sceneShape } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The bodies of a group are joined for the STEP file. Where the kernel throws on all of them at once (issue #2792), they
 * are joined one by one, and one that will not join goes out as a body of its own instead of stopping the export.
 */

(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

/** Set by a test: the volume of a body the kernel refuses to join. */
const stubborn = vi.hoisted(() => ({ volume: -1 }));
function refused(volume: unknown) {
  const value = typeof volume === "number" ? volume : (volume as { value?: number }).value ?? 0;
  return Math.abs(value - stubborn.volume) < 1e-3;
}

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
        const fuseAll = ((bodies: Parameters<typeof brep.fuseAll>[0]) => {
          if (bodies.length > 2 || bodies.some((body) => refused(brep.measureVolume(body as never)))) throw new Error("fuseAll: operation failed");
          return brep.fuseAll(bodies);
        }) as typeof brep.fuseAll;
        return { ...brep, fuseAll };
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

const block = (id: string, x: number, width: number) => sceneShape({ id, name: id, kind: "box", color: "#3366cc", x, z: 0, elevation: 0, width, depth: 10, height: 10 });

async function exported(parts: WorkplaneShape[]) {
  // Plain solids start with Multicolor off: one body.
  const group = { ...groupedShape(parts)!, multicolor: false } as WorkplaneShape;
  const { blob, skipped } = await exportShapesToStep([group]);
  expect(skipped).toEqual([]);
  const read = kernel.importStep(await blob.text());
  return { solids: kernel.subShapeCount(read, "solid"), volume: kernel.getVolume(read) };
}

describe("a group the kernel cannot join at once", () => {
  it("is joined body by body, also where the last one bridges two others", async () => {
    stubborn.volume = -1;
    const { solids, volume } = await exported([block("left", -20, 20), block("right", 20, 20), block("bridge", 0, 30)]);
    expect(solids).toBe(1);
    expect(volume).toBeCloseTo(6000, 1);
  });

  it("keeps the one that will not join as a body of its own", async () => {
    // The bridge is 24 x 10 x 10.
    stubborn.volume = 2400;
    const { solids, volume } = await exported([block("a", -20, 20), block("b", -8, 12), block("bridge", 8, 24)]);
    expect(solids).toBe(2);
    expect(volume).toBeCloseTo(2800 + 2400, 1);
  });
});
