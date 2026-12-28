import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { OcctKernel } from "occt-wasm";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { buildExtrudedSketchSolid } from "@/lib/cadSketchExtrude";
import { tessellateCappingFlatGaps } from "@/lib/cadRuledStrips";
import { normalizeRuinSettings } from "@/lib/brickRuin";
import { openedRuinHouse, ruinedHouse, ruinPreview, ruinResult } from "@/lib/editorBrickRuin";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { bodyWithLooseBricks } from "@/lib/editorLooseBricks";
import { sketchCadDeflection } from "@/lib/sketchCadDeflection";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import type { SketchCadBuildRequest } from "@/lib/sketchCadTypes";
import { exportBodiesWithLooseHoles, exportFaceColors, expandBundles, multicolorExportSolids } from "@/lib/editorBooleans";
import { normalizePaintStroke } from "@/lib/paint";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { exportShapesToStep } from "@/lib/stepExport";
import { normalizeSurfaceTexture } from "@/lib/surfaceTexture";
import { LOOSE_BRICK_NAME } from "@/lib/surfaceTextureLooseBricks";
import { surfaceTextureInput } from "@/lib/surfaceTextureShape";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * A brick wall broken into a ruin (Discussion #3107), the way the tool goes: the ruin is a bundle of an exact wall and
 * the bricks that stay, a STEP file has all of it, and it can be broken again.
 */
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
        raw = await OcctKernel.init({ wasm });
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(raw));
        return brep;
      })()),
  };
});

/** The sketch worker, for the outlines this builds: it pulls one straight up. The other workers do not start, so their work is done on the page. */
let sketches: OcctKernel;
class SketchWorker {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  constructor(url: URL) {
    if (!url.href.includes("sketchCad")) throw new Error("no worker here");
    setTimeout(() => this.onmessage?.({ data: { type: "kernel-ready" } }), 0);
  }
  postMessage(request: SketchCadBuildRequest) {
    if (request.type !== "build") throw new Error("not a build");
    const solid = buildExtrudedSketchSolid(sketches, cadSketchRegions(request.profile), request.height);
    const brep = sketches.toBREP(solid);
    const deflection = sketchCadDeflection(request.profile);
    const { positions, normals, indices, triangleCount } = tessellateCappingFlatGaps(sketches, solid, { linearDeflection: deflection.linear, angularDeflection: deflection.angular });
    const data = { type: "built", requestId: request.requestId, positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array(indices), triangleCount, brep, deflection };
    setTimeout(() => this.onmessage?.({ data }), 0);
  }
  terminate() {}
}

let cad: OcctKernel;
beforeAll(async () => {
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = occtKernel()!;
  sketches = await OcctKernel.init();
  vi.stubGlobal("Worker", SketchWorker);
  setManifoldAssetBase(new URL("../../apps/web/public/", import.meta.url).href);
}, 60_000);
afterAll(() => vi.unstubAllGlobals());

function shape(kind: "box" | "sphere", at: Partial<WorkplaneShape>) {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), ...at });
}
const soupVolume = (positions: ArrayLike<number>) => {
  let sum = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = Array.from({ length: 9 }, (_, k) => positions[i + k]);
    sum += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return sum;
};
const bricksOf = (house: WorkplaneShape) => house.groupedShapes!.filter((part) => part.name === LOOSE_BRICK_NAME);

