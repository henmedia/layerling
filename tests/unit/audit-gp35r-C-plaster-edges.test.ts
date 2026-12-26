import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel, type Vec2 } from "manifold-3d";
import { weldFlatOnGrid } from "@/lib/gridWeld";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import { surfaceMeshReport } from "@/lib/surfaceTextureMesh";
import { normalizeSurfaceTexture, type SurfaceTextureSettings } from "@/lib/surfaceTexture";
import { looseBricks } from "@/lib/surfaceTextureLooseBricks";
import { surfaceTextureInput } from "@/lib/surfaceTextureShape";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const box = (width = 40, depth = 30, height = 25): WorkplaneShape => canonicalizeShape({
  id: "wall", name: "Wall", kind: "box", color: "#eeeeee", x: 0, z: 0, elevation: 0,
  size: Math.max(width, depth), width, depth, height, rotation: 0,
} as WorkplaneShape);

function prism(rings: Vec2[][], length: number) {
  const mesh = runtime.Manifold.extrude(new runtime.CrossSection(rings, "EvenOdd"), length).translate([0, 0, -length / 2]).getMesh();
  return Float64Array.from(
    { length: mesh.triVerts.length * 3 },
    (_, i) => mesh.vertProperties[mesh.triVerts[Math.floor(i / 3)] * mesh.numProp + (i % 3)],
  );
}

function solidOf(positions: ArrayLike<number>) {
  const mesh = new runtime.Mesh({
    numProp: 3,
    vertProperties: Float32Array.from(positions),
    triVerts: Uint32Array.from({ length: positions.length / 3 }, (_, i) => i),
  });
  mesh.merge();
  return new runtime.Manifold(mesh);
}

function badEdges(positions: ArrayLike<number>) {
  const { ids, count } = weldFlatOnGrid(positions, 1e-4);
  const corners = Uint32Array.from(ids).filter((_, i) => {
    const at = i - (i % 3);
    return ids[at] !== ids[at + 1] && ids[at + 1] !== ids[at + 2] && ids[at + 2] !== ids[at];
  });
  return surfaceMeshReport(corners, count, false);
}

const lay = (positions: ArrayLike<number>, over: Partial<SurfaceTextureSettings> = {}) =>
  looseBricks(runtime, positions, normalizeSurfaceTexture({
    pattern: "bricks", patternPart: true, brickLoose: true, direction: "outward",
    spacing: 10, brickHeight: 5, brickJoint: 1, depth: 1, topFree: 0, brickPlaster: 0.95, brickPlasterHole: 4, brickPlasterDepth: 0.4, seed: 1, ...over,
  }));

