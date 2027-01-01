import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import { JoinType, type OcctKernel, type ShapeHandle } from "occt-wasm";
import { offsetSolidSideways, shellClearanceRoom, shellSolidOutward } from "@/lib/cadShell";
import { initOffsetSidewaysKernel } from "./helpers/offsetSidewaysHarness";

const FIXTURE = join(dirname(fileURLToPath(import.meta.url)), "../fixtures/smooth-loft-sideways-3296.brep.gz");

/** Lowest and highest point of the mesh; the kernel's box of a free surface is wider than the surface. */
function meshHeights(cad: OcctKernel, solid: ShapeHandle) {
  const { positions } = cad.tessellate(cad.copy(solid), { linearDeflection: 0.05, angularDeflection: 0.16 });
  let low = Infinity;
  let high = -Infinity;
  for (let i = 1; i < positions.length; i += 3) {
    low = Math.min(low, positions[i]);
    high = Math.max(high, positions[i]);
  }
  return { low, high };
}

function surfaceCounts(cad: OcctKernel, solid: ShapeHandle) {
  const counts: Record<string, number> = {};
  for (const face of cad.getSubShapes(solid, "face")) counts[cad.surfaceType(face)] = (counts[cad.surfaceType(face)] ?? 0) + 1;
  return counts;
}

describe("offset sideways of a smooth loft (Issue #3296)", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    cad = await initOffsetSidewaysKernel();
  });

  // Before, the cut at the flat bottom never came back from the kernel and the editor gave up after minutes.
  it("grows the reporter's loft by 3 mm and keeps its top and bottom at their height", () => {
    const loft = cad.fromBREP(gunzipSync(readFileSync(FIXTURE)).toString("utf8"));
    const grown = offsetSolidSideways(cad, loft, 3, false, "round");
    expect(cad.isValid(grown)).toBe(true);
    const { low, high } = meshHeights(cad, grown);
    expect(low).toBeCloseTo(0, 4);
    expect(high).toBeCloseTo(185, 4);
    const counts = surfaceCounts(cad, grown);
    expect(counts.offset ?? 0).toBe(0);
    expect(counts.plane).toBe(2);
    // The whole offset holds 10 066 181 mm3; without the 3 mm slabs over and under the loft about 9 766 025 are left.
    expect(cad.getVolume(grown) / 9_766_025).toBeCloseTo(1, 4);
    const box = cad.getBoundingBox(grown, false);
    expect(box.xmax - box.xmin).toBeCloseTo(216, 2);
    expect(box.zmax - box.zmin).toBeCloseTo(310, 2);
  });

  it("grows a wall round the loft, and the room for a clearance, with the bottom open", () => {
    const loft = cad.fromBREP(gunzipSync(readFileSync(FIXTURE)).toString("utf8"));
    const wall = shellSolidOutward(cad, loft, 3, ["bottom"]);
    expect(cad.isValid(wall)).toBe(true);
    expect(cad.getVolume(wall) / 620_709).toBeCloseTo(1, 4);
    expect(meshHeights(cad, wall).low).toBeCloseTo(0, 4);
    const room = shellClearanceRoom(cad, loft, 3, ["bottom"]);
    expect(cad.isValid(room)).toBe(true);
    // The loft (9 302 462 mm3) and the wall round it fill that room.
    expect(cad.getVolume(room) / (9_302_462 + 620_709)).toBeCloseTo(1, 4);
  });

  it("leaves the flat and round faces beside a free wall flat and round", () => {
    const wall = cad.makeBSplineEdge([-20, 0, 15, -8, 0, 24, 8, 0, 8, 20, 0, 15], [], [0, 1], [4, 4], 3);
    const line = (a: [number, number], b: [number, number]) => cad.makeLineEdge({ x: a[0], y: 0, z: a[1] }, { x: b[0], y: 0, z: b[1] });
    const outline = cad.makeWire([wall, line([20, 15], [20, -15]), line([20, -15], [-20, -15]), line([-20, -15], [-20, 15])]);
    const body = cad.extrude(cad.makeFace(outline), 0, 30, 0);
    // What the kernel itself gives: the free wall comes as "that other one, moved".
    const plain = surfaceCounts(cad, cad.offset(body, 2, 1e-6, JoinType.Arc));
    expect(plain.offset).toBe(1);
    const grown = offsetSolidSideways(cad, body, 2, false, "round");
    expect(cad.isValid(grown)).toBe(true);
    const counts = surfaceCounts(cad, grown);
    expect(counts.offset ?? 0).toBe(0);
    // Top, bottom and the three straight sides.
    expect(counts.plane).toBe(5);
    // The corners between two straight sides; the two beside the free wall are free surfaces from the kernel already.
    expect(counts.cylinder).toBe(2);
    const { low, high } = meshHeights(cad, grown);
    expect(low).toBeCloseTo(0, 4);
    expect(high).toBeCloseTo(30, 4);
  });
});
