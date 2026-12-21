import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { OcctKernel } from "occt-wasm";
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
      raw = null;
      ready = null;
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

/*
 * On a tapered outside thread whose top chamfer fits inside the UI limits
 * (`threadChamferLimits`) yet exceeds `majorTop - 0.05`, `outsideThreadBound`
 * in `threadSolid.ts` passed a radius below 0.05 (or negative) into `revolved`,
 * causing OCCT `revolve: construction failed` and `StepExportEmptyError` even
 * though the display mesh builds cleanly by clamping the cone to >= 0.05 mm.
 */

let cad: OcctKernel;
let threadPartSolid: typeof import("@/lib/threadSolid").threadPartSolid;
let createThreadGeometry: typeof import("@/lib/threadGeometry").createThreadGeometry;
let threadNaturalFootprint: typeof import("@/lib/threadGeometry").threadNaturalFootprint;
let threadSettings: typeof import("@/lib/threadGeometry").threadSettings;
let cadModifierThreadForShape: typeof import("@/lib/cadProfileExtrusion").cadModifierThreadForShape;
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;

beforeAll(async () => {
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = occtKernel()!;
  ({ threadPartSolid } = await import("@/lib/threadSolid"));
  ({ createThreadGeometry, threadNaturalFootprint, threadSettings } = await import("@/lib/threadGeometry"));
  ({ cadModifierThreadForShape } = await import("@/lib/cadProfileExtrusion"));
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
});

function meshVolume(geometry: ReturnType<typeof createThreadGeometry>) {
  const p = geometry.getAttribute("position");
  const idx = geometry.getIndex();
  let volume = 0;
  const tris = idx ? idx.count / 3 : p.count / 3;
  for (let t = 0; t < tris; t += 1) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    const ax = p.getX(i0), ay = p.getY(i0), az = p.getZ(i0);
    const bx = p.getX(i1), by = p.getY(i1), bz = p.getZ(i1);
    const cx = p.getX(i2), cy = p.getY(i2), cz = p.getZ(i2);
    volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return volume;
}

function makeShape(fields: Partial<WorkplaneShape>): WorkplaneShape {
  const diameter = fields.threadDiameter ?? 6;
  const draft = {
    id: "t", name: "T", kind: "thread", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0,
    width: diameter, depth: diameter, size: diameter, height: fields.height ?? 40,
    threadTaper: true,
    ...fields,
  } as WorkplaneShape;
  const foot = threadNaturalFootprint(threadSettings(draft));
  return { ...draft, width: foot.width, depth: foot.depth, size: Math.max(foot.width, foot.depth) };
}

describe("audit gp19-35: tapered outside threads with deep top chamfer clamp bound to 0.05 mm", () => {
  const cases: Array<[string, Partial<WorkplaneShape>, boolean]> = [
    ["d=6 p=1 h=40 rod chamfer=1.8 (rTop=-0.05)", { threadRole: "rod", threadDiameter: 6, threadPitch: 1, height: 40, threadChamfer: 1.8, threadChamferBottom: 0 }, true],
    ["d=6 p=1 h=40 rod chamfer=1.72 (0 < rTop < 0.05)", { threadRole: "rod", threadDiameter: 6, threadPitch: 1, height: 40, threadChamfer: 1.72, threadChamferBottom: 0 }, false],
    ["d=6 p=1 h=45 screw chamfer=1.8 (rTop < 0)", { threadRole: "screw", threadDiameter: 6, threadPitch: 1, height: 45, threadChamfer: 1.8, threadChamferBottom: 0 }, false],
    ["d=10 p=1.5 h=60 rod chamfer=3.33 (UI max, rTop=-0.205)", { threadRole: "rod", threadDiameter: 10, threadPitch: 1.5, height: 60, threadChamfer: 3.33, threadChamferBottom: 0 }, false],
    ["d=6 p=1 h=40 rod both chamfers (low=1.8, top=1.8)", { threadRole: "rod", threadDiameter: 6, threadPitch: 1, height: 40, threadChamfer: 1.8, threadChamferBottom: 1.8 }, false],
  ];

  it.each(cases)("%s", async (_label, fields, checkStep) => {
    const shape = makeShape(fields);
    const part = cadModifierThreadForShape(shape);
    expect(part).toBeTruthy();
    const solid = threadPartSolid(cad, part!);
    expect(cad.isValid(solid)).toBe(true);
    const solidVol = cad.getVolume(solid);
    const mesh = createThreadGeometry(shape);
    const mVol = meshVolume(mesh);
    mesh.dispose();
    cad.release(solid);
    expect(solidVol).toBeGreaterThan(0);
    expect(Math.abs(solidVol - mVol) / mVol).toBeLessThan(0.02);
    if (checkStep) {
      const step = await exportShapesToStep([shape]);
      expect(step.skipped).toHaveLength(0);
      expect(step.blob.size).toBeGreaterThan(1000);
    }
  });
});
