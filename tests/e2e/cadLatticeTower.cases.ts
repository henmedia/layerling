// The tests of cadLatticeTower.part1.e2e.ts to part4.e2e.ts, which share them out via partOfTests.ts.
import { beforeAll, describe, expect } from "vitest";
import { itOfPart } from "../unit/partOfTests";
const it = itOfPart([1, 28, 34, 39]);
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import manifoldModule from "manifold-3d";
import { OcctKernel } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { cadModifierEnclosureForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch } from "@/lib/cadProfileSolid";
import { meshForShape } from "@/lib/editorMeshCore";
import { enclosurePartSolid } from "@/lib/enclosureSolid";
import { LATTICE_TOWER_EXACT_MAX_RODS, latticeTowerLayout, latticeTowerNaturalSize, latticeTowerRodCount, type LatticeTowerFields } from "@/lib/latticeTower";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { LATTICE_TOWER_CASES } from "../unit/latticeTowerCases";

/*
 * The lattice tower's exact body (latticeTowerSolid.ts, Discussion #3211) from the real kernel: valid, one solid, where
 * its mesh stands and of the mesh's volume, with true cylinders for the legs, the braces and the holes.
 */

let cad: OcctKernel;

beforeAll(async () => {
  cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function shapeOf(fields: LatticeTowerFields, place: Partial<WorkplaneShape> = {}) {
  const size = latticeTowerNaturalSize(fields);
  return { id: "t", name: "Lattice tower", kind: "latticeTower", color: "#fff", x: 0, z: 0, elevation: 0, rotation: 0, size: size.width, ...size, ...fields, ...place } as WorkplaneShape;
}

function check(shape: WorkplaneShape, look: (solid: ReturnType<typeof enclosurePartSolid>) => void = () => {}) {
  const mesh = meshForShape(shape)!;
  const expected = cadProfileExpectation(mesh.vertices, mesh.faces);
  const part = cadModifierEnclosureForShape(shape)!;
  const built = enclosurePartSolid(cad, part);
  const placed = applyCadTransform(cad, built, part.transform);
  try {
    expect(cad.isValid(placed)).toBe(true);
    expect(cad.isSolid(placed)).toBe(true);
    expect(cadProfileSolidMismatch(cad, placed, expected)).toBeNull();
    // The mesh's round rods are polygons inside their circles, so the exact body is a little fuller, never thinner.
    const ratio = Math.abs(cad.getVolume(placed)) / Math.abs(expected.volume);
    expect(ratio).toBeGreaterThan(0.999);
    expect(ratio).toBeLessThan(1.03);
    look(placed);
  } finally {
    if (placed !== built) cad.release(placed);
    cad.release(built);
  }
}

describe("the lattice tower's exact body", () => {
  it.each(LATTICE_TOWER_CASES)("%s", (_name, fields) => {
    check(shapeOf(fields), (solid) => {
      const round = cad.getSubShapes(solid, "face").filter((face) => cad.surfaceType(face) === "cylinder").length;
      const { rods, holes } = latticeTowerLayout(fields);
      // A leaning leg cut level is no true cylinder: its level cuts are circles.
      expect(round).toBeGreaterThanOrEqual(rods.filter((rod) => !rod.level).length + holes.length);
    });
  }, 60_000);

  it.each([
    ["turned and mirrored", { rotation: 35, rotationX: 20, mirrorX: true, x: 12, z: -9, elevation: 4 }],
    ["stretched", { width: 50, height: 90 }],
    ["stretched, turned and mirrored", { width: 50, depth: 40, height: 90, rotation: 30, mirrorX: true }],
  ] as [string, Partial<WorkplaneShape>][])("stands where the mesh stands, %s", (_name, place) => {
    check(shapeOf({ towerPart: "top", towerHeight: 40 }, place));
  }, 60_000);

  it("is built up to its limit of rods, and a denser tower keeps its mesh", () => {
    const dense: LatticeTowerFields = { towerPlan: "square", towerBay: 15 };
    expect(latticeTowerRodCount(dense)).toBeLessThanOrEqual(LATTICE_TOWER_EXACT_MAX_RODS);
    check(shapeOf(dense));
    expect(latticeTowerRodCount({ ...dense, towerBay: 10 })).toBeGreaterThan(LATTICE_TOWER_EXACT_MAX_RODS);
    expect(cadModifierEnclosureForShape(shapeOf({ ...dense, towerBay: 10 }))).toBeNull();
  }, 60_000);
});
