import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { shellSolidOutwardClear } from "@/lib/cadShell";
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

  it("builds a wall round the reporter's loft with a clearance", () => {
    const body = loft();
    const wall = shellSolidOutwardClear(cad, body, 3, 1, ["bottom"]);
    expect(cad.isValid(wall)).toBe(true);
    expect(cad.subShapeCount(wall, "solid")).toBe(1);
    const distances = meshPoints(cad, wall, 24).filter(({ y }) => y > 20 && y < 165).map((point) => distanceToSkin(cad, body, point));
    expect(distances.length).toBeGreaterThan(5);
    // Its inside keeps the clearance, its outside lies clearance and wall away.
    for (const distance of distances) expect(Math.min(Math.abs(distance - 1), Math.abs(distance - 4))).toBeLessThan(0.05);
    expect(distances.some((distance) => distance < 2)).toBe(true);
    expect(distances.some((distance) => distance > 3)).toBe(true);
    expect(cad.getVolume(cad.common(wall, body))).toBeLessThan(1);
  }, 300_000);
});
