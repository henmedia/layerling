import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import path, { dirname, join } from "node:path";
import manifoldModule from "manifold-3d";
import { groupedShape, visibleExportShapes } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { stepSkipNote } from "@/lib/stepSkipNote";
import { canonicalizeShape, withHoleMode } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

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

let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);

  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

function makeAsset(kind: string, x: number, z: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.kind === kind);
  if (!asset) throw new Error(`Unknown asset: ${kind}`);
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x, z }), ...extra });
}

describe("Audit gp48-55: STEP skip names for deformed bundles", () => {
  it("reports both distinct twisted bundles when they share the same name", async () => {
    const other = makeAsset("box", -60, 0, { name: "OtherBox", width: 20, depth: 20, height: 20 });
    const makeTwisted = (x: number, id: string) => canonicalizeShape({
      ...groupedShape([
        makeAsset("box", x, 0, { name: "InnerBoxA", width: 16, depth: 16, height: 30 }),
        makeAsset("box", x + 18, 0, { name: "InnerBoxB", width: 16, depth: 16, height: 30 }),
        makeAsset("cylinder", x + 9, 0, { name: "InnerHole", width: 8, depth: 8, height: 34, elevation: -2, hole: true }),
      ])!,
      id,
      name: "Group",
      groupOperation: "bundle",
      extrudeTwist: 45,
    });
    const b1 = makeTwisted(0, "twisted-bundle-1");
    const b2 = makeTwisted(50, "twisted-bundle-2");

    const expanded = visibleExportShapes([other, b1, b2], { keepExact: true }).visible;
    const out = await exportShapesToStep(expanded);
    expect(out.exportedCount).toBe(1);
    expect(out.skipped.length).toBe(2);
    expect(out.skipped.every((entry) => entry.name === "Group" && entry.code === "twist")).toBe(true);
  });

  it("reports a twisted hole bundle once under its own name instead of its inner part names", async () => {
    const host = makeAsset("box", 0, 0, { name: "HostBox", width: 50, depth: 50, height: 30 });
    const holeBundle = canonicalizeShape(withHoleMode({
      ...groupedShape([
        makeAsset("box", -5, 0, { name: "HolePartA", width: 10, depth: 10, height: 34, elevation: -2 }),
        makeAsset("box", 5, 0, { name: "HolePartB", width: 10, depth: 10, height: 34, elevation: -2 }),
      ])!,
      name: "TwistedHoleBundle",
      groupOperation: "bundle",
      extrudeTwist: 45,
    }, true));

    const scene = [host, holeBundle];
    const expanded = visibleExportShapes(scene, { keepExact: true }).visible;
    const out = await exportShapesToStep(expanded);
    expect(out.exportedCount).toBe(1);
    expect(out.skipped.length).toBe(1);
    expect(out.skipped[0]!.name).toBe("TwistedHoleBundle");
    expect(out.skipped[0]!.code).toBe("hole");
    const note = stepSkipNote(out.skipped, scene);
    expect(note).toContain("TwistedHoleBundle");
    expect(note).not.toContain("HolePartA");
    expect(note).not.toContain("HolePartB");
  });
});
