import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import type { OcctKernel } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { meshForShape } from "@/lib/editorMeshCore";
import {
  DEFAULT_BEARING_BORE,
  DEFAULT_BEARING_CLEARANCE,
  DEFAULT_BEARING_OUTER_DIAMETER,
  DEFAULT_BEARING_RIDGE_DEPTH,
  DEFAULT_BEARING_WIDTH,
  bearingExactVolumes,
  bearingFootprint,
  bearingMeasures,
} from "@/lib/bearingGeometry";

/*
 * Print-in-place plain bearing (Discussion #2894) as an exact CAD body:
 * two separate revolved solids (inner ring + outer ring) in one compound, matching analytical volume
 * and bounding box, supporting edge fillets on each ring, and exporting as two separate solids in STEP.
 */

(globalThis as unknown as { window: unknown }).window = {
  location: { href: pathToFileURL(resolve("apps/web/public") + "/").href },
};

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel: Kernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof Kernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await Kernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let cad: OcctKernel;
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;

function bearing(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const footprint = bearingFootprint(extra);
  return {
    id: "test-bearing",
    name: "Bearing",
    kind: "bearing",
    x: 0,
    z: 0,
    elevation: 0,
    size: footprint.width,
    width: footprint.width,
    depth: footprint.depth,
    height: footprint.height,
    rotation: 0,
    color: "#7f8f9e",
    bearingBore: DEFAULT_BEARING_BORE,
    bearingOuterDiameter: DEFAULT_BEARING_OUTER_DIAMETER,
    bearingWidth: DEFAULT_BEARING_WIDTH,
    bearingClearance: DEFAULT_BEARING_CLEARANCE,
    bearingRidgeDepth: DEFAULT_BEARING_RIDGE_DEPTH,
    ...extra,
  } as WorkplaneShape;
}

describe("print-in-place bearing as an exact CAD body", () => {
  beforeAll(async () => {
    ({ exportShapesToStep } = await import("@/lib/stepExport"));
    const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
    await loadBrepWithOcct();
    cad = occtKernel()!;
  });

  function buildExact(source: WorkplaneShape) {
    const profile = cadModifierProfileForShape(source);
    expect(profile).not.toBeNull();
    expect(profile?.kind).toBe("revolution");
    expect(profile?.separateParts).toBe(true);
    const mesh = meshForShape(source);
    const expected = cadProfileExpectation(mesh.vertices, mesh.faces);
    const part = { ...(profile as CadModifierProfilePart), expected };
    const local = profileExtrusionSolid(cad, part);
    const transform = part.transform;
    const placed = !transform
      ? local
      : cadTransformRequiresGeneralTransform(transform)
        ? cad.generalTransform(local, transform)
        : cad.transform(local, transform);
    expect(cad.isValid(placed)).toBe(true);
    return { placed, expected };
  }

  it("builds two separate valid revolved solids matching analytical volume and bounding box", () => {
    const source = bearing();
    const measures = bearingMeasures(source);
    const analytical = bearingExactVolumes(measures);
    const { placed, expected } = buildExact(source);

    const solids = cad.getSubShapes(placed, "solid");
    expect(solids).toHaveLength(2);
    for (const s of solids) {
      expect(cad.isSolid(s)).toBe(true);
      expect(cad.isValid(s)).toBe(true);
    }

    const volumes = solids.map((s) => cad.getVolume(s)).sort((a, b) => a - b);
    const expectedVolumes = [analytical.innerVolume, analytical.outerVolume].sort((a, b) => a - b);
    expect(volumes[0]).toBeCloseTo(expectedVolumes[0], 1);
    expect(volumes[1]).toBeCloseTo(expectedVolumes[1], 1);
    expect(cadProfileSolidMismatch(cad, placed, expected)).toBeNull();

    const box = cad.getBoundingBox(placed);
    expect(box.xmin).toBeCloseTo(-11, 2);
    expect(box.xmax).toBeCloseTo(11, 2);
    expect(box.ymin).toBeCloseTo(0, 2);
    expect(box.ymax).toBeCloseTo(7, 2);
    expect(box.zmin).toBeCloseTo(-11, 2);
    expect(box.zmax).toBeCloseTo(11, 2);
  });

  it("supports custom sizes, placement, rotation, and edge fillets on the outer ring", () => {
    const placedShape = bearing({
      bearingBore: 10,
      bearingOuterDiameter: 28,
      bearingWidth: 9,
      bearingClearance: 0.35,
      bearingRidgeDepth: 1.5,
      x: 15,
      z: -8,
      elevation: 3,
      rotation: 42,
    });
    const { placed, expected } = buildExact(placedShape);
    expect(cad.getSubShapes(placed, "solid")).toHaveLength(2);
    expect(cadProfileSolidMismatch(cad, placed, expected)).toBeNull();

    // Fillet the outer top and bottom rim edges on the outer ring solid.
    const { placed: std } = buildExact(bearing());
    const solids = cad.getSubShapes(std, "solid");
    expect(solids).toHaveLength(2);
    const outerRing = solids.reduce((best, s) => (cad.getVolume(s) > cad.getVolume(best) ? s : best), solids[0]);
    const origOuterVol = cad.getVolume(outerRing);
    const edges = cad.getSubShapes(outerRing, "edge");
    const outerRimEdges = edges.filter((edge) => {
      const b = cad.getBoundingBox(edge, false);
      const radiusApprox = Math.max(Math.abs(b.xmin), Math.abs(b.xmax), Math.abs(b.zmin), Math.abs(b.zmax));
      return radiusApprox > 10.5 && (Math.abs(b.ymin) < 0.05 || Math.abs(b.ymax - 7) < 0.05);
    });
    expect(outerRimEdges.length).toBeGreaterThanOrEqual(2);
    const filleted = cad.fillet(outerRing, outerRimEdges, 0.5);
    expect(cad.isValid(filleted)).toBe(true);
    expect(cad.getVolume(filleted)).toBeGreaterThan(0);
    expect(cad.getVolume(filleted)).toBeLessThan(origOuterVol);
  });

  it("exports STEP with two separate closed solids", async () => {
    const source = bearing();
    const exported = await exportShapesToStep([source]);
    expect(exported.exportedCount).toBe(1);
    expect(exported.skipped).toHaveLength(0);
    const stepText = await exported.blob.text();
    const closedShells = stepText.match(/CLOSED_SHELL\s*\(/g) ?? [];
    expect(closedShells).toHaveLength(2);
    const manifoldSolids = stepText.match(/MANIFOLD_SOLID_BREP\s*\(/g) ?? [];
    expect(manifoldSolids).toHaveLength(2);
  });
});