describe("Audit gp35r-C: plaster closes outer notches along non-upright edges and stays watertight", () => {
  it("closes the top rim and top corners of a box with topFree=0 while staying watertight", () => {
    const { plaster } = lay(surfaceTextureInput(box(40, 30, 25)), { brickPlaster: 0.95, brickPlasterHole: 3, seed: 1 });
    expect(plaster).not.toBeNull();
    expect(badEdges(plaster!)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0 });
    const soup = analyzeTriangleSoup(plaster!);
    expect({ open: soup.boundaryEdges, nonManifold: soup.nonManifoldEdges }).toEqual({ open: 0, nonManifold: 0 });

    const layer = solidOf(plaster!);
    // Along the top front edge (y in [25.2, 26.2], z in [15.2, 16.2], x in [-10, 10]): previously an empty 1.4x1.4 mm notch!
    const topEdgeProbe = runtime.Manifold.cube([20, 1.0, 1.0]).translate([-10, 25.2, 15.2]);
    const edgeFill = layer.intersect(topEdgeProbe).volume() / topEdgeProbe.volume();
    expect(edgeFill).toBeGreaterThan(0.8);

    // At the 3-way top-front-right corner (x in [20.2, 21.2], y in [25.2, 26.2], z in [15.2, 16.2]): closed too.
    const topCornerProbe = runtime.Manifold.cube([1.0, 1.0, 1.0]).translate([20.2, 25.2, 15.2]);
    const cornerFill = layer.intersect(topCornerProbe).volume() / topCornerProbe.volume();
    expect(cornerFill).toBeGreaterThan(0.8);

    topEdgeProbe.delete();
    topCornerProbe.delete();
    layer.delete();
  }, 60_000);

  it("closes eaves, gable rakes and ridge on a 45-degree house and a steep 60-degree house without overhang", () => {
    // 45-degree roof house: walls at x=+-20, y in [0,20]; roof to (0,40); length 30 (z in [-15,15]).
    const house45: Vec2[] = [[-20, 0], [20, 0], [20, 20], [0, 40], [-20, 20]];
    const res45 = lay(prism([house45], 30), { brickPlaster: 0.95, brickPlasterHole: 3, seed: 2 });
    expect(res45.plaster).not.toBeNull();
    expect(badEdges(res45.plaster!)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0 });
    const layer45 = solidOf(res45.plaster!);

    // Eave outer wedge at x=20, y=20 (bisector direction (0.924, 0.383), at dist 0.8 mm from (20,20) -> (20.74, 20.31)).
    const eaveProbe = runtime.Manifold.cube([0.6, 0.6, 16]).translate([20.4, 20.1, -8]);
    expect(layer45.intersect(eaveProbe).volume() / eaveProbe.volume()).toBeGreaterThan(0.8);

    // Gable rake notch along right slope at front gable (x=10, y=30, z=15; roof normal (0.707, 0.707, 0), gable normal (0, 0, 1)).
    const gableProbe = runtime.Manifold.cube([0.6, 0.6, 0.8]).translate([10.5, 30.5, 15.3]);
    expect(layer45.intersect(gableProbe).volume() / gableProbe.volume()).toBeGreaterThan(0.8);

    // Ridge notch above (0, 40): roof plaster planes meet at y = 40 + 1.4 * sqrt(2) = 41.98; probe y in [40.4, 41.2], x in [-0.3, 0.3].
    const ridgeProbe = runtime.Manifold.cube([0.6, 0.8, 16]).translate([-0.3, 40.4, -8]);
    expect(layer45.intersect(ridgeProbe).volume() / ridgeProbe.volume()).toBeGreaterThan(0.8);

    eaveProbe.delete();
    gableProbe.delete();
    ridgeProbe.delete();
    layer45.delete();

    // Steep 60-degree roof (ridge dihedral theta = 120 deg, bend = sqrt(3) > 1): ridge closed AND trimmed flush with opposite roof plane.
    // Right slope from (15, 15) to (0, 15 + 15*sqrt(3) = 40.9808), normal = (sqrt(3)/2, 0.5, 0).
    // Outer plaster plane of right roof: x*sqrt(3)/2 + y*0.5 <= 15*sqrt(3)/2 + 15*0.5 + 1.4 = 21.8904.
    const topY = 15 + 15 * Math.sqrt(3);
    const steep: Vec2[] = [[-15, 0], [15, 0], [15, 15], [0, topY], [-15, 15]];
    const res60 = lay(prism([steep], 28), { edgeAngle: 25, brickPlaster: 0.95, brickPlasterHole: 3, seed: 3 });
    expect(res60.plaster).not.toBeNull();
    expect(badEdges(res60.plaster!)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0 });
    const layer60 = solidOf(res60.plaster!);

    // Ridge is closed above topY (y in [topY + 0.3, topY + 1.5], x in [-0.25, 0.25]).
    const steepRidge = runtime.Manifold.cube([0.5, 1.2, 14]).translate([-0.25, topY + 0.3, -7]);
    expect(layer60.intersect(steepRidge).volume() / steepRidge.volume()).toBeGreaterThan(0.8);
    // Nothing sticks past the outer plaster plane of the right roof (trim check for bend > 1).
    const rightRoofD = 15 * (Math.sqrt(3) / 2) + 15 * 0.5;
    const pastRight = layer60.trimByPlane([Math.sqrt(3) / 2, 0.5, 0], rightRoofD + 1.45);
    expect(pastRight.volume()).toBeLessThan(1e-3);

    steepRidge.delete();
    pastRight.delete();
    layer60.delete();
  }, 60_000);

  it("stays watertight across 12 seeds on gable house with moderate plaster and respects masks at the top edge", () => {
    const flat: Vec2[] = [[-16.75, 0], [16.75, 0], [16.75, 11.5], [0, 27.5], [-16.75, 11.5]];
    const houseInput = prism([flat], 34.5);
    for (let seed = 1; seed <= 12; seed += 1) {
      const { plaster } = lay(houseInput, { brickPlaster: 0.5, brickPlasterHole: 9, seed });
      expect(plaster, `seed ${seed}`).not.toBeNull();
      expect({ seed, ...badEdges(plaster!) }).toMatchObject({ seed, openEdges: 0, nonManifoldEdges: 0 });
    }

    // Mask excluding x > 0 on a topFree=0 box keeps the masked half free even along the top edge.
    const mask = { mode: "exclude" as const, planes: [-1, 0, 0, 0], box: [0, -100, -100, 100, 100, 100] };
    const masked = lay(surfaceTextureInput(box(40, 30, 25)), { brickPlaster: 0.95, brickPlasterHole: 3, masks: [mask], seed: 1 });
    expect(masked.plaster).not.toBeNull();
    expect(badEdges(masked.plaster!)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0 });
    const maskedSolid = solidOf(masked.plaster!);
    expect(maskedSolid.boundingBox().max[0]).toBeLessThan(0.05);
    maskedSolid.delete();
  }, 60_000);
});
