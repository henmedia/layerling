import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as THREE from "three";
import { buildGroupedShapeFromSelection, groupedShape } from "@/lib/editorBooleans";
import { facesThickness, faceToolSettingsOn, normalizeFaceTool } from "@/lib/faceTool";
import { faceToolBodies } from "@/lib/faceToolBody";
import { multicolorByHand } from "@/lib/groupColors";
import { readPerforableFace } from "@/lib/holePatternShapes";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/*
 * A painted body with a face pushed out, in the STEP export: paint switches the group's Multicolor on, and Multicolor
 * writes each part as a body of its own, so the one body went out as two that touch. The group remembers that paint did
 * it (multicolorFromPaint), and its touching parts of one colour are joined. Multicolor by hand stays as it was.
 */
const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));
// The CAD worker is not here: a rectangle's extrusion is a box with its sketch.
vi.mock("@/lib/editorSketchCad", () => ({
  cadShapeFromSketchProfile: async (sketchProfile: SketchProfile, height: number) => {
    const size = (values: number[]) => Math.max(...values) - Math.min(...values);
    const [width, depth] = [size(sketchProfile.points.map((point) => point.x)), size(sketchProfile.points.map((point) => point.z))];
    return { id: "pushed", name: "Sketch", kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, size: width, width, depth, height, rotation: 0, sketchProfile, sketchOperation: "extrude" };
  },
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
        const made = await OcctKernel.init({ wasm });
        raw = made;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(made));
        return brep;
      })()),
  };
});

let brep: typeof import("brepjs");
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
beforeAll(async () => {
  kernel.runtime = manifoldModule().then((runtime) => {
    runtime.setup();
    rememberManifoldRuntime(runtime);
    return runtime;
  });
  await kernel.runtime;
  brep = await import("brepjs");
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  await (await import("@/lib/brepKernel")).loadBrepWithOcct();
});

const [RED, BLUE, WHITE] = ["#cf101b", "#1050cf", "#ffffff"];
const box = (id: string, x: number, extra: Partial<WorkplaneShape> = {}) =>
  ({ id, name: id, kind: "box", color: RED, x, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, ...extra }) as WorkplaneShape;
const paint = [{ mode: "fill", color: WHITE, size: [10, 10, 10], point: [0, 10, 0], angle: 30, normal: [0, 1, 0] }] as unknown as WorkplaneShape["paint"];
const hole = (extra: Partial<WorkplaneShape> = {}) => box("hole", 0, { hole: true, width: 4, depth: 4, height: 60, elevation: -20, ...extra });

async function grouped(shapes: WorkplaneShape[]) {
  const { group } = await buildGroupedShapeFromSelection(shapes, 200_000);
  if (!group) throw new Error("no group");
  return group;
}
async function pushed(extra: Partial<WorkplaneShape> = {}) {
  const target = box("body", 0, { width: 40, depth: 30, height: 20, ...extra });
  const positions = Array.from(new THREE.BoxGeometry(40, 20, 30).toNonIndexed().translate(0, 10, 0).getAttribute("position").array);
  const read = readPerforableFace(positions, { x: 0, y: 20, z: 0 } as never, { x: 0, y: 1, z: 0 } as never);
  if (!read.ok) throw new Error(read.reason);
  const settings = faceToolSettingsOn({ thickness: facesThickness([read.face]) }, normalizeFaceTool({ direction: "out", inset: 5, radius: 0, depth: 6, separate: false }));
  const bodies = await faceToolBodies(target, [read.face], settings, { name: "Pushed", color: target.color });
  return grouped([target, ...bodies.filter((body) => body !== null)]);
}
async function exported(...shapes: WorkplaneShape[]) {
  const { blob, skipped } = await exportShapesToStep(shapes);
  expect(skipped).toEqual([]);
  const text = await blob.text();
  const back = await brep.importSTEP(blob);
  if (!back.ok) throw new Error("the STEP file does not read back");
  const volume = brep.measureVolume(back.value);
  return { solids: text.match(/MANIFOLD_SOLID_BREP/g)?.length ?? 0, volume: volume.ok ? volume.value : NaN, colors: new Set(text.match(/COLOUR_RGB\([^)]*\)/g)).size };
}

