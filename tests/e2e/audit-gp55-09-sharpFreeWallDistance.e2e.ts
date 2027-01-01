import { beforeAll, describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { offsetSolidSideways } from "@/lib/cadShell";
import { initOffsetSidewaysKernel } from "./helpers/offsetSidewaysHarness";

/** An upright block, 40 x 30 x 30 mm, whose back wall is a free curve. */
function blockWithFreeWall(cad: OcctKernel) {
  const wall = cad.makeBSplineEdge([-20, 0, 15, -8, 0, 24, 8, 0, 8, 20, 0, 15], [], [0, 1], [4, 4], 3);
  const line = (a: [number, number], b: [number, number]) => cad.makeLineEdge({ x: a[0], y: 0, z: a[1] }, { x: b[0], y: 0, z: b[1] });
  const outline = cad.makeWire([wall, line([20, 15], [20, -15]), line([20, -15], [-20, -15]), line([-20, -15], [-20, 15])]);
  return cad.extrude(cad.makeFace(outline), 0, 30, 0);
}

/** How far the back wall of a grown body lies from the body it came from, at the corners of its mesh clear of its ends. */
function wallDistances(cad: OcctKernel, grown: ShapeHandle, body: ShapeHandle) {
  const { positions } = cad.tessellate(cad.copy(grown), { linearDeflection: 0.01, angularDeflection: 0.1 });
  const distances: number[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < positions.length; i += 3) {
    const [x, y, z] = [positions[i], positions[i + 1], positions[i + 2]];
    const key = `${x.toFixed(1)},${z.toFixed(1)}`;
    if (Math.abs(x) > 19 || z < 5 || seen.has(key)) continue;
    seen.add(key);
    distances.push(cad.distanceBetween(body, cad.makeVertex(x, Math.min(Math.max(y, 1), 29), z)));
  }
  return distances;
}

describe("a free wall grown with sharp corners (after Issue #3296)", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    cad = await initOffsetSidewaysKernel();
  });

  // Written out as a free surface for the cut that follows, the wall lay up to 0.3 mm off, and a share of the body's whole
  // volume did not tell.
  it("lies the distance asked for away all along, sides only", () => {
    const body = blockWithFreeWall(cad);
    const distances = wallDistances(cad, offsetSolidSideways(cad, body, 2, false, "sharp"), body);
    expect(distances.length).toBeGreaterThan(10);
    for (const distance of distances) expect(Math.abs(distance - 2)).toBeLessThan(0.02);
  });
});
