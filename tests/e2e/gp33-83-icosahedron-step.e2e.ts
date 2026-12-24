import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import { meshForShape } from "@/lib/editorMeshCore";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The icosahedron in the STEP export: it was left out as a body without an exact form, though it is flat faces only. It
 * goes into the file as the 80 triangles it is drawn with, read back here and held against the mesh of the STL.
 */

(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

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

beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

function icosahedron(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "i", name: "Icosahedron", kind: "icosahedron", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0, size: 20, width: 20, depth: 20, height: 20, ...extra } as WorkplaneShape;
}

/** Volume and box of the mesh the STL export writes, in the file's axes (z up). */
function drawn(shape: WorkplaneShape) {
  const mesh = meshForShape(shape)!;
  const soup = mesh.faces.flatMap((face) => face.flatMap((corner) => mesh.vertices[corner]));
  const axis = (index: number) => mesh.vertices.map((vertex) => vertex[index]);
  const span = (values: number[]) => [Math.min(...values), Math.max(...values)];
  return { volume: Math.abs(analyzeTriangleSoup(soup).volume), x: span(axis(0)), y: span(axis(2).map((value) => -value)), z: span(axis(1)) };
}

async function written(shapes: WorkplaneShape[]) {
  const { blob, exportedCount, skipped } = await exportShapesToStep(shapes);
  expect(skipped).toEqual([]);
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  const kernel = occtKernel()!;
  const text = await blob.text();
  const read = kernel.importStep(text);
  const box = kernel.getBoundingBox(read);
  return {
    exportedCount, valid: kernel.isValid(read), solids: (text.match(/MANIFOLD_SOLID_BREP/g) ?? []).length, faces: (text.match(/ADVANCED_FACE/g) ?? []).length,
    volume: kernel.getVolume(read), x: [box.xmin, box.xmax], y: [box.ymin, box.ymax], z: [box.zmin, box.zmax],
  };
}

describe("the icosahedron in the STEP export (gp33-83)", () => {
  it.each<[string, Partial<WorkplaneShape>]>([
    ["as it is added", {}],
    ["resized", { width: 35, depth: 28, height: 12, size: 28 }],
    ["turned on all axes and moved", { rotation: 25, rotationX: 40, rotationZ: -15, x: 12, z: -7, elevation: 9 }],
    ["mirrored and turned", { mirrorX: true, mirrorY: true, mirrorZ: true, rotationX: 33 }],
    ["very small", { width: 0.5, depth: 0.5, height: 0.5, size: 0.5 }],
  ])("%s: one sound solid, as large and in the place it is drawn", async (_name, extra) => {
    const shape = icosahedron(extra);
    const step = await written([shape]);
    const mesh = drawn(shape);
    expect(step).toMatchObject({ exportedCount: 1, valid: true, solids: 1, faces: 80 });
    expect(step.volume / mesh.volume).toBeCloseTo(1, 5);
    for (const axis of ["x", "y", "z"] as const) step[axis].forEach((value, end) => expect(value, `${axis} ${end}`).toBeCloseTo(mesh[axis][end], 3));
  });

  it.each<[string, Partial<WorkplaneShape>]>([
    ["tapered", { taperTopScale: 0.5 }],
    ["tapered to a point", { taperTopWidth: 0.01, taperTopDepth: 0.01 }],
    ["wider on top one way only, turned and mirrored", { taperTopWidth: 45, rotation: 25, rotationX: 40, mirrorX: true, x: 6 }],
    ["leaning", { extrudeTopOffsetX: 8, extrudeTopOffsetZ: -5 }],
    ["tapered and leaning, tilted", { taperTopScale: 0.6, extrudeTopOffsetX: 6, rotationZ: 30 }],
  ])("%s: as it is drawn, not left out", async (_name, extra) => {
    const shape = icosahedron(extra);
    const mesh = drawn(shape);
    const step = await written([shape]);
    expect(step).toMatchObject({ exportedCount: 1, valid: true, solids: 1, faces: 80 });
    expect(step.volume / mesh.volume).toBeCloseTo(1, 5);
    for (const axis of ["x", "y", "z"] as const) step[axis].forEach((value, end) => expect(value, `${axis} ${end}`).toBeCloseTo(mesh[axis][end], 3));
  });

  it("a twisted one is left out as before: its thousands of triangles would hold the export up for minutes", async () => {
    const { stepSourceForShape } = await import("@/lib/stepExport");
    expect(stepSourceForShape(icosahedron({ extrudeTwist: 60 }))).toBe("unsupported");
    expect(stepSourceForShape(icosahedron({ taperTopScale: 0.5, cadBrep: "stored" }))).toBe("unsupported");
  });

  it("as a hole it is cut out of a box", async () => {
    const box = icosahedron({ id: "b", name: "Box", kind: "box", width: 40, depth: 40, height: 40, size: 40 });
    const hole = icosahedron({ elevation: 10, hole: true });
    const step = await written([box, hole]);
    expect(step).toMatchObject({ exportedCount: 1, valid: true });
    expect(step.volume).toBeCloseTo(64_000 - drawn(hole).volume, 1);
  });

  it("in a group with a box and a hole through both", async () => {
    const { buildGroupedShapeFromSelection } = await import("@/lib/editorBooleans");
    const parts = [
      icosahedron({ rotationX: 20 }),
      icosahedron({ id: "b", name: "Box", kind: "box", x: 12 }),
      icosahedron({ id: "c", name: "Cylinder", kind: "cylinder", x: 5, width: 4, depth: 4, size: 4, height: 30, elevation: -5, hole: true }),
    ];
    const { group } = await buildGroupedShapeFromSelection(parts, 250_000);
    const mesh = drawn(group!);
    const step = await written([group!]);
    expect(step).toMatchObject({ exportedCount: 1, valid: true, solids: 1 });
    expect(step.volume / mesh.volume).toBeCloseTo(1, 2);
    for (const axis of ["x", "y", "z"] as const) step[axis].forEach((value, end) => expect(value, `${axis} ${end}`).toBeCloseTo(mesh[axis][end], 1));
  });
});
