import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import manifoldModule from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";
import { buildGroupedShapeFromSelection, shapeToManifoldSolid } from "@/lib/editorBooleans";
import { canonicalizeShape } from "@/lib/workplaneShapes";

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
let brepApi: Awaited<ReturnType<typeof import("@/lib/brepKernel").loadBrepWithOcct>>;
let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  brepApi = await loadBrepWithOcct();
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

function makeTextPathShape(): WorkplaneShape {
  return canonicalizeShape({
    id: "tp-1",
    name: "Path Text",
    kind: "text",
    color: "#e11d48",
    hole: false,
    x: 0,
    z: 0,
    elevation: 0,
    width: 48,
    depth: 22,
    size: 48,
    height: 6,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    text: "AB",
    font: "Sans",
    textCurved: true,
    textArcTight: true,
    textSize: 12,
    textPath: {
      points: [
        { x: -24, z: 0, out: { x: -12, z: -12 } },
        { x: 0, z: -6, in: { x: -8, z: -6 }, out: { x: 8, z: -6 } },
        { x: 24, z: 0, in: { x: 12, z: 12 } },
      ],
    },
  } as WorkplaneShape);
}

function designVolume(shape: WorkplaneShape): number {
  const solid = shapeToManifoldSolid(runtime, shape, [])!;
  const vol = solid.volume();
  solid.delete();
  return vol;
}

describe("stretched group with textPath STEP export (audit gp10-08)", () => {
  it("exports an unevenly stretched solid-only group containing textPath with the exact stretched volume", async () => {
    const tp = makeTextPathShape();
    const pin = canonicalizeShape({
      id: "pin-1",
      name: "Pin",
      kind: "box",
      color: "#e11d48",
      x: 0,
      z: 0,
      elevation: 0,
      size: 4,
      width: 4,
      depth: 4,
      height: 4,
      rotation: 0,
    });
    const built = await buildGroupedShapeFromSelection([tp, pin], 500_000);
    const group = built.group!;
    expect(group.importedMesh).toBeUndefined();

    // Unstretched control case (already worked before fix)
    const plainRes = await exportShapesToStep([group]);
    expect(plainRes.skipped).toEqual([]);
    const plainImp = await brepApi.importSTEP(plainRes.blob);
    expect(plainImp.ok).toBe(true);
    const plainStepVol = plainImp.ok ? brepApi.measureVolume(plainImp.value) : null;
    expect(plainStepVol?.ok).toBe(true);
    const plainDesignVol = designVolume(group);
    expect(Math.abs((plainStepVol?.ok ? plainStepVol.value : 0) - plainDesignVol) / plainDesignVol).toBeLessThan(0.01);

    // Unevenly stretched + rotated + mirrored group (failed by 30.6% before fix)
    const stretched = canonicalizeShape({
      ...group,
      width: group.width * 1.25,
      depth: group.depth * 0.85,
      height: group.height * 1.15,
      rotation: 25,
      mirrorX: true,
    });
    const stretchedRes = await exportShapesToStep([stretched]);
    expect(stretchedRes.skipped).toEqual([]);
    const imp = await brepApi.importSTEP(stretchedRes.blob);
    expect(imp.ok).toBe(true);
    const stepVol = imp.ok ? brepApi.measureVolume(imp.value) : null;
    expect(stepVol?.ok).toBe(true);
    const expectedVol = designVolume(stretched);
    const actualVol = stepVol?.ok ? stepVol.value : 0;
    expect(Math.abs(actualVol - expectedVol) / expectedVol).toBeLessThan(0.01);
  }, 60_000);

  it("cuts a plate with such a group as a hole as the editor does, whether its parts are solids or holes", async () => {
    const box = (id: string, fields: Partial<WorkplaneShape>) => canonicalizeShape({ id, name: id, kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, size: 4, width: 4, depth: 4, height: 4, rotation: 0, ...fields } as WorkplaneShape);
    for (const hole of [false, true]) {
      const group = (await buildGroupedShapeFromSelection([{ ...makeTextPathShape(), hole }, box("pin", { hole })], 500_000)).group!;
      const stretched = canonicalizeShape({ ...group, hole: true, elevation: 2, width: group.width * 1.4, depth: group.depth * 0.8, height: group.height * 1.2, rotation: 25, mirrorX: true });
      const plate = box("plate", { size: 120, width: 120, depth: 120, height: 30 });
      const cut = (await buildGroupedShapeFromSelection([plate, stretched], 500_000)).group!;
      const result = await exportShapesToStep([cut]);
      expect(result.skipped).toEqual([]);
      const back = await brepApi.importSTEP(result.blob);
      const volume = back.ok ? brepApi.measureVolume(back.value) : null;
      const removed = 120 * 120 * 30 - (volume?.ok ? volume.value : 0);
      const drawn = 120 * 120 * 30 - designVolume(cut);
      expect(drawn).toBeGreaterThan(500);
      expect(Math.abs(removed - drawn) / drawn, `parts as ${hole ? "holes" : "solids"}`).toBeLessThan(0.01);
    }
  }, 60_000);
});
