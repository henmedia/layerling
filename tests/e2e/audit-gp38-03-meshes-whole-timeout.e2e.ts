import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import manifoldModule from "manifold-3d";
import { OcctKernel } from "occt-wasm";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { exactSolidFromMesh, EXACT_MESH_TIME_MESSAGE } from "@/lib/cadMeshExact";
import { meshForShape, type MeshData } from "@/lib/editorMeshCore";
import { exportShapesToStep, StepExportEmptyError } from "@/lib/stepExport";
import { exportMeshesToStl } from "@/lib/stlExport";
import { importedShapeFromStl } from "@/lib/stlImport";
import { loadTextFonts } from "@/lib/textFonts";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp38-03: when exactSolidFromMesh ran out of time during sewing/unifying, meshesWhole returned true unchecked.
 * On raised letters whose segmentation had also been cut short under load, that accepted a solid with folded/empty
 * faces whose STEP file read back as a 2-face zero-volume solid beside an open shell (the once-red gp33-110 run).
 */

const manifold = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => manifold.runtime,
}));

const kernelRef = vi.hoisted(() => ({ raw: null as OcctKernel | null }));
vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  return {
    occtKernel: () => kernelRef.raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        kernelRef.raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

type Man = Awaited<ReturnType<typeof manifoldModule>>;
let cad: OcctKernel;
let man: Man;

beforeAll(async () => {
  await loadTextFonts();
  man = await manifoldModule();
  man.setup();
  manifold.runtime = Promise.resolve(man);
  cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") } as never);
}, 60_000);

afterEach(() => {
  vi.restoreAllMocks();
});

const shape = (over: object) => ({ id: "x", name: "x", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0, ...over }) as unknown as WorkplaneShape;
type Solid = ReturnType<Man["Manifold"]["cube"]>;

function solidOf(mesh: MeshData, lift = 0): Solid {
  const data = new man.Mesh({ numProp: 3, vertProperties: Float32Array.from(mesh.vertices.flatMap(([x, y, z]) => [x, y + lift, z])), triVerts: Uint32Array.from(mesh.faces.flat()) });
  data.merge();
  return new man.Manifold(data);
}

function fromStl(mesh: MeshData, name = "Part"): WorkplaneShape {
  return { ...importedShapeFromStl(`${name}.stl`, exportMeshesToStl([mesh]) as ArrayBuffer), id: name, name } as WorkplaneShape;
}

function imported(solid: Solid, name?: string): WorkplaneShape {
  const { vertProperties, triVerts, numProp } = solid.getMesh();
  const vertices: MeshData["vertices"] = [];
  const faces: MeshData["faces"] = [];
  for (let i = 0; i < vertProperties.length; i += numProp) vertices.push([vertProperties[i], vertProperties[i + 1], vertProperties[i + 2]]);
  for (let i = 0; i < triVerts.length; i += 3) faces.push([triVerts[i], triVerts[i + 1], triVerts[i + 2]]);
  return fromStl({ vertices, faces } as MeshData, name);
}

const plate = () => man.Manifold.cube([60, 5, 24], true).translate([0, 2.5, 0]);
const letters = (text: string) => meshForShape(shape({ kind: "text", text, width: 36, depth: 12, height: 3, size: 36, font: "Sans" }));
const raisedLetters = (text = "ABC") => imported(plate().add(solidOf(letters(text), 4.5)), `Sign_${text}`);

function meshArrays(body: WorkplaneShape) {
  const mesh = meshForShape(body);
  let volume = 0;
  for (const [ia, ib, ic] of mesh.faces) {
    const a = mesh.vertices[ia], b = mesh.vertices[ib], c = mesh.vertices[ic];
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return { positions: Float64Array.from(mesh.vertices.flat()), indices: Uint32Array.from(mesh.faces.flat()), volume: Math.abs(volume) };
}

describe("exactSolidFromMesh and STEP export never accept an unchecked solid on timeout", () => {
  it("looks at a finished solid also when time ran out right before the check", () => {
    const body = raisedLetters("O");
    const { positions, indices, volume } = meshArrays(body);
    const BASE = 1_760_000_000_000;
    let expired = false;
    let unifyCalls = 0;
    vi.spyOn(Date, "now").mockImplementation(() => (expired ? BASE + 25_000 : BASE));
    const origUnify = cad.unifySameDomain.bind(cad);
    vi.spyOn(cad, "unifySameDomain").mockImplementation((s) => {
      unifyCalls += 1;
      const res = origUnify(s);
      expired = true;
      return res;
    });

    // Nothing goes back unseen: the solid is meshed once, and a good one is kept however slow the computer was.
    const real = cad.meshShape.bind(cad);
    const meshed = vi.spyOn(cad, "meshShape");
    const made = exactSolidFromMesh(cad, positions, indices, { budgetMs: 20_000, refuseFreeform: true });
    expect(meshed).toHaveBeenCalled();
    expect(Math.abs(cad.getVolume(made!.solid) - volume)).toBeLessThan(volume * 1e-3);
    // One whose faces do not mesh is not: the time is up, and nobody gets it.
    expired = false;
    meshed.mockImplementation((...args) => {
      const mesh = real(...args);
      return expired ? { ...mesh, positions: new Float32Array(mesh.positions.length) } as typeof mesh : mesh;
    });
    expect(() => exactSolidFromMesh(cad, positions, indices, { budgetMs: 20_000, refuseFreeform: true })).toThrow(EXACT_MESH_TIME_MESSAGE);
    expect(unifyCalls).toBeGreaterThan(0);
    cad.releaseAll();
  }, 60_000);

  it("never writes a zero-volume STEP file when segmentation and meshesWhole time out on raised letters ABC", async () => {
    const body = raisedLetters("ABC");
    const { volume } = meshArrays(body);

    // Warm up brepKernel so we can instrument its raw OCCT kernel deterministically.
    await exportShapesToStep([imported(plate(), "Warm")]);
    const exportKernel = kernelRef.raw!;

    // Deterministic virtual clock (no wall-clock dependency):
    // 1. Cut bestSegmentation at tick 850 of Date.now() (~250 faces, matching 12x-18x load on ABC where
    //    the partial segmentation leaves corrupt faces that OCCT splits on STEP round-trip).
    // 2. Keep clock at BASE + 7_600 during segmentMesh finish steps (under finishMs = 20_000), then at
    //    BASE + 19_999 during withStraightWalls (its 1/3 budget is <1 ms so it skips immediately) while
    //    main solidFrom still enters buildSolid and reaches unifySameDomain.
    // 3. Flip past budgetMs (BASE + 20_001) right inside unifySameDomain so overdue() is true at meshesWhole.
    const BASE = 1_760_000_000_000;
    let dateTicks = 0;
    let expired = false;
    let unifyCalls = 0;
    vi.spyOn(Date, "now").mockImplementation(() => {
      if (expired) return BASE + 25_000;
      dateTicks += 1;
      if (dateTicks <= 850) return BASE;
      if (dateTicks <= 880) return BASE + 7_600;
      return BASE + 19_000;
    });
    const origUnify = exportKernel.unifySameDomain.bind(exportKernel);
    vi.spyOn(exportKernel, "unifySameDomain").mockImplementation((s) => {
      unifyCalls += 1;
      const res = origUnify(s);
      expired = true;
      return res;
    });

    const { blob, exportedCount, skipped } = await exportShapesToStep([body]);
    vi.restoreAllMocks();
    expect(unifyCalls).toBeGreaterThan(0);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBe(1);
    const read = cad.importStep(await blob.text());
    const solids = cad.getSubShapes(read, "solid");
    expect(solids).toHaveLength(1);
    expect(cad.isValid(solids[0])).toBe(true);
    expect(Math.abs(cad.getVolume(solids[0]) - volume)).toBeLessThan(volume * 1e-3);
    cad.releaseAll();
  }, 120_000);

  it("produces either a valid full-volume STEP solid or a clean skip when the clock expires at any stage", async () => {
    const body = raisedLetters("ABC");
    const { volume } = meshArrays(body);
    await exportShapesToStep([imported(plate(), "Warm2")]);

    const BASE = 1_760_000_000_000;
    for (const stepMs of [200, 600, 1500, 5000]) {
      let d = 0;
      let p = 0;
      vi.spyOn(Date, "now").mockImplementation(() => BASE + (d += 1) * stepMs);
      vi.spyOn(performance, "now").mockImplementation(() => BASE + (p += 1) * stepMs);
      let result: Awaited<ReturnType<typeof exportShapesToStep>> | null = null;
      let thrown: unknown = null;
      try {
        result = await exportShapesToStep([body]);
      } catch (error) {
        thrown = error;
      } finally {
        vi.restoreAllMocks();
      }
      if (thrown) {
        expect(thrown).toBeInstanceOf(StepExportEmptyError);
        expect((thrown as StepExportEmptyError).skipped.length).toBeGreaterThan(0);
        continue;
      }
      expect(result!.exportedCount).toBe(1);
      const read = cad.importStep(await result!.blob.text());
      const solids = cad.getSubShapes(read, "solid");
      expect(solids).toHaveLength(1);
      expect(cad.isValid(solids[0])).toBe(true);
      expect(Math.abs(cad.getVolume(solids[0]) - volume)).toBeLessThan(volume * 1e-3);
      cad.releaseAll();
    }
  }, 120_000);
});
