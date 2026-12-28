import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A wall broken twice went into the STEP file as 1 mm3 of 6290, and the export said nothing. What the kernel hands back is
 * now held against the group as it is drawn: a wrong body is made from the drawn mesh, and where that fails it is named
 * and left out.
 */

const mesh = vi.hoisted(() => ({ fails: false, cutFails: false, joinFails: false }));
vi.mock("@/lib/cadMeshExact", async (original) => {
  const real = await original<typeof import("@/lib/cadMeshExact")>();
  return { ...real, exactSolidFromMesh: ((...args) => (mesh.fails ? null : real.exactSolidFromMesh(...args))) as typeof real.exactSolidFromMesh };
});
// The way hole by hole gives up, as it did on the wall.
vi.mock("@/lib/cadFuzzyCut", async (original) => {
  const real = await original<typeof import("@/lib/cadFuzzyCut")>();
  return { ...real, checkedHoleCut: ((...args) => {
    if (mesh.cutFails) throw new Error("A hole of the group could not be cut cleanly");
    return real.checkedHoleCut(...args);
  }) as typeof real.checkedHoleCut,
  checkedFuse: ((...args) => {
    if (mesh.joinFails) throw new Error("does not join");
    return real.checkedFuse(...args);
  }) as typeof real.checkedFuse };
});
vi.mock("@/lib/facetedSolid", async (original) => {
  const real = await original<typeof import("@/lib/facetedSolid")>();
  return { ...real, facetedSolid: ((...args) => {
    if (mesh.fails) throw new Error("does not close");
    return real.facetedSolid(...args);
  }) as typeof real.facetedSolid };
});
vi.mock("@/lib/cadPlanarMesh", async (original) => {
  const real = await original<typeof import("@/lib/cadPlanarMesh")>();
  return { ...real, flatMeshSolid: ((...args) => (mesh.fails ? null : real.flatMeshSolid(...args))) as typeof real.flatMeshSolid };
});

