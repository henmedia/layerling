import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import manifoldModule from "manifold-3d";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { meshForShape } from "@/lib/editorMeshCore";
import { cadModifierEnclosureForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch } from "@/lib/cadProfileSolid";
import { enclosurePartSolid } from "@/lib/enclosureSolid";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { panelScaleResolvedLayout } from "@/lib/panelScaleText";
import type { PanelScaleFields } from "@/lib/panelScale";

/*
 * Exact CAD B-Rep tests for Panel scale (Discussion #2731) against the real OCCT kernel, Manifold and fonts:
 * planar tick faces, true cylindrical faces for connecting arcs (partial and 360 deg), curved font faces for
 * numbers, exact volume/bounds/placement/rotation/mirroring/stretching, edge fillet, and STEP export.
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

let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let stepSourceForShape: typeof import("@/lib/stepExport").stepSourceForShape;
let cad: OcctKernel;

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
  ({ exportShapesToStep, stepSourceForShape } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = occtKernel()!;
}, 60_000);

function scaleShape(fields: PanelScaleFields, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "panelScale")!;
  const base = { ...makeShapeFromAsset(asset), ...fields } as WorkplaneShape;
  const layout = panelScaleResolvedLayout(base, extra.height ?? base.height);
  return {
    ...base,
    width: layout.width,
    depth: layout.depth,
    height: layout.height,
    size: Math.max(layout.width, layout.depth),
    ...extra,
  };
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

function checkExact(shape: WorkplaneShape, inspect?: (placed: ShapeHandle, faces: Record<string, number>) => void) {
  expect(stepSourceForShape(shape)).toBe("enclosure");
  const mesh = meshForShape(shape)!;
  const expected = cadProfileExpectation(mesh.vertices, mesh.faces);
  const part = cadModifierEnclosureForShape(shape);
  expect(part).not.toBeNull();
  const built = enclosurePartSolid(cad, part!);
  const placed = applyCadTransform(cad, built, part!.transform);
  try {
    expect(cad.isValid(placed)).toBe(true);
    expect(cadProfileSolidMismatch(cad, placed, expected)).toBeNull();
    const ratio = Math.abs(cad.getVolume(placed)) / Math.abs(expected.volume);
    expect(ratio).toBeGreaterThan(0.985);
    expect(ratio).toBeLessThan(1.015);
    const faces = faceTypeCounts(placed);
    expect(Object.values(faces).reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
    inspect?.(placed, faces);
  } finally {
    if (placed !== built) cad.release(placed);
    cad.release(built);
  }
}

describe("panelScale exact OCCT B-Rep body (Discussion #2731)", () => {
  it("builds default 270 deg dial with planar ticks and curved font glyph faces", () => {
    checkExact(scaleShape({}), (_solid, faces) => {
      expect(faces.plane ?? 0).toBeGreaterThan(0);
      // Numbers 0..10 include curved glyphs (0, 2, 3, 6, 8, 9) producing exact curved side faces (bezier/bspline/extrusion).
      const curved = (faces.bezier ?? 0) + (faces.bspline ?? 0) + (faces.extrusion ?? 0);
      expect(curved).toBeGreaterThan(0);
    });
  }, 60_000);

  it("builds dial with connecting arc (270 deg) and full 360 deg ring with true cylindrical faces", () => {
    checkExact(scaleShape({ panelScaleArc: true, panelScaleSteps: 6, panelScaleMinor: 1 }), (_solid, faces) => {
      expect(faces.cylinder ?? 0).toBeGreaterThanOrEqual(2);
    });
    checkExact(scaleShape({ panelScaleAngle: 360, panelScaleArc: true, panelScaleSteps: 8, panelScaleMinor: 0 }), (_solid, faces) => {
      expect(faces.cylinder ?? 0).toBeGreaterThanOrEqual(2);
    });
  }, 60_000);

  it("builds linear scale with left, right, and no numbers, plus negative values (-20..3) and 0..11", () => {
    checkExact(scaleShape({ panelScaleType: "linear", panelScaleNumbers: "left", panelScaleFrom: -20, panelScaleTo: 3, panelScaleSteps: 5 }));
    checkExact(scaleShape({ panelScaleType: "linear", panelScaleNumbers: "right", panelScaleFrom: 0, panelScaleTo: 11, panelScaleSteps: 11, panelScaleMinor: 0 }));
    checkExact(scaleShape({ panelScaleType: "linear", panelScaleNumbers: "none", panelScaleSteps: 5 }), (_solid, faces) => {
      // Ticks only: strictly planar faces, 6 faces per tick.
      expect(Object.keys(faces)).toEqual(["plane"]);
    });
  }, 60_000);

  it("matches mesh position, volume and bounds when translated, rotated, tilted, mirrored, and stretched", () => {
    checkExact(scaleShape(
      { panelScaleType: "dial", panelScaleArc: true, panelScaleSteps: 5, panelScaleMinor: 0 },
      { x: 18, z: -12, elevation: 4, rotation: 40, rotationX: 15, mirrorX: true },
    ));
    checkExact(scaleShape(
      { panelScaleType: "linear", panelScaleNumbers: "left", panelScaleSteps: 4, panelScaleMinor: 0 },
      { width: 22, depth: 75, height: 1.2, rotation: 90, x: -5, z: 7 },
    ));
  }, 60_000);

  it("builds words and a turned arc as exact bodies (drucktipps3d forum 51257)", () => {
    checkExact(scaleShape({ panelScaleLabels: "AUX, CD, Radio, WWW", panelScaleRotation: 45, panelScaleArc: true, panelScaleMinor: 0 }));
    checkExact(scaleShape({ panelScaleLabels: "AVATAR, Größe, ff", panelScaleType: "linear", panelScaleMinor: 0 }));
    checkExact(scaleShape({ panelScaleLabels: "AUX, CD, Radio", panelScaleAngle: 360, panelScaleRotation: -90, panelScaleArc: true, panelScaleMinor: 0 }));
  }, 60_000);

  it("exports cleanly to STEP and supports edge filleting", async () => {
    const dial = scaleShape({ panelScaleType: "dial", panelScaleArc: true, panelScaleSteps: 4, panelScaleMinor: 0, panelScaleNumbers: "none", height: 1.2 });
    const exported = await exportShapesToStep([dial]);
    expect(exported.skipped).toEqual([]);
    expect(exported.exportedCount).toBe(1);
    expect(exported.blob.size).toBeGreaterThan(1000);

    const part = cadModifierEnclosureForShape(dial)!;
    const built = enclosurePartSolid(cad, part);
    try {
      const edges = cad.getSubShapes(built, "edge");
      const topEdge = edges.find((edge) => {
        const b = cad.getBoundingBox(edge);
        return Math.abs(b.ymin - 1.2) < 1e-2 && Math.abs(b.ymax - 1.2) < 1e-2 && Math.hypot(b.xmax - b.xmin, b.zmax - b.zmin) > 1;
      });
      expect(topEdge).toBeDefined();
      const filleted = cad.fillet(built, [topEdge!], 0.15);
      expect(cad.isValid(filleted)).toBe(true);
      expect(cad.getVolume(filleted)).toBeLessThan(cad.getVolume(built));
      cad.release(filleted);
      edges.forEach((e) => cad.release(e));
    } finally {
      cad.release(built);
    }
  }, 60_000);
});
