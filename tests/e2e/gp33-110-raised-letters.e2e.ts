import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import manifoldModule from "manifold-3d";
import { OcctKernel } from "occt-wasm";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { exactSolidFromMesh } from "@/lib/cadMeshExact";
import { flatMeshSolid, hasFlatSolid } from "@/lib/cadPlanarMesh";
import { meshForShape, type MeshData } from "@/lib/editorMeshCore";
import { exportShapesToStep, StepExportEmptyError } from "@/lib/stepExport";
import { packValue, unpackValue } from "@/lib/geometryTransfer";
import { exportMeshesToStl } from "@/lib/stlExport";
import { isSoundMesh } from "@/lib/soundMesh";
import { importedShapeFromStl } from "@/lib/stlImport";
import { stepNothingMessage } from "@/lib/stepSkipNote";
import { loadTextFonts } from "@/lib/textFonts";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * A plate with raised letters and a threaded bolt, both read from an STL (cross-check of the import ways, findings 2
 * and 4). The round strips of the letters did not close into a solid, and all their triangles were then sewn as faces
 * of their own: seconds for a body the edge tool throws away. The STEP export of both ended in "nothing here can be
 * written as STEP" without a reason.
 */

const manifold = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => manifold.runtime,
}));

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

const shape = (over: object) => ({ id: "x", name: "x", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0, ...over }) as unknown as WorkplaneShape;

type Solid = ReturnType<Man["Manifold"]["cube"]>;

function solidOf(mesh: MeshData, lift = 0): Solid {
  const data = new man.Mesh({ numProp: 3, vertProperties: Float32Array.from(mesh.vertices.flatMap(([x, y, z]) => [x, y + lift, z])), triVerts: Uint32Array.from(mesh.faces.flat()) });
  data.merge();
  return new man.Manifold(data);
}

/** The body as an STL file brings it in. */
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
const raisedLetters = () => imported(plate().add(solidOf(letters("ABC"), 4.5)), "Sign");
const bolt = () => fromStl(meshForShape(shape({ kind: "thread", threadType: "bolt", threadDiameter: 10, threadPitch: 1.5, width: 20, depth: 20, size: 20, height: 20 })), "Bolt");

function arrays(body: WorkplaneShape) {
  const mesh = meshForShape(body);
  return { positions: Float64Array.from(mesh.vertices.flat()), indices: Uint32Array.from(mesh.faces.flat()), triangles: mesh.faces.length };
}

function rebuilt(body: WorkplaneShape, options: object) {
  const { positions, indices } = arrays(body);
  const lines: string[] = [];
  const result = exactSolidFromMesh(cad, positions, indices, { ...options, debug: (line) => lines.push(line) });
  const count = (start: string) => lines.filter((line) => line.startsWith(start)).length;
  return { result, shells: count("sewn shell"), tolerances: count("tolerance ") };
}

describe("the edge tool's look for round faces ends where nothing can come of it", () => {
  it("raised letters whose strips do not close are not sewn again from their triangles", () => {
    const { result, shells } = rebuilt(raisedLetters(), { requireCurved: true });
    expect(result).toBeNull();
    expect(shells).toBe(1);
  }, 120_000);

  it("a body that is free-form at two tolerances is not cut at a third", () => {
    const { result, tolerances } = rebuilt(imported(man.Manifold.sphere(10, 64).scale([1.5, 1, 0.8])), { requireCurved: true });
    expect(result).toBeNull();
    expect(tolerances).toBe(2);
  }, 120_000);

  it("a letter whose strips do close keeps its round faces", () => {
    const { result } = rebuilt(imported(plate().add(solidOf(letters("O"), 4.5))), { requireCurved: true });
    expect(result!.report.cylinder).toBeGreaterThan(20);
    expect(result!.report.facets).toBe(0);
  }, 120_000);
});

describe("a mesh with nothing to mend is sewn and fixed once (plainMeshSolid in cadModifier.worker.ts)", () => {
  /** The mesh as single faces, each triangle written once. */
  function facesOf(body: WorkplaneShape) {
    const mesh = meshForShape(body);
    const lines = ["solid x"];
    for (const face of mesh.faces) lines.push("facet normal 0 0 0", "outer loop", ...face.map((i) => `vertex ${mesh.vertices[i].map((v) => Math.fround(v)).join(" ")}`), "endloop", "endfacet");
    const soup = cad.importStl([...lines, "endsolid x"].join("\n"));
    return { soup, faces: () => cad.getSubShapes(soup, "face") };
  }

  it.each([
    ["raised letters", raisedLetters],
    ["a stretched ball", () => imported(man.Manifold.sphere(10, 40).scale([1.5, 1, 0.8]))],
    ["a plate with a hole", () => imported(plate().subtract(man.Manifold.cylinder(20, 4, 4, 48, true).rotate([90, 0, 0])))],
  ])("%s come out the same, to the last bit, as after every repair", (_name, make) => {
    const body = make();
    const { positions, indices } = arrays(body);
    expect(isSoundMesh(positions, indices)).toBe(true);
    const once = cad.toBREP(cad.unifySameDomain(cad.fixShape(cad.sewAndSolidify(facesOf(body).faces(), 1e-5))));
    const long = facesOf(body);
    cad.fixShape(long.soup);
    let solid = cad.fixShape(cad.sewAndSolidify(long.faces(), 1e-5));
    solid = cad.healSolid(solid, 1e-5);
    solid = cad.fixFaceOrientations(solid);
    solid = cad.removeDegenerateEdges(solid);
    expect(cad.toBREP(cad.unifySameDomain(solid)) === once).toBe(true);
  }, 120_000);
});