vi.mock("@/lib/brepKernel", async () => {
  // An object of its own, so that a test can put another cut in.
  const brep = { ...(await import("brepjs")) };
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

let brep: typeof import("brepjs");
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;

beforeAll(async () => {
  brep = await import("brepjs");
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

function shape(overrides: Partial<WorkplaneShape>): WorkplaneShape {
  return { id: Math.random().toString(36).slice(2), name: "Shape", kind: "box", color: "#0098c7", x: 0, z: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, ...overrides } as WorkplaneShape;
}

async function exportedVolume(shapes: WorkplaneShape[]) {
  const { blob, skipped, exportedCount } = await exportShapesToStep(shapes);
  const back = await brep.importSTEP(blob);
  if (!back.ok) throw new Error("the STEP file does not read back");
  const volume = brep.measureVolume(back.value);
  if (!volume.ok) throw new Error("measureVolume failed");
  return { volume: volume.value, skipped, exportedCount };
}

/** The kernel hands back a crumb for every cut, valid and without a word. */
async function withCrumbs<T>(run: () => Promise<T>, size: [number, number, number] = [1, 1, 1]): Promise<T> {
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  const kernel = await loadBrepWithOcct() as unknown as Record<"cut" | "cutAll", unknown>;
  const { cut, cutAll } = kernel;
  mesh.cutFails = true;
  const crumb = () => brep.clone(brep.box(...size));
  Object.assign(kernel, { cut: crumb, cutAll: crumb });
  try {
    return await run();
  } finally {
    Object.assign(kernel, { cut, cutAll });
    mesh.fails = false;
    mesh.cutFails = false;
  }
}

const plate = () => shape({ id: "plate", name: "Plate", width: 40, depth: 30, height: 5 });
const slot = () => shape({ id: "slot", name: "Slot", hole: true, x: 5, width: 10, depth: 8, height: 9, elevation: -2 });
const bore = () => shape({ id: "bore", name: "Bore", kind: "cylinder", hole: true, x: 5, size: 10, width: 10, depth: 10, height: 9, elevation: -2 });
/** The group as the editor keeps it, with the mesh it is drawn with. */
async function grouped(parts: WorkplaneShape[]) {
  const { group } = await buildGroupedShapeFromSelection(parts, 200_000);
  expect(group?.importedMesh).toBeTruthy();
  return { ...group!, name: "Bracket", multicolor: false } as WorkplaneShape;
}

describe("STEP export of a group the kernel cut wrongly without a word", () => {
  it("writes a flat one from its drawn mesh", async () => {
    const group = await grouped([plate(), slot()]);
    const { volume, skipped, exportedCount } = await withCrumbs(() => exportedVolume([group]));
    expect({ skipped, exportedCount }).toEqual({ skipped: [], exportedCount: 1 });
    expect(volume).toBeCloseTo(40 * 30 * 5 - 10 * 8 * 5, 0);
  }, 60_000);

  it("names one with a round hole rather than writing the hole in facets", async () => {
    // Its mesh has corners that lie on an edge, so no exact body comes of it; its triangles would close.
    const group = await grouped([plate(), bore()]);
    const other = shape({ id: "other", name: "Other", x: 80 });
    const { volume, skipped } = await withCrumbs(() => exportedVolume([group, other]));
    expect(skipped.map(({ name, code }) => ({ name, code }))).toEqual([{ name: "Bracket", code: "meshFailed" }]);
    expect(volume).toBeCloseTo(1000, 2);
  }, 60_000);

  it("leaves a right cut alone, its hole round", async () => {
    const { blob, skipped } = await exportShapesToStep([await grouped([plate(), bore()])]);
    expect(skipped).toEqual([]);
    expect((await blob.text()).includes("CYLINDRICAL_SURFACE")).toBe(true);
  }, 60_000);

  it.each([["flat", slot], ["round", bore]])("names a %s one it cannot make, and writes the rest", async (_what, hole) => {
    const group = await grouped([plate(), hole()]);
    const other = shape({ id: "other", name: "Other", x: 80 });
    mesh.fails = true;
    const { volume, skipped, exportedCount } = await withCrumbs(() => exportedVolume([group, other]));
    expect(skipped.map(({ name, code }) => ({ name, code }))).toEqual([{ name: "Bracket", code: "meshFailed" }]);
    expect(exportedCount).toBe(1);
    expect(volume).toBeCloseTo(1000, 2);
  }, 60_000);

  it.each<[string, WorkplaneShape[]]>([
    ["a box with the steps every box has", [shape({ id: "box", width: 40, depth: 40, steps: 10 } as Partial<WorkplaneShape>), bore(), slot()]],
    ["a pyramid", [shape({ id: "pyramid", kind: "pyramid", sides: 4, size: 40, width: 40, depth: 40, height: 30 }), bore()]],
    ["a cylinder with a far larger flat cutter", [shape({ id: "round", kind: "cylinder", size: 20, width: 20, depth: 20, height: 20 }), shape({ id: "flat", hole: true, x: 50, width: 100, depth: 100, height: 100, elevation: -40 })]],
    ["a box with a far larger round cutter", [shape({ id: "box", width: 20, depth: 20, height: 20 }), shape({ id: "large", kind: "cylinder", hole: true, x: 50, size: 100, width: 100, depth: 100, height: 100, elevation: -40 })]],
    ["a box with a far larger cutter of twelve sides", [shape({ id: "box", width: 20, depth: 20, height: 20 }), shape({ id: "large", kind: "cylinder", hole: true, x: 50, size: 100, width: 100, depth: 100, height: 100, elevation: -40, sides: 12 })]],
  ])("finds the wrong cut of %s", async (_what, parts) => {
    const group = await grouped(parts);
    mesh.fails = true;
    const { skipped } = await withCrumbs(() => exportShapesToStep([group, shape({ id: "other", name: "Other", x: 200 })]));
    expect(skipped.map(({ name, code }) => ({ name, code }))).toEqual([{ name: "Bracket", code: "meshFailed" }]);
  }, 60_000);

  it.each<[string, Partial<WorkplaneShape>]>([
    ["an ellipse", { kind: "ellipse", width: 16, depth: 10, sides: 96 }],
    ["a heart", { kind: "heart", width: 16, depth: 16 }],
  ])("finds half a block missing where the hole is %s", async (_what, hole) => {
    const group = await grouped([shape({ id: "block", width: 40, depth: 40, height: 10 }), shape({ id: "hole", name: "Hole", hole: true, size: 16, height: 20, elevation: -5, ...hole })]);
    mesh.fails = true;
    const { skipped } = await withCrumbs(() => exportShapesToStep([group, shape({ id: "other", name: "Other", x: 200 })]), [40, 18, 10]);
    expect(skipped.map(({ name, code }) => ({ name, code }))).toEqual([{ name: "Bracket", code: "meshFailed" }]);
  }, 60_000);

  it("finds a third of a tube missing in a group stretched one way", async () => {
    const group = await grouped([shape({ id: "tube", kind: "tube", size: 24, width: 24, depth: 24, height: 20, bevel: 4, sides: 96 }), shape({ id: "notch", name: "Notch", hole: true, x: 10, width: 6, depth: 6, height: 30, elevation: -5 })]);
    const wide = { ...group, width: group.width! * 2.5, size: group.width! * 2.5 };
    const right = await exportedVolume([wide]);
    expect(right.skipped).toEqual([]);
    mesh.fails = true;
    const { skipped } = await withCrumbs(() => exportShapesToStep([wide, shape({ id: "other", name: "Other", x: 200 })]), [right.volume * 0.65 / 400, 20, 20]);
    expect(skipped.map(({ name, code }) => ({ name, code }))).toEqual([{ name: "Bracket", code: "meshFailed" }]);
  }, 60_000);

  const pin = (overrides: Partial<WorkplaneShape>) => shape({ id: "pin", name: "Pin", kind: "cylinder", size: 20, width: 20, depth: 20, height: 20, ...overrides });
  const notch = () => shape({ id: "notch", name: "Notch", hole: true, x: 8, width: 6, depth: 6, height: 30, elevation: -5 });
  it.each<[string, WorkplaneShape[], string, boolean]>([
    ["cylinder", [pin({ sides: 8 }), notch()], "CYLINDRICAL_SURFACE", false],
    ["rounded box", [pin({ kind: "roundedBox", cornerFillet: 10, topBottomFillet: 0, roundedBoxQuality: 2 } as Partial<WorkplaneShape>), notch()], "CYLINDRICAL_SURFACE", false],
    ["slot", [pin({ kind: "slot", width: 24, sides: 6 }), notch()], "CYLINDRICAL_SURFACE", false],
    ["cone", [pin({ kind: "cone", sides: 8 }), notch()], "CONICAL_SURFACE", false],
    ["ball", [pin({ kind: "sphere", sides: 8, steps: 8 }), notch()], "SPHERICAL_SURFACE", false],
    ["bore", [shape({ id: "block", width: 24, depth: 24, height: 10 }), pin({ hole: true, sides: 8, height: 30, elevation: -5 })], "CYLINDRICAL_SURFACE", false],
    ["bore of a Multicolor group", [shape({ id: "block", width: 24, depth: 24, height: 10 }), pin({ hole: true, sides: 8, height: 30, elevation: -5 })], "CYLINDRICAL_SURFACE", true],
  ])("leaves a %s drawn with eight sides round", async (_what, parts, surface, multicolor) => {
    const { blob, skipped } = await exportShapesToStep([{ ...await grouped(parts), multicolor }]);
    expect(skipped).toEqual([]);
    expect((await blob.text()).includes(surface)).toBe(true);
  }, 60_000);

  it("writes overlapping parts the kernel cannot join side by side", async () => {
    const { loadBrepWithOcct } = await import("@/lib/brepKernel");
    const kernel = await loadBrepWithOcct() as unknown as { fuseAll: unknown };
    const { fuseAll } = kernel;
    const group = await grouped([plate(), shape({ id: "post", name: "Post", x: -10, width: 12, depth: 12, height: 20 }), slot()]);
    kernel.fuseAll = () => ({ ok: false, error: new Error("no") });
    mesh.joinFails = true;
    try {
      const { volume, skipped } = await exportedVolume([group]);
      expect(skipped).toEqual([]);
      expect(volume).toBeGreaterThan(5600);
    } finally {
      kernel.fuseAll = fuseAll;
      mesh.joinFails = false;
    }
  }, 60_000);
});
