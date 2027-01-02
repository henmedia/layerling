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
let importedStepFileWithXcaf: typeof import("@/lib/stepAssemblyImport").importedStepFileWithXcaf;

beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  ({ importedStepFileWithXcaf } = await import("@/lib/stepAssemblyImport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

function box(name: string, x: number, color = "#e63946"): WorkplaneShape {
  return {
    id: `box-${x}`,
    name,
    kind: "box",
    color,
    x,
    z: 0,
    size: 10,
    width: 10,
    depth: 10,
    height: 10,
    rotation: 0,
  } as WorkplaneShape;
}

describe("audit gp57-07: long non-ASCII STEP part names", () => {
  it("preserves long Umlaut, Emoji, and column-70-straddling non-ASCII names across STEP round-trip", async () => {
    const names = [
      `${"A".repeat(70)}Ü${"B".repeat(10)}`,
      "Ü".repeat(200),
      "🚀".repeat(100),
      "Gehäuse 'M5' C:\\Über\\x " + "ÄÖÜß🚀".repeat(20),
    ];
    const result = await exportShapesToStep(names.map((name, i) => box(name, i * 25, i % 2 ? "#1971c2" : "#e63946")));
    const text = await result.blob.text();

    // Strictly printable 7-bit ASCII plus CR/LF per ISO 10303-21, with no U+FFFD replacement characters.
    expect(/^[\n\r\x20-\x7e]*$/.test(text)).toBe(true);
    expect(text).not.toContain("FFFD");

    const back = await importedStepFileWithXcaf("long-names.step", await result.blob.arrayBuffer());
    expect(back?.shapes.map((s) => s.name)).toEqual(names);
    expect(back?.shapes.map((s) => s.color)).toEqual(["#e63946", "#1971c2", "#e63946", "#1971c2"]);
  });
});
