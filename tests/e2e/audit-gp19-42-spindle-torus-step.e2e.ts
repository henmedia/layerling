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

let brep: typeof import("brepjs");
let occtKernel: typeof import("@/lib/brepKernel").occtKernel;
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let torusSolid: typeof import("@/lib/cadTorus").torusSolid;

beforeAll(async () => {
  brep = await import("brepjs");
  ({ occtKernel } = await import("@/lib/brepKernel"));
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  ({ torusSolid } = await import("@/lib/cadTorus"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

function torusShape(overrides: Partial<WorkplaneShape>): WorkplaneShape {
  return {
    id: Math.random().toString(36).slice(2),
    name: "Torus",
    kind: "torus",
    color: "#0098c7",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 14,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    torusTubeRatio: 0.7,
    ...overrides,
  } as WorkplaneShape;
}

async function reimportMetrics(blob: Blob) {
  const imp = await brep.importSTEP(blob);
  if (!imp.ok) throw new Error(`reimport failed: ${String(imp.error)}`);
  const vol = brep.measureVolume(imp.value);
  const area = brep.measureArea(imp.value);
  if (!vol.ok || !area.ok) throw new Error("measure failed");
  return { volume: Math.abs(vol.value), area: Math.abs(area.value), solids: brep.getSolids(imp.value).length };
}

describe("Audit gp19-42: spindle torus STEP export preserves volume and surface", () => {
  it("exports whole, partial-section, and hollow spindle tori with exact volume and area", async () => {
    const kernel = occtKernel()!;
    const cases: Array<{ label: string; shape: WorkplaneShape; R: number; r: number; sec: number; cav: number }> = [
      { label: "whole spindle", shape: torusShape({}), R: 3, r: 7, sec: 360, cav: 0 },
      { label: "partial-section spindle", shape: torusShape({ torusAngle: 270 }), R: 3, r: 7, sec: 270, cav: 0 },
      { label: "hollow spindle", shape: torusShape({ torusHollow: true, torusWall: 3 }), R: 3, r: 7, sec: 360, cav: 4 },
    ];

    for (const c of cases) {
      const ref = torusSolid(kernel, c.R, c.r, c.sec, c.cav, 360);
      const expectedVol = kernel.getVolume(ref);
      const expectedArea = kernel.getSurfaceArea(ref);
      kernel.release(ref);

      const { blob, exportedCount, skipped } = await exportShapesToStep([c.shape]);
      expect(skipped, c.label).toEqual([]);
      expect(exportedCount, c.label).toBe(1);

      const got = await reimportMetrics(blob);
      expect(got.solids, c.label).toBe(1);
      expect(got.volume, c.label).toBeCloseTo(expectedVol, 1);
      expect(got.area, c.label).toBeCloseTo(expectedArea, 1);
    }
  });

  it("keeps a regular ring torus as an analytic TOROIDAL_SURFACE", async () => {
    const ring = torusShape({ width: 30, depth: 30, height: 10, size: 30, torusTubeRatio: 0.3333333 });
    const { blob, exportedCount, skipped } = await exportShapesToStep([ring]);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBe(1);
    const text = await blob.text();
    expect(text).toContain("TOROIDAL_SURFACE");
    const got = await reimportMetrics(blob);
    expect(got.solids).toBe(1);
    expect(got.volume).toBeCloseTo(2 * Math.PI * Math.PI * 10 * 25, 1);
  });
});
