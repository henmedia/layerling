import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";
import { buildGroupedShapeFromSelection, shapeToManifoldSolid } from "@/lib/editorBooleans";

/*
 * A word whose strokes are narrower than twice its letter edge in the STEP file: fewer steps than drawn, a file of a
 * size a CAD program takes, the drawn volume. A letter the kernel does not close is built another way; where none
 * closes, only that letter stays out, and is named.
 */

(globalThis as unknown as { window: unknown }).window = {
  location: { href: pathToFileURL(resolve("apps/web/public") + "/").href },
};

const letters = vi.hoisted(() => ({ refuse: 0, /** Refuse every piece that lies right of this x, whichever way it is built. */ from: null as number | null, triangles: [] as number[] }));

vi.mock("@/lib/facetedSolid", async (original) => {
  const actual = await original<typeof import("@/lib/facetedSolid")>();
  return {
    ...actual,
    facetedSolid: (...args: Parameters<typeof actual.facetedSolid>) => {
      if (letters.refuse > 0) {
        letters.refuse -= 1;
        throw new Error("a letter did not close into a solid");
      }
      if (letters.from !== null && Math.min(...Array.from(args[1]).filter((_, at) => at % 3 === 0)) > letters.from) throw new Error("a letter did not close into a solid");
      letters.triangles.push(args[2].length / 3);
      return actual.facetedSolid(...args);
    },
  };
});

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
let runtime: ManifoldToplevel;

beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  brepApi = await (await import("@/lib/brepKernel")).loadBrepWithOcct();
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

beforeEach(() => {
  letters.refuse = 0;
  letters.from = null;
  letters.triangles = [];
});

const text = (more: Partial<WorkplaneShape>) => ({
  id: "t", name: "Anna", kind: "text", color: "#ffffff", x: 0, z: 0, elevation: 0, rotation: 0,
  width: 50, depth: 14, size: 50, height: 3, text: "Anna", font: "Sans", ...more,
}) as WorkplaneShape;

async function solidsInFile(blob: Blob) {
  const imported = await brepApi.importSTEP(blob);
  if (!imported.ok) throw new Error(String(imported.error.message));
  return brepApi.getSolids(imported.value).map((solid) => {
    const volume = brepApi.measureVolume(solid);
    if (!volume.ok) throw new Error(String(volume.error.message));
    return volume.value;
  });
}
const volumeInFile = async (blob: Blob) => (await solidsInFile(blob)).reduce((sum, volume) => sum + volume, 0);

