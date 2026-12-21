import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import manifoldModule from "manifold-3d";
import type { OcctKernel } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { enclosurePartSolid } from "@/lib/enclosureSolid";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { brailleLayout, brailleNaturalSize, type BrailleFields } from "@/lib/braille";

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

let cad: OcctKernel;

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = occtKernel()!;
}, 60_000);

function braille(fields: BrailleFields, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "braille")!;
  const base = { ...makeShapeFromAsset(asset), ...fields } as WorkplaneShape;
  const size = brailleNaturalSize(base);
  return { ...base, width: size.width, depth: size.depth, height: size.height, size: Math.max(size.width, size.depth), ...extra };
}

describe("Audit gp25-07: exact OCCT bounds on odd-thousandth margin-0 and mirrored empty plates", () => {
  it("keeps exact OCCT width flush with layout.width on odd-thousandth dot spacing at margin 0", () => {
    const shape = braille({ brailleText: "y", brailleMargin: 0, brailleDotSpacing: 2.501, braillePlate: true });
    const layout = brailleLayout(shape);
    const mark = cad.checkpoint();
    try {
      const part = cadModifierEnclosureForShape(shape)!;
      const solid = applyCadTransform(cad, enclosurePartSolid(cad, part), part.transform);
      expect(cad.isValid(solid)).toBe(true);
      const bb = cad.getBoundingBox(solid, { precise: true });
      // Before fix: round3 shifted dot col 1 to +1.251 -> dome rim at +2.001 -> dx = 4.002 vs layout.width = 4.001.
      expect(bb.xmax - bb.xmin).toBeCloseTo(layout.width, 4);
      expect(bb.zmax - bb.zmin).toBeCloseTo(layout.depth, 4);
      expect(bb.ymax - bb.ymin).toBeCloseTo(layout.height, 4);
    } finally {
      cad.releaseSince(mark);
    }
  });

  it("keeps a mirrored empty Braille plate on y = 0 in exact OCCT too", () => {
    const shape = braille({ brailleText: "", braillePlate: true }, { mirrorY: true, elevation: 0 });
    const mark = cad.checkpoint();
    try {
      const part = cadModifierEnclosureForShape(shape)!;
      const solid = applyCadTransform(cad, enclosurePartSolid(cad, part), part.transform);
      expect(cad.isValid(solid)).toBe(true);
      const bb = cad.getBoundingBox(solid, { precise: true });
      expect(bb.ymin).toBeCloseTo(0, 4);
      expect(bb.ymax).toBeCloseTo(2.0, 4);
    } finally {
      cad.releaseSince(mark);
    }
  });
});
