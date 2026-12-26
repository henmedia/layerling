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
function tentHouse(pitch: number, wall: number, sides = 4) {
  const corners = Array.from({ length: sides }, (_, i): Vec2 => [30 * Math.cos((2 * Math.PI * i) / sides + 0.1), 30 * Math.sin((2 * Math.PI * i) / sides + 0.1)]);
  return runtime.Manifold.hull([...corners.flatMap(([x, z]): Vec3[] => [[x, 0, z], [x, wall, z]]), [0, wall + 30 * Math.cos(Math.PI / sides) * Math.tan((pitch * Math.PI) / 180), 0]]);
}
/** The planes of a body's faces: normal and distance. */
function planesOf(body: Float64Array) {
  const planes: number[][] = [];
  for (let i = 0; i < body.length; i += 9) {
    const [a, b, c] = [0, 3, 6].map((k) => Array.from(body.subarray(i + k, i + k + 3)));
    const [p, q] = [b, c].map((end) => end.map((value, k) => value - a[k]));
    const n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    const long = Math.hypot(...n);
    planes.push([...n.map((value) => value / long), (n[0] * a[0] + n[1] * a[1] + n[2] * a[2]) / long]);
  }
  return planes;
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
    const planes = planesOf(body);
    for (const brickPlasterDepth of [0.1, 0.4]) {
      const plaster = plasterOn(body, { brickPlasterDepth, edgeAngle: 12 });
      let past = -Infinity;
      for (let i = 0; i < plaster.length; i += 3) for (const [a, b, c, d] of planes) past = Math.max(past, a * plaster[i] + b * plaster[i + 1] + c * plaster[i + 2] - d - 1 - brickPlasterDepth);
      // No point of it stands further out of any face than the plaster is thick: it stood 0.67 mm over the face across.
      expect(past).toBeLessThan(0.005);
      expect(badEdges(plaster)).toEqual({ openEdges: 0, nonManifoldEdges: 0 });
    }
  }, 60_000);

  it("has no web between two patches folded onto a line where half of a thick layer is gone", () => {
    const thick = { depth: 3, brickPlasterDepth: 3, brickPlaster: 0.5, edgeAngle: 12, seed: 1 };
    for (const tent of [tentHouse(60, 15), tentHouse(75, 10, 8)]) expect(badEdges(plasterOn(trianglesOf(tent), thick))).toEqual({ openEdges: 0, nonManifoldEdges: 0 });
  }, 60_000);

  it("stands no further out than it is thick where walls and roofs meet in inner corners", () => {
    const gable = (half: number, wall: number, tip: number, long: number) => runtime.Manifold.extrude(new runtime.CrossSection([[[-half, 0], [half, 0], [half, wall], [0, tip], [-half, wall]] as Vec2[]], "NonZero"), long).translate([0, 0, -long / 2]);
    const block = (from: Vec3, to: Vec3) => runtime.Manifold.cube([to[0] - from[0], to[1] - from[1], to[2] - from[2]]).translate(from);
    const houses: Record<string, Manifold[]> = {
      ell: [block([0, 0, 0], [60, 30, 25]), block([0, 0, 0], [25, 30, 60])],
      wings: [gable(16, 20, 36, 60), gable(16, 20, 36, 60).rotate([0, 90, 0]).translate([14, 0, -14])],
      porch: [gable(20, 24, 40, 50), block([15, 0, -12], [38, 14, 12])],
    };
    for (const [name, parts] of Object.entries(houses)) {
      const plaster = plasterOn(trianglesOf(runtime.Manifold.union(parts)), { edgeAngle: 12 });
      const planes = parts.map((part) => planesOf(trianglesOf(part)));
      let past = -Infinity;
      for (let i = 0; i < plaster.length; i += 3) past = Math.max(past, Math.min(...planes.map((part) => Math.max(...part.map(([a, b, c, d]) => a * plaster[i] + b * plaster[i + 1] + c * plaster[i + 2] - d - 1.4)))));
      expect(past, name).toBeLessThan(0.005);
      expect(badEdges(plaster), name).toEqual({ openEdges: 0, nonManifoldEdges: 0 });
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
