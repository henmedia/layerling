import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { bodyWithLooseBricks } from "@/lib/editorLooseBricks";
import { clearUnplacedMeshCache, getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { forgetManifoldRuntime, loadedManifoldRuntime, measuredForView } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { normalizeSurfaceTexture } from "@/lib/surfaceTexture";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { breakManifold } from "./breakManifold";

setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);

const body = (kind: string, fields: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === kind)!, { x: 0, z: 0 }),
  id: `loose-${kind}`,
  ...fields,
} as WorkplaneShape);

describe("audit gp35-51: bodyWithLooseBricks waits for a fresh kernel via wholeOnThePage after a viewport fault", () => {
  beforeEach(() => {
    clearUnplacedMeshCache();
    forgetManifoldRuntime();
    vi.stubGlobal("window", { location: { href: "http://localhost/" }, dispatchEvent: () => true });
  });
  afterAll(() => vi.unstubAllGlobals());

  it("rebuilds loose bricks on a Manifold-built box frame after the viewport breaks Manifold", async () => {
    const frame = body("roundedBox", {
      width: 60, depth: 60, height: 40, size: 60,
      boxFrame: true, boxFrameX: 20, boxFrameY: 20, boxFrameZ: 0,
      cornerFillet: 0, topBottomFillet: 2,
    });
    const settings = normalizeSurfaceTexture({
      pattern: "bricks", patternPart: true, brickLoose: true, direction: "outward",
      spacing: 10, brickHeight: 5, depth: 1,
    });

    await getManifoldRuntime();
    const baseline = await bodyWithLooseBricks(frame, frame, settings, [frame]);
    expect(baseline.made).not.toBeNull();
    expect(baseline.count).toBeGreaterThan(0);

    // Simulate a viewport kernel crash leaving loadedManifoldRuntime() === null.
    clearUnplacedMeshCache();
    forgetManifoldRuntime();
    breakManifold(await getManifoldRuntime(), 1);
    measuredForView(() => meshForShape(body("brick", { id: "broke-it", height: 21 })));
    expect(loadedManifoldRuntime()).toBeNull();

    const recovered = await bodyWithLooseBricks(frame, frame, settings, [frame]);
    expect(recovered.made).not.toBeNull();
    expect(recovered.count).toBe(baseline.count);
  }, 60_000);
});
