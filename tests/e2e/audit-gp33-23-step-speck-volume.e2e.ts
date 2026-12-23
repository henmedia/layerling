import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import manifoldModule from "manifold-3d";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { canonicalizeShape } from "@/lib/workplaneShapes";

/*
 * Audit gp33-23: the check for specks (#2792) took the exact volume of every body, and brepjs's measureVolume the centre of
 * mass with it. Over the free-form faces of an unevenly resized group the kernel needs seconds for each: 24 holes in a plate
 * took 6.9 s, 2.0 s without. A rough mesh shows that such a body is no speck; only where it leaves a doubt is the volume asked.
 */
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

/** What the kernel was asked: volumes of the finished plate (six faces and its holes; a hole alone has three), and centres of mass. */
const asked = vi.hoisted(() => ({ plateVolumes: 0, centres: 0, smallest: Infinity }));

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: OcctKernel | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () => (ready ??= (async () => {
      const kernel = await OcctKernel.init({ wasm });
      // Counted at the raw kernel: brepjs asks it past the wrapper.
      const inner = kernel.getRawKernel() as unknown as { getVolume(id: number): number; getCenterOfMass(id: number): unknown; subShapeCount(id: number, kind: string): number };
      const [volume, centre] = [inner.getVolume.bind(inner), inner.getCenterOfMass.bind(inner)];
      inner.getVolume = (id) => {
        if (inner.subShapeCount(id, "face") > 6) asked.plateVolumes += 1;
        const found = volume(id);
        if (found !== 0) asked.smallest = Math.min(asked.smallest, Math.abs(found));
        return found;
      };
      inner.getCenterOfMass = (id) => {
        asked.centres += 1;
        return centre(id);
      };
      raw = kernel;
      brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
      return brep;
    })()),
  };
});

function freeform(kernel: OcctKernel, shape: ShapeHandle) {
  return kernel.getSubShapes(shape, "face").some((face) => !["plane", "cylinder", "cone", "sphere", "torus"].includes(kernel.surfaceType(face)));
}

let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let kernel: OcctKernel;

beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  kernel = occtKernel()!;
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

beforeEach(() => {
  Object.assign(asked, { plateVolumes: 0, centres: 0, smallest: Infinity });
});

const body = (id: string, kind: WorkplaneShape["kind"], width: number, height: number, more: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  id, name: id, kind, color: "#d97706", x: 0, z: 0, elevation: 0, size: width, width, depth: width, height, rotation: 0, ...more,
} as WorkplaneShape);
const group = async (parts: WorkplaneShape[]) => (await buildGroupedShapeFromSelection(parts, 1_000_000)).group!;
const stretched = (shape: WorkplaneShape, x: number, z: number) => canonicalizeShape({
  ...shape, width: shape.width * x, depth: shape.depth * z, size: Math.max(shape.width * x, shape.depth * z),
});
/** The solids of a file by volume, and whether one has free-form faces. */
const solidsIn = (text: string) => {
  const solids = kernel.getSubShapes(kernel.importStep(text), "solid");
  return { volumes: solids.map((solid) => Math.abs(kernel.getVolume(solid))).sort((a, b) => a - b), freeform: solids.some((solid) => freeform(kernel, solid)) };
};
const drilled = () => group([
  body("plate", "box", 40, 6),
  ...[-12, 0, 12].map((x) => body(`hole${x}`, "cylinder", 5, 20, { hole: true, x, elevation: -5 })),
]);

describe("the speck check of the STEP export asks for no volume it can do without (audit gp33-23)", () => {
  it("does not measure the free-form body of an unevenly resized group", async () => {
    const { blob, exportedCount, skipped } = await exportShapesToStep([stretched(await drilled(), 1.5, 1.2)]);
    const counts = { ...asked };
    expect(skipped).toEqual([]);
    expect(exportedCount).toBe(1);
    const file = solidsIn(await blob.text());
    expect(file.freeform).toBe(true);
    expect(file.volumes).toHaveLength(1);
    // The plate less three holes, both stretched by 1.5 x 1.2.
    expect(file.volumes[0] / ((40 * 40 - 3 * Math.PI * 2.5 ** 2) * 6 * 1.8)).toBeCloseTo(1, 3);
    expect([counts.plateVolumes, counts.centres]).toEqual([0, 0]);
  }, 60_000);

  it("asks for the volume without the centre of mass where it does measure", async () => {
    const { exportedCount } = await exportShapesToStep([await drilled()]);
    expect(exportedCount).toBe(1);
    expect(asked.plateVolumes).toBeGreaterThan(0);
    expect(asked.centres).toBe(0);
  }, 60_000);

  it("still leaves out a free-form speck beside a real body", async () => {
    // An ellipse of 0.084 x 0.06 mm, 0.06 mm tall: 0.00024 mm3.
    const speck = stretched(await group([body("a", "cylinder", 0.06, 0.06), body("b", "cylinder", 0.06, 0.06)]), 1.4, 1);
    const { blob, exportedCount } = await exportShapesToStep([body("cube", "box", 10, 10), { ...speck, x: 30 }]);
    expect(exportedCount).toBe(1);
    expect(solidsIn(await blob.text()).volumes.map((volume) => Math.round(volume))).toEqual([1000]);
  }, 60_000);

  it.each([[1, 1], [1.5, 1.2]])("takes out the speck a hole left of a corner, in the same part, stretched by %s x %s", async (x, z) => {
    // A slot across the corner of a 40 mm plate, 0.005 mm short of its tip: 0.0002 mm3 stay behind it.
    const at = (20 * Math.SQRT2 - 0.005 - 2) / Math.SQRT2;
    const slot = body("slot", "box", 4, 20, { hole: true, depth: 60, x: at, z: -at, rotation: 45, elevation: -5 });
    const { blob, exportedCount } = await exportShapesToStep([stretched(await group([body("plate", "box", 40, 8), slot]), x, z)]);
    expect(asked.smallest).toBeLessThan(0.001);
    expect(exportedCount).toBe(1);
    const { volumes } = solidsIn(await blob.text());
    expect(volumes).toHaveLength(1);
    expect(volumes[0]).toBeGreaterThan(12_000 * x * z);
  }, 60_000);

  it("keeps a free-form body so thin that a rough mesh leaves a doubt", async () => {
    const disc = stretched(await group([body("a", "cylinder", 8, 0.05), body("b", "cylinder", 8, 0.05)]), 1.4, 1);
    const { blob, exportedCount } = await exportShapesToStep([body("cube", "box", 10, 10), { ...disc, x: 30 }]);
    expect(exportedCount).toBe(2);
    expect(solidsIn(await blob.text()).volumes[0]).toBeCloseTo(Math.PI * 16 * 1.4 * 0.05, 2);
  }, 60_000);
});
