import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { stepBodyColors } from "@/lib/stepColors";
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

let brep: typeof import("brepjs");
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;

beforeAll(async () => {
  brep = await import("brepjs");
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

function box(name: string, color = "#e63946"): WorkplaneShape {
  return {
    id: Math.random().toString(36).slice(2),
    name,
    kind: "box",
    color,
    x: 0,
    z: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
  } as WorkplaneShape;
}

describe("audit-gp10-04: STEP ISO 10303-21 string encoding and control chars", () => {
  it("encodes non-ASCII names with \\X2\\/\\X4\\ and strips C0/DEL control chars", async () => {
    const cases = [
      { input: "Gehäuse ÄÖÜß", expectedProduct: "PRODUCT('Geh\\X2\\00E4\\X0\\use \\X2\\00C400D600DC00DF\\X0\\'" },
      { input: "تصميم ثلاثي", expectedProduct: "PRODUCT('\\X2\\062A06350645064A0645\\X0\\ \\X2\\062B06440627062B064A\\X0\\'" },
      { input: "🔧 Gear 🎉", expectedProduct: "PRODUCT('\\X4\\0001F527\\X0\\ Gear \\X4\\0001F389\\X0\\'" },
      { input: "line1\nline2\r\nline3\x00\x01\x07\x1f\x7fend", expectedProduct: "PRODUCT('line1 line2 line3end'" },
    ];

    for (const { input, expectedProduct } of cases) {
      const res = await exportShapesToStep([box(input, "#e63946")]);
      const text = await res.blob.text();

      // ISO 10303-21: only printable ASCII (0x20..0x7E) plus CR/LF
      expect(/^[\n\r\x20-\x7e]*$/.test(text), `non-ASCII or control char in STEP for ${JSON.stringify(input)}`).toBe(true);
      expect(text).toContain(expectedProduct);

      // Must re-import cleanly with exact volume
      const back = await brep.importSTEP(res.blob);
      expect(back.ok).toBe(true);
      if (back.ok) {
        const vol = brep.measureVolume(back.value);
        expect(vol.ok).toBe(true);
        if (vol.ok) expect(vol.value).toBeCloseTo(8000, 0);
      }
    }
  });

  it("gives the names back as they were when the file is opened again", async () => {
    const { importedStepFileWithXcaf } = await import("@/lib/stepAssemblyImport");
    const names = ["Gehäuse ÄÖÜß", "تصميم ثلاثي", "🔧 Gear 🎉", "Größe 'M5'", "C:\\Über\\x", "Bracket (left)"];
    const result = await exportShapesToStep(names.map((name, index) => ({ ...box(name), x: index * 40 })));
    const back = await importedStepFileWithXcaf("names.step", await result.blob.arrayBuffer());
    expect(back?.shapes.map((shape) => shape.name)).toEqual(names);
  });

  it("keeps plain ASCII names unchanged", async () => {
    const res = await exportShapesToStep([box("Bracket (left)", "#2a9d8f")]);
    const text = await res.blob.text();
    expect(text).toContain("PRODUCT('Bracket (left)','Bracket (left)'");
    expect(/^[\n\r\x20-\x7e]*$/.test(text)).toBe(true);
  });
});