describe("narrow letters with an edge in a STEP file", () => {
  it("writes a round edge on both ends in less than 15 MB, with the drawn volume", { timeout: 180000 }, async () => {
    const shape = text({ textEdge: { kind: "round", size: 0.8, side: "both" } });
    const result = await exportShapesToStep([shape]);
    expect(result.skipped).toEqual([]);
    // 25 MB with the steps of the view.
    expect(result.blob.size).toBeLessThan(15e6);
    expect(Math.abs((await volumeInFile(result.blob)) / shapeToManifoldSolid(runtime, shape, [])!.volume() - 1)).toBeLessThan(0.005);
  });

  // An "M" whose strokes run out left the whole word out: 16 of 385 random texts had such a letter.
  it.each([
    ["Max, Stencil, chamfer 1", { text: "Max", font: "Stencil", width: 80, depth: 20, size: 80, textEdge: { kind: "chamfer", size: 1 }, textStroke: { width: 2, mode: "grow", align: "outside" } }],
    // Letters that touch themselves in one point.
    ["Cyrillic, Rounded, chamfer 1 on both ends", { text: "\u0416\u044f", font: "Rounded", width: 15, depth: 3.75, size: 15, textEdge: { kind: "chamfer", size: 1, side: "both" } }],
    // A line of 0.4 mm that a chamfer of 0.2 mm takes to nothing.
    ["0815 as a line, Rounded, chamfer 0.3 on the bottom", { text: "0815", font: "Rounded", width: 150, depth: 37.5, size: 150, textEdge: { kind: "chamfer", size: 0.3, side: "bottom" }, textStroke: { width: 0.4, mode: "grow", align: "outside" } }],
  ] as [string, Partial<WorkplaneShape>][])("writes the whole text where a letter did not close: %s", { timeout: 180000 }, async (_name, more) => {
    const shape = text(more);
    const result = await exportShapesToStep([shape]);
    expect(result.skipped).toEqual([]);
    expect(Math.abs((await volumeInFile(result.blob)) / shapeToManifoldSolid(runtime, shape, [])!.volume() - 1)).toBeLessThan(0.005);
  });

  it("builds a letter another way where the kernel refuses it at first", { timeout: 180000 }, async () => {
    const shape = text({ text: "l", width: 4, depth: 14, size: 4, textEdge: { kind: "chamfer", size: 0.3 } });
    for (const refuse of [1, 2]) {
      letters.refuse = refuse;
      const result = await exportShapesToStep([shape]);
      expect(result.skipped).toEqual([]);
      expect(Math.abs((await volumeInFile(result.blob)) / shapeToManifoldSolid(runtime, shape, [])!.volume() - 1)).toBeLessThan(0.01);
    }
  });

  describe("with a letter that closes in no way", () => {
    // "HIT": the T lies right of the middle.
    const hit = (more: Partial<WorkplaneShape> = {}) => text({ name: "Sign", text: "HIT", width: 40, depth: 14, size: 40, textEdge: { kind: "chamfer", size: 0.4 }, ...more });
    const missing = (code: string) => [{ name: "Sign", kind: "text", code, letters: "T", reason: expect.stringContaining("1 of 3") }];

    it("leaves only that letter out and names it", { timeout: 180000 }, async () => {
      const all = await solidsInFile((await exportShapesToStep([hit()])).blob);
      expect(all).toHaveLength(3);
      letters.from = 4;
      const result = await exportShapesToStep([hit()]);
      expect(result.exportedCount).toBe(1);
      expect(result.skipped).toEqual(missing("failed"));
      const left = await solidsInFile(result.blob);
      expect(left).toHaveLength(2);
      for (const volume of left) expect(all.some((other) => Math.abs(other / volume - 1) < 1e-6)).toBe(true);
    });

    it("says so of a text that is a hole, once", { timeout: 180000 }, async () => {
      letters.from = 4;
      const plate = { id: "p", name: "Plate", kind: "box", color: "#ffffff", x: 0, z: 0, elevation: 0, rotation: 0, width: 60, depth: 30, height: 5 } as WorkplaneShape;
      const result = await exportShapesToStep([plate, hit({ hole: true, elevation: 1 })]);
      expect(result.skipped).toEqual(missing("hole"));
      expect(await volumeInFile(result.blob)).toBeLessThan(60 * 30 * 5 - 1);
    });

    it("says so of a text with a cable channel", { timeout: 180000 }, async () => {
      letters.from = 4;
      const result = await exportShapesToStep([hit({ height: 6, textCable: { diameter: 2 } } as Partial<WorkplaneShape>)]);
      expect(result.skipped).toEqual(missing("failed"));
    });

    it("says so of a text in a group, plain and stretched to one side", { timeout: 180000 }, async () => {
      letters.from = 4;
      const plate = { id: "p", name: "Plate", kind: "box", color: "#ffffff", x: 0, z: 0, elevation: 0, rotation: 0, width: 60, depth: 30, height: 5 } as WorkplaneShape;
      const group = (await buildGroupedShapeFromSelection([plate, hit({ elevation: 5 })], 1_000_000)).group!;
      for (const shape of [group, { ...group, width: group.width! * 1.5 }]) {
        const result = await exportShapesToStep([shape]);
        expect(result.skipped).toEqual(missing("failed"));
      }
    });

    it("leaves the text out as a whole when none of its letters closes", { timeout: 180000 }, async () => {
      letters.from = -1000;
      await expect(exportShapesToStep([hit()])).rejects.toThrow("No exportable B-Rep solids");
    });
  });
});
