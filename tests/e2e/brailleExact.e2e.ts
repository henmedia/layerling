import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import manifoldModule from "manifold-3d";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { meshForShape } from "@/lib/editorMeshCore";
import type { MeshData } from "@/lib/meshGeometry";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { enclosurePartSolid } from "@/lib/enclosureSolid";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { cadHasSolidBody } from "@/lib/cadSolidBody";
import { brailleDomeVolume, brailleLayout, brailleNaturalSize, type BrailleFields } from "@/lib/braille";

/*
 * Exact CAD body tests for Braille (Discussion #2908) against the real OCCT kernel and Manifold:
 * real spherical ("sphere") faces for the domes and planar ("plane") faces for the plate,
 * exact analytical volumes, positions, rotations, dots-only mode, STEP round-trip and edge filleting.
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

beforeAll(async () => {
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

function braille(fields: BrailleFields, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "braille")!;
  const base = { ...makeShapeFromAsset(asset), ...fields } as WorkplaneShape;
  const size = brailleNaturalSize(base);
  return { ...base, width: size.width, depth: size.depth, height: size.height, size: Math.max(size.width, size.depth), ...extra };
}

function faceTypeCounts(solid: ShapeHandle): Record<string, number> {
  const counts: Record<string, number> = {};
  const faces = cad.getSubShapes(solid, "face");
  for (const face of faces) {
    const kind = cad.surfaceType(face);
    counts[kind] = (counts[kind] ?? 0) + 1;
    cad.release(face);
  }
  return counts;
}

describe("exact OCCT bodies of Braille", () => {
  it("builds a plate with real planar faces and one spherical face per dome, matching analytical volume and mesh", () => {
    const shape = braille({ brailleText: "Hi 1\nGo!", x: 10, z: -5, elevation: 3 } as BrailleFields, { x: 10, z: -5, elevation: 3 });
    const layout = brailleLayout(shape);
    expect(stepSourceForShape(shape)).toBe("enclosure");

    const mark = cad.checkpoint();
    try {
      const part = cadModifierEnclosureForShape(shape);
      expect(part).not.toBeNull();
      const solid = applyCadTransform(cad, enclosurePartSolid(cad, part!), part!.transform);
      expect(cad.isSolid(solid)).toBe(true);
      expect(cad.isValid(solid)).toBe(true);

      const types = faceTypeCounts(solid);
      expect(types).toEqual({
        plane: 6,
        sphere: layout.dots.length,
      });

      const exactVol =
        layout.width * layout.depth * layout.settings.braillePlateThickness +
        layout.dots.length * brailleDomeVolume(layout.dotBaseRadius, layout.settings.brailleDotHeight);
      expect(cad.getVolume(solid)).toBeCloseTo(exactVol, 2);

      const box = cad.getBoundingBox(solid, { precise: true });
      expect(box.xmin).toBeCloseTo(10 - layout.width / 2, 3);
      expect(box.xmax).toBeCloseTo(10 + layout.width / 2, 3);
      expect(box.ymin).toBeCloseTo(3, 3);
      expect(box.ymax).toBeCloseTo(3 + layout.height, 3);
      expect(box.zmin).toBeCloseTo(-5 - layout.depth / 2, 3);
      expect(box.zmax).toBeCloseTo(-5 + layout.depth / 2, 3);

      const disp = meshMetrics(meshForShape(shape));
      expect(Math.abs(cad.getVolume(solid) - disp.vol) / disp.vol).toBeLessThan(0.01);
      expect(Math.abs(box.xmax - box.xmin - disp.dx)).toBeLessThan(0.05);
      expect(Math.abs(box.ymax - box.ymin - disp.dy)).toBeLessThan(0.05);
      expect(Math.abs(box.zmax - box.zmin - disp.dz)).toBeLessThan(0.05);
    } finally {
      cad.releaseSince(mark);
    }
  });

  it("follows arbitrary position and rotation identically to the display mesh", () => {
    const shape = braille({ brailleText: "Ab" }, { x: -6, z: 9, elevation: 2, rotation: 35, rotationX: 15 });
    const mark = cad.checkpoint();
    try {
      const part = cadModifierEnclosureForShape(shape)!;
      const solid = applyCadTransform(cad, enclosurePartSolid(cad, part), part.transform);
      expect(cad.isValid(solid)).toBe(true);
      const box = cad.getBoundingBox(solid, { precise: true });
      const disp = meshMetrics(meshForShape(shape));
      expect(Math.abs(box.xmin - disp.xmin)).toBeLessThan(0.1);
      expect(Math.abs(box.xmax - disp.xmax)).toBeLessThan(0.1);
      expect(Math.abs(box.ymin - disp.ymin)).toBeLessThan(0.1);
      expect(Math.abs(box.ymax - disp.ymax)).toBeLessThan(0.1);
      expect(Math.abs(box.zmin - disp.zmin)).toBeLessThan(0.1);
      expect(Math.abs(box.zmax - disp.zmax)).toBeLessThan(0.1);
    } finally {
      cad.releaseSince(mark);
    }
  });

  it("builds dots-only mode standing on y = 0 with one spherical face and one planar base per dot", () => {
    const shape = braille({ brailleText: "ab", braillePlate: false });
    const layout = brailleLayout(shape);
    expect(layout.dots.length).toBe(3); // a = [1], b = [1, 2]
    expect(stepSourceForShape(shape)).toBe("enclosure");

    const mark = cad.checkpoint();
    try {
      const part = cadModifierEnclosureForShape(shape)!;
      const solid = applyCadTransform(cad, enclosurePartSolid(cad, part), part.transform);
      expect(cad.isValid(solid)).toBe(true);
      expect(faceTypeCounts(solid)).toEqual({
        plane: layout.dots.length,
        sphere: layout.dots.length,
      });

      const exactVol = layout.dots.length * brailleDomeVolume(layout.dotBaseRadius, layout.settings.brailleDotHeight);
      expect(cad.getVolume(solid)).toBeCloseTo(exactVol, 3);

      const box = cad.getBoundingBox(solid, { precise: true });
      expect(box.ymin).toBeCloseTo(0, 4);
      expect(box.ymax).toBeCloseTo(layout.settings.brailleDotHeight, 4);
      expect(box.xmax - box.xmin).toBeCloseTo(layout.width, 3);
      expect(box.zmax - box.zmin).toBeCloseTo(layout.depth, 3);
    } finally {
      cad.releaseSince(mark);
    }
  });

  it("exports to STEP cleanly (with plate and dots-only united onto a host) and takes a plate edge fillet", async () => {
    const plateShape = braille({ brailleText: "Hi" });
    const layout = brailleLayout(plateShape);
    const exactVol =
      layout.width * layout.depth * layout.settings.braillePlateThickness +
      layout.dots.length * brailleDomeVolume(layout.dotBaseRadius, layout.settings.brailleDotHeight);

    const res = await exportShapesToStep([plateShape]);
    expect(res.skipped).toEqual([]);
    expect(res.exportedCount).toBe(1);
    const back = await brep.importSTEP(res.blob);
    expect(back.ok).toBe(true);
    if (back.ok) {
      const vol = brep.measureVolume(back.value);
      expect(vol.ok).toBe(true);
      if (vol.ok) expect(vol.value).toBeCloseTo(exactVol, 2);
    }

    // Dots-only sitting on top of a box exports cleanly too.
    const dots = braille({ brailleText: "a", braillePlate: false }, { elevation: 4 });
    const host = sceneShape({ name: "Host", kind: "box", color: "#cccccc", x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 4 });
    const dotsStep = await exportShapesToStep([host, dots]);
    expect(dotsStep.skipped).toEqual([]);
    expect(dotsStep.exportedCount).toBe(2);

    // Plate bottom edges take a chamfer/fillet.
    const mark = cad.checkpoint();
    try {
      const part = cadModifierEnclosureForShape(plateShape)!;
      const solid = applyCadTransform(cad, enclosurePartSolid(cad, part), part.transform);
      const bottomEdge = cad.getSubShapes(solid, "edge").find((edge) => {
        const bb = cad.getBoundingBox(edge);
        return Math.abs(bb.ymin) < 1e-5 && Math.abs(bb.ymax) < 1e-5 && Math.hypot(bb.xmax - bb.xmin, bb.zmax - bb.zmin) > 5;
      });
      expect(bottomEdge).toBeDefined();
      expect(cadHasSolidBody(cad, cad.fillet(solid, [bottomEdge!], 0.3))).toBe(true);
    } finally {
      cad.releaseSince(mark);
    }
  }, 60_000);

  it("widens only plate width as an exact solid with centred spherical domes and unchanged depth", () => {
    const shape = braille({ brailleText: "Grüße 1a", braillePlateWidth: 150 });
    const layout = brailleLayout(shape);
    expect(layout.width).toBeCloseTo(150, 3);
    expect(layout.depth).toBeCloseTo(12.5, 3);
    expect(layout.height).toBeCloseTo(2.5, 3);

    const mark = cad.checkpoint();
    try {
      const part = cadModifierEnclosureForShape(shape)!;
      const solid = applyCadTransform(cad, enclosurePartSolid(cad, part), part.transform);
      expect(cad.isSolid(solid)).toBe(true);
      expect(cad.isValid(solid)).toBe(true);
      expect(faceTypeCounts(solid)).toEqual({
        plane: 6,
        sphere: layout.dots.length,
      });

      const exactVol =
        150 * 12.5 * layout.settings.braillePlateThickness +
        layout.dots.length * brailleDomeVolume(layout.dotBaseRadius, layout.settings.brailleDotHeight);
      expect(cad.getVolume(solid)).toBeCloseTo(exactVol, 2);

      const box = cad.getBoundingBox(solid, { precise: true });
      expect(box.xmax - box.xmin).toBeCloseTo(150, 3);
      expect(box.zmax - box.zmin).toBeCloseTo(12.5, 3);
      expect(box.ymax - box.ymin).toBeCloseTo(2.5, 3);

      const disp = meshMetrics(meshForShape(shape));
      expect(Math.abs(box.xmax - box.xmin - disp.dx)).toBeLessThan(0.05);
      expect(Math.abs(box.zmax - box.zmin - disp.dz)).toBeLessThan(0.05);
    } finally {
      cad.releaseSince(mark);
    }
  });
});
