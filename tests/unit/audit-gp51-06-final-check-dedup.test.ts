import { describe, expect, it } from "vitest";
// @ts-expect-error -- plain JavaScript of the MCP server
import { finalCheckAnswer } from "../../scripts/layerling-mcp-final-check.mjs";

const object = (id: string) => ({ id, name: `Name ${id}`, kind: "box", hole: false, hidden: false, dimensions: { width: 20, depth: 20, height: 20 } });
const print = (places: { id: string; name: string; thinnestMm: number; areaMm2: number }[]) => ({
  nozzleMm: 0.4,
  minimumWallMm: 0.8,
  thinWalls: { measured: true, places },
  floating: [],
  smallContact: [],
  overhangs: { angle: 45, areaMm2: 0, steepestDegrees: null, steepestOn: null, steepestId: null },
  openMeshes: [],
  unchecked: [],
  joined: true,
});

describe("Audit gp51-06: final_check reports each object's thin wall once", () => {
  it("deduplicates multiple thin-wall places on the same object and keeps its thinnest wall", () => {
    const objects = [object("a"), object("b")];
    const answer = finalCheckAnswer({
      objects,
      chosen: objects,
      expected: [],
      answers: {
        print: print([
          { id: "a", name: "Name a", thinnestMm: 0.6, areaMm2: 10 },
          { id: "a", name: "Name a", thinnestMm: 0.4, areaMm2: 12 },
          { id: "b", name: "Name b", thinnestMm: 0.5, areaMm2: 8 },
          { id: "b", name: "Name b", thinnestMm: 0.5, areaMm2: 8 },
        ]),
        clearance: { threshold: 0.3, parts: [], overlaps: [], touching: [], near: [], clearCount: 0, unchecked: [] },
        layers: { layerHeight: 0.2, coarsened: false, layers: 100, findings: [], unchecked: [] },
        play: { play: 0.2, measured: true, printer: { id: "p", name: "P" } },
      },
    });
    const thin = answer.problems.filter((entry: { kind: string }) => entry.kind === "thinWall");
    expect(thin).toEqual([
      { kind: "thinWall", text: "Name a has a wall of 0.4 mm, under 0.8 mm", ids: ["a"] },
      { kind: "thinWall", text: "Name b has a wall of 0.5 mm, under 0.8 mm", ids: ["b"] },
    ]);
  });
});
