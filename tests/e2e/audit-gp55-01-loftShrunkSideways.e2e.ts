import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { offsetSolidSideways } from "@/lib/cadShell";
import { initOffsetSidewaysKernel } from "./helpers/offsetSidewaysHarness";

const FIXTURE = join(dirname(fileURLToPath(import.meta.url)), "../fixtures/smooth-loft-sideways-3296.brep.gz");

/** Points of the mesh of a body, about `count` of them. */
function meshPoints(cad: OcctKernel, solid: ShapeHandle, count: number) {
  const { positions } = cad.tessellate(cad.copy(solid), { linearDeflection: 0.1, angularDeflection: 0.3 });
  const step = Math.max(1, Math.floor(positions.length / 3 / count)) * 3;
  const points: Array<{ x: number; y: number; z: number }> = [];
  for (let i = 0; i < positions.length; i += step) points.push({ x: positions[i], y: positions[i + 1], z: positions[i + 2] });
  return points;
}

/** How far a point lies from the nearest skin of a body. */
function distanceToSkin(cad: OcctKernel, skin: ShapeHandle, { x, y, z }: { x: number; y: number; z: number }) {
  return cad.distanceBetween(skin, cad.makeVertex(x, y, z));
}

describe("the smooth loft of Issue #3296 where it was refused", () => {
  let cad: OcctKernel;
  const loft = () => cad.fromBREP(gunzipSync(readFileSync(FIXTURE)).toString("utf8"));

  beforeAll(async () => {
    cad = await initOffsetSidewaysKernel();
  });

  it("shrinks the sides of the reporter's loft by 3 mm and keeps its height", () => {
    const body = loft();
    const shrunk = offsetSolidSideways(cad, body, 3, true, "round");
    expect(cad.isValid(shrunk)).toBe(true);
    // Grown by 3 mm the loft gains 463 563 mm3; shrunk it loses a little less.
    expect(cad.getVolume(shrunk) / 8_849_543).toBeCloseTo(1, 4);
    const [walls] = cad.getSubShapes(body, "shell");
    const points = meshPoints(cad, shrunk, 16);
    const heights = points.map(({ y }) => y);
    expect(Math.min(...heights)).toBeCloseTo(0, 3);
    expect(Math.max(...heights)).toBeCloseTo(185, 3);
    // Well away from top and bottom the old wall is the nearest skin.
    const middle = points.filter(({ y }) => y > 20 && y < 165);
    expect(middle.length).toBeGreaterThan(5);
    for (const point of middle) expect(Math.abs(distanceToSkin(cad, walls, point) - 3)).toBeLessThan(0.05);
  }, 300_000);
});
