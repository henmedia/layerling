import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";
import { clearUnplacedMeshCache, getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { forgetManifoldRuntime, loadedManifoldRuntime, madeToKeep, manifoldFaults, measuredForView } from "@/lib/manifoldHandle";
import { pictureFrameSettingsPatch } from "@/lib/pictureFrameEdit";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);

const frame = (artWidth: number): WorkplaneShape => {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "pictureFrame")!;
  const shape = makeShapeFromAsset(asset, 0);
  return { ...shape, pictureFrame: { ...shape.pictureFrame, artWidth, turnButtons: "one" } } as WorkplaneShape;
};

/** Runs with a kernel whose cut breaks as it does out of memory. */
async function withBrokenCut<T>(run: () => T) {
  const runtime = await getManifoldRuntime();
  const sample = runtime.Manifold.cube(1);
  const proto = Object.getPrototypeOf(sample) as Record<string, unknown>;
  sample.delete();
  const own = proto.subtract;
  let hits = 0;
  proto.subtract = () => {
    hits += 1;
    throw new WebAssembly.RuntimeError("memory access out of bounds");
  };
  try {
    return { result: run(), error: undefined, hits };
  } catch (error) {
    return { result: undefined, error, hits };
  } finally {
    proto.subtract = own;
  }
}

describe("a picture frame whose hangers or turn buttons break the kernel (gp40)", () => {
  beforeEach(() => {
    clearUnplacedMeshCache();
    forgetManifoldRuntime();
  });

  it("is not kept without them, and is whole again with the next kernel", async () => {
    const shape = frame(131);
    const before = manifoldFaults();
    const kept = await withBrokenCut(() => madeToKeep(() => meshForShape(shape)));
    expect(kept.hits).toBeGreaterThan(0);
    expect(kept.error).toBeInstanceOf(Error);
    expect(manifoldFaults()).toBeGreaterThan(before);
    expect(loadedManifoldRuntime()).toBeNull();

    await getManifoldRuntime();
    clearUnplacedMeshCache();
    const whole = madeToKeep(() => meshForShape(shape)).faces.length;
    const plain = meshForShape({ ...shape, pictureFrame: { ...shape.pictureFrame, turnButtons: "none" } } as WorkplaneShape).faces.length;
    expect(whole).toBeGreaterThan(plain);
  });

  it("is still drawn, and a setting can still be changed", async () => {
    const view = await withBrokenCut(() => measuredForView(() => meshForShape(frame(132))));
    expect(view.hits).toBeGreaterThan(0);
    expect(view.error).toBeUndefined();
    expect(view.result!.faces.length).toBeGreaterThan(0);

    forgetManifoldRuntime();
    const changed = await withBrokenCut(() => pictureFrameSettingsPatch(frame(133), { artWidth: 150 }));
    expect(changed.hits).toBeGreaterThan(0);
    expect(changed.error).toBeUndefined();
    expect(changed.result!.width).toBeGreaterThan(150);
  });
});
