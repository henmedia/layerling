import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import type { WorkplaneShape } from "@/types/layerling";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { lidForShapes, normalizeLidOptions } from "@/lib/lidTool";
import { sceneShape } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";

/*
 * Tools such as Make lid (slide grooves, click-bump dimples, handle notches, hinge cuts) create
 * importedMesh shapes with `hole: true`. STEP export previously skipped every mesh hole without
 * trying `buildMeshMadeExact`, omitting their cuts from the STEP file.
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
let kernel: NonNullable<ReturnType<typeof import("@/lib/brepKernel").occtKernel>>;

beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  kernel = occtKernel()!;
});

function drawnVolume(shape: WorkplaneShape) {
  const { vertices, faces } = meshForShape(shape);
  return Math.abs(
    faces.reduce((sum, [p, q, r]) => {
      const a = vertices[p], b = vertices[q], c = vertices[r];
      return sum + (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    }, 0),
  );
}

async function hollowBox(): Promise<WorkplaneShape> {
  const outer = sceneShape({ id: "hb-o", name: "Outer", kind: "box", color: "#4f7fa8", x: 0, z: 0, elevation: 0, width: 50, depth: 40, height: 24 });
  const cavity = sceneShape({ id: "hb-h", name: "Cavity", kind: "box", color: "#4f7fa8", hole: true, x: 0, z: 0, elevation: 2.5, width: 45, depth: 35, height: 24 });
  const built = await buildGroupedShapeFromSelection([outer, cavity], 2_000_000);
  return canonicalizeShape({ ...built.group!, id: "hbox", name: "HollowBox" });
}

describe("STEP export cuts exact mesh holes (Audit gp8-02)", () => {
  it("cuts slide-lid grooves into the box in STEP without skipping", async () => {
    const box = await hollowBox();
    const res = await lidForShapes([box], normalizeLidOptions({ type: "slide" }));
    expect(res.error).toBeUndefined();
    expect(res.slide?.cuts).toBeDefined();
    const grouped = await buildGroupedShapeFromSelection([box, res.slide!.cuts], 2_000_000);
    expect(grouped.group).not.toBeNull();
    const body = canonicalizeShape({ ...grouped.group!, name: "SlottedBox" });

    const { blob, exportedCount, skipped } = await exportShapesToStep([body]);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBe(1);
    const read = kernel.importStep(await blob.text());
    const drawn = drawnVolume(body);
    // The plain cut left a body the kernel calls broken here.
    expect(kernel.isValid(read)).toBe(true);
    expect(kernel.subShapeCount(read, "solid")).toBe(1);
    expect(Math.abs(kernel.getVolume(read) - drawn) / drawn).toBeLessThan(0.005);
  });

  it("cuts click-bump dimples into the box in STEP without skipping", async () => {
    const box = await hollowBox();
    const res = await lidForShapes([box], normalizeLidOptions({ type: "plug", clickBumps: true }));
    expect(res.error).toBeUndefined();
    expect(res.clickBumps?.dimples).toBeDefined();
    const grouped = await buildGroupedShapeFromSelection([box, res.clickBumps!.dimples], 2_000_000);
    expect(grouped.group).not.toBeNull();
    const body = canonicalizeShape({ ...grouped.group!, name: "DimpledBox" });

    const { blob, exportedCount, skipped } = await exportShapesToStep([body]);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBe(1);
    const read = kernel.importStep(await blob.text());
    const drawn = drawnVolume(body);
    expect(kernel.isValid(read)).toBe(true);
    expect(kernel.subShapeCount(read, "solid")).toBe(1);
    expect(Math.abs(kernel.getVolume(read) - drawn) / drawn).toBeLessThan(0.005);
  });
});
