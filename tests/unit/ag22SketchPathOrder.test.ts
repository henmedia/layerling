import { describe, expect, it } from "vitest";
import { orderedCadSketchPaths } from "@/lib/sketchCadProfile";
import { orderedPaths } from "@/lib/sketchPaths";
import type { SketchProfile } from "@/types/layerling";

// The order of the paths, their first segment and the way each is walked carry the CAD edge ids that saved fillets
// point at; looking segments up by id instead of searching the list (AG round 22, point 18) must not change any of it.
// The expected values are what the walk gave before that change.
const P = (id: string, x: number, z: number) => ({ id, x, z });
const profile = {
  points: [P("a", 0, 0), P("b", 1, 0), P("c", 0, 20), P("d", 2, 20), P("e", 2, 22), P("f", 4, 22), P("g", 4, 24), P("h", 9, 9), P("i", 10, 9)],
  segments: [
    { id: "loose", startId: "a", endId: "b" },
    { id: "r1", startId: "c", endId: "d" }, { id: "r2", startId: "d", endId: "e" }, { id: "r3", startId: "e", endId: "c" },
    { id: "r4", startId: "e", endId: "f" }, { id: "r5", startId: "f", endId: "g" }, { id: "r6", startId: "g", endId: "e" },
    // A second segment with an id already used is left out, as before.
    { id: "loose", startId: "h", endId: "i" },
    { id: "spur", startId: "g", endId: "h" },
  ],
} as unknown as SketchProfile;

type Walked = { id: string; closed: boolean; steps: Array<{ segment: { id: string }; from: { id: string }; to: { id: string } }> };
const walk = (paths: Walked[]) => paths.map((path) => [path.id, path.closed, path.steps.map((step) => [step.segment.id, step.from.id, step.to.id])]);

describe("sketch path order (AG round 22, point 18)", () => {
  it("orderedPaths walks two rings at a shared corner and a spur as before", () => {
    expect(walk(orderedPaths(profile))).toEqual([
      ["loose", false, [["loose", "b", "a"]]],
      ["r1", false, [["spur", "h", "g"], ["r5", "g", "f"], ["r4", "f", "e"], ["r2", "e", "d"], ["r1", "d", "c"], ["r3", "c", "e"], ["r6", "e", "g"]]],
    ]);
  });

  it("orderedCadSketchPaths walks each ring at a junction on its own, then the rest, as before", () => {
    expect(walk(orderedCadSketchPaths(profile))).toEqual([
      ["r4", true, [["r4", "e", "f"], ["r5", "f", "g"], ["r6", "g", "e"]]],
      ["r1", true, [["r1", "c", "d"], ["r2", "d", "e"], ["r3", "e", "c"]]],
      ["loose", false, [["loose", "b", "a"]]],
      ["spur", false, [["spur", "h", "g"]]],
    ]);
  });
});
