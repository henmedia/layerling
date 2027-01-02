import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { appendFileSync } from "node:fs";
import manifoldModule from "manifold-3d";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { ShapeKind, WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { meshForShape } from "@/lib/editorMeshCore";
import type { MeshData } from "@/lib/meshGeometry";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { enclosurePartSolid } from "@/lib/enclosureSolid";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { pulleyShellPlanOf, shellSolid } from "@/lib/cadShell";
import { cadHasSolidBody } from "@/lib/cadSolidBody";
import { entryStairsNaturalSize } from "@/lib/entryStairs";
import { gratingPlatformNaturalSize } from "@/lib/gratingPlatform";

/*
 * The grating platform, the entry stairs and the caged ladder are exact bodies (whole-project check, twelfth pass):
 * before, they were left out of STEP files, as parts and as holes, and the edge tools had to rebuild them from their
 * triangles. Each body has the volume and the size of the mesh the editor draws, goes into a STEP file and cuts as a
 * hole, and takes the edge tools.
 */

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
let stepSourceForShape: typeof import("@/lib/stepExport").stepSourceForShape;
let cad: OcctKernel;
const note = (line: string) => { if (process.env.MP_LOG) appendFileSync(process.env.MP_LOG, line + "\n"); };

beforeAll(async () => {
  // The meshes join their pieces with Manifold once it has loaded; without it they would be loose, overlapping pieces.
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  brep = await import("brepjs");
  ({ exportShapesToStep, stepSourceForShape } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = occtKernel()!;
}, 60_000);

function meshMetrics(mesh: MeshData) {
  let xmin = Infinity, ymin = Infinity, zmin = Infinity;
  let xmax = -Infinity, ymax = -Infinity, zmax = -Infinity;
  for (const [x, y, z] of mesh.vertices) {
    xmin = Math.min(xmin, x); ymin = Math.min(ymin, y); zmin = Math.min(zmin, z);
    xmax = Math.max(xmax, x); ymax = Math.max(ymax, y); zmax = Math.max(zmax, z);
  }
  let vol6 = 0;
  for (const [a, b, c] of mesh.faces) {
    const p0 = mesh.vertices[a], p1 = mesh.vertices[b], p2 = mesh.vertices[c];
    vol6 += p0[0] * (p1[1] * p2[2] - p1[2] * p2[1]) + p0[1] * (p1[2] * p2[0] - p1[0] * p2[2]) + p0[2] * (p1[0] * p2[1] - p1[1] * p2[0]);
  }
  return { vol: Math.abs(vol6) / 6, xmin, ymin, zmin, xmax, ymax, zmax, dx: xmax - xmin, dy: ymax - ymin, dz: zmax - zmin };
}

function makeShape(kind: ShapeKind, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  return { ...makeShapeFromAsset(asset), hole: false, ...overrides };
}

const VARIANTS: Array<{ name: string; shape: () => WorkplaneShape; budgetMs?: number }> = [
  { name: "grating platform", shape: () => makeShape("gratingPlatform") },
  { name: "grating platform, open, bars along the width, no railing", shape: () => makeShape("gratingPlatform", { platformGrating: "open", platformBarsAlong: "width", platformRailFront: false, platformRailBack: false, platformRailLeft: false, platformRailRight: false } as Partial<WorkplaneShape>) },
  { name: "grating platform, stretched and turned", shape: () => { const base = makeShape("gratingPlatform"); return { ...base, width: base.width * 1.5, depth: base.depth * 0.8, height: base.height * 1.2, rotation: 30 }; } },
  { name: "entry stairs", shape: () => makeShape("entryStairs") },
  { name: "entry stairs, wood, railings both sides", shape: () => makeShape("entryStairs", { stairsStyle: "wood", stairsRailing: "both" } as Partial<WorkplaneShape>) },
  { name: "entry stairs, concrete, railing left, stretched", shape: () => { const base = makeShape("entryStairs", { stairsStyle: "concrete", stairsRailing: "left" } as Partial<WorkplaneShape>); return { ...base, width: base.width * 1.3, depth: base.depth * 0.9, height: base.height * 1.1 }; } },
  // Many pieces: the kernel took minutes when it joined or cut them one by one (Antigravity's review). Alone 1.6 and 3.6 s,
  // beside a full parallel test run up to 14 s.
  { name: "entry stairs, concrete, 60 steps", shape: () => { const base = makeShape("entryStairs", { stairsStyle: "concrete", stairsRailing: "both", stairsRisers: 60 } as Partial<WorkplaneShape>); return { ...base, ...entryStairsNaturalSize(base) }; }, budgetMs: 25000 },
  { name: "grating platform, 50 by 50 with dense bars", shape: () => { const base = makeShape("gratingPlatform", { platformLength: 50, platformWidth: 50, platformBar: 0.5, platformGap: 1.5, platformCrossSpacing: 2.5 } as Partial<WorkplaneShape>); return { ...base, ...gratingPlatformNaturalSize(base), size: undefined }; }, budgetMs: 25000 },
  { name: "caged ladder", shape: () => makeShape("cagedLadder") },
  { name: "caged ladder without cage", shape: () => makeShape("cagedLadder", { ladderCage: false } as Partial<WorkplaneShape>) },
  { name: "caged ladder, stretched and turned", shape: () => { const base = makeShape("cagedLadder"); return { ...base, width: base.width * 1.4, depth: base.depth * 0.7, rotation: 45 }; } },
];

describe("exact bodies of the grating platform, the entry stairs and the caged ladder", () => {
  it.each(VARIANTS)("builds $name as the mesh the editor draws: same volume and size", ({ name, shape: make, budgetMs }) => {
    const shape = make();
    const mark = cad.checkpoint();
    try {
      expect(stepSourceForShape(shape), name).toBe("enclosure");
      const part = cadModifierEnclosureForShape(shape);
      expect(part, name).not.toBeNull();
      const t0 = performance.now();
      const solid = applyCadTransform(cad, enclosurePartSolid(cad, part!), part!.transform);
      const ms = Math.round(performance.now() - t0);
      const solids = cad.isSolid(solid) ? [solid] : cad.getSubShapes(solid, "solid");
      const disp = meshMetrics(meshForShape(shape));
      const vol = cad.getVolume(solid);
      const box = cad.getBoundingBox(solid, { precise: true });
      note(`${name}: ${solids.length} solid(s), ${cad.getSubShapes(solid, "face").length} faces, ${ms} ms, volume ${vol.toFixed(2)} vs mesh ${disp.vol.toFixed(2)}`);
      expect(solids.length, name).toBe(1);
      if (budgetMs) expect(ms, `${name} time`).toBeLessThan(budgetMs);
      expect(Math.abs(vol - disp.vol) / disp.vol, name).toBeLessThan(0.01);
      expect(Math.abs((box.xmax - box.xmin) - disp.dx), `${name} dx`).toBeLessThan(0.05);
      expect(Math.abs((box.ymax - box.ymin) - disp.dy), `${name} dy`).toBeLessThan(0.05);
      expect(Math.abs((box.zmax - box.zmin) - disp.dz), `${name} dz`).toBeLessThan(0.05);
      expect(Math.abs(box.xmin - disp.xmin), `${name} x`).toBeLessThan(0.05);
      expect(Math.abs(box.zmin - disp.zmin), `${name} z`).toBeLessThan(0.05);
    } finally {
      cad.releaseSince(mark);
    }
  }, 60_000);

  it("leaves a very dense grating to its mesh, whose exact body would take the kernel minutes", () => {
    const base = makeShape("gratingPlatform", { platformLength: 100, platformWidth: 100, platformBar: 0.3, platformGap: 0.5, platformCrossSpacing: 0.8 } as Partial<WorkplaneShape>);
    const dense = { ...base, ...gratingPlatformNaturalSize(base), size: undefined } as WorkplaneShape;
    expect(cadModifierEnclosureForShape(dense)).toBeNull();
    expect(cadModifierEnclosureForShape(makeShape("gratingPlatform"))).not.toBeNull();
    const ladder = makeShape("cagedLadder");
    const tall = { ...ladder, height: 600, ladderCageEnd: 590, ladderHoopSpacing: 5 } as WorkplaneShape;
    expect(cadModifierEnclosureForShape(tall)).toBeNull();
    expect(cadModifierEnclosureForShape(ladder)).not.toBeNull();
  });

  it("gives the hoops of the cage true half ellipses", () => {
    const mark = cad.checkpoint();
    try {
      const part = cadModifierEnclosureForShape(makeShape("cagedLadder"))!;
      const solid = enclosurePartSolid(cad, part);
      const kinds = cad.getSubShapes(solid, "face").map((face) => cad.surfaceType(face));
      expect(kinds.some((kind) => kind !== "plane")).toBe(true);
    } finally {
      cad.releaseSince(mark);
    }
  });

  const MODEL_KINDS: ShapeKind[] = ["gratingPlatform", "entryStairs", "cagedLadder"];

  it.each(MODEL_KINDS)("goes into a STEP file, as a part and as a hole (%s)", async (kind) => {
    const shape = makeShape(kind);
    const disp = meshMetrics(meshForShape(shape));
    const res = await exportShapesToStep([shape]);
    expect(res.skipped, kind).toEqual([]);
    expect(res.exportedCount, kind).toBe(1);
    const back = await brep.importSTEP(res.blob);
    expect(back.ok, kind).toBe(true);
    if (!back.ok) return;
    const volume = brep.measureVolume(back.value);
    expect(volume.ok, kind).toBe(true);
    if (volume.ok) expect(Math.abs(volume.value - disp.vol) / disp.vol, kind).toBeLessThan(0.01);

    const pad = 3;
    const host = sceneShape({
      name: "Host", kind: "box", color: "#cccccc",
      x: (disp.xmin + disp.xmax) / 2, z: (disp.zmin + disp.zmax) / 2, elevation: disp.ymin - pad,
      width: disp.dx + pad * 2, depth: disp.dz + pad * 2, height: disp.dy + pad * 2,
    });
    const hostVolume = (disp.dx + pad * 2) * (disp.dy + pad * 2) * (disp.dz + pad * 2);
    const cut = await exportShapesToStep([host, { ...shape, hole: true }]);
    expect(cut.skipped, `${kind} as hole`).toEqual([]);
    const cutBack = await brep.importSTEP(cut.blob);
    expect(cutBack.ok, `${kind} as hole`).toBe(true);
    if (!cutBack.ok) return;
    const left = brep.measureVolume(cutBack.value);
    expect(left.ok, `${kind} as hole`).toBe(true);
    if (left.ok) expect(Math.abs(hostVolume - left.value - disp.vol) / disp.vol, `${kind} as hole`).toBeLessThan(0.01);
  }, 60_000);

  it.each(MODEL_KINDS)("takes a fillet and a chamfer, and hollowing does not keep the editor waiting (%s)", (kind) => {
    const mark = cad.checkpoint();
    try {
      const part = cadModifierEnclosureForShape(makeShape(kind))!;
      const solid = applyCadTransform(cad, enclosurePartSolid(cad, part), part.transform);
      const edges = cad.getSubShapes(solid, "edge").sort((a, b) => cad.getLength(b) - cad.getLength(a));
      let filleted = false;
      let chamfered = false;
      for (const edge of edges.slice(0, 40)) {
        if (!filleted) try { filleted = cadHasSolidBody(cad, cad.fillet(solid, [edge], 0.1)); } catch { /* the next edge */ }
        if (!chamfered) try { chamfered = cadHasSolidBody(cad, cad.chamfer(solid, [edge], 0.1)); } catch { /* the next edge */ }
      }
      expect(filleted, kind).toBe(true);
      expect(chamfered, kind).toBe(true);
      if (kind !== "entryStairs") {
        // Nothing to hollow in bars and hoops: the editor says so at once.
        expect(pulleyShellPlanOf([{ enclosure: part }]), kind).toEqual({ kind: "refuse" });
        return;
      }
      // Measure CPU time against a fixed OCCT kernel reference in the same run so parallel worker load
      // and slower CI runners do not cause false failures, while a stall in shellSolid still fails.
      const cpuMsOf = (fn: () => void) => {
        const before = process.cpuUsage();
        fn();
        const used = process.cpuUsage(before);
        return (used.user + used.system) / 1000;
      };
      const refCpuMs = cpuMsOf(() => {
        const refMark = cad.checkpoint();
        try {
          for (let i = 0; i < 40; i += 1) {
            const block = cad.makeBox(20, 20, 20);
            const bore = cad.translate(cad.makeCylinder(4, 24), 10, -2, 10);
            cad.cut(block, bore);
          }
        } finally {
          cad.releaseSince(refMark);
        }
      });
      const t0 = performance.now();
      let hollow = "refused";
      const hollowCpuMs = cpuMsOf(() => {
        try {
          hollow = cadHasSolidBody(cad, shellSolid(cad, solid, 0.2, "top")) ? "hollowed" : "no body";
        } catch (error) {
          hollow = `refused: ${error instanceof Error ? error.message : String(error)}`;
        }
      });
      const ms = Math.round(performance.now() - t0);
      const ratio = hollowCpuMs / Math.max(refCpuMs, 1);
      note(`${kind} hollow: ${hollow} (${ms} ms wall, ${Math.round(hollowCpuMs)} ms cpu, ref ${Math.round(refCpuMs)} ms cpu, ratio ${ratio.toFixed(2)})`);
      expect(ratio, `${kind} hollow cpu ratio (${Math.round(hollowCpuMs)} ms / ${Math.round(refCpuMs)} ms)`).toBeLessThan(20);
    } finally {
      cad.releaseSince(mark);
    }
  }, 60_000);
});
