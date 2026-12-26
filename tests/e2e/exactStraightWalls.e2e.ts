import { beforeAll, describe, expect, it, vi } from "vitest";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { exactSolidFromMesh } from "@/lib/cadMeshExact";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_TEXT_LAYERS, textLayerShapes } from "@/lib/textLayers";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The straight walls of letters have their corners on two parallel arcs, and a sphere goes through both: Make exact and
 * the STEP export took some walls for spheres that bulged by up to 0.4 mm.
 */

const before = vi.hoisted(() => ({ on: false }));
vi.mock("@/lib/meshSurfaceSegments", async (original) => {
  const real = await original<typeof import("@/lib/meshSurfaceSegments")>();
  // `before`: as it was when nobody looked for straight walls.
  return { ...real, straightenWalls: (...args: Parameters<typeof real.straightenWalls>) => (before.on ? null : real.straightenWalls(...args)) };
});

let cad: OcctKernel;
beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(`${resolve("apps/web/public")}/`).href);
  await getManifoldRuntime();
  await loadTextFonts();
  cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
}, 60_000);

/** The bottom layer of a name tag with a cable channel. */
const tag = (name: string) => {
  const text = { id: "t", name, kind: "text", text: name, color: "#2266cc", x: 7, z: -4, elevation: 1, rotation: 0, width: 12 * name.length, size: 60, depth: 14, height: 1.2, textCable: { diameter: 4, grip: 1, play: 0.2 } } as unknown as WorkplaneShape;
  return textLayerShapes(text, [...DEFAULT_TEXT_LAYERS]).find((shape) => shape.textCable)!;
};
function meshOf(shape: WorkplaneShape) {
  const { vertices, faces } = meshForShape(shape);
  const volume = faces.reduce((sum, [a, b, c]) => {
    const [p, q, r] = [vertices[a], vertices[b], vertices[c]];
    return sum + (p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6;
  }, 0);
  return { positions: vertices.flat(), indices: faces.flat(), volume: Math.abs(volume) };
}
const kinds = (solid: ShapeHandle) => {
  const count: Record<string, number> = {};
  for (const face of cad.getSubShapes(solid, "face")) count[cad.surfaceType(face)] = (count[cad.surfaceType(face)] ?? 0) + 1;
  return count;
};
const edgeEnds = (solid: ShapeHandle) => cad.getSubShapes(solid, "edge").map((edge) => {
  const { first, last } = cad.curveParameters(edge);
  return [first, last].map((at) => cad.curvePointAtParam(edge, at)).flatMap(({ x, y, z }) => [x, y, z]);
});
const asBefore = <T>(run: () => T) => {
  before.on = true;
  try {
    return run();
  } finally {
    before.on = false;
  }
};

describe("the straight walls of letters", () => {
  // "a", "o", "g" and "s" with one arc, "B" with a false torus, "Rosa" with a wall over several arcs no cylinder fits.
  it.each(["Anna", "Gregor", "Otto", "Bob", "Rosa"])("are no spheres in an exact body: %s", (name) => {
    const { positions, indices, volume } = meshOf(tag(name));
    const run = () => exactSolidFromMesh(cad, positions, indices, { freeNumbers: true, refuseFreeform: true })!.solid;
    const old = kinds(asBefore(run));
    expect((old.sphere ?? 0) + (old.torus ?? 0)).toBeGreaterThan(0);
    const solid = run();
    expect(cad.isValid(solid)).toBe(true);
    const now = kinds(solid);
    expect(now.sphere ?? 0).toBe(0);
    expect(now.torus ?? 0).toBe(0);
    // Still round where it was, not given up for flat strips.
    expect(now.cylinder).toBeGreaterThanOrEqual(old.cylinder);
    expect(Math.abs(cad.getVolume(solid) - volume)).toBeLessThan(2);
    cad.releaseAll();
  }, 60_000);

  it.each(["Anna", "Gregor", "Rosa"])("keep every edge and its number for the edge tool: %s", (name) => {
    const { positions, indices, volume } = meshOf(tag(name));
    const run = () => exactSolidFromMesh(cad, positions, indices, { requireCurved: true })!.solid;
    const old = asBefore(run);
    const solid = run();
    const [was, is] = [edgeEnds(old), edgeEnds(solid)];
    expect(is).toHaveLength(was.length);
    is.forEach((ends, at) => ends.forEach((value, k) => expect(Math.abs(value - was[at][k])).toBeLessThan(0.01)));
    // Straight as well, where that leaves the edges alone.
    expect(Math.abs(cad.getVolume(solid) - volume)).toBeLessThanOrEqual(Math.abs(cad.getVolume(old) - volume) + 0.01);
    if (name !== "Rosa") expect(kinds(solid).sphere).toBeUndefined();
    cad.releaseAll();
  }, 60_000);

  it("leaves a real ring a ring", () => {
    const { positions, indices } = meshOf(makeShapeFromAsset(libraryShapeAssets.find(({ id }) => id === "ropePulley")!, { x: 0, z: 0 }));
    expect(kinds(exactSolidFromMesh(cad, positions, indices, { freeNumbers: true, refuseFreeform: true })!.solid)).toEqual({ plane: 4, cylinder: 3, torus: 1 });
  }, 60_000);
});
