import { afterAll, beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { clearUnplacedMeshCache, meshForShape } from "@/lib/editorMeshCore";
import { loadedManifoldRuntime, rememberManifoldRuntime, setManifoldLoader } from "@/lib/manifoldHandle";
import type { PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import { pictureFrameNaturalSize } from "@/lib/pictureFrameShape";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  setManifoldLoader(() => new Promise(() => {}));
  runtime = await manifoldModule();
  runtime.setup();
});

afterAll(() => {
  rememberManifoldRuntime(null as never);
  clearUnplacedMeshCache();
});

function makeFrame(pictureFrame: PictureFrameSettings): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.kind === "pictureFrame")!;
  const base = canonicalizeShape(makeShapeFromAsset(asset) as WorkplaneShape);
  const size = pictureFrameNaturalSize(pictureFrame);
  return { ...base, ...size, pictureFrame };
}

describe("Audit gp30-09: unplacedMeshCache refreshes pictureFrame meshes once Manifold loads", () => {
  const cases: Array<[string, PictureFrameSettings]> = [
    ["pictures: joined", { pictures: "joined" }],
    ["pictures: hinge", { pictures: "hinge" }],
    ["hangers: center", { hangers: "center" }],
    ["turnButtons: one", { turnButtons: "one" }],
  ];

  it("rebuilds pictureFrame meshes after Manifold loads instead of returning the cached pre-Manifold mesh", { timeout: 30_000 }, () => {
    for (const [label, settings] of cases) {
      rememberManifoldRuntime(null as never);
      clearUnplacedMeshCache();
      expect(loadedManifoldRuntime()).toBeNull();

      const frame = makeFrame(settings);
      // Built and cached before Manifold has loaded.
      const before = meshForShape(frame);

      // Now Manifold finishes loading; meshForShape must not return the stale pre-Manifold cached mesh.
      rememberManifoldRuntime(runtime);
      const afterFromColdCache = meshForShape(frame);

      // Compare bit-for-bit against a fresh post-Manifold build with an empty cache.
      clearUnplacedMeshCache();
      const freshAfter = meshForShape(frame);

      expect(afterFromColdCache.vertices.length, label).not.toBe(before.vertices.length);
      expect(afterFromColdCache.vertices, label).toEqual(freshAfter.vertices);
      expect(afterFromColdCache.faces, label).toEqual(freshAfter.faces);
    }
  });

  it("keeps plain single pictureFrame meshes identical before and after Manifold loads", () => {
    rememberManifoldRuntime(null as never);
    clearUnplacedMeshCache();
    const plain = makeFrame({});
    const before = meshForShape(plain);

    rememberManifoldRuntime(runtime);
    const after = meshForShape(plain);
    clearUnplacedMeshCache();
    const freshAfter = meshForShape(plain);

    expect(after.vertices).toEqual(before.vertices);
    expect(after.faces).toEqual(before.faces);
    expect(after.vertices).toEqual(freshAfter.vertices);
    expect(after.faces).toEqual(freshAfter.faces);
  });
});