// The last three came out of the kernel up to 30 % too light when all holes were cut at once.
it.each([[0, 0, 1], [33, 0, 1], [0, 1, 1], [33, 1, 1], [33, 0.3, 1], [33, 0.3, 2]])("leaves an exact wall and the bricks that stay, turned by %i degrees, %f rough (break %i)", async (rotation, rough, seed) => {
  const wall = shape("box", { id: "wall", name: "Garden wall", width: 60, depth: 6, size: 60, height: 30, rotation });
  const settings = normalizeSurfaceTexture({ pattern: "bricks", patternPart: true, brickLoose: true, spacing: 10, brickHeight: 5, brickJoint: 1, depth: 1 });
  const house = (await bodyWithLooseBricks(wall, wall, settings, [wall])).made!;
  const [c, s] = [Math.cos((rotation * Math.PI) / 180), Math.sin((rotation * Math.PI) / 180)];
  const cover = (along: number, elevation: number, size: number) => shape("sphere", { id: "cover", x: along * c, z: -along * s, elevation, width: size, depth: size, size, height: size });

  const opened = openedRuinHouse(house);
  const ball = cover(30, 14, 34);
  const result = await ruinResult(opened, ball, normalizeRuinSettings({ rough, seed }));
  const ruin = await ruinedHouse(opened, result, 200_000);
  expect(result.gone.length).toBeGreaterThan(5);
  expect(result.cuts.length).toBeGreaterThan(0);
  expect(result.broken.length > 0).toBe(rough > 0);
  expect(ruin).toMatchObject({ id: house.id, name: "Garden wall", groupOperation: "bundle" });
  expect(ruin.surfaceTexture).toBeUndefined();
  expect(bricksOf(ruin)).toHaveLength(opened.bricks.length - result.gone.length);
  // The preview shows the same as what is made of it.
  expect(bricksOf(ruinPreview(opened, result)!)).toHaveLength(bricksOf(ruin).length);
  expect(Math.abs(soupVolume(surfaceTextureInput(ruin.groupedShapes![0])) / soupVolume(result.body!) - 1)).toBeLessThan(2e-4);

  // A STEP file has the wall and every brick, all in flat faces, with the volume of what is left.
  const { blob, exportedCount, skipped } = await exportShapesToStep([ruin]);
  expect({ exportedCount, skipped }).toEqual({ exportedCount: bricksOf(ruin).length + 1, skipped: [] });
  const read = cad.importStep(await blob.text());
  expect(cad.isValid(read)).toBe(true);
  const faces = cad.getSubShapes(read, "face");
  expect(faces.every((face) => cad.surfaceType(face) === "plane")).toBe(true);
  // As few faces as the steps need, not a mesh's triangles.
  expect(faces.length).toBeLessThan(6 * exportedCount + (rough ? 400 : 80));
  const bricks = bricksOf(ruin).reduce((sum, brick) => sum + soupVolume(surfaceTextureInput(brick)), 0);
  expect(Math.abs(cad.getVolume(read) / (soupVolume(result.body!) + bricks) - 1)).toBeLessThan(1e-3);

  // Broken once more, at its other end.
  const again = openedRuinHouse(ruin);
  const second = await ruinResult(again, cover(-30, 14, 34), normalizeRuinSettings({ seed: 5, rough }));
  const twice = await ruinedHouse(again, second, 200_000);
  expect(bricksOf(twice).length).toBeLessThan(bricksOf(ruin).length);
  // The file has that one whole as well: with a ragged break the wall came out as 1 mm³ of 6290, after two minutes.
  const last = await exportShapesToStep([twice]);
  expect({ exportedCount: last.exportedCount, skipped: last.skipped }).toEqual({ exportedCount: bricksOf(twice).length + 1, skipped: [] });
  const readAgain = cad.importStep(await last.blob.text());
  expect(cad.isValid(readAgain)).toBe(true);
  const standing = bricksOf(twice).reduce((sum, brick) => sum + soupVolume(surfaceTextureInput(brick)), 0);
  expect(Math.abs(cad.getVolume(readAgain) / (soupVolume(second.body!) + standing) - 1)).toBeLessThan(1e-3);
}, 120_000);

it("keeps paint on a wall broken under loose bricks", async () => {
  const red = "#d41721";
  const stroke = normalizePaintStroke({ mode: "fill", size: [60, 30, 6], color: red, point: [0, 15, 3], normal: [0, 0, 1] })!;
  const wall = shape("box", { id: "painted-wall", name: "Painted wall", color: "#3b82f6", width: 60, depth: 6, size: 60, height: 30, paint: [stroke] });
  const settings = normalizeSurfaceTexture({ pattern: "bricks", patternPart: true, brickLoose: true, spacing: 10, brickHeight: 5, brickJoint: 1, depth: 1 });
  const house = (await bodyWithLooseBricks(wall, wall, settings, [wall])).made!;
  const ball = shape("sphere", { id: "cover", x: 30, z: 0, elevation: 14, width: 34, depth: 34, size: 34, height: 34 });
  const opened = openedRuinHouse(house);
  const result = await ruinResult(opened, ball, normalizeRuinSettings({}));
  const ruin = await ruinedHouse(opened, result, 200_000);
  const wallPart = expandBundles([ruin])[0];
  expect(wallPart.multicolor).toBe(true);
  const exported = await exportBodiesWithLooseHoles([wallPart], { painted: true });
  const faceColors = exportFaceColors(exported.meshes[0], multicolorExportSolids(wallPart), wallPart.color);
  expect(faceColors.map((c) => c.toLowerCase())).toContain(red);
}, 120_000);
