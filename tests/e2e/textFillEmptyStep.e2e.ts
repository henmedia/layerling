import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import manifoldModule from "manifold-3d";
import type { SketchStroke, WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";

(globalThis as unknown as { window: unknown }).window = {
  location: { href: pathToFileURL(resolve("apps/web/public") + "/").href },
};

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

beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

const stroke = (align: SketchStroke["align"], width: number): SketchStroke => ({
  width,
  align,
  join: "miter",
  cap: "flat",
});

const baseText = (overrides: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id: "text-1",
  name: "Text",
  kind: "text",
  color: "#d97813",
  x: 0,
  z: 0,
  elevation: 0,
  width: 40,
  depth: 22,
  height: 4,
  size: 40,
  rotation: 0,
  text: "Ag",
  ...overrides,
});

const box: WorkplaneShape = {
  id: "box-1",
  name: "Box",
  kind: "box",
  color: "#3b82f6",
  x: 0,
  z: 0,
  elevation: 0,
  width: 50,
  depth: 30,
  height: 10,
  size: 50,
  rotation: 0,
};

describe("STEP export of empty Narrower text (Discussion #3097)", () => {
  it("skips empty Narrower text as empty instead of unsupported, while exporting valid Narrower normally", async () => {
    const emptySolid = baseText({ id: "empty-solid", name: "EmptyText", textStroke: stroke("shrink", 5) });
    const emptyHole = baseText({ id: "empty-hole", name: "EmptyHole", hole: true, textStroke: stroke("shrink", 5) });
    const result = await exportShapesToStep([box, emptySolid, emptyHole]);
    expect(result.exportedCount).toBe(1);
    expect(result.skipped.map((entry) => entry.reason)).toEqual([
      "hole nothing is left of this text; cut omitted",
      "nothing is left of this text",
    ]);

    const validNarrower = baseText({ id: "valid-narrow", name: "ValidNarrow", textStroke: stroke("shrink", 0.2) });
    const ok = await exportShapesToStep([validNarrower]);
    expect(ok.exportedCount).toBe(1);
    expect(ok.skipped).toHaveLength(0);
  });
});
