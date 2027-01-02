// The tests of cadTyreRim.part1.e2e.ts to part5.e2e.ts, which share them out via partOfTests.ts.
import { beforeAll, describe, expect, vi } from "vitest";
import { itOfPart } from "../unit/partOfTests";
const it = itOfPart([1, 6, 8, 9, 11]);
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
import { WHEEL_PRESETS, type WheelFields, type WheelKind } from "@/lib/modelWheel";
import { wheelCompanion } from "@/lib/modelWheelEdit";

/*
 * The exact bodies of tyres and rims (Discussion #2875) against the real OCCT kernel, Manifold and the fonts: one valid
 * solid each, as large as the mesh and of its volume, with the faces a CAD program expects (planes, cylinders, cones,
 * tori, a sphere for the hub cap), placed, turned, mirrored and stretched as the mesh is, and through a STEP file and back.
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

function made(kind: WheelKind, fields: WheelFields = {}, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  return { ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, fields), ...extra } as WorkplaneShape;
}

function faceTypeCounts(solid: ShapeHandle): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const face of cad.getSubShapes(solid, "face")) {
    const kind = String(cad.surfaceType(face));
    counts[kind] = (counts[kind] ?? 0) + 1;
    cad.release(face);
  }
  return counts;
}

function solidCount(shape: ShapeHandle) {
  if (cad.isSolid(shape)) return 1;
  const solids = cad.getSubShapes(shape, "solid");
  solids.forEach((solid) => cad.release(solid));
  return solids.length;
}

/** Builds the part's exact body where the mesh stands and holds it against the mesh: one valid solid, its box, its volume to half a per cent. */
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
    expect(solidCount(placed)).toBe(1);
    expect(cadProfileSolidMismatch(cad, placed, expected)).toBeNull();
    const box = cad.getBoundingBox(placed);
    // The grooves of a tread may lie where the box is measured: then the mesh is short of the body by less than their depth.
    const slack = shape.kind === "tyre" ? 0.2 * (shape.tyreTreadDepth ?? 1) + 0.06 : 0.06;
    [box.xmin, box.ymin, box.zmin, box.xmax, box.ymax, box.zmax].forEach((value, index) => expect(Math.abs(value - expected.bounds[index]), `bound ${index}`).toBeLessThan(slack));
    const ratio = Math.abs(cad.getVolume(placed)) / Math.abs(expected.volume);
    expect(ratio).toBeGreaterThan(0.995);
    expect(ratio).toBeLessThan(1.005);
    inspect?.(placed, faceTypeCounts(placed));
  } finally {
    if (placed !== built) cad.release(placed);
    cad.release(built);
  }
}