/** A slow PC runs out of the export's time before it knows the reason (CI, 25.12.2026): with this the clock runs at a quarter. */
function slowClock() {
  for (const clock of [Date, performance]) {
    const now = clock.now.bind(clock);
    const from = now();
    vi.spyOn(clock, "now").mockImplementation(() => from + (now() - from) / 4);
  }
}

describe("STEP export of a mesh that does not come out exact", () => {
  it("writes the plate with its letters, closed and of the mesh's size", async () => {
    const body = raisedLetters();
    const { blob, exportedCount, skipped } = await exportShapesToStep([body]);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBe(1);
    const read = cad.importStep(await blob.text());
    const solids = cad.getSubShapes(read, "solid");
    expect(solids).toHaveLength(1);
    expect(cad.isValid(solids[0])).toBe(true);
    const { positions, indices } = arrays(body);
    let volume = 0;
    for (let k = 0; k < indices.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map((at) => Array.from(positions.subarray(indices[k + at] * 3, indices[k + at] * 3 + 3)));
      volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    }
    expect(Math.abs(cad.getVolume(solids[0]) - volume)).toBeLessThan(volume * 1e-3);
  }, 180_000);

  it("asks for the flat solid only where it has fewer faces than the mesh, and takes a closed one", () => {
    const worth = (body: WorkplaneShape) => { const { positions, indices } = arrays(body); return hasFlatSolid(positions, indices); };
    expect(worth(raisedLetters())).toBe(true);
    expect(worth(imported(man.Manifold.sphere(10, 32).scale([1.5, 1, 0.8])))).toBe(false);
    // A plate cut into more than 6,000 triangles, all of them on its six sides.
    expect(worth(imported(plate().refine(24)))).toBe(false);
    const box = arrays(imported(plate()));
    expect(flatMeshSolid(cad, box.positions, box.indices.slice(0, 33))).toBeNull();
    const whole = flatMeshSolid(cad, box.positions, box.indices)!;
    expect(cad.getVolume(whole)).toBeCloseTo(60 * 5 * 24, 3);
    expect(cad.subShapeCount(whole, "face")).toBe(6);
  });

  it("says of the bolt that it is mostly free-form, not only that there is nothing to write", async () => {
    const body = bolt();
    slowClock();
    const error = await exportShapesToStep([body]).then(() => null, (thrown: unknown) => thrown).finally(() => vi.restoreAllMocks());
    expect(error).toBeInstanceOf(StepExportEmptyError);
    expect((error as StepExportEmptyError).skipped.map(({ name, code }) => ({ name, code }))).toEqual([{ name: "Bolt", code: "freeform" }]);
    const message = stepNothingMessage(error, [body])!;
    expect(message).toContain("Bolt");
    expect(message).toContain("free-form");
  }, 180_000);

  it("the worker answers with what was left out, as an error would arrive without it", async () => {
    const replies: Array<{ requestId?: number; ok?: boolean; payload?: unknown; buffers?: ArrayBufferLike[] }> = [];
    const self = { postMessage: (message: (typeof replies)[number]) => replies.push(message), onmessage: null as ((event: unknown) => void) | null };
    vi.stubGlobal("self", self);
    await import("@/workers/geometry.worker");
    slowClock();
    const packed = packValue({ shapes: [imported(man.Manifold.sphere(10, 48).scale([1.5, 1, 0.8]), "Pebble")] });
    self.onmessage!({ data: { requestId: 7, task: "stepExport", language: "en", assetBase: "", payload: packed.value, buffers: packed.buffers } });
    const reply = await vi.waitFor(() => replies.find((entry) => entry.requestId === 7) ?? Promise.reject(new Error("no answer yet")), { timeout: 60_000, interval: 50 });
    expect(reply).toMatchObject({ ok: true });
    expect(unpackValue(reply.payload as never, reply.buffers as never)).toMatchObject({ text: "", exportedCount: 0, skipped: [{ name: "Pebble", code: "freeform" }] });
  }, 120_000);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
