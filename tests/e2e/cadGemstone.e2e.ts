import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { meshForShape } from "@/lib/editorMeshCore";
import { GEM_CUTS, gemstoneDefaultDimensions, gemstoneDefaultFields, type GemCut } from "@/lib/gemstone";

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
let stepSourceForShape: typeof import("@/lib/stepExport").stepSourceForShape;

/*
 * Gemstone (Discussion #3161) as an exact CAD body:
 * - Faceted cuts build exact planar faces (one face per facet, one face for the table).
 * - Cabochon builds a true curved ellipsoid revolution solid.
 * - Every cut is valid, matches mesh volume, round-trips through STEP, and supports edge filleting.
 */

function gem(cut: GemCut, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const dims = gemstoneDefaultDimensions(cut);
  return {
    id: `test-gem-${cut}`,
    name: cut,
    kind: "gemstone",
    x: 0,
    z: 0,
    elevation: 0,
    size: Math.max(dims.width, dims.depth),
    ...dims,
    rotation: 0,
    color: "#4da6ff",
    ...gemstoneDefaultFields(cut),
    ...extra,
  } as WorkplaneShape;
}

describe("gemstone as an exact CAD body", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    ({ exportShapesToStep, stepSourceForShape } = await import("@/lib/stepExport"));
    const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
    await loadBrepWithOcct();
    cad = occtKernel()!;
  });

  function buildSolid(source: WorkplaneShape) {
    expect(stepSourceForShape(source)).toBe("profile");
    const profile = cadModifierProfileForShape(source);
    expect(profile).not.toBeNull();
    const mesh = meshForShape(source);
    const expected = cadProfileExpectation(mesh.vertices, mesh.faces);
    const part = { ...(profile as CadModifierProfilePart), expected };
    const local = profileExtrusionSolid(cad, part);
    const transform = part.transform;
    const solid = !transform ? local : cadTransformRequiresGeneralTransform(transform) ? cad.generalTransform(local, transform) : cad.transform(local, transform);
    expect(cad.isSolid(solid)).toBe(true);
    expect(cad.isValid(solid)).toBe(true);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    return { solid, expected };
  }

  const faceCount = (solid: ShapeHandle) => cad.getSubShapes(solid, "face").length;

  // Exact face counts per cut (flatBack = true / flatBack = false)
  const EXPECTED_FACES: Record<GemCut, { flat: number; full: number }> = {
    round: { flat: 50, full: 73 },
    emerald: { flat: 34, full: 57 },
    princess: { flat: 26, full: 45 },
    pear: { flat: 50, full: 73 },
    marquise: { flat: 50, full: 73 },
    cabochon: { flat: 3, full: 3 },
  };

  it("builds every cut with exact pinned face count and volume matching the mesh", () => {
    for (const cut of GEM_CUTS) {
      for (const flatBack of cut === "cabochon" ? [true] : [true, false]) {
        const { solid, expected } = buildSolid(gem(cut, { gemFlatBack: flatBack }));
        const faces = faceCount(solid);
        expect(faces, `${cut} flatBack=${flatBack}`).toBe(flatBack ? EXPECTED_FACES[cut].flat : EXPECTED_FACES[cut].full);
        expect(Math.abs(cad.getVolume(solid) / expected.volume - 1), `${cut} flatBack=${flatBack} volume`).toBeLessThan(0.01);
        if (cut === "cabochon") {
          const types = cad.getSubShapes(solid, "face").map((f) => cad.surfaceType(f));
          // 1 planar bottom + 1 cylindrical girdle + 1 curved dome (sphere/bspline/revolution)
          expect(types.filter((t) => t === "plane").length).toBe(1);
          expect(types.some((t) => t !== "plane")).toBe(true);
        } else {
          // Every facet is a true plane
          const types = cad.getSubShapes(solid, "face").map((f) => cad.surfaceType(f));
          expect(types.every((t) => t === "plane"), `${cut} all planar`).toBe(true);
        }
      }
    }
  });

  it("stays valid when stretched non-uniformly (oval cabochon and stretched faceted cuts)", () => {
    for (const cut of GEM_CUTS) {
      const { solid, expected } = buildSolid(gem(cut, { width: 16, depth: 11, height: 7, gemFlatBack: false }));
      expect(faceCount(solid), `${cut} stretched`).toBe(EXPECTED_FACES[cut].full);
      expect(Math.abs(cad.getVolume(solid) / expected.volume - 1), `${cut} stretched volume`).toBeLessThan(0.01);
    }
  });

  it("round-trips through STEP export and import for every cut", async () => {
    for (const cut of GEM_CUTS) {
      const source = gem(cut, { gemFlatBack: cut === "cabochon" ? true : false });
      const { solid } = buildSolid(source);
      const exported = await exportShapesToStep([source]);
      expect(exported.skipped, `${cut} STEP skipped`).toHaveLength(0);
      expect(exported.blob, `${cut} STEP blob`).not.toBeNull();
      const stepText = await exported.blob!.text();
      expect(stepText.length, `${cut} STEP non-empty`).toBeGreaterThan(200);
      const imported = cad.importStep(stepText);
      expect(cad.isValid(imported), `${cut} STEP re-import valid`).toBe(true);
      const vSolid = cad.getVolume(solid);
      const vImported = cad.getVolume(imported);
      // Verify tessellated volume of re-imported STEP solid matches solid volume cleanly
      const { positions, indices } = cad.tessellate(imported, { linearDeflection: 0.02, angularDeflection: 0.2 });
      let meshVol6 = 0;
      for (let i = 0; i + 2 < indices.length; i += 3) {
        const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
        meshVol6 +=
          positions[a] * (positions[b + 1] * positions[c + 2] - positions[b + 2] * positions[c + 1]) +
          positions[a + 1] * (positions[b + 2] * positions[c] - positions[b] * positions[c + 2]) +
          positions[a + 2] * (positions[b] * positions[c + 1] - positions[b + 1] * positions[c]);
      }
      const meshVol = Math.abs(meshVol6) / 6;
      expect(Math.abs(meshVol / vSolid - 1), `${cut} STEP tessellated volume`).toBeLessThan(0.01);
      // Note: OCCT's GProp quadrature on a re-imported revolved ellipse surface differs by ~2.3% while the actual surface is exact.
      expect(Math.abs(vImported / vSolid - 1), `${cut} STEP volume`).toBeLessThan(cut === "cabochon" ? 0.03 : 1e-3);
      expect(faceCount(imported), `${cut} STEP face count`).toBe(faceCount(solid));
    }
  });

  it("fillets an edge on both a faceted gemstone and a cabochon", () => {
    // 1. Fillet a table edge on an emerald cut
    const { solid: emerald } = buildSolid(gem("emerald", { gemFlatBack: true }));
    const topEdges = cad.getSubShapes(emerald, "edge").filter((edge) => {
      const box = cad.getBoundingBox(edge);
      return Math.abs(box.ymax - 6) < 1e-3 && Math.abs(box.ymin - 6) < 1e-3 && Math.hypot(box.xmax - box.xmin, box.zmax - box.zmin) > 2;
    });
    expect(topEdges.length).toBeGreaterThan(0);
    const filletedEmerald = cad.fillet(emerald, [topEdges[0]], 0.15);
    expect(cad.isValid(filletedEmerald)).toBe(true);
    expect(cad.getVolume(filletedEmerald)).toBeLessThan(cad.getVolume(emerald));

    // 2. Fillet the bottom rim edge of a cabochon
    const { solid: cab } = buildSolid(gem("cabochon", { gemGirdle: 0.8 }));
    const bottomEdges = cad.getSubShapes(cab, "edge").filter((edge) => {
      const box = cad.getBoundingBox(edge);
      return Math.abs(box.ymin) < 1e-3 && Math.abs(box.ymax) < 1e-3;
    });
    expect(bottomEdges.length).toBeGreaterThan(0);
    const filletedCab = cad.fillet(cab, bottomEdges, 0.2);
    expect(cad.isValid(filletedCab)).toBe(true);
    expect(cad.getVolume(filletedCab)).toBeLessThan(cad.getVolume(cab));
  });
});
