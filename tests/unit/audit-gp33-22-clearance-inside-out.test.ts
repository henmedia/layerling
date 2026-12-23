import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { checkClearance } from "@/lib/clearanceCheck";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { checkPrint } from "@/lib/printCheck";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

type Range = [number, number];
type Box = [Range, Range, Range];

/** The twelve triangles of a box, facing outward or `inward`. */
function shell([[x0, x1], [y0, y1], [z0, z1]]: Box, inward = false) {
  const corners = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  const faces = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [3, 7, 6], [3, 6, 2], [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5]];
  return faces.flatMap(([a, b, c]) => (inward ? [a, c, b] : [a, b, c]).flatMap((index) => corners[index]));
}

function mesh(id: string, x: number, positions: number[], width = 20): WorkplaneShape {
  return {
    id, name: id, kind: "mesh", color: "#888888", x, z: 0, elevation: 0, rotation: 0, size: 20, width, depth: 20, height: 20, locked: false, hidden: false,
    importedMesh: { positions, normals: [], triangleCount: positions.length / 9, sourceFormat: "stl", baseWidth: width, baseDepth: 20, baseHeight: 20 },
  } as unknown as WorkplaneShape;
}

const OUTER: Box = [[-10, 10], [0, 20], [-10, 10]];
const CAVITIES: Box[] = [[[-8, -2], [2, 18], [-8, 8]], [[2, 8], [2, 18], [-8, 8]]];
const hollow = (cavities: number, insideOut: boolean) => [...shell(OUTER, insideOut), ...CAVITIES.slice(0, cavities).flatMap((box) => shell(box, !insideOut))];
const beside = (gap: number) => mesh("beside", 20 + gap, shell(OUTER));

async function figures(positions: number[], gap: number, splitParts = true) {
  const result = await checkClearance([mesh("hollow", 0, positions), beside(gap)], { splitParts });
  return {
    parts: result.parts.length,
    gaps: [...result.tight, ...result.fine].map((entry) => Number(entry.gapMm.toFixed(3))),
    overlaps: result.overlaps.map((entry) => Math.round(entry.volumeMm3)),
  };
}

describe("Audit gp33-22: the clearance check of a mesh that is inside out as a whole", () => {
  for (const cavities of [0, 1, 2]) {
    it(`finds the same as for the sound one, with ${cavities} cavities`, async () => {
      for (const splitParts of [true, false]) {
        expect(await figures(hollow(cavities, false), 0.3, splitParts)).toEqual({ parts: 2, gaps: [0.3], overlaps: [] });
        expect(await figures(hollow(cavities, true), 0.3, splitParts)).toEqual({ parts: 2, gaps: [0.3], overlaps: [] });
        expect(await figures(hollow(cavities, false), -1, splitParts)).toEqual({ parts: 2, gaps: [], overlaps: [400] });
        expect(await figures(hollow(cavities, true), -1, splitParts)).toEqual({ parts: 2, gaps: [], overlaps: [400] });
      }
    });
  }

  it("leaves a mesh alone in which a large loose shell is inside out beside sound bodies", async () => {
    // Two small sound boxes beside a large shell turned inside out: the two are its parts, as before.
    const loose = [...shell([[-10, 0], [0, 20], [-10, 10]], true), ...shell([[2, 5], [0, 4], [-2, 2]]), ...shell([[6, 10], [0, 4], [-2, 2]])];
    expect(await figures(loose, 0.3)).toEqual({ parts: 3, gaps: [0.3, 1], overlaps: [] });
  });

  it("leaves it alone too when the sound body stands in a recess of the loose shell", async () => {
    // An L from above, 20 mm high and inside out, and a sound box where the L is not, though within its outer measures.
    const corners = [[-10, -10], [10, -10], [10, -4], [-4, -4], [-4, 10], [-10, 10]];
    const flat = [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 5]];
    const at = (index: number, y: number) => [corners[index][0], y, corners[index][1]];
    const outward = [
      ...flat.flatMap(([a, b, c]) => [...at(a, 0), ...at(b, 0), ...at(c, 0), ...at(a, 20), ...at(c, 20), ...at(b, 20)]),
      ...corners.flatMap((_, index) => {
        const next = (index + 1) % corners.length;
        return [...at(index, 0), ...at(next, 20), ...at(next, 0), ...at(index, 0), ...at(index, 20), ...at(next, 20)];
      }),
    ];
    const inward = Array.from({ length: outward.length / 9 }, (_, index) => outward.slice(index * 9, index * 9 + 9)).flatMap((corner) => [...corner.slice(0, 3), ...corner.slice(6, 9), ...corner.slice(3, 6)]);
    const withBox = (shellOfL: number[]) => [...shellOfL, ...shell([[2, 8], [0, 8], [2, 8]])];
    const neighbour = { ...mesh("beside", 11, shell([[-5, 5], [0, 8], [-3, 3]])), z: 5, width: 10, depth: 6, height: 8, importedMesh: { positions: shell([[-5, 5], [0, 8], [-3, 3]]), normals: [], triangleCount: 12, sourceFormat: "stl", baseWidth: 10, baseDepth: 6, baseHeight: 8 } } as unknown as WorkplaneShape;
    for (const l of [outward, inward]) {
      const result = await checkClearance([mesh("hollow", 0, withBox(l)), neighbour]);
      expect(result.overlaps.map((entry) => Math.round(entry.volumeMm3))).toEqual([96]);
    }
  });

  it("the print check counts such a mesh as the one piece it is, with the walls of the sound one", async () => {
    const thin = (result: Awaited<ReturnType<typeof checkPrint>>) => ({ pieces: result.pieces.map((piece) => ({ ...piece })), walls: result.wallTriangles, thin: result.thinWalls!.places.map((place) => [place.name, Number(place.areaMm2.toFixed(2)), Number(place.thinnestMm.toFixed(3))]) });
    // A wall of 0.4 mm between the two cavities.
    const holes: Box[] = [[[-8, -0.2], [2, 18], [-8, 8]], [[0.2, 8], [2, 18], [-8, 8]]];
    const walls = (insideOut: boolean) => [...shell(OUTER, insideOut), ...holes.flatMap((box) => shell(box, !insideOut))];
    const sound = thin(await checkPrint([mesh("hollow", 0, walls(false))]));
    expect(sound.pieces.length).toBe(1);
    expect(sound.thin.length).toBeGreaterThan(0);
    expect(thin(await checkPrint([mesh("hollow", 0, walls(true))]))).toEqual(sound);
  });
});
