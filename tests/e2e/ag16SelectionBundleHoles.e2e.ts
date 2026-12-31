import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import manifoldModule from "manifold-3d";
import { shapeMovedBy } from "@/lib/buildPlates";
import { holesMayLeaveBox, looseHolesAlone } from "@/lib/clearanceCheck";
import { exportColorOrder, exportSolidVolume, groupedShape, visibleExportShapes } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { shapeBedFootprint } from "@/lib/printBed";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The export of a selection takes the holes of a bundle beside it along, as the export of the whole design cuts them
 * (found with PR #3187): only holes lying loose on the plate came along, and the body went out uncut.
 */

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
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

let brep: typeof import("brepjs");
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;

beforeAll(async () => {
  kernel.runtime = manifoldModule().then((loaded) => { loaded.setup(); rememberManifoldRuntime(loaded); return loaded; });
  await kernel.runtime;
  brep = await import("brepjs");
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  await (await import("@/lib/brepKernel")).loadBrepWithOcct();
});

const box = (id: string, patch: Partial<WorkplaneShape> = {}) => (
  { id, name: id, kind: "box", color: "#0098c7", x: 0, z: 0, elevation: 0, rotation: 0, size: 10, width: 10, depth: 10, height: 10, ...patch } as WorkplaneShape
);
const bundleOf = (id: string, parts: WorkplaneShape[], patch: Partial<WorkplaneShape> = {}) => ({ ...groupedShape(parts)!, id, name: id, groupOperation: "bundle", ...patch }) as WorkplaneShape;

const cube = box("cube");
const tunnel = box("tunnel", { hole: true, width: 20, depth: 4, size: 20, height: 4, elevation: 3 });
/** Stands clear of the cube in every case below, in a colour of its own. */
const far = box("far", { x: 60, color: "#ff0000" });

const meshVolume = async (shapes: WorkplaneShape[]) => (await exportSolidVolume(shapes)).volumeMm3;
async function stepVolume(shapes: WorkplaneShape[]) {
  const { blob, skipped } = await exportShapesToStep(visibleExportShapes(shapes, { keepExact: true }).visible);
  expect(skipped).toEqual([]);
  const back = await brep.importSTEP(blob);
  if (!back.ok) throw new Error("the STEP file does not read back");
  const volume = brep.measureVolume(back.value);
  if (!volume.ok) throw new Error("measureVolume failed");
  return volume.value;
}
const selection = (design: WorkplaneShape[]) => [cube, ...looseHolesAlone([cube], design)];

describe("the export of a selection beside a bundle with a hole", () => {
  const plain = bundleOf("bundle", [far, tunnel]);
  const drill = box("drill", { kind: "cylinder", hole: true, x: 4, width: 4, depth: 4, size: 4, height: 12, elevation: -1 });
  const wide = bundleOf("wide", [far, drill]);
  const cases: [string, WorkplaneShape][] = [
    ["as it was bundled", plain],
    ["stretched unevenly", { ...wide, width: wide.width * 1.05, depth: wide.depth! * 0.6, x: wide.x - 2 }],
    ["turned and mirrored", { ...plain, rotation: 180, mirrorX: true }],
    ["in a bundle inside", bundleOf("outer", [far, bundleOf("inner", [box("near", { x: 40, color: "#ff0000" }), tunnel])])],
  ];

  it.each(cases)("cuts the body as the whole design does: %s", async (_, bundle) => {
    for (const volume of [meshVolume, stepVolume]) {
      const whole = await volume([cube, bundle]) - await volume([bundle]);
      expect(whole).toBeLessThan(999);
      expect(await volume(selection([cube, bundle]))).toBeCloseTo(whole, 1);
    }
  });

  it("takes 160 mm3 out of a 10 mm cube", async () => {
    // A mesh cut takes a hair more than the hole, so no face is left lying on another.
    expect(await meshVolume(selection([cube, plain]))).toBeCloseTo(840, 0);
    expect(await stepVolume(selection([cube, plain]))).toBeCloseTo(840, 3);
  });

  it("keeps the place of the hole in a twisted bundle", async () => {
    const twisted = { ...bundleOf("twisted", [box("post", { x: 14, z: 9, width: 4, depth: 4, size: 4, height: 30, color: "#ff0000" }), tunnel]), extrudeTwist: 25 } as WorkplaneShape;
    const whole = await meshVolume([cube, twisted]) - await meshVolume([twisted]);
    expect(whole).toBeLessThan(999);
    expect(await meshVolume(selection([cube, twisted]))).toBeCloseTo(whole, 1);
  });

  it("moves the holes with the selection to another plate", async () => {
    for (const [, bundle] of cases) {
      const moved = selection([cube, bundle]).map((shape) => shapeMovedBy(shape, -300, 120));
      expect(await meshVolume(moved)).toBeCloseTo(await meshVolume(selection([cube, bundle])), 1);
      expect(await stepVolume(moved)).toBeCloseTo(await stepVolume(selection([cube, bundle])), 1);
    }
  });

  it("brings no body, colour or count of the bundle along", () => {
    const scoped = selection([cube, plain]);
    expect(scoped.filter((shape) => !shape.hole).map(({ id }) => id)).toEqual(["cube"]);
    expect(exportColorOrder(scoped)).toEqual(["#0098C7"]);
    expect(exportColorOrder([cube, { ...plain, hole: true }])).toEqual(["#0098C7"]);
    const { visible, hiddenCount } = visibleExportShapes(scoped);
    expect(visible.map((shape) => [shape.name, Boolean(shape.hole)])).toEqual([["cube", false], ["tunnel", true]]);
    expect(hiddenCount).toBe(0);
    // A clone, as the worker gets it, still brings the hole alone.
    expect(visibleExportShapes(structuredClone(scoped)).visible).toHaveLength(2);
  });

  it("takes nothing from a hidden hole or bundle, and leaves a selected bundle to itself", async () => {
    expect(selection([cube, bundleOf("b", [far, { ...tunnel, hidden: true }])])).toEqual([cube]);
    expect(selection([cube, { ...plain, hidden: true }])).toEqual([cube]);
    const own = bundleOf("own", [cube, tunnel]);
    expect(looseHolesAlone([own], [own])).toEqual([]);
    expect(await meshVolume([own])).toBeCloseTo(1000, 3);
  });

  it("knows when a hidden part lets the hole of a leaned bundle leave the bundle's box", () => {
    const parts = (hidden: boolean) => [box("low", { x: 20 }), box("tall", { x: 40, height: 100, hidden }), { ...tunnel, elevation: 0, height: 10 }];
    const leaned = (hidden: boolean) => ({ ...bundleOf("leaned", parts(hidden)), extrudeTopOffsetZ: -50, rotationX: 45 }) as WorkplaneShape;
    const misses = (bundle: WorkplaneShape) => {
      const [hole] = visibleExportShapes(looseHolesAlone([], [bundle])).visible;
      return Math.min(...meshForShape(hole).vertices.map(([, , z]) => z)) < shapeBedFootprint(bundle).minZ - 0.01;
    };
    expect([misses(leaned(true)), holesMayLeaveBox(leaned(true))]).toEqual([true, true]);
    expect([misses(leaned(false)), holesMayLeaveBox(leaned(false))]).toEqual([false, false]);
    expect(holesMayLeaveBox(plain)).toBe(false);
  });
});
