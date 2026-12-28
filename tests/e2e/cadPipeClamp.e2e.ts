import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import manifoldModule from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";
import { cadModifierEnclosureForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch } from "@/lib/cadProfileSolid";
import { enclosurePartSolid } from "@/lib/enclosureSolid";
import { meshForShape } from "@/lib/editorMeshCore";
import { pipeClampNaturalSize } from "@/lib/pipeClamp";

/*
 * Pipe clamp (Discussion #2523) as an exact OCCT solid: real cylinders for the pipe bore, outer ring and screw bores,
 * flat faces for the ears and hex nut pocket, matching the display mesh in bounds and volume, and accepting fillets.
 */

function clampShape(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const natural = pipeClampNaturalSize(extra);
  return {
    id: "test-pipeClamp",
    name: "Pipe clamp",
    kind: "pipeClamp",
    x: 0,
    z: 0,
    elevation: 0,
    size: Math.max(natural.width, natural.depth),
    width: natural.width,
    depth: natural.depth,
    height: natural.height,
    rotation: 0,
    color: "#5f8a96",
    ...extra,
  } as WorkplaneShape;
}

describe("exact OCCT bodies for pipeClamp", () => {
  let cad: OcctKernel;
  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
    // A clamp for two pipes is drawn by Manifold (Discussion #2613).
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  const surfaceTypes = (solid: ShapeHandle) => {
    const faces = cad.getSubShapes(solid, "face");
    const types = faces.map((face) => cad.surfaceType(face));
    faces.forEach((face) => cad.release(face));
    return types;
  };

  function buildExact(source: WorkplaneShape) {
    const part = cadModifierEnclosureForShape(source);
    expect(part).not.toBeNull();
    const mesh = meshForShape(source);
    const expected = cadProfileExpectation(mesh.vertices, mesh.faces);
    const local = enclosurePartSolid(cad, part!);
    const solid = part!.transform ? cad.transform(local, part!.transform) : local;
    expect(cad.isValid(solid)).toBe(true);
    expect(cad.getVolume(solid)).toBeGreaterThan(0);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    return { solid, expected };
  }

  it("default one-piece 25 mm M4 clamp: valid single solid, planes and cylinders only, matches mesh volume, takes a fillet", () => {
    const source = clampShape({ x: 4, z: -2, elevation: 1 });
    const { solid, expected } = buildExact(source);
    expect(cad.isSolid(solid)).toBe(true);
    const types = surfaceTypes(solid);
    expect(types.every((t) => t === "plane" || t === "cylinder")).toBe(true);
    expect(types.filter((t) => t === "cylinder").length).toBeGreaterThanOrEqual(4);
    expect(Math.abs(cad.getVolume(solid) - expected.volume) / expected.volume).toBeLessThan(0.015);

    // Top outer rim edge takes a 0.5 mm fillet.
    const topEdges = cad.getSubShapes(solid, "edge").filter((edge) => {
      const b = cad.getBoundingBox(edge);
      return Math.abs(b.ymin - 13) < 1e-4 && Math.abs(b.ymax - 13) < 1e-4 && b.xmax - b.xmin > 15;
    });
    expect(topEdges.length).toBeGreaterThan(0);
    const filleted = cad.fillet(solid, [topEdges[0]], 0.5);
    expect(cad.isValid(filleted)).toBe(true);
    expect(cad.getVolume(filleted)).toBeLessThan(cad.getVolume(solid));
  });

  it("flexible slots (Discussion #2725): valid single solid in every mode, planes and cylinders only, matches the mesh, less material than without", () => {
    for (const extra of [{}, { pipeClampParts: "strap" as const }, { pipeClampParts: "strap" as const, pipeClampSingleEar: true }]) {
      const fields = { pipeClampDiameter: 60, pipeClampWall: 5, ...extra };
      const plain = buildExact(clampShape(fields));
      const source = clampShape({ ...fields, pipeClampSlots: true });
      const { solid, expected } = buildExact(source);
      expect(cad.isSolid(solid)).toBe(true);
      expect(surfaceTypes(solid).every((t) => t === "plane" || t === "cylinder")).toBe(true);
      expect(Math.abs(cad.getVolume(solid) - expected.volume) / expected.volume).toBeLessThan(0.015);
      expect(cad.getVolume(solid)).toBeLessThan(cad.getVolume(plain.solid) - 100);
    }
  });

  it("flexible slots in the two halves: two valid solids that match the mesh", () => {
    const { solid, expected } = buildExact(clampShape({ pipeClampDiameter: 60, pipeClampWall: 5, pipeClampParts: "twoHalves", pipeClampSlots: true }));
    const solids = cad.getSubShapes(solid, "solid");
    expect(solids).toHaveLength(2);
    for (const half of solids) expect(cad.isValid(half)).toBe(true);
    expect(Math.abs(cad.getVolume(solid) - expected.volume) / expected.volume).toBeLessThan(0.015);
  });

  it("wall strap with a stand-off plate (Discussion #2730): strap and plate as two valid solids that match the mesh", () => {
    for (const extra of [
      {},
      { pipeClampSingleEar: true },
      { pipeClampScrewRows: 3, height: 60 },
      { pipeClampDiameter: 4, pipeClampPlay: 0, pipeClampWall: 1.2, pipeClampScrewSize: "M8" as const, height: 20 },
      { pipeClampDiameter: 60, pipeClampWall: 5, pipeClampSlots: true, pipeClampSpacerThickness: 10 },
    ]) {
      const { solid, expected } = buildExact(clampShape({ pipeClampParts: "strap", pipeClampSpacer: true, ...extra }));
      const solids = cad.getSubShapes(solid, "solid");
      expect(solids, JSON.stringify(extra)).toHaveLength(2);
      for (const part of solids) expect(cad.isValid(part)).toBe(true);
      expect(surfaceTypes(solid).every((t) => t === "plane" || t === "cylinder")).toBe(true);
      expect(Math.abs(cad.getVolume(solid) - expected.volume) / expected.volume).toBeLessThan(0.015);
    }
  });

  it("two-halves clamp: two valid solids in a compound, planes and cylinders only, matches mesh volume", () => {
    const source = clampShape({ pipeClampParts: "twoHalves" });
    const { solid, expected } = buildExact(source);
    const solids = cad.getSubShapes(solid, "solid");
    expect(solids).toHaveLength(2);
    for (const half of solids) {
      expect(cad.isValid(half)).toBe(true);
      expect(cad.getVolume(half)).toBeGreaterThan(0);
    }
    const types = surfaceTypes(solid);
    expect(types.every((t) => t === "plane" || t === "cylinder")).toBe(true);
    expect(Math.abs(cad.getVolume(solid) - expected.volume) / expected.volume).toBeLessThan(0.015);
  });

  it("small pipe (4 mm, wall 1.2) with large screw (M8): solid ears join the ring in both one-piece and two-halves modes", () => {
    for (const parts of ["onePiece", "twoHalves"] as const) {
      const source = clampShape({
        pipeClampDiameter: 4,
        pipeClampPlay: 0,
        pipeClampWall: 1.2,
        pipeClampGap: 2,
        pipeClampScrewSize: "M8",
        pipeClampParts: parts,
        height: 20,
      });
      const { solid, expected } = buildExact(source);
      const types = surfaceTypes(solid);
      expect(types.every((t) => t === "plane" || t === "cylinder")).toBe(true);
      expect(Math.abs(cad.getVolume(solid) - expected.volume) / expected.volume).toBeLessThan(0.015);
    }
  });

  it("plain clearance holes (both pockets off): valid solid with planes and cylinders only", () => {
    const source = clampShape({ pipeClampSinkHead: false, pipeClampNutPocket: false });
    const { solid } = buildExact(source);
    expect(cad.isSolid(solid)).toBe(true);
    const types = surfaceTypes(solid);
    expect(types.every((t) => t === "plane" || t === "cylinder")).toBe(true);
  });

  it("screws side by side (Discussion #2613): valid solid, planes and cylinders only, matches mesh volume", () => {
    for (const parts of ["onePiece", "twoHalves"] as const) {
      const { solid, expected } = buildExact(clampShape({ pipeClampParts: parts, pipeClampScrewRows: 3, height: 60 }));
      const types = surfaceTypes(solid);
      expect(types.every((t) => t === "plane" || t === "cylinder")).toBe(true);
      expect(Math.abs(cad.getVolume(solid) - expected.volume) / expected.volume).toBeLessThan(0.015);
    }
  });

  it("clamp for two pipes (Discussion #2613): valid, planes and cylinders only, matches the display body, one piece and two halves", () => {
    for (const parts of ["onePiece", "twoHalves"] as const) {
      for (const extra of [{ pipeClampDiameter: 4, pipeClampDiameter2: 4, pipeClampWall: 1.2, pipeClampScrewSize: "M8" as const }, { pipeClampDiameter2: 25, pipeClampGap: 16 }, { pipeClampDiameter2: 25 }, { pipeClampDiameter2: 12, pipeClampScrewRows: 2, height: 40 }, { pipeClampDiameter2: 40, pipeClampWall: 8, pipeClampScrewSize: "M6" as const }]) {
        const source = clampShape({ pipeClampParts: parts, ...extra });
        const { solid, expected } = buildExact(source);
        const solids = cad.getSubShapes(solid, "solid");
        expect(solids.length === 2 ? "two" : "one", `${parts} ${JSON.stringify(extra)}`).toBe(parts === "twoHalves" ? "two" : "one");
        const types = surfaceTypes(solid);
        expect(types.every((t) => t === "plane" || t === "cylinder")).toBe(true);
        expect(Math.abs(cad.getVolume(solid) - expected.volume) / expected.volume).toBeLessThan(0.015);
      }
    }
  });

  it("wall strap (Discussion #2648): single watertight solid, tangent wall plane at rIn, ignores gap/nut pocket, through holes and optional counterbore in both ears", () => {
    const withNutTrue = buildExact(clampShape({ pipeClampParts: "strap", pipeClampSinkHead: true, pipeClampNutPocket: true, pipeClampGap: 10 }));
    const withNutFalse = buildExact(clampShape({ pipeClampParts: "strap", pipeClampSinkHead: true, pipeClampNutPocket: false, pipeClampGap: 0.5 }));
    expect(cad.isSolid(withNutTrue.solid)).toBe(true);
    expect(cad.getSubShapes(withNutTrue.solid, "solid")).toHaveLength(1);
    const typesSunk = surfaceTypes(withNutTrue.solid);
    expect(typesSunk.every((t) => t === "plane" || t === "cylinder")).toBe(true);
    // Inner bore + outer arch + 2 ear shaft holes + 2 ear head counterbores = 6 cylindrical faces.
    expect(typesSunk.filter((t) => t === "cylinder").length).toBeGreaterThanOrEqual(6);
    // Pipe bore is not cut by the wall plane: X span is rOut + rIn = 16.7 + 12.7 = 29.4 mm.
    const strapBox = cad.getBoundingBox(withNutTrue.solid);
    expect(strapBox.xmax - strapBox.xmin).toBeCloseTo(29.4, 3);
    // Nut pocket and gap switches have no effect on the strap geometry.
    expect(cad.getVolume(withNutTrue.solid)).toBeCloseTo(cad.getVolume(withNutFalse.solid), 6);
    expect(typesSunk.length).toBe(surfaceTypes(withNutFalse.solid).length);
    expect(Math.abs(cad.getVolume(withNutTrue.solid) - withNutTrue.expected.volume) / withNutTrue.expected.volume).toBeLessThan(0.015);

    // Without counterbore: thinner ears and only the 2 through holes (no head counterbore cylinders).
    const plain = buildExact(clampShape({ pipeClampParts: "strap", pipeClampSinkHead: false }));
    expect(cad.isSolid(plain.solid)).toBe(true);
    const typesPlain = surfaceTypes(plain.solid);
    expect(typesPlain.every((t) => t === "plane" || t === "cylinder")).toBe(true);
    expect(typesPlain.filter((t) => t === "cylinder").length).toBeGreaterThanOrEqual(4);
    expect(typesPlain.filter((t) => t === "cylinder").length).toBeLessThan(typesSunk.filter((t) => t === "cylinder").length);
    expect(Math.abs(cad.getVolume(plain.solid) - plain.expected.volume) / plain.expected.volume).toBeLessThan(0.015);

    // Multi-row strap, ear-meets-arch transition, ear-at-x=0 transition, and small pipe + M8 strap all build valid single solids matching display mesh.
    for (const extra of [
      { pipeClampParts: "strap" as const, pipeClampScrewRows: 3, height: 60 },
      { pipeClampParts: "strap" as const, pipeClampDiameter: 12, pipeClampPlay: 0.4, pipeClampWall: 4, pipeClampScrewSize: "M8" as const, height: 20 },
      { pipeClampParts: "strap" as const, pipeClampDiameter: 12.4, pipeClampPlay: 0.4, pipeClampWall: 4, pipeClampScrewSize: "M4" as const, height: 12 },
      { pipeClampParts: "strap" as const, pipeClampDiameter: 4, pipeClampPlay: 0, pipeClampWall: 1.2, pipeClampGap: 2, pipeClampScrewSize: "M8" as const, height: 20 },
    ]) {
      const { solid, expected } = buildExact(clampShape(extra));
      expect(cad.isSolid(solid)).toBe(true);
      const types = surfaceTypes(solid);
      expect(types.every((t) => t === "plane" || t === "cylinder")).toBe(true);
      expect(Math.abs(cad.getVolume(solid) - expected.volume) / expected.volume).toBeLessThan(0.015);
    }
  });

  it("single-ear wall strap (Discussion #2648): single watertight solid with one ear, matches mesh volume across transitions", () => {
    const twoEar = buildExact(clampShape({ pipeClampParts: "strap", pipeClampSinkHead: true }));
    const oneEar = buildExact(clampShape({ pipeClampParts: "strap", pipeClampSingleEar: true, pipeClampSinkHead: true }));
    expect(cad.isSolid(oneEar.solid)).toBe(true);
    expect(cad.getSubShapes(oneEar.solid, "solid")).toHaveLength(1);
    const typesOne = surfaceTypes(oneEar.solid);
    expect(typesOne.every((t) => t === "plane" || t === "cylinder")).toBe(true);
    // Inner bore + outer arch + 1 ear shaft + 1 ear counterbore = 4 cylindrical faces (fewer than two-ear's 6).
    expect(typesOne.filter((t) => t === "cylinder").length).toBeGreaterThanOrEqual(4);
    expect(typesOne.filter((t) => t === "cylinder").length).toBeLessThan(surfaceTypes(twoEar.solid).filter((t) => t === "cylinder").length);
    expect(cad.getVolume(oneEar.solid)).toBeLessThan(cad.getVolume(twoEar.solid));
    expect(Math.abs(cad.getVolume(oneEar.solid) - oneEar.expected.volume) / oneEar.expected.volume).toBeLessThan(0.015);

    for (const extra of [
      { pipeClampParts: "strap" as const, pipeClampSingleEar: true, pipeClampSinkHead: false },
      { pipeClampParts: "strap" as const, pipeClampSingleEar: true, pipeClampScrewRows: 2, height: 40 },
      { pipeClampParts: "strap" as const, pipeClampSingleEar: true, pipeClampDiameter: 12, pipeClampPlay: 0.4, pipeClampWall: 4, pipeClampScrewSize: "M8" as const, height: 20 },
      { pipeClampParts: "strap" as const, pipeClampSingleEar: true, pipeClampDiameter: 12.4, pipeClampPlay: 0.4, pipeClampWall: 4, pipeClampScrewSize: "M4" as const, height: 12 },
      { pipeClampParts: "strap" as const, pipeClampSingleEar: true, pipeClampDiameter: 4, pipeClampPlay: 0, pipeClampWall: 1.2, pipeClampScrewSize: "M8" as const, height: 20 },
    ]) {
      const { solid, expected } = buildExact(clampShape(extra));
      expect(cad.isSolid(solid)).toBe(true);
      const types = surfaceTypes(solid);
      expect(types.every((t) => t === "plane" || t === "cylinder")).toBe(true);
      expect(Math.abs(cad.getVolume(solid) - expected.volume) / expected.volume).toBeLessThan(0.015);
    }
  });

  it("P-clip (Discussion #2648): valid single solid with true cylinders, matches mesh volume across grid and slots", () => {
    const base = buildExact(clampShape({ pipeClampParts: "pClip" }));
    expect(cad.isSolid(base.solid)).toBe(true);
    expect(cad.getSubShapes(base.solid, "solid")).toHaveLength(1);
    const baseTypes = surfaceTypes(base.solid);
    expect(baseTypes.every((t) => t === "plane" || t === "cylinder")).toBe(true);
    // Outer ring, bore, rounded tab ends, and clearance holes through both tabs are true cylinders.
    expect(baseTypes.filter((t) => t === "cylinder").length).toBeGreaterThanOrEqual(6);
    expect(Math.abs(cad.getVolume(base.solid) - base.expected.volume) / base.expected.volume).toBeLessThan(0.015);

    // Ignored settings do not change the exact P-clip solid.
    const withIgnored = buildExact(clampShape({
      pipeClampParts: "pClip",
      pipeClampDiameter2: 20,
      pipeClampSinkHead: true,
      pipeClampNutPocket: true,
      pipeClampSingleEar: true,
      pipeClampSpacer: true,
    }));
    expect(cad.getVolume(withIgnored.solid)).toBeCloseTo(cad.getVolume(base.solid), 6);

    for (const extra of [
      { pipeClampParts: "pClip" as const, pipeClampDiameter: 4, pipeClampPlay: 0, pipeClampWall: 1.2, pipeClampGap: 20, pipeClampScrewSize: "M8" as const },
      { pipeClampParts: "pClip" as const, pipeClampDiameter: 25, pipeClampWall: 20, pipeClampGap: 6 },
      { pipeClampParts: "pClip" as const, pipeClampScrewRows: 3, height: 40 },
      { pipeClampParts: "pClip" as const, pipeClampDiameter: 60, pipeClampWall: 5, pipeClampSlots: true },
    ]) {
      const { solid, expected } = buildExact(clampShape(extra));
      expect(cad.isSolid(solid), JSON.stringify(extra)).toBe(true);
      expect(cad.getSubShapes(solid, "solid"), JSON.stringify(extra)).toHaveLength(1);
      expect(surfaceTypes(solid).every((t) => t === "plane" || t === "cylinder"), JSON.stringify(extra)).toBe(true);
      expect(Math.abs(cad.getVolume(solid) - expected.volume) / expected.volume, JSON.stringify(extra)).toBeLessThan(0.015);
    }
  });

  it("extended ear length (Discussion #3176): onePiece, twoHalves, double and strap match the display mesh in solid count, box and volume", () => {
    const cases: Array<[string, Partial<WorkplaneShape>, number]> = [
      ["onePiece 22 mm", { pipeClampParts: "onePiece", pipeClampEarLength: 22 }, 1],
      ["twoHalves M5 plain 20 mm", { pipeClampParts: "twoHalves", pipeClampScrewSize: "M5", pipeClampSinkHead: false, pipeClampNutPocket: false, pipeClampEarLength: 20 }, 2],
      ["double onePiece 24 mm", { pipeClampParts: "onePiece", pipeClampDiameter: 25, pipeClampDiameter2: 18, pipeClampScrewSize: "M5", height: 15, pipeClampEarLength: 24 }, 1],
      ["double twoHalves 24 mm", { pipeClampParts: "twoHalves", pipeClampDiameter: 25, pipeClampDiameter2: 18, pipeClampScrewSize: "M5", height: 15, pipeClampEarLength: 24 }, 2],
      ["strap 24 mm", { pipeClampParts: "strap", pipeClampEarLength: 24 }, 1],
      ["strap single ear 24 mm", { pipeClampParts: "strap", pipeClampSingleEar: true, pipeClampEarLength: 24 }, 1],
      ["strap with spacer 24 mm", { pipeClampParts: "strap", pipeClampSpacer: true, pipeClampSpacerThickness: 5, pipeClampEarLength: 24 }, 2],
    ];
    for (const [label, extra, expectedSolids] of cases) {
      const { solid, expected } = buildExact(clampShape(extra));
      const solids = cad.getSubShapes(solid, "solid");
      expect(solids, label).toHaveLength(expectedSolids);
      for (const part of solids) expect(cad.isValid(part), label).toBe(true);
      expect(surfaceTypes(solid).every((t) => t === "plane" || t === "cylinder"), label).toBe(true);
      expect(Math.abs(cad.getVolume(solid) - expected.volume) / expected.volume, label).toBeLessThan(0.015);
    }
  });
});