describe("a rim's exact body (Discussion #2875)", () => {
  it("is one valid solid of planes, cylinders and cones for every ready wheel", () => {
    for (const preset of WHEEL_PRESETS) {
      checkExact(made("rim", { wheelPreset: preset }), (_solid, faces) => {
        expect(Object.keys(faces).every((kind) => ["plane", "cylinder", "cone", "sphere"].includes(kind)), `${preset}: ${JSON.stringify(faces)}`).toBe(true);
        expect(faces.cylinder ?? 0, preset).toBeGreaterThan(0);
        // The flanges that hold the tyre slope: cones.
        expect(faces.cone ?? 0, preset).toBeGreaterThanOrEqual(2);
      });
    }
  }, 120_000);

  it("has a sphere for its hub cap, true cylinders for round holes, and flat walls for a square or hexagon axle", () => {
    checkExact(made("rim"), (_solid, faces) => expect(faces.sphere).toBe(1));
    const plain = { rimStyle: "disc" as const, rimHoles: 0, rimBolts: 0, rimCap: 0, rimAxle: "none" as const, rimBore: 0 };
    let cylinders = 0;
    let planes = 0;
    checkExact(made("rim", plain), (_solid, faces) => {
      cylinders = faces.cylinder ?? 0;
      planes = faces.plane ?? 0;
      expect(faces.sphere ?? 0).toBe(0);
    });
    checkExact(made("rim", { ...plain, rimHoles: 6, rimHoleShape: "round" }), (_solid, faces) => expect((faces.cylinder ?? 0) - cylinders).toBe(6));
    checkExact(made("rim", { ...plain, rimHoles: 6, rimHoleShape: "slot" }), (_solid, faces) => expect((faces.cylinder ?? 0) - cylinders).toBeGreaterThanOrEqual(12));
    checkExact(made("rim", { ...plain, rimBolts: 5, rimBoltStyle: "holes" }), (_solid, faces) => expect((faces.cylinder ?? 0) - cylinders).toBe(5));
    checkExact(made("rim", { ...plain, rimAxle: "hex", rimAxleSize: 5 }), (_solid, faces) => expect((faces.plane ?? 0) - planes).toBe(7));
    checkExact(made("rim", { ...plain, rimAxle: "square", rimAxleSize: 4 }), (_solid, faces) => expect((faces.plane ?? 0) - planes).toBe(5));
    // A D: one flat and the round of the shaft; and a seat that goes right through has no floor.
    checkExact(made("rim", { ...plain, rimAxle: "d", rimAxleSize: 4 }), (_solid, faces) => expect((faces.plane ?? 0) - planes).toBe(2));
    checkExact(made("rim", { ...plain, rimAxle: "hex", rimAxleSize: 5, rimAxleDepth: 100 }), (_solid, faces) => expect((faces.plane ?? 0) - planes).toBe(6));
  }, 120_000);

  it("builds spokes that taper, twist and split, one flange, a ring with bolts, and the smallest and largest rim", () => {
    checkExact(made("rim", { rimSpokes: 7, rimSpokeTaper: 40, rimSpokeTwist: 25, rimSpokeSplit: 50 }));
    checkExact(made("rim", { rimSpokes: 3, rimSpokeWidth: 12, rimSpokeTaper: 200, rimSpokeTwist: -40 }));
    checkExact(made("rim", { rimFlange: "front", rimRing: true, rimRingBolts: 24, rimDish: 6, rimCone: -3 }));
    checkExact(made("rim", { wheelDesignation: "", wheelDiameter: 6, wheelWidth: 2, wheelRim: 3, wheelRimWidth: 1.5, wheelFlange: 0.3 }));
    checkExact(made("rim", { wheelDesignation: "", wheelDiameter: 2000, wheelWidth: 1000, wheelRim: 1200, wheelRimWidth: 800, wheelFlange: 60, rimHub: 400, rimHubLength: 300, rimFace: 60, rimWall: 40, rimBoltCircle: 300, rimBoltSize: 40, rimSpokeWidth: 150 }));
  }, 120_000);
});

describe("a rim's exact body at the limits of its settings (Discussion #2875)", () => {
  it("is one solid where a run of random settings found two", () => {
    // Wide, twisted, split spokes that leave no window: the windows cut into them all the same met round the hub.
    checkExact(made("rim", {
      wheelPreset: "tractor", wheelDesignation: "", wheelDiameter: 25, wheelWidth: 10.93, wheelRim: 10.29, wheelPlay: 0.4, wheelRimWidth: 10.29, wheelFlange: 1.33,
      rimStyle: "spokes", rimFlange: "front", rimAxle: "square", rimBoltStyle: "holes", rimRing: false, rimWall: 0.4, rimFace: 5.95, rimDish: 8.18, rimCone: 77.81,
      rimSpokes: 21, rimSpokeWidth: 2.89, rimSpokeTaper: 272.16, rimSpokeTwist: 40.3, rimSpokeSplit: 80, rimHoles: 36, rimHoleSize: 6.43, rimHub: 5.33, rimHubLength: 1.39,
      rimBore: 1.1, rimAxleSize: 10.84, rimAxleDepth: 2.05, rimAxlePlay: 1, rimBolts: 6, rimBoltCircle: 8.36, rimBoltSize: 1.82, rimCap: 1.59,
    }));
    // Six large holes, and five long ones, that ran into each other round the disc.
    checkExact(made("rim", { wheelPreset: "offRoad", rimHub: 2, rimHoles: 6, rimHoleSize: 50 }));
    checkExact(made("rim", { wheelPreset: "tractor", rimHub: 2, rimHoles: 5, rimHoleSize: 50, rimHoleShape: "slot" }));
    // A centre hole under a high cap, and a seat that comes out at the hub's front: the cap's top was left as a lid.
    checkExact(made("rim", { wheelPreset: "truck", rimCap: 11.4, rimBore: 10 }));
    checkExact(made("rim", { wheelPreset: "car", rimAxle: "round", rimAxleSize: 8, rimAxleDepth: 6.5, rimBore: 0 }));
  }, 180_000);
});

