import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { WorkplaneShape } from "@/types/layerling";
import { CANNOT_OFFSET_MESSAGE, offsetSolid, shellSolid, shellSolidOutward } from "@/lib/cadShell";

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

/** Export a Layerling sphere to STEP and read back its unwrapped OCCT solid. */
async function exportedStepSphere(radius: number, x: number, z: number, elevation: number) {
  const d = radius * 2;
  const shape = {
    id: "sphere-1",
    name: "Sphere",
    kind: "sphere",
    color: "#0098c7",
    x,
    z,
    elevation,
    size: d,
    width: d,
    depth: d,
    height: d,
    rotation: 0,
  } as WorkplaneShape;
  const res = await exportShapesToStep([shape]);
  const imported = kernel.importStep(await res.blob.text());
  if (kernel.isSolid(imported)) return imported;
  const solids = kernel.getSubShapes(imported, "solid");
  kernel.release(imported);
  for (let i = 1; i < solids.length; i += 1) kernel.release(solids[i]);
  return solids[0];
}

describe("audit gp7-03: sphere offset and shrink-to-zero guard", () => {
  it("refuses shrinking a sphere by its full radius instead of returning a 2e-7 mm dust speck", () => {
    const sphere = kernel.makeSphere(10);
    try {
      expect(() => offsetSolid(kernel, sphere, 10, true, "round")).toThrow(CANNOT_OFFSET_MESSAGE);
      expect(() => offsetSolid(kernel, sphere, 9.9999999, true, "round")).toThrow(CANNOT_OFFSET_MESSAGE);
    } finally {
      kernel.release(sphere);
    }
  });

  it("grows, shrinks, and outward-hollows a Layerling STEP-exported sphere with exact volume and bounds", async () => {
    const sphere = await exportedStepSphere(11, 5, -3, 0);
    try {
      const bb0 = kernel.getBoundingBox(sphere, false);
      const cx = (bb0.xmin + bb0.xmax) / 2;
      const cy = (bb0.ymin + bb0.ymax) / 2;
      const cz = (bb0.zmin + bb0.zmax) / 2;

      const grown = offsetSolid(kernel, sphere, 1.5, false, "round");
      try {
        expect(kernel.isValid(grown)).toBe(true);
        expect(kernel.getVolume(grown)).toBeCloseTo((4 / 3) * Math.PI * 12.5 ** 3, 1);
        const bb = kernel.getBoundingBox(grown, false);
        expect(bb.xmin).toBeCloseTo(cx - 12.5, 4);
        expect(bb.xmax).toBeCloseTo(cx + 12.5, 4);
        expect(bb.ymin).toBeCloseTo(cy - 12.5, 4);
        expect(bb.ymax).toBeCloseTo(cy + 12.5, 4);
        expect(bb.zmin).toBeCloseTo(cz - 12.5, 4);
        expect(bb.zmax).toBeCloseTo(cz + 12.5, 4);
      } finally {
        kernel.release(grown);
      }

      const shrunk = offsetSolid(kernel, sphere, 2, true, "sharp");
      try {
        expect(kernel.isValid(shrunk)).toBe(true);
        expect(kernel.getVolume(shrunk)).toBeCloseTo((4 / 3) * Math.PI * 9 ** 3, 1);
      } finally {
        kernel.release(shrunk);
      }

      const inward = shellSolid(kernel, sphere, 2, {}, "round");
      try {
        expect(kernel.isValid(inward)).toBe(true);
        expect(kernel.getVolume(inward)).toBeCloseTo((4 / 3) * Math.PI * (11 ** 3 - 9 ** 3), 1);
      } finally {
        kernel.release(inward);
      }

      const outward = shellSolidOutward(kernel, sphere, 2, {}, "round");
      try {
        expect(kernel.isValid(outward)).toBe(true);
        expect(kernel.getVolume(outward)).toBeCloseTo((4 / 3) * Math.PI * (13 ** 3 - 11 ** 3), 1);
      } finally {
        kernel.release(outward);
      }
    } finally {
      kernel.release(sphere);
    }
  });
});