const PUSHED_VOLUME = 40 * 30 * 20 + 30 * 20 * 6;

describe("a group in Multicolor because of paint, in the STEP export (real kernels)", () => {
  it("writes a painted body with a face pushed out as one solid, as without the paint", async () => {
    const painted = await pushed({ paint });
    expect(painted.multicolor).toBe(true);
    const file = await exported(painted);
    expect(file.solids).toBe(1);
    expect(file.volume).toBeCloseTo(PUSHED_VOLUME, 2);
    expect((await exported(await pushed())).solids).toBe(1);
  });

  it("stays one solid with a hole cut into it, and when it goes into another group", async () => {
    const painted = await pushed({ paint });
    const cut = await exported(await grouped([painted, hole()]));
    expect(cut.solids).toBe(1);
    expect(cut.volume).toBeCloseTo(PUSHED_VOLUME - 4 * 4 * 26, 2);
    expect((await exported(await grouped([painted, box("beside", 25)]))).solids).toBe(1);
  });

  it("keeps its touching parts apart once Multicolor is switched on by hand", async () => {
    const painted = await pushed({ paint });
    const byHand = { ...painted, ...multicolorByHand(false), ...multicolorByHand(true) };
    expect((await exported(byHand)).solids).toBe(2);
    // Cut or grouped on, it is still that group.
    expect((await exported(await grouped([byHand, hole()]))).solids).toBe(2);
  });

  it("joins only what has one colour, each body in its own", async () => {
    const group = await grouped([box("a", 0, { paint }), box("b", 5), box("c", 15, { color: BLUE })]);
    const file = await exported(group);
    expect(file.solids).toBe(2);
    expect(file.volume).toBeCloseTo(1500 + 1000, 2);
    expect(file.colors).toBe(2);
  });

  it("has as many solids as without the paint where the parts show their colours anyway, and joins an old group as without it", async () => {
    const pair = [box("a", 0), box("b", 5)];
    const bundle = { ...groupedShape(pair)!, id: "bundle", groupOperation: "bundle" } as WorkplaneShape;
    const twoColors = { ...bundle, groupedShapes: bundle.groupedShapes!.map((part, index) => (index ? { ...part, color: BLUE } : part)) } as WorkplaneShape;
    const old = { ...groupedShape(pair)!, id: "old", multicolor: undefined } as WorkplaneShape;
    const cases: [number, (extra: Partial<WorkplaneShape>) => WorkplaneShape[]][] = [
      [4, (extra) => [bundle, box("c", 15, extra), box("d", 20)]],
      [3, (extra) => [bundle, box("c", 15, extra), box("d", 20), hole()]],
      [4, (extra) => [twoColors, box("c", 15, extra), box("d", 20), hole()]],
      [2, (extra) => [box("c", 0, extra), box("d", 5), box("hidden", 40, { hidden: true })]],
      [1, (extra) => [old, box("c", 10, extra)]],
    ];
    for (const [solids, parts] of cases) {
      for (const extra of [{}, { paint }]) expect((await exported(await grouped(parts(extra)))).solids).toBe(solids);
    }
  });

  it("keeps the parts of a bundle and of a group set to Multicolor by hand inside it apart", async () => {
    const pair = [box("a", 0), box("b", 5)];
    const inner = { ...groupedShape(pair)!, id: "inner", multicolor: true } as WorkplaneShape;
    const bundle = { ...groupedShape(pair)!, id: "bundle", groupOperation: "bundle" } as WorkplaneShape;
    const outer = (part: WorkplaneShape) => ({ ...groupedShape([part, box("far", 10, { paint })])!, multicolor: true, multicolorFromPaint: true }) as WorkplaneShape;
    expect((await exported(outer(inner))).solids).toBe(3);
    expect((await exported(outer(bundle))).solids).toBe(3);
    // In a group of one colour they are one body, as before.
    expect((await exported({ ...outer(inner), multicolor: false })).solids).toBe(1);
  });
});
