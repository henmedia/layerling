import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import { unzipSync, strFromU8 } from "fflate";
import { colorSeparatedExportMeshes, exportBodiesWithLooseHoles, unionOverlappingExportMeshes, visibleExportShapes } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { normalizeSurfaceTexture, surfaceTexturePositions, applySurfaceTexture } from "@/lib/surfaceTexture";
import { looseBricks } from "@/lib/surfaceTextureLooseBricks";
import { looseBricksBundle, surfaceTextureInput, surfaceTextureResultShape, textureSurfacePositions } from "@/lib/surfaceTextureShape";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import { exportMeshesTo3mf } from "@/lib/threemfExport";
import { canonicalizeShape } from "@/lib/workplaneShapes";

/**
 * The pattern as a part of its own (Discussion #1347) leaves the editor as a bundle does: in a 3MF the body and the pattern
 * are two bodies, each in its colour, for a second filament; in an STL, which knows no colours, they are one body - the
 * textured body.
 */
const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));
beforeAll(async () => {
  kernel.runtime = manifoldModule().then((runtime) => { runtime.setup(); rememberManifoldRuntime(runtime); return runtime; });
  await kernel.runtime;
});

const asset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
const box = canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "box-1", name: "Box", color: "#d41721", width: 40, depth: 30, size: 40, height: 25 });
/** A closed body's volume, its faces as they are wound (a cut leaves slivers without volume that must not be turned over). */
const volumeOf = (mesh: { vertices: [number, number, number][]; faces: [number, number, number][] }) => soupVolume(mesh.faces.flatMap((face) => face.flatMap((index) => mesh.vertices[index])));
const soupVolume = (positions: ArrayLike<number>) => {
  let sum = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = Array.from({ length: 9 }, (_, k) => positions[i + k]);
    sum += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return sum;
};

describe.each([
  // Diamonds at 4 mm join into one body; where a join comes out with broken edges, the two stay closed shells beside each
  // other (see unionOverlappingExportMeshesRaw).
  ["raised knurling", { pattern: "knurl", direction: "outward", spacing: 4, depth: 0.6 }],
  ["bricks cut in", { pattern: "bricks", direction: "inward", depth: 0.8, detail: "coarse" }],
])("a box with %s as a part of its own, exported", (_name, given) => {
  const settings = normalizeSurfaceTexture({ ...given, patternPart: true, patternColor: "#ffffff" });
  const bundle = surfaceTextureResultShape(box, null, textureSurfacePositions(surfaceTextureInput(box), settings), settings, [], "Box – Pattern")!;
  // What the two make together: raised, the textured box; cut in, the box as it was.
  const textured = given.direction === "outward" ? soupVolume(surfaceTexturePositions(applySurfaceTexture(surfaceTextureInput(box), given))) : soupVolume(surfaceTextureInput(box));

  it("goes into a 3MF as two bodies in their colours", async () => {
    const { visible } = visibleExportShapes([bundle]);
    expect(visible.map((part) => part.color)).toEqual(["#d41721", "#ffffff"]);
    const { solids, meshes, cut } = await exportBodiesWithLooseHoles(visible);
    const separated = await colorSeparatedExportMeshes(solids, meshes, cut);
    expect(separated.meshes).toHaveLength(2);
    const bodies = separated.meshes.map((mesh, index) => ({ ...mesh, name: solids[separated.quellen[index]].name, color: solids[separated.quellen[index]].color }));
    expect(bodies.map((body) => body.color)).toEqual(["#d41721", "#ffffff"]);
    // Together as much as the textured body: the two meet without a gap and hardly overlap.
    const together = bodies.reduce((sum, body) => sum + volumeOf(body), 0);
    expect(Math.abs(together - textured)).toBeLessThan(2e-4 * textured);
    const model = strFromU8(unzipSync(exportMeshesTo3mf(bodies))["3D/3dmodel.model"]);
    expect(model.match(/<object /g)).toHaveLength(2);
    expect(model).toContain("#D41721");
    expect(model).toContain("#FFFFFF");
  }, 60_000);

  it("goes into an STL as one body: the textured box, or the box as it was with its joints filled", async () => {
    const { visible } = visibleExportShapes([bundle]);
    const { solids, meshes, cut } = await exportBodiesWithLooseHoles(visible);
    const joined = await unionOverlappingExportMeshes(solids, meshes, cut);
    expect(joined.meshes).toHaveLength(1);
    expect(Math.abs(volumeOf(joined.meshes[0]) - textured)).toBeLessThan(2e-4 * textured);
  }, 60_000);
});

