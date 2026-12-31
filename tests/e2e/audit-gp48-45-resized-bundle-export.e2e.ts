import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { strFromU8, unzipSync } from "fflate";
import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import type { OcctKernel } from "occt-wasm";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import {
  closedMeshSolid,
  exportSolidVolume,
  groupedShape,
  visibleExportShapes,
} from "@/lib/editorBooleans";
import { meshForShape, type MeshData } from "@/lib/editorMeshCore";
import { meshExportFile } from "@/lib/meshExportFile";
import { normalizePaintStroke } from "@/lib/paint";
import { clearPaintedMeshCache } from "@/lib/paintMesh";
import { checkPrint } from "@/lib/printCheck";
import { checkLayers } from "@/lib/layerCheck";
import { importedShapeFromStl } from "@/lib/stlImport";
import { importedShapesFromObj } from "@/lib/objImport";
import { pipeFittingResolvedPatch } from "@/lib/pipeFittingPlan";
import { pipeTestRingsShape } from "@/lib/pipeTestRings";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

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
        const loaded = await OcctKernel.init({ wasm });
        raw = loaded;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(loaded));
        return brep;
      })()),
  };
});

let runtime: Awaited<ReturnType<typeof manifoldModule>>;
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let importedShapeFromStep: typeof import("@/lib/stepImport").importedShapeFromStep;
let cad: OcctKernel;

beforeAll(async () => {
  kernel.runtime = manifoldModule().then((loaded) => {
    loaded.setup();
    rememberManifoldRuntime(loaded);
    return loaded;
  });
  runtime = (await kernel.runtime) as Awaited<ReturnType<typeof manifoldModule>>;
  clearPaintedMeshCache();
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  ({ importedShapeFromStep } = await import("@/lib/stepImport"));
  const brepKernel = await import("@/lib/brepKernel");
  await brepKernel.loadBrepWithOcct();
  cad = brepKernel.occtKernel()!;
}, 60_000);

function solidVolume(mesh: MeshData): number {
  const s = closedMeshSolid(runtime, mesh);
  const v = s.volume();
  s.delete();
  return v;
}

function makeAsset(id: string, x = 0, z = 0, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((a) => a.id === id)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x, z, elevation: 0 }), ...extra });
}

function makeScaledTestRings() {
  const asset = libraryShapeAssets.find((entry) => entry.id === "pipeFitting")!;
  const base = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
  const fitting = canonicalizeShape({
    ...base,
    ...pipeFittingResolvedPatch(base, {
      pipeFittingType: "elbow",
      pipeFittingAngle: 135,
      pipeFittingEndADiameter: 25,
      pipeFittingEndBDiameter: 20,
      pipeFittingEndACentre: 35,
      pipeFittingEndBCentre: 30,
    }),
  });
  const rings = canonicalizeShape(pipeTestRingsShape(fitting));
  const scaled = scaleShapesByPercent([rings], 120, "each", () => 1000);
  if (!scaled.ok) throw new Error("scaleShapesByPercent failed");
  return canonicalizeShape({ ...rings, ...scaled.patches[0]!.patch });
}

