import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * Antigravity round 20: a STEP export lets go of everything it made in the kernel - the bodies, the holes, the cuts,
 * the turned copies - when the file is written, instead of leaving them until the page's garbage collector finds the
 * brepjs shapes. Against the real kernel.
 */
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
let kernel: NonNullable<ReturnType<typeof import("@/lib/brepKernel").occtKernel>>;

beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const brepKernel = await import("@/lib/brepKernel");
  await brepKernel.loadBrepWithOcct();
  kernel = brepKernel.occtKernel()!;
});

const shape = (overrides: Partial<WorkplaneShape>) => ({ id: Math.random().toString(36).slice(2), name: "Shape", kind: "box", color: "#0098c7", x: 0, z: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, ...overrides }) as WorkplaneShape;

describe("STEP export", () => {
  it("leaves nothing of its own in the kernel", async () => {
    const shapes = [
      shape({ name: "Plate", width: 40, depth: 30, height: 4 }),
      shape({ name: "Hole", kind: "cylinder", width: 6, depth: 6, height: 10, hole: true }),
      shape({ name: "Post", kind: "cylinder", x: 30, width: 8, depth: 8, height: 12, rotation: 20 }),
    ];
    const before = kernel.shapeCount;
    const first = await exportShapesToStep(shapes);
    expect(first.exportedCount).toBe(2);
    expect(await first.blob.text()).toContain("ISO-10303-21");
    expect(kernel.shapeCount).toBe(before);
    // And the next one still works: nothing it needs was let go of.
    const second = await exportShapesToStep(shapes);
    expect(second.exportedCount).toBe(2);
    expect(kernel.shapeCount).toBe(before);
  });
});