describe("a box with loose bricks (Discussion #3023), exported", () => {
  const lay = async () => {
    const settings = normalizeSurfaceTexture({ pattern: "bricks", patternPart: true, brickLoose: true });
    const { bricks } = looseBricks((await kernel.runtime) as never, surfaceTextureInput(box), settings);
    return { bricks, bundle: (await looseBricksBundle(box, bricks, settings, { color: "#ffffff", name: "Brick" }, null, () => { throw new Error("no brick of a box is cut"); }))! };
  };

  it("goes into an STL as one closed body, the bricks joined to the wall", async () => {
    const { bricks, bundle } = await lay();
    const { visible } = visibleExportShapes([bundle]);
    expect(visible).toHaveLength(bricks.length + 1);
    const { solids, meshes, cut } = await exportBodiesWithLooseHoles(visible);
    const joined = await unionOverlappingExportMeshes(solids, meshes, cut);
    expect(joined.meshes).toHaveLength(1);
    const { vertices, faces } = joined.meshes[0];
    const soup = analyzeTriangleSoup(faces.flatMap((face) => face.flatMap((index) => vertices[index])));
    expect({ open: soup.boundaryEdges, nonManifold: soup.nonManifoldEdges }).toEqual({ open: 0, nonManifold: 0 });
    // More than the box, by no more than the bricks.
    const plain = soupVolume(surfaceTextureInput(box));
    expect(volumeOf(joined.meshes[0])).toBeGreaterThan(plain);
    expect(volumeOf(joined.meshes[0])).toBeLessThan(plain + bricks.reduce((sum, { size }) => sum + size[0] * size[1] * size[2], 0));
  }, 60_000);

  it("goes into a 3MF in the wall's and the bricks' colours", async () => {
    const { visible } = visibleExportShapes([(await lay()).bundle]);
    const { solids, meshes, cut } = await exportBodiesWithLooseHoles(visible);
    const separated = await colorSeparatedExportMeshes(solids, meshes, cut);
    expect(new Set(separated.quellen.map((index) => solids[index].color))).toEqual(new Set(["#d41721", "#ffffff"]));
  }, 60_000);

  it("goes out with plaster over the bricks as one closed STL, and as three colours that do not lie in each other", async () => {
    const settings = normalizeSurfaceTexture({ pattern: "bricks", patternPart: true, brickLoose: true, brickPlaster: 0.6 });
    const { bricks, plaster } = looseBricks((await kernel.runtime) as never, surfaceTextureInput(box), settings);
    const bundle = (await looseBricksBundle(box, bricks, settings, { color: "#ffffff", name: "Brick" }, { positions: plaster!, color: "#33983d", name: "Plaster" }, () => { throw new Error("no brick of a box is cut"); }))!;
    const { solids, meshes, cut } = await exportBodiesWithLooseHoles(visibleExportShapes([bundle]).visible);
    const separated = await colorSeparatedExportMeshes(solids, meshes, cut);
    expect(new Set(separated.quellen.map((index) => solids[index].color))).toEqual(new Set(["#d41721", "#ffffff", "#33983d"]));
    const joined = await unionOverlappingExportMeshes(solids, meshes, cut);
    expect(joined.meshes).toHaveLength(1);
    const { vertices, faces } = joined.meshes[0];
    const soup = analyzeTriangleSoup(faces.flatMap((face) => face.flatMap((index) => vertices[index])));
    expect({ open: soup.boundaryEdges, nonManifold: soup.nonManifoldEdges }).toEqual({ open: 0, nonManifold: 0 });
  }, 60_000);

  it("leaves no broken edge in an STL where bricks and plaster meet, laid in several ways", async () => {
    // Only touching, plaster and bricks shared up to 25 edges of four faces on a wall as large as this one.
    const wall = canonicalizeShape({ ...box, width: 80, depth: 60, size: 80, height: 40 });
    for (const [seed, more] of [[1, {}], [3, {}], [1, { brickVary: 0.5, brickSizes: 0.5 }], [3, { brickVary: 0.5, brickSizes: 0.5 }]] as const) {
      const settings = normalizeSurfaceTexture({ pattern: "bricks", patternPart: true, brickLoose: true, brickPlaster: 0.6, spacing: 10, brickHeight: 5, brickJoint: 1, depth: 1, seed, ...more });
      const { bricks, plaster } = looseBricks((await kernel.runtime) as never, surfaceTextureInput(wall), settings);
      const bundle = (await looseBricksBundle(wall, bricks, settings, { color: "#ffffff", name: "Brick" }, { positions: plaster!, color: "#33983d", name: "Plaster" }, () => { throw new Error("no brick of a box is cut"); }))!;
      const { solids, meshes, cut } = await exportBodiesWithLooseHoles(visibleExportShapes([bundle]).visible);
      // One body, or where the join would leave a broken edge, closed shells: every one of them is looked at.
      for (const mesh of (await unionOverlappingExportMeshes(solids, meshes, cut)).meshes) {
        const soup = analyzeTriangleSoup(mesh.faces.flatMap((face) => face.flatMap((index) => mesh.vertices[index])));
        expect({ open: soup.boundaryEdges, nonManifold: soup.nonManifoldEdges }).toEqual({ open: 0, nonManifold: 0 });
      }
    }
  }, 60_000);
});
