import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type Manifold, type ManifoldToplevel, type Vec2, type Vec3 } from "manifold-3d";
import { weldFlatOnGrid } from "@/lib/gridWeld";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { surfaceMeshReport } from "@/lib/surfaceTextureMesh";
import { normalizeSurfaceTexture, type SurfaceTextureSettings } from "@/lib/surfaceTexture";
import { looseBricks } from "@/lib/surfaceTextureLooseBricks";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function trianglesOf(solid: Manifold) {
  const { vertProperties, triVerts, numProp } = solid.getMesh();
  return Float64Array.from({ length: triVerts.length * 3 }, (_, i) => vertProperties[triVerts[Math.floor(i / 3)] * numProp + (i % 3)]);
}

/** Edges of more or fewer than two faces, as the print check counts them. */
function badEdges(positions: ArrayLike<number>) {
  const { ids, count } = weldFlatOnGrid(positions, 1e-4);
  const corners = Uint32Array.from(ids).filter((_, i) => {
    const at = i - (i % 3);
    return ids[at] !== ids[at + 1] && ids[at + 1] !== ids[at + 2] && ids[at + 2] !== ids[at];
  });
  const { openEdges, nonManifoldEdges } = surfaceMeshReport(corners, count, false);
  return { openEdges, nonManifoldEdges };
}

const plasterOn = (positions: Float64Array, over: Partial<SurfaceTextureSettings>) => looseBricks(runtime, positions, normalizeSurfaceTexture({
  pattern: "bricks", patternPart: true, brickLoose: true, direction: "outward", spacing: 10, brickHeight: 5, brickJoint: 1, depth: 1,
  topFree: 0, bottomFree: 0, brickPlaster: 0.95, brickPlasterHole: 4, brickPlasterDepth: 0.4, seed: 1, ...over,
})).plaster!;

const house = () => runtime.Manifold.extrude(new runtime.CrossSection([[[-20, 0], [20, 0], [20, 20], [0, 40], [-20, 20]] as Vec2[]], "NonZero"), 30).translate([0, 0, -15]);
/** A square house turned a little, under a roof of `pitch` degrees that runs up to one point. */
function tentHouse(pitch: number, wall: number) {
  const corners = Array.from({ length: 4 }, (_, i): Vec2 => [30 * Math.cos((Math.PI * i) / 2 + 0.1), 30 * Math.sin((Math.PI * i) / 2 + 0.1)]);
  return runtime.Manifold.hull([...corners.flatMap(([x, z]): Vec3[] => [[x, 0, z], [x, wall, z]]), [0, wall + 30 * Math.SQRT1_2 * Math.tan((pitch * Math.PI) / 180), 0]]);
}

describe("Audit gp35r-C: plaster where three walls meet", () => {
  it("is closed at a gable's tip under thin plaster and at the corners of a turned house", () => {
    const gable = trianglesOf(house());
    for (const seed of [1, 2]) expect(badEdges(plasterOn(gable, { brickPlasterDepth: 0.1, seed })), `gable ${seed}`).toEqual({ openEdges: 0, nonManifoldEdges: 0 });
    expect(badEdges(plasterOn(trianglesOf(tentHouse(45, 15)), {}))).toEqual({ openEdges: 0, nonManifoldEdges: 0 });
  }, 60_000);

  it("does not stand out of the tip of a pointed roof", () => {
    const tent = tentHouse(60, 15);
    const body = trianglesOf(tent);
    const planes: number[][] = [];
    for (let i = 0; i < body.length; i += 9) {
      const [a, b, c] = [0, 3, 6].map((k) => Array.from(body.subarray(i + k, i + k + 3)));
      const [p, q] = [b, c].map((end) => end.map((value, k) => value - a[k]));
      const n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
      const long = Math.hypot(...n);
      planes.push([...n.map((value) => value / long), (n[0] * a[0] + n[1] * a[1] + n[2] * a[2]) / long]);
    }
    for (const brickPlasterDepth of [0.1, 0.4]) {
      const plaster = plasterOn(body, { brickPlasterDepth, edgeAngle: 12 });
      let past = -Infinity;
      for (let i = 0; i < plaster.length; i += 3) for (const [a, b, c, d] of planes) past = Math.max(past, a * plaster[i] + b * plaster[i + 1] + c * plaster[i + 2] - d - 1 - brickPlasterDepth);
      // No point of it stands further out of any face than the plaster is thick: it stood 0.67 mm over the face across.
      expect(past).toBeLessThan(0.005);
      expect(badEdges(plaster)).toEqual({ openEdges: 0, nonManifoldEdges: 0 });
    }
  }, 60_000);

  it("does not stand as a rim round a top that is left out", () => {
    const box = trianglesOf(runtime.Manifold.cube([40, 25, 30], true));
    const without = (from: number) => [{ normal: [0, 1, 0] as [number, number, number], points: [[from, -50], [50, -50], [50, 50], [from, 50]] as [number, number][] }];
    const highest = (plaster: Float64Array, where: (x: number) => boolean) => plaster.reduce((top, y, i) => (i % 3 === 1 && where(plaster[i - 1]) ? Math.max(top, y) : top), -Infinity);
    const bare = plasterOn(box, { exceptRegions: without(-50) });
    expect(highest(bare, () => true)).toBeLessThan(12.51);
    expect(badEdges(bare)).toEqual({ openEdges: 0, nonManifoldEdges: 0 });
    const half = plasterOn(box, { exceptRegions: without(0) });
    expect(highest(half, (x) => x > 0.5)).toBeLessThan(12.51);
    expect(highest(half, (x) => x < -0.5)).toBeCloseTo(13.9, 2);
    expect(badEdges(half)).toEqual({ openEdges: 0, nonManifoldEdges: 0 });
  }, 60_000);
});
