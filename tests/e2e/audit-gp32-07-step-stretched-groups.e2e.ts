import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import manifoldModule from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { buildGroupedShapeFromSelection, shapeToManifoldSolid } from "@/lib/editorBooleans";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { CORRUGATED_TYPES } from "@/lib/corrugatedSheet";
import { canonicalizeShape } from "@/lib/workplaneShapes";

/*
 * A resized group goes into the STEP file as it is drawn. Its parts keep measures in millimetres (a tube's wall, a
 * bore's depth, a frame's bars) when they are opened, so an evenly enlarged tube hole was 28 % too small in the file.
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
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () => (ready ??= (async () => {
      raw = await OcctKernel.init({ wasm });
      brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(raw));
      return brep;
    })()),
  };
});

let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let brepApi: Awaited<ReturnType<typeof import("@/lib/brepKernel").loadBrepWithOcct>>;
let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  brepApi = await (await import("@/lib/brepKernel")).loadBrepWithOcct();
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const body = (kind: WorkplaneShape["kind"], more: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  id: `${kind}-1`, name: kind, kind, color: "#d97706", x: 0, z: 0, elevation: 0, size: 60, width: 60, depth: 60, height: 20, rotation: 0, ...more,
} as WorkplaneShape);
const asset = (id: string, more: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  ...makeShapeFromAsset(libraryShapeAssets.find((each) => each.id === id)!, { x: 0, z: 0, elevation: 0 }), id: `${id}-1`, ...more,
} as WorkplaneShape);
const group = async (parts: WorkplaneShape[]) => (await buildGroupedShapeFromSelection(parts, 1_000_000)).group!;
const stretched = (shape: WorkplaneShape, x: number, y: number, z: number, more: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  ...shape, width: shape.width * x, depth: shape.depth * z, height: shape.height * y, size: Math.max(shape.width * x, shape.depth * z), ...more,
});
const drawnOf = (shape: WorkplaneShape) => {
  const solid = shapeToManifoldSolid(runtime, shape, [])!;
  const box = solid.boundingBox();
  const result = { volume: solid.volume(), size: [0, 1, 2].map((axis) => box.max[axis] - box.min[axis]).sort((a, b) => a - b) };
  solid.delete();
  return result;
};
const inFile = async (shape: WorkplaneShape, leftOut: string[] = []) => {
  const { blob, skipped } = await exportShapesToStep([shape]);
  expect(skipped.map((each) => each.name)).toEqual(leftOut);
  const read = await brepApi.importSTEP(blob);
  if (!read.ok) throw new Error("STEP not readable");
  const volume = brepApi.measureVolume(read.value as Parameters<typeof brepApi.measureVolume>[0]);
  const box = brepApi.getBounds(read.value);
  return {
    volume: volume.ok ? volume.value : NaN,
    size: [box.xMax - box.xMin, box.yMax - box.yMin, box.zMax - box.zMin].sort((a, b) => a - b),
    text: await blob.text(),
  };
};
/** The hole is compared, not the plate: in the plate's volume a wrong hole hardly shows. */
const expectAsDrawn = async (shape: WorkplaneShape, plate: number, tolerance = 0.01) => {
  const drawn = drawnOf(shape);
  const file = await inFile(shape);
  expect(Math.abs(file.volume - drawn.volume) / Math.abs(plate - drawn.volume)).toBeLessThan(tolerance);
  file.size.forEach((side, axis) => expect(side).toBeCloseTo(drawn.size[axis], 1));
  return file;
};

