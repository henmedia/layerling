import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { holePatternCenters, normalizeHolePattern, type HolePatternSettings } from "@/lib/holePattern";

/*
 * Holes along the edge of a plate with straight sides and a slanted one: each side keeps its own distance. Square holes
 * stand a corner towards the slanted side and lie further in there; along the straight ones the margin stays as set.
 */
beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await getManifoldRuntime();
});

type Corner = [number, number];
/** A plate about the middle with one corner cut off at 45 degrees. */
const chamfered = (width: number, height: number, cut: number): Corner[] => [[-width / 2, -height / 2], [width / 2, -height / 2], [width / 2, height / 2 - cut], [width / 2 - cut, height / 2], [-width / 2, height / 2]];
const square: Partial<HolePatternSettings> = { form: "square", size: 6, margin: 3, spacing: 12, arrangement: "perimeter", perimeterBy: "spacing" };
const ring = (corners: Corner[], patch: Partial<HolePatternSettings> = {}) =>
  holePatternCenters({ loops: [corners.map(([u, v]) => ({ u, v }))] }, normalizeHolePattern({ ...square, ...patch })).centers;
/** The least room between the holes and each side of the plate. */
const rooms = (corners: Corner[], centers: { u: number; v: number }[], width: number, height: number) => corners.map(([u, v], index) => {
  const [pu, pv] = corners[(index + 1) % corners.length];
  const long = Math.hypot(pu - u, pv - v);
  const [nu, nv] = [-(pv - v) / long, (pu - u) / long];
  return Math.min(...centers.map((hole) => (hole.u - u) * nu + (hole.v - v) * nv)) - (Math.abs(nu) * width + Math.abs(nv) * height) / 2;
});

describe("square holes along the edge of a plate with one slanted side", () => {
  it("keep the margin on the straight sides and on the slanted one", () => {
    const plate = chamfered(60, 40, 10);
    const centers = ring(plate);
    expect(centers).toHaveLength(12);
    for (const room of rooms(plate, centers, 6, 6)) expect(room).toBeCloseTo(3, 2);
  });

  it("are there on a narrow plate", () => {
    const plate = chamfered(14, 60, 6);
    const centers = ring(plate);
    expect(centers).toHaveLength(5);
    for (const room of rooms(plate, centers, 6, 6)) expect(room).toBeGreaterThan(2.99);
    // The two long sides leave a strip 2 mm wide: the holes stand on its edge, 3 mm and half a hole in.
    for (const { u } of centers) expect(Math.abs(u)).toBeCloseTo(1, 3);
  });

  it("keep it with turned rectangles, in a house and round a coarse corner", () => {
    const house: Corner[] = [[-30, -20], [30, -20], [30, 5], [0, 28], [-30, 5]];
    for (const room of rooms(house, ring(house), 6, 6)) expect(room).toBeCloseTo(3, 2);
    for (const room of rooms(house, ring(house, { form: "rectangle", size: 8, height: 4 }), 8, 4)) expect(room).toBeGreaterThan(2.99);
    const round: Corner[] = [];
    for (const [u, v, from] of [[15, 5, 0], [-15, 5, 90], [-15, -5, 180], [15, -5, 270]]) {
      for (let k = 0; k <= 6; k += 1) round.push([u + 15 * Math.cos(((from + k * 15) * Math.PI) / 180), v + 15 * Math.sin(((from + k * 15) * Math.PI) / 180)]);
    }
    const centers = ring(round, { size: 2, spacing: 5 });
    expect(Math.max(...centers.map(({ u }) => u))).toBeCloseTo(26, 2);
    expect(Math.max(...centers.map(({ v }) => v))).toBeCloseTo(16, 2);
  });
});
