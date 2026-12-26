import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import manifoldModule from "manifold-3d";
import type { ManifoldSolid } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { buildGroupedShapeFromSelection, shapeToManifoldSolid } from "@/lib/editorBooleans";
import { canonicalizeShape } from "@/lib/workplaneShapes";

(globalThis as unknown as { window: unknown }).window = {
  location: { href: pathToFileURL(resolve("apps/web/public") + "/").href },
};

const kernel = vi.hoisted(() => ({ runtime: null as unknown }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: async () => kernel.runtime,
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
        const instance = await OcctKernel.init({ wasm });
        raw = instance;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(instance));
        return brep;
      })()),
  };
});

let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let brepApi: Awaited<ReturnType<typeof import("@/lib/brepKernel").loadBrepWithOcct>>;
let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  brepApi = await loadBrepWithOcct();
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  kernel.runtime = runtime;
});

function shape(id: string, kind: WorkplaneShape["kind"], fields: Partial<WorkplaneShape>) {
  return canonicalizeShape({
    id,
    name: id,
    kind,
    color: "#888888",
    x: 0,
    z: 0,
    elevation: 0,
    size: 10,
    width: 10,
    depth: 10,
    height: 10,
    rotation: 0,
    ...fields,
  } as WorkplaneShape);
}

const makeGroup = async (parts: WorkplaneShape[]) => (await buildGroupedShapeFromSelection(parts, 500_000)).group!;
const stretchUnevenly = (group: WorkplaneShape, fields: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({
    ...group,
    width: group.width! * 1.5,
    depth: group.depth! * 0.8,
    height: group.height * 1.1,
    ...fields,
  });

function manifoldVolume(target: WorkplaneShape): number {
  const created: ManifoldSolid[] = [];
  const solid = shapeToManifoldSolid(runtime, target, created)!;
  const value = solid.volume();
  new Set([...created, solid]).forEach((one) => one.delete());
  return value;
}

async function stepVolume(target: WorkplaneShape): Promise<number> {
  const result = await exportShapesToStep([target]);
  expect(result.skipped).toEqual([]);
  const back = await brepApi.importSTEP(result.blob);
  const measured = back.ok ? brepApi.measureVolume(back.value) : null;
  return measured?.ok ? measured.value : Number.NaN;
}

const relDiff = (a: number, b: number) => Math.abs(a - b) / Math.max(1e-9, Math.abs(b));

describe("unevenly stretched hole-only group keeps hole-dependent geometry in STEP export", () => {
  const host = () => shape("host", "box", { width: 38, depth: 38, size: 38, height: 12 });

  it("preserves corner reliefs on a rotated box hole inside a stretched hole-only group", async () => {
    const tool = stretchUnevenly(
      await makeGroup([
        shape("pocket", "box", {
          width: 10,
          depth: 8,
          size: 10,
          height: 16,
          x: -4,
          rotation: 35,
          cornerRelief: 3,
          hole: true,
        }),
        shape("aux", "cylinder", { x: 8, width: 5, depth: 5, size: 5, height: 16, hole: true }),
      ]),
      { hole: true, elevation: -2 },
    );
    const cut = await makeGroup([host(), tool]);
    const drawn = manifoldVolume(cut);
    const step = await stepVolume(cut);
    expect(relDiff(step, drawn)).toBeLessThan(0.005);
  }, 60_000);

  it("preserves a drill point on a cylinder hole inside a stretched hole-only group", async () => {
    const tool = stretchUnevenly(
      await makeGroup([
        shape("drill", "cylinder", {
          width: 12,
          depth: 12,
          size: 12,
          height: 8,
          x: -5,
          drillPointAngle: 118,
          hole: true,
        }),
        shape("aux", "box", { x: 8, width: 6, depth: 5, size: 6, height: 8, rotation: 35, hole: true }),
      ]),
      { hole: true, elevation: 6 },
    );
    const cut = await makeGroup([host(), tool]);
    const drawn = manifoldVolume(cut);
    const step = await stepVolume(cut);
    expect(relDiff(step, drawn)).toBeLessThan(0.005);
  }, 60_000);

  it("keeps a screw boss hole as a pocket rather than a solid boss inside a stretched hole-only group", async () => {
    const tool = stretchUnevenly(
      await makeGroup([
        shape("boss", "screwBoss", {
          width: 10,
          depth: 10,
          size: 10,
          height: 10,
          x: -5,
          screwBossFastener: "heatInsert",
          screwBossSize: "M3",
          screwBossGussets: 4,
          hole: true,
        }),
        shape("aux", "box", { x: 8, width: 6, depth: 6, size: 6, height: 10, rotation: 35, hole: true }),
      ]),
      { hole: true, elevation: 2 },
    );
    const cut = await makeGroup([host(), tool]);
    const drawn = manifoldVolume(cut);
    const step = await stepVolume(cut);
    expect(relDiff(step, drawn)).toBeLessThan(0.005);
  }, 60_000);

  it("does not split a tube hole's bore against sibling holes inside a stretched hole-only group", async () => {
    const tool = stretchUnevenly(
      await makeGroup([
        shape("tubeHole", "tube", {
          width: 14,
          depth: 14,
          size: 14,
          height: 16,
          wallThickness: 2,
          tubeBoreHole: true,
          hole: true,
        }),
        shape("barHole", "box", { width: 12, depth: 6, size: 12, height: 16, rotation: 35, hole: true }),
      ]),
      { hole: true, elevation: -2 },
    );
    const cut = await makeGroup([host(), tool]);
    const drawn = manifoldVolume(cut);
    const step = await stepVolume(cut);
    expect(relDiff(step, drawn)).toBeLessThan(0.005);
  }, 60_000);

  it("preserves corner reliefs inside a nested stretched hole-only group", async () => {
    const inner = await makeGroup([
      shape("innerPocket", "box", {
        width: 10,
        depth: 8,
        size: 10,
        height: 16,
        rotation: 25,
        cornerRelief: 3,
        hole: true,
      }),
      shape("innerAux", "box", { x: 9, width: 4, depth: 4, size: 4, height: 16, hole: true }),
    ]);
    const outer = stretchUnevenly(
      await makeGroup([
        { ...inner, rotation: 20, hole: true },
        shape("outerAux", "box", { x: -12, width: 4, depth: 4, size: 4, height: 16, hole: true }),
      ]),
      { hole: true, elevation: -2 },
    );
    const cut = await makeGroup([host(), outer]);
    const drawn = manifoldVolume(cut);
    const step = await stepVolume(cut);
    expect(relDiff(step, drawn)).toBeLessThan(0.005);
  }, 60_000);
});