describe("a resized group in the STEP file is the group as drawn", () => {
  for (const id of ["tube", "counterbore", "keyhole", "sector", "windowFrame", "crescent", "arrow"]) {
    it(`${id} as a hole, stretched evenly and unevenly`, async () => {
      const hole = asset(id, { hole: true });
      const [width, depth, height] = [hole.width + 20, hole.depth + 20, hole.height + 4];
      const cut = await group([body("box", { width, depth, height, size: Math.max(width, depth) }), hole]);
      for (const [x, y, z] of [[1, 1, 1], [1.5, 1.5, 1.5], [0.7, 0.7, 0.7], [1.5, 0.7, 1.4]]) {
        await expectAsDrawn(stretched(cut, x, y, z), width * depth * height * x * y * z);
      }
    }, 60000);
  }

  // Antigravity's second round on Discussion #3039: opened, a slotted bar made wider got round bores, a hole kept its clearance in mm.
  it("a profile bar, slotted and as a hole with a clearance", async () => {
    const bar = (more: Partial<WorkplaneShape>) => canonicalizeShape({ ...makeShapeFromAsset(toolbarShapeAssets.find((each) => each.kind === "profileBar")!, { x: 0, z: 0, elevation: 0 }, { profileBarType: more.profileBarType, depth: 60 }), id: "bar", ...more } as WorkplaneShape);
    const slotted = await group([bar({ profileBarType: "slotted" }), body("box", { x: 30, width: 20, depth: 60, height: 20 })]);
    const full = 2 * 20 * 60 * 20;
    for (const [x, y, z] of [[1, 1, 1], [2, 1, 1], [2, 2, 2]]) await expectAsDrawn(stretched(slotted, x, y, z), full * x * y * z);
    const cut = await group([body("box", { width: 30, depth: 60, height: 30 }), bar({ profileBarType: "i", hole: true, profileBarClearance: 1, elevation: 5 })]);
    for (const by of [1, 2]) await expectAsDrawn(stretched(cut, by, by, by), 30 * 60 * 30 * by ** 3);
  }, 60000);

  // Discussion #2824: alone, with a hole in it, and stretched, where it stays a sheet only evenly.
  it("a corrugated sheet of every type, whole and with a hole", async () => {
    for (const type of CORRUGATED_TYPES) {
      const sheet = canonicalizeShape({ ...makeShapeFromAsset(toolbarShapeAssets.find((each) => each.kind === "corrugatedSheet")!, { x: 0, z: 0, elevation: 0 }, { corrugatedType: type }), id: "sheet" } as WorkplaneShape);
      const text = await (await exportShapesToStep([sheet])).blob.text();
      expect(text.includes("CYLINDRICAL_SURFACE"), type).toBe(type === "wave");
      const drilled = await group([sheet, body("cylinder", { width: 6, depth: 6, size: 6, x: 9, elevation: -5, hole: true })]);
      for (const [x, y, z] of [[1, 1, 1], [2, 2, 2]]) await expectAsDrawn(stretched(drilled, x, y, z), 60 * 60 * 3 * x * y * z);
    }
  }, 60000);

  it("holds for a turned and mirrored group, a group in a group, and a group of holes", async () => {
    const plate = body("box", { width: 90, depth: 70, height: 24, size: 90 });
    const tube = asset("tube", { hole: true, x: 12, z: 6 });
    const full = 90 * 70 * 24;
    const cut = await group([plate, tube]);
    await expectAsDrawn(stretched(cut, 1.5, 1.5, 1.5, { rotation: 30, rotationX: 20, rotationZ: 10, mirrorX: true, elevation: 40 }), full * 1.5 ** 3);
    const nested = await group([cut, body("box", { id: "foot", width: 10, depth: 10, height: 10, size: 10, x: 50, z: 0 })]);
    const outer = drawnOf(nested).volume + (full - drawnOf(cut).volume);
    await expectAsDrawn(stretched(nested, 1.4, 1.4, 1.4), outer * 1.4 ** 3);
    await expectAsDrawn(stretched(nested, 1.4, 0.8, 1.2), outer * 1.4 * 0.8 * 1.2, 0.02);
    // A resized group cut again inside another: the editor opens one of holes or of solids only, and keeps one with a mesh.
    const wide = body("box", { id: "big", width: 160, depth: 120, height: 40, size: 160 });
    await expectAsDrawn(await group([wide, stretched(await group([plate, tube]), 1.3, 1.3, 1.3, { hole: true })]), 160 * 120 * 40);
    const solids = await group([asset("tube", { id: "ring" }), body("box", { id: "bar", width: 40, depth: 6, height: 4, size: 40 })]);
    // Cut at its own size and resized afterwards, the group of solids inside is stretched with the rest.
    await expectAsDrawn(stretched(await group([solids, body("cylinder", { id: "bore", hole: true, width: 8, depth: 8, height: 60, size: 8, x: 20 })]), 1.5, 1.5, 1.5), 0, 0.01);
    const alone = stretched(solids, 1.5, 1.5, 1.5);
    await expectAsDrawn(alone, 0, 0.01);
    await expectAsDrawn(await group([alone, body("cylinder", { id: "drill", hole: true, width: 8, depth: 8, height: 60, size: 8, x: 20 })]), 0, 0.01);
    const holes = stretched(await group([tube, asset("counterbore", { hole: true, x: -20 })]), 1.3, 1.3, 1.3);
    await expectAsDrawn(await group([body("box", { id: "big", width: 130, depth: 90, height: 40, size: 130 }), holes]), 130 * 90 * 40);
  }, 60000);

  it("keeps true cylinders and planes where it can", async () => {
    const plate = body("box", { width: 90, depth: 70, height: 24, size: 90 });
    const tube = await inFile(stretched(await group([plate, asset("tube", { hole: true })]), 1.5, 1.5, 1.5));
    expect(tube.text).toContain("CYLINDRICAL_SURFACE");
    expect(tube.text).not.toContain("B_SPLINE_SURFACE");
    // Parts whose box says everything are opened as before, also stretched unevenly.
    const plain = await inFile(stretched(await group([plate, body("box", { id: "slot", hole: true, width: 20, depth: 30, height: 30, size: 30 })]), 1.5, 0.7, 1.4));
    expect(plain.text).not.toContain("B_SPLINE_SURFACE");
  }, 60000);

  it("writes a tube whose bore cuts, a thread beside a tube and a torus, stretched any way", async () => {
    const plate = body("box", { width: 90, depth: 70, height: 24, size: 90 });
    const full = 90 * 70 * 24;
    const bored = await group([plate, asset("tube", { tubeBoreHole: true, height: 60 })]);
    for (const [x, y, z] of [[1.5, 1.5, 1.5], [1.5, 0.7, 1.4], [1.1, 1, 1], [1, 1.4, 1], [0.6, 0.6, 0.6], [0.8, 1, 0.7]]) {
      const drawn = drawnOf(stretched(bored, x, y, z)).volume;
      expect(Math.abs((await inFile(stretched(bored, x, y, z))).volume / drawn - 1)).toBeLessThan(0.005);
    }
    const threaded = await group([plate, asset("thread", { id: "th", hole: true, x: -20 }), asset("tube", { hole: true, x: 20 })]);
    await expectAsDrawn(stretched(threaded, 1.5, 1.5, 1.5), full * 1.5 ** 3, 0.02);
    await expectAsDrawn(stretched(await group([plate, asset("torus", { hole: true })]), 1.4, 0.8, 1.2), full * 1.4 * 0.8 * 1.2, 0.02);
    await expectAsDrawn(stretched(await group([plate, asset("counterbore", { hole: true })]), 1, 1, 1.5), full * 1.5, 0.02);
  }, 60000);

  it("follows the editor through groups in groups", async () => {
    const bar = body("box", { id: "bar", width: 40, depth: 6, height: 4, size: 40 });
    // One colour throughout: a group in several is taken apart when it is grouped again (withMulticolorGroupsOpened).
    const inner = stretched(await group([asset("tube", { color: bar.color }), bar]), 1.5, 1.5, 1.5);
    const middle = await group([inner, { ...bar, id: "bar2", z: 25 }]);
    const drill = body("cylinder", { id: "drill", hole: true, width: 8, depth: 8, height: 60, size: 8, x: 20 });
    await expectAsDrawn(await group([middle, body("box", { id: "post", width: 6, depth: 6, height: 40, size: 6, x: -40 }), drill]), 0);
    const holes = stretched(await group([asset("tube", { hole: true }), asset("counterbore", { hole: true, x: 25 })]), 1.5, 1.5, 1.5);
    const deeper = await group([holes, body("cylinder", { id: "pin", hole: true, width: 6, depth: 6, height: 60, size: 6, x: -30 })]);
    await expectAsDrawn(await group([body("box", { width: 120, depth: 90, height: 40, size: 120 }), deeper]), 120 * 90 * 40, 0.02);
  }, 60000);

  it("cuts right with a tube and a bar that cross, and through a group resized twice", async () => {
    const plate = body("box", { width: 90, depth: 70, height: 24, size: 90 });
    const cross = await group([plate, asset("tube", { hole: true }), body("box", { id: "slot", hole: true, width: 40, depth: 6, height: 40, size: 40 })]);
    for (const [x, y, z] of [[1.5, 0.7, 1.4], [1.3, 1, 0.8]]) {
      const drawn = drawnOf(stretched(cross, x, y, z)).volume;
      expect(Math.abs((await inFile(stretched(cross, x, y, z))).volume / drawn - 1)).toBeLessThan(0.005);
    }
    const ring = stretched(await group([asset("tube"), body("box", { id: "bar", width: 40, depth: 6, height: 4, size: 40 })]), 1.5, 1.5, 1.5);
    const cut = await group([ring, body("cylinder", { id: "drill", hole: true, width: 8, depth: 8, height: 60, size: 8, x: 20 })]);
    for (const by of [1, 1.3, 0.8]) await expectAsDrawn(stretched(cut, by, by, by), 0);
  }, 60000);

  it("turns only the parts that need it into free-form faces", async () => {
    const parts = [body("box", { width: 120, depth: 90, height: 12, size: 120 }), asset("countersink", { hole: true }),
      ...[-40, 40].map((x) => body("cylinder", { id: `c${x}`, hole: true, width: 10, depth: 10, height: 30, size: 10, x }))];
    const { text } = await inFile(stretched(await group(parts), 1, 1.4, 1));
    expect(text).toContain("CYLINDRICAL_SURFACE");
    expect(text.match(/=\s*PLANE\(/g)!.length).toBeGreaterThanOrEqual(6);
  }, 60000);

  it("keeps exact faces where the drawn mesh is only coarser than the body", async () => {
    // The drawn sphere is about 1 % smaller than the exact one, whichever way the group is built.
    const parts = [body("box", { width: 30, depth: 30, height: 12, size: 30 }), body("sphere", { id: "ball", width: 40, depth: 40, height: 40, size: 40, x: 28 }),
      asset("tube", { hole: true, width: 14, depth: 14, height: 30, size: 14, x: -4 })];
    const grouped = stretched(await group(parts), 1, 1.4, 1);
    const { text, volume } = await inFile(grouped);
    expect(Math.abs(volume / drawnOf(grouped).volume - 1)).toBeGreaterThan(0.005);
    expect(text.match(/=\s*PLANE\(/g)?.length ?? 0).toBeGreaterThanOrEqual(5);
  }, 60000);

  it("keeps what a hole only has as a hole when its group was resized", async () => {
    const plate = body("box", { width: 90, depth: 70, height: 40, size: 90 });
    const tube = asset("tube", { hole: true, x: -18 });
    for (const other of [
      body("cylinder", { id: "drill", hole: true, width: 14, depth: 14, height: 20, size: 14, x: 20, elevation: 8, drillPointAngle: 90 }),
      body("box", { id: "pocket", hole: true, width: 20, depth: 20, height: 20, size: 20, x: 20, cornerRelief: 5 }),
    ]) {
      const holes = stretched(await group([tube, other]), 1.3, 1.3, 1.3);
      const pin = body("cylinder", { id: "pin", hole: true, width: 4, depth: 4, height: 90, size: 4, x: 38, z: 28 });
      await expectAsDrawn(await group([plate, await group([holes, pin])]), 90 * 70 * 40, 0.02);
    }
  }, 60000);

  it("mends a wrong cut also where another part is left out", async () => {
    const parts = [body("box", { width: 90, depth: 70, height: 24, size: 90 }), asset("tube", { hole: true }), body("box", { id: "slot", hole: true, width: 40, depth: 6, height: 40, size: 40 })];
    const alone = await inFile(stretched(await group(parts), 1.5, 0.7, 1.4));
    // A Nordic Hook with rounded outer edges has no exact body.
    const hook = asset("skadis", { x: 150, skadisRound: 0.5 });
    const both = stretched(await group([...parts, hook]), 1.5, 0.7, 1.4);
    expect(Math.abs((await inFile(both, [hook.name])).volume / alone.volume - 1)).toBeLessThan(0.002);
  }, 60000);
});
