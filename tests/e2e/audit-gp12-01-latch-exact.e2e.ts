import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { meshForShape } from "@/lib/editorMeshCore";
import type { MeshData } from "@/lib/meshGeometry";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { enclosurePartSolid } from "@/lib/enclosureSolid";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { shellSolid } from "@/lib/cadShell";
import { outwardEdgeSolid } from "@/lib/cadOutwardEdge";
import { cadHasSolidBody } from "@/lib/cadSolidBody";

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

beforeAll(async () => {
  brep = await import("brepjs");
  ({ exportShapesToStep, stepSourceForShape } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = occtKernel()!;
});

function meshMetrics(mesh: MeshData) {
  let xmin = Infinity, ymin = Infinity, zmin = Infinity;
  let xmax = -Infinity, ymax = -Infinity, zmax = -Infinity;
  for (const [x, y, z] of mesh.vertices) {
    if (x < xmin) xmin = x;
    if (y < ymin) ymin = y;
    if (z < zmin) zmin = z;
    if (x > xmax) xmax = x;
    if (y > ymax) ymax = y;
    if (z > zmax) zmax = z;
  }
  let vol6 = 0;
  for (const [a, b, c] of mesh.faces) {
    const p0 = mesh.vertices[a], p1 = mesh.vertices[b], p2 = mesh.vertices[c];
    if (!p0 || !p1 || !p2) continue;
    vol6 += p0[0] * (p1[1] * p2[2] - p1[2] * p2[1])
      + p0[1] * (p1[2] * p2[0] - p1[0] * p2[2])
      + p0[2] * (p1[0] * p2[1] - p1[1] * p2[0]);
  }
  return { vol: Math.abs(vol6) / 6, xmin, ymin, zmin, xmax, ymax, zmax, dx: xmax - xmin, dy: ymax - ymin, dz: zmax - zmin };
}

function makeLatch(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((a) => a.kind === "latch")!;
  const base = makeShapeFromAsset(asset, undefined, {
    latchPart: overrides.latchPart,
    latchWidth: overrides.latchWidth,
    latchGrip: overrides.latchGrip,
    latchSpacing: overrides.latchSpacing,
  });
  return { ...base, hole: false, ...overrides };
}

describe("Audit gp12-01: latch exact CAD body", () => {
  it("exports default latch (both) to STEP with matching volume and bounding box", async () => {
    const latch = makeLatch();
    expect(stepSourceForShape(latch)).toBe("enclosure");
    expect(cadModifierEnclosureForShape(latch)).not.toBeNull();

    const disp = meshMetrics(meshForShape(latch));
    const res = await exportShapesToStep([latch]);
    expect(res.skipped).toEqual([]);
    expect(res.exportedCount).toBe(1);

    const back = await brep.importSTEP(res.blob);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    const v = brep.measureVolume(back.value);
    expect(v.ok).toBe(true);
    if (v.ok) {
      expect(Math.abs(v.value - disp.vol) / disp.vol).toBeLessThan(0.02);
    }
    const wid = (back.value as { wrapped?: { id?: number } }).wrapped?.id;
    expect(typeof wid).toBe("number");
    const box = cad.getBoundingBox(wid as ShapeHandle, { precise: true });
    expect(Math.abs((box.xmax - box.xmin) - disp.dx)).toBeLessThan(0.1);
    expect(Math.abs((box.ymax - box.ymin) - disp.dz)).toBeLessThan(0.1);
    expect(Math.abs((box.zmax - box.zmin) - disp.dy)).toBeLessThan(0.1);
  });

  it("cuts a host box when used as a STEP hole", async () => {
    const latch = makeLatch({ latchPart: "clip" });
    const disp = meshMetrics(meshForShape(latch));
    const pad = 4;
    const box = sceneShape({
      name: "HostBox",
      kind: "box",
      color: "#cccccc",
      x: (disp.xmin + disp.xmax) / 2,
      z: (disp.zmin + disp.zmax) / 2,
      elevation: disp.ymin - pad,
      width: disp.dx + pad * 2,
      depth: disp.dz + pad * 2,
      height: disp.dy + pad * 2,
    });
    const boxVol = (disp.dx + pad * 2) * (disp.dy + pad * 2) * (disp.dz + pad * 2);
    const res = await exportShapesToStep([box, { ...latch, hole: true }]);
    expect(res.skipped).toEqual([]);
    expect(res.exportedCount).toBe(1);
    const back = await brep.importSTEP(res.blob);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    const v = brep.measureVolume(back.value);
    expect(v.ok).toBe(true);
    if (v.ok) {
      const cutVol = boxVol - v.value;
      expect(Math.abs(cutVol - disp.vol) / disp.vol).toBeLessThan(0.02);
    }
  });

  it("builds valid exact solids for pins (fit-box & legacy), clip, and resized/rotated latch", async () => {
    const variants: Array<{ name: string; shape: WorkplaneShape; expectedSolids: number }> = [
      { name: "both", shape: makeLatch({ latchPart: "both" }), expectedSolids: 3 },
      { name: "pins-fit", shape: makeLatch({ latchPart: "pins", latchPinsFitBox: true }), expectedSolids: 2 },
      { name: "pins-legacy", shape: makeLatch({ latchPart: "pins", latchPinsFitBox: undefined }), expectedSolids: 2 },
      { name: "clip", shape: makeLatch({ latchPart: "clip" }), expectedSolids: 1 },
      { name: "resized-rotated", shape: makeLatch({ latchPart: "clip", width: 32, depth: 10, height: 14, rotation: 35, mirrorX: true }), expectedSolids: 1 },
    ];
    for (const { name, shape, expectedSolids } of variants) {
      const mark = cad.checkpoint();
      try {
        const part = cadModifierEnclosureForShape(shape);
        expect(part, name).not.toBeNull();
        const solid = applyCadTransform(cad, enclosurePartSolid(cad, part!), part!.transform);
        const solids = cad.isSolid(solid) ? [solid] : cad.getSubShapes(solid, "solid");
        expect(solids.length, name).toBe(expectedSolids);
        const disp = meshMetrics(meshForShape(shape));
        const vol = cad.getVolume(solid);
        expect(Math.abs(vol - disp.vol) / disp.vol, name).toBeLessThan(0.02);
        const box = cad.getBoundingBox(solid, { precise: true });
        expect(Math.abs((box.xmax - box.xmin) - disp.dx), `${name} dx`).toBeLessThan(0.1);
        expect(Math.abs((box.ymax - box.ymin) - disp.dy), `${name} dy`).toBeLessThan(0.1);
        expect(Math.abs((box.zmax - box.zmin) - disp.dz), `${name} dz`).toBeLessThan(0.1);
      } finally {
        cad.releaseSince(mark);
      }
    }
  });

  it("supports hollowing, fillet, chamfer, and outward edge treatment on latch clip", () => {
    const mark = cad.checkpoint();
    try {
      const clip = makeLatch({ latchPart: "clip" });
      const part = cadModifierEnclosureForShape(clip);
      expect(part).not.toBeNull();
      const solid = applyCadTransform(cad, enclosurePartSolid(cad, part!), part!.transform);
      const origVol = cad.getVolume(solid);

      const hollowed = shellSolid(cad, solid, 0.5, "top");
      expect(cadHasSolidBody(cad, hollowed)).toBe(true);
      expect(cad.getVolume(hollowed)).toBeLessThan(origVol);

      const edges = cad.getSubShapes(solid, "edge").filter((e) => cad.getLength(e) > 4);
      expect(edges.length).toBeGreaterThan(0);
      let filleted = false;
      let chamfered = false;
      let outwarded = false;
      for (const e of edges.slice(0, 6)) {
        if (!filleted) try { filleted = cadHasSolidBody(cad, cad.fillet(solid, [e], 0.25)); } catch { /* next */ }
        if (!chamfered) try { chamfered = cadHasSolidBody(cad, cad.chamfer(solid, [e], 0.25)); } catch { /* next */ }
        if (!outwarded) try { outwarded = cadHasSolidBody(cad, outwardEdgeSolid(cad, solid, [e], 0.25, false)); } catch { /* next */ }
      }
      expect(filleted).toBe(true);
      expect(chamfered).toBe(true);
      expect(outwarded).toBe(true);
    } finally {
      cad.releaseSince(mark);
    }
  });
});