describe("audit gp48-45: resized bundles across STL, 3MF, OBJ, STEP, printCheck, layerCheck, weightEstimate", () => {
  it("matches shown volume within 0.1% in STL, 3MF, OBJ, weightEstimate, printCheck and layerView", async () => {
    const scaled = makeScaledTestRings();
    const shownMesh = meshForShape(scaled);
    const shownVol = solidVolume(shownMesh);
    const { visible } = visibleExportShapes([scaled]);

    const stl = await meshExportFile(visible, "stl", "rings");
    const stlImp = importedShapeFromStl(
      "rings.stl",
      stl.bytes.buffer.slice(stl.bytes.byteOffset, stl.bytes.byteOffset + stl.bytes.byteLength),
      { keepPosition: true },
    );
    expect(Math.abs(solidVolume(meshForShape(stlImp)) - shownVol) / shownVol).toBeLessThan(0.001);

    const mf = await meshExportFile(visible, "3mf", "rings");
    expect(mf.bodies).toBe(2);
    const mfXml = Object.entries(unzipSync(mf.bytes))
      .filter(([k]) => k.endsWith(".model"))
      .map(([, v]) => strFromU8(v))
      .join("\n");
    let mfVol = 0;
    for (const m of mfXml.matchAll(/<mesh>([\s\S]*?)<\/mesh>/g)) {
      const verts: [number, number, number][] = [];
      for (const vm of m[1]!.matchAll(/<vertex\s+x="([^"]+)"\s+y="([^"]+)"\s+z="([^"]+)"/g)) {
        verts.push([Number(vm[1]), Number(vm[2]), Number(vm[3])]);
      }
      const faces: [number, number, number][] = [];
      for (const tm of m[1]!.matchAll(/<triangle\s+v1="(\d+)"\s+v2="(\d+)"\s+v3="(\d+)"/g)) {
        faces.push([Number(tm[1]), Number(tm[2]), Number(tm[3])]);
      }
      mfVol += solidVolume({ name: "3mf", vertices: verts, faces });
    }
    expect(Math.abs(mfVol - shownVol) / shownVol).toBeLessThan(0.001);

    const obj = await meshExportFile(visible, "obj", "rings");
    const objImp = importedShapesFromObj("rings.obj", new TextDecoder().decode(obj.bytes), [], { keepPosition: true });
    const objVol = objImp.shapes.reduce((s, sh) => s + solidVolume(meshForShape(sh)), 0);
    expect(Math.abs(objVol - shownVol) / shownVol).toBeLessThan(0.001);

    const est = await exportSolidVolume([scaled]);
    expect(Math.abs(est.volumeMm3 - shownVol) / shownVol).toBeLessThan(0.001);

    const pc = await checkPrint([scaled]);
    const footprint = pc.pieces.reduce((s, p) => s + (p.footprintMm2 ?? 0), 0);
    const expectedFootprint = shownVol / scaled.height;
    expect(Math.abs(footprint - expectedFootprint) / expectedFootprint).toBeLessThan(0.001);

    const lc = await checkLayers([scaled]);
    expect(lc.layers.length).toBeGreaterThan(0);
    expect(lc.unchecked).toEqual([]);
  });

  it("preserves child paint, names, order and colours in 3MF for a resized bundle", async () => {
    const t1 = makeAsset("tube", -20, 0, { name: "Left Tube", color: "#d41721" });
    const paintedT1 = canonicalizeShape({
      ...t1,
      paint: [
        normalizePaintStroke({
          mode: "fill",
          size: [shapeWidth(t1), t1.height, shapeDepth(t1)],
          color: "#0098c7",
          point: [shapeWidth(t1) * 0.45, t1.height, 0],
          normal: [0, 1, 0],
        })!,
      ],
    });
    const t2 = makeAsset("tube", 20, 0, { name: "Right Tube", color: "#2ecc71" });
    const b = canonicalizeShape({
      ...groupedShape([paintedT1, t2], { name: "Painted Bundle", groupOperation: "bundle" }),
      groupOperation: "bundle",
    });
    const stretched = canonicalizeShape({
      ...b,
      width: shapeWidth(b) * 1.25,
      height: b.height * 1.25,
      depth: shapeDepth(b) * 1.25,
      size: Math.max(shapeWidth(b) * 1.25, shapeDepth(b) * 1.25),
    });

    const { visible } = visibleExportShapes([stretched]);
    const mf = await meshExportFile(visible, "3mf", "Painted Bundle");
    expect(mf.bodies).toBe(2);
    const xml = Object.entries(unzipSync(mf.bytes))
      .filter(([k]) => k.endsWith(".model"))
      .map(([, v]) => strFromU8(v))
      .join("\n");
    const leftIdx = xml.indexOf('name="Left Tube"');
    const rightIdx = xml.indexOf('name="Right Tube"');
    expect(leftIdx).toBeGreaterThan(-1);
    expect(rightIdx).toBeGreaterThan(leftIdx);
    expect(mf.filamentColors?.some((c) => c?.toLowerCase() === "#0098c7")).toBe(true);
  });

  it("exports nested resized bundle accurately to STEP", async () => {
    const inner = canonicalizeShape({
      ...groupedShape([makeAsset("tube", -15, 0), makeAsset("box", 15, 0)], { name: "inner", groupOperation: "bundle" }),
      groupOperation: "bundle",
    });
    const outerBase = canonicalizeShape({
      ...groupedShape([inner, makeAsset("box", 55, 0)], { name: "outer", groupOperation: "bundle" }),
      groupOperation: "bundle",
    });
    const outer = canonicalizeShape({
      ...outerBase,
      width: shapeWidth(outerBase) * 1.3,
      height: outerBase.height * 1.3,
      depth: shapeDepth(outerBase) * 1.3,
      size: Math.max(shapeWidth(outerBase) * 1.3, shapeDepth(outerBase) * 1.3),
    });
    const shownVol = solidVolume(meshForShape(outer));
    const step = await exportShapesToStep(visibleExportShapes([outer], { keepExact: true }).visible);
    expect(step.exportedCount).toBe(3);
    expect(step.skipped).toEqual([]);
    const imported = await importedShapeFromStep("nested.step", await step.blob.arrayBuffer());
    const body = cad.importStep(imported.importedMesh!.brepStep!);
    try {
      const brepVol = cad.getVolume(body);
      expect(Math.abs(brepVol - shownVol) / shownVol).toBeLessThan(0.015);
    } finally {
      cad.release(body);
    }
  });
});
