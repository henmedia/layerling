import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel, type Vec2 } from "manifold-3d";
import { weldFlatOnGrid } from "@/lib/gridWeld";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { surfaceMeshReport } from "@/lib/surfaceTextureMesh";
import { normalizeSurfaceTexture } from "@/lib/surfaceTexture";
import { looseBricks } from "@/lib/surfaceTextureLooseBricks";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

/** Extrude a 2D house outline along z (y up) into flat triangle positions. */
function prism(rings: Vec2[][], length: number) {
  const mesh = runtime.Manifold.extrude(new runtime.CrossSection(rings, "EvenOdd"), length).translate([0, 0, -length / 2]).getMesh();
  return Float64Array.from(
    { length: mesh.triVerts.length * 3 },
    (_, i) => mesh.vertProperties[mesh.triVerts[Math.floor(i / 3)] * mesh.numProp + (i % 3)],
  );
}

function badEdges(positions: ArrayLike<number>) {
  const { ids, count } = weldFlatOnGrid(positions, 1e-4);
  const corners = Uint32Array.from(ids).filter((_, i) => {
    const at = i - (i % 3);
    return ids[at] !== ids[at + 1] && ids[at + 1] !== ids[at + 2] && ids[at + 2] !== ids[at];
  });
  return surfaceMeshReport(corners, count, false);
}

describe("audit gp35-51: gable eaves plaster leaves no four-faced edge", () => {
  it("produces manifold plaster on the flat gable house at p=0.4 hole=9 across seeds including seed 6", () => {
    const flat: Vec2[] = [[-16.75, 0], [16.75, 0], [16.75, 11.5], [0, 27.5], [-16.75, 11.5]];
    const input = prism([flat], 34.5);
    for (let seed = 1; seed <= 10; seed += 1) {
      const { plaster } = looseBricks(runtime, input, normalizeSurfaceTexture({
        pattern: "bricks", patternPart: true, brickLoose: true, direction: "outward",
        spacing: 10, brickHeight: 5, brickJoint: 1, depth: 1, topFree: 0, brickPlaster: 0.4, brickPlasterHole: 9, seed,
      }));
      expect(plaster, `seed ${seed}`).not.toBeNull();
      const { openEdges, nonManifoldEdges } = badEdges(plaster!);
      expect({ seed, openEdges, nonManifoldEdges }).toEqual({ seed, openEdges: 0, nonManifoldEdges: 0 });
    }
  }, 60_000);
});