describe("a tyre's exact body (Discussion #2875)", () => {
  it("is one valid solid for a road tread with writing, tractor lugs, hollow knobs and a ribbed sidewall", () => {
    for (const preset of ["car", "tractor", "buggy", "truck"] as const) {
      checkExact(made("tyre", { wheelPreset: preset }), (_solid, faces) => {
        // A tread's blocks have flat walls and stand on the tyre's own round faces.
        expect(faces.plane ?? 0, preset).toBeGreaterThan(100);
        expect((faces.cone ?? 0) + (faces.cylinder ?? 0) + (faces.torus ?? 0), preset).toBeGreaterThan(0);
        expect(Object.keys(faces).every((kind) => ["plane", "cylinder", "cone", "torus"].includes(kind)), `${preset}: ${JSON.stringify(faces)}`).toBe(true);
      });
    }
  }, 240_000);

  it("keeps true round faces on a smooth tyre: tori for shoulder and sidewall, a cylinder for the bore", () => {
    checkExact(made("tyre", { wheelPreset: "slick", tyreText: "", tyreRings: 0, tyreCrown: 0 }), (_solid, faces) => {
      expect(faces.torus ?? 0).toBeGreaterThanOrEqual(4);
      expect(faces.cylinder ?? 0).toBeGreaterThanOrEqual(1);
      // A handful of faces, not hundreds: every ring runs round whole and its faces are merged.
      expect(Object.values(faces).reduce((sum, count) => sum + count, 0)).toBeLessThan(60);
    });
    checkExact(made("tyre", { tyreTread: "rib", tyreText: "", tyreRings: 2, tyreTreadRows: 5 }));
  }, 120_000);

  it("builds square blocks, writing on both sidewalls, and a flipped tread", () => {
    checkExact(made("tyre", { wheelPreset: "offRoad", tyreTreadChamfer: false, tyreTreadFlip: true, tyreInnerSide: true }));
  }, 120_000);

  it("is one valid solid at the scales models are built in, and at the smallest size there is", () => {
    // Each of these did not close or came out invalid: the skin's end under a short piece of the outline was taken for
    // an outer face (car, 1:24 to 1:160), the slope of a block only touched the body (buggy 1:24, off-road 1:160), and
    // the kernel left out a block when it joined all of a pitch at once (balloon 1:48).
    // (A car's and an off-road tyre asked for at 1:160 are held at the smallest size that is built, 6 mm across; a truck's is 6.5 mm there.)
    for (const [wheelPreset, wheelScale] of [["car", 24], ["car", 43], ["car", 87], ["car", 160], ["truck", 160], ["buggy", 24], ["offRoad", 160], ["balloon", 48]] as const) {
      const shape = made("tyre", { wheelPreset, wheelScale });
      try {
        checkExact(shape);
      } catch (error) {
        throw new Error(`${wheelPreset} at 1:${wheelScale}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }, 600_000);

  it("stands on the floor of its box where its blocks are cut off level with it", () => {
    // The tread taken far round a round sidewall, its blocks left square: the lowest point of the ring they are cut
    // from lies in a groove, and the tyre stood above the floor of its box. The blocks are measured where they stand and
    // cut off level there, on the mesh and on the exact body alike.
    const shape = made("tyre", { wheelPreset: "offRoad", tyreTread: "chevronBlocks", tyreTreadChamfer: false, tyreTreadDepth: 5, tyreTreadWrap: 95, tyreSidewall: 100, tyreCrown: 80, tyreTreadRows: 9, tyreRings: 0, tyreText: "" });
    const mesh = meshForShape(shape)!;
    const [lowest, highest] = mesh.vertices.reduce(([low, high], vertex) => [Math.min(low, vertex[1]), Math.max(high, vertex[1])], [Infinity, -Infinity]);
    expect(lowest).toBeCloseTo(0, 2);
    expect(highest).toBeCloseTo(shape.height, 2);
    checkExact(shape);
  }, 300_000);

  it("keeps the blocks of a wide tyre's upper shoulder whole", () => {
    // The truck's tyre at 1:5 is 70 mm wide: its upper blocks lie further over the level the tyre rests on than a block is
    // large, and the exact body cut them off there (a hundredth of the tyre's volume was missing).
    checkExact(made("tyre", { wheelPreset: "truck", wheelScale: 5 }));
  }, 300_000);

  it("stands where its mesh stands when it is moved, turned, mirrored and stretched, and so does the rim in it", () => {
    const tyre = made("tyre", { wheelPreset: "slick" }, { x: 22, z: -9, elevation: 6, rotation: 35, rotationX: 90, mirrorX: true });
    checkExact(tyre);
    checkExact({ ...wheelCompanion(tyre)!, id: "rim", name: "Rim" } as WorkplaneShape);
    const base = made("rim", { wheelPreset: "offRoad" });
    checkExact({ ...base, width: base.width * 1.4, depth: base.depth * 0.8, height: base.height * 1.6, rotation: 20, rotationZ: 15, mirrorZ: true });
    const stretched = made("tyre", { wheelPreset: "balloon", tyreText: "" });
    checkExact({ ...stretched, height: stretched.height * 1.5, width: stretched.width * 0.9 });
  }, 240_000);

  it("goes through a STEP file and back with its rim, and stays a mesh where it has too many blocks", async () => {
    const tyre = made("tyre", { wheelPreset: "truck" });
    const rim = { ...wheelCompanion(tyre)!, id: "rim", name: "Rim" } as WorkplaneShape;
    const exported = await exportShapesToStep([tyre, rim]);
    expect(exported.skipped).toEqual([]);
    expect(exported.exportedCount).toBe(2);
    const text = await exported.blob.text();
    expect(text).toContain("ISO-10303-21");
    const back = cad.importStep(text);
    try {
      expect(solidCount(back)).toBe(2);
      expect(cad.isValid(back)).toBe(true);
      const volumes = [tyre, rim].map((shape) => {
        const mesh = meshForShape(shape)!;
        return Math.abs(cadProfileExpectation(mesh.vertices, mesh.faces).volume);
      });
      expect(Math.abs(cad.getVolume(back)) / (volumes[0] + volumes[1])).toBeGreaterThan(0.995);
      expect(Math.abs(cad.getVolume(back)) / (volumes[0] + volumes[1])).toBeLessThan(1.005);
      // The round faces come back as what they were, not as splines.
      const faces = faceTypeCounts(back);
      expect(faces.sphere).toBe(1);
      expect(faces.cylinder ?? 0).toBeGreaterThan(5);
      expect(faces.cone ?? 0).toBeGreaterThan(5);
      expect(faces.bspline ?? 0).toBe(0);
    } finally {
      cad.release(back);
    }
    // A small tyre goes into the file as well: at 1:43 the export came back empty.
    const small = await exportShapesToStep([made("tyre", { wheelScale: 43 })]);
    expect(small.skipped).toEqual([]);
    expect(small.exportedCount).toBe(1);
    const fine = made("tyre", { tyreTread: "knobs", tyreTreadCount: 120, tyreTreadRows: 8, tyreText: "" });
    expect(stepSourceForShape(fine)).not.toBe("enclosure");
    expect(cadModifierEnclosureForShape(fine)).toBeNull();
  }, 240_000);
});
