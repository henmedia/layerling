import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { WorkplaneShape } from "@/types/layerling";

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => {
      ready = null;
      const old = raw;
      raw = null;
      try { old?.[Symbol.dispose]?.(); } catch {}
    },
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

describe("audit gp9-06: truncated stored cadBrep does not hang/OOM OCCT", () => {
  let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
  let occtKernel: typeof import("@/lib/brepKernel").occtKernel;
  let loadBrepWithOcct: typeof import("@/lib/brepKernel").loadBrepWithOcct;
  let validBrep: string;

  beforeAll(async () => {
    ({ exportShapesToStep } = await import("@/lib/stepExport"));
    ({ occtKernel, loadBrepWithOcct } = await import("@/lib/brepKernel"));
    await loadBrepWithOcct();
    const k = occtKernel()!;
    const box = k.makeBox(20, 10, 15);
    validBrep = k.toBREP(box);
    k.release(box);
  });

  it("rejects truncated and NUL-corrupted stored cadBrep in milliseconds and reads a valid body straight after", async () => {
    const baseShape: WorkplaneShape = {
      id: "baked-1",
      name: "Baked",
      kind: "mesh",
      color: "#0098c7",
      x: 0,
      z: 0,
      size: 20,
      width: 20,
      depth: 15,
      height: 10,
      rotation: 0,
      cadBrepFrame: { x: 0, z: 0, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0, width: 20, depth: 15, height: 10 },
    };

    // Cut mid-TShape (the exact class that previously spun ~18-22 s until 4 GB WASM OOM)
    const truncated = validBrep.slice(0, 1255);
    const nulCorrupt = validBrep.slice(0, 1255) + "\0" + validBrep.slice(1256);

    const t0 = performance.now();
    await expect(exportShapesToStep([{ ...baseShape, cadBrep: truncated }])).rejects.toMatchObject({ name: "StepExportEmptyError" });
    await expect(exportShapesToStep([{ ...baseShape, cadBrep: nulCorrupt }])).rejects.toMatchObject({ name: "StepExportEmptyError" });
    const elapsedMs = performance.now() - t0;
    expect(elapsedMs).toBeLessThan(2000);

    // Valid body straight after must still export cleanly with 0 leaked handles
    const good = await exportShapesToStep([{ ...baseShape, cadBrep: validBrep }]);
    expect(good.exportedCount).toBe(1);
    expect(occtKernel()?.shapeCount).toBe(0);
  });
});
