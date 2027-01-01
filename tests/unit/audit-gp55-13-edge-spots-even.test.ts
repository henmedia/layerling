import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { edgeSpots } from "@/lib/holePattern";

/*
 * Spots along the edge, one on every corner: sides that are alike get alike many, however the plate is turned. Which
 * side got the one left over was up to rounding before: eight on a 60 x 40 plate had one in the middle of the left
 * side and none on the right.
 */
let runtime: Awaited<ReturnType<typeof getManifoldRuntime>>;
beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  runtime = await getManifoldRuntime();
});

/** How many spots lie on each side of a plate (corners not counted): bottom, top, left, right. */
function onSides(width: number, height: number, turn: number, count: number) {
  const angle = (turn * Math.PI) / 180;
  const at = (u: number, v: number) => ({ u: u * Math.cos(angle) - v * Math.sin(angle), v: u * Math.sin(angle) + v * Math.cos(angle) });
  const [a, b] = [width / 2, height / 2];
  const made = edgeSpots(runtime, [[at(-a, -b), at(a, -b), at(a, b), at(-a, b)]], { distance: 5, count, spacing: 10, corners: true, start: 0, most: 500 });
  if (!made || made === "tooMany") throw new Error("No spots");
  const back = made.centers.map(({ u, v }) => ({ u: u * Math.cos(angle) + v * Math.sin(angle), v: -u * Math.sin(angle) + v * Math.cos(angle) }));
  const inner = (at: number, end: number) => Math.abs(at) < end - 0.01;
  return [
    back.filter(({ u, v }) => v < -b + 5.01 && inner(u, a - 5)).length,
    back.filter(({ u, v }) => v > b - 5.01 && inner(u, a - 5)).length,
    back.filter(({ u, v }) => u < -a + 5.01 && inner(v, b - 5)).length,
    back.filter(({ u, v }) => u > a - 5.01 && inner(v, b - 5)).length,
  ];
}

describe("spots along the edge of a plate", () => {
  const turns = [0, 10, 30, -40, 90, 145];
  it.each(turns)("lie alike on sides that are alike, turned %i degrees", (turn) => {
    // The side with the widest gap gets the next one: 25 mm apart at the most, not 30.
    expect(onSides(60, 40, turn, 8)).toEqual([1, 1, 1, 1]);
    expect(onSides(110, 60, turn, 10)).toEqual([2, 2, 1, 1]);
  });

  it.each(turns)("still share out by length where no side is tied, turned %i degrees", (turn) => {
    expect(onSides(90, 30, turn, 10)).toEqual([3, 3, 0, 0]);
    expect(onSides(60, 40, turn, 16)).toEqual([4, 4, 2, 2]);
  });
});
