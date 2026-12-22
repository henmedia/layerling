import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { isLiblouisLoaded, loadLiblouis } from "@/lib/brailleLiblouis";
import { loadedManifoldRuntime, rememberManifoldRuntime, setManifoldLoader } from "@/lib/manifoldHandle";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const brailleSpy = vi.hoisted(() => ({ calls: 0 }));

vi.mock("@/lib/brailleGeometry", async (original) => {
  const actual = await original<typeof import("@/lib/brailleGeometry")>();
  return {
    ...actual,
    createBrailleGeometry: ((...args: Parameters<typeof actual.createBrailleGeometry>) => {
      brailleSpy.calls += 1;
      return actual.createBrailleGeometry(...args);
    }) as typeof actual.createBrailleGeometry,
  };
});

import { clearUnplacedMeshCache, meshForShape } from "@/lib/editorMeshCore";

let runtime: ManifoldToplevel;
let runtime2: ManifoldToplevel;

beforeAll(async () => {
  setManifoldLoader(() => new Promise(() => {}));
  runtime = await manifoldModule();
  runtime.setup();
  runtime2 = await manifoldModule();
  runtime2.setup();
});

afterAll(() => {
  rememberManifoldRuntime(null as never);
  clearUnplacedMeshCache();
});

function makeKind(kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.kind === kind)!;
  return canonicalizeShape({ ...(makeShapeFromAsset(asset) as WorkplaneShape), ...extra });
}

describe("Audit gp31-04: unplacedMeshCache refreshes Braille Grade 2, cagedLadder, and double pipeClamp", () => {
  it("rebuilds cagedLadder once Manifold loads instead of returning the cached loose-pieces mesh", () => {
    rememberManifoldRuntime(null as never);
    clearUnplacedMeshCache();
    expect(loadedManifoldRuntime()).toBeNull();

    const ladder = makeKind("cagedLadder");
    const before = meshForShape(ladder);

    rememberManifoldRuntime(runtime);
    const afterFromCache = meshForShape(ladder);

    clearUnplacedMeshCache();
    const freshAfter = meshForShape(ladder);

    expect(afterFromCache.vertices.length).not.toBe(before.vertices.length);
    expect(afterFromCache.vertices).toEqual(freshAfter.vertices);
    expect(afterFromCache.faces).toEqual(freshAfter.faces);
  });

  it("rebuilds double pipeClamp once Manifold loads while keeping single pipeClamp identical", () => {
    rememberManifoldRuntime(null as never);
    clearUnplacedMeshCache();

    const doubleClamp = makeKind("pipeClamp", { pipeClampDiameter2: 15 });
    const beforeDouble = meshForShape(doubleClamp);

    rememberManifoldRuntime(runtime);
    const afterDouble = meshForShape(doubleClamp);
    clearUnplacedMeshCache();
    const freshDouble = meshForShape(doubleClamp);

    expect(afterDouble.vertices.length).not.toBe(beforeDouble.vertices.length);
    expect(afterDouble.vertices).toEqual(freshDouble.vertices);
    expect(afterDouble.faces).toEqual(freshDouble.faces);

    // Single pipeClamp does not need Manifold and keeps its exact mesh before and after Manifold loads.
    rememberManifoldRuntime(null as never);
    clearUnplacedMeshCache();
    const singleClamp = makeKind("pipeClamp", { pipeClampDiameter2: 0 });
    const beforeSingle = meshForShape(singleClamp);

    rememberManifoldRuntime(runtime);
    const afterSingle = meshForShape(singleClamp);
    expect(afterSingle.vertices).toEqual(beforeSingle.vertices);
    expect(afterSingle.faces).toEqual(beforeSingle.faces);
  });

  it("misses unplacedMeshCache for Grade 2 Braille without brailleCells once liblouis loads", async () => {
    rememberManifoldRuntime(runtime);
    clearUnplacedMeshCache();
    expect(isLiblouisLoaded()).toBe(false);

    const grade2NoCells = makeKind("braille", {
      brailleGrade: "grade2",
      brailleText: "and the for",
      brailleCells: undefined,
    });
    const grade1 = makeKind("braille", {
      brailleGrade: "grade1",
      brailleText: "and the for",
    });
    const grade2WithCells = makeKind("braille", {
      brailleGrade: "grade2",
      brailleText: "and the for",
      brailleCells: "⠯⠀⠮⠀⠿",
    });

    brailleSpy.calls = 0;
    const beforeGrade2 = meshForShape(grade2NoCells);
    meshForShape(grade1);
    meshForShape(grade2WithCells);
    expect(brailleSpy.calls).toBe(3);

    // Moving before liblouis loads hits the cache for all three.
    meshForShape({ ...grade2NoCells, x: 25 });
    meshForShape({ ...grade1, x: 25 });
    meshForShape({ ...grade2WithCells, x: 25 });
    expect(brailleSpy.calls).toBe(3);

    await loadLiblouis();
    expect(isLiblouisLoaded()).toBe(true);

    // Grade 1 and Grade 2 with stored cells keep their cached unplaced mesh.
    meshForShape(grade1);
    meshForShape(grade2WithCells);
    expect(brailleSpy.calls).toBe(3);

    // Grade 2 without stored cells must miss unplacedMeshCache and call createBrailleGeometry again.
    // Switch to a second Manifold runtime instance so brailleGeometry.ts's internal cache (Pkg 7) does not mask editorMeshCore's rebuild.
    rememberManifoldRuntime(runtime2);
    const afterGrade2 = meshForShape(grade2NoCells);
    expect(brailleSpy.calls).toBe(4);
    expect(afterGrade2.vertices.length).not.toBe(beforeGrade2.vertices.length);

    clearUnplacedMeshCache();
    const freshGrade2 = meshForShape(grade2NoCells);
    expect(afterGrade2.vertices).toEqual(freshGrade2.vertices);
    expect(afterGrade2.faces).toEqual(freshGrade2.faces);
  });
});
