import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { placementWorkplaneFromSurface } from "@/lib/placementWorkplane";
import { sketchEditTurn, turnedSketchProfile } from "@/lib/sketchEditTurn";
import { sketchOutlineBounds } from "@/lib/sketchKeyring";
import { placeSketchShape } from "@/lib/sketchPlacement";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/* GP34: with a sketch open, the 3D tab still undoes and deletes. Its body gone, Finish makes a new one of what is drawn. */
const outline: SketchProfile = {
  points: [[0, 0], [20, 0], [20, 6], [0, 6]].map(([x, z], index) => ({ id: `p${index}`, x, z })),
  segments: [0, 1, 2, 3].map((index) => ({ id: `s${index}`, startId: `p${index}`, endId: `p${(index + 1) % 4}` })),
};
const turn = sketchEditTurn({ x: 60, z: -30 }, { x: 0, z: -1 }, { x: 1, z: 0 })!;
const plate = placementWorkplaneFromSurface({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 });

function asNewBody(profile: SketchProfile) {
  const box = sketchOutlineBounds(profile)!;
  const [width, depth] = [box.maxX - box.minX, box.maxZ - box.minZ];
  return placeSketchShape({ id: "n", name: "N", kind: "mesh", color: "#fff", x: (box.minX + box.maxX) / 2, z: (box.minZ + box.maxZ) / 2, elevation: 0, rotation: 0, width, depth, height: 10, size: width } as WorkplaneShape, plate, null);
}

describe("a sketch finished whose body is gone (gp34-69)", () => {
  it("stands where it was drawn, not in the frame of the body that is gone", () => {
    const shown = turnedSketchProfile(outline, turn, "toPlate");
    const drawnAt = sketchOutlineBounds(shown)!;
    const body = asNewBody(shown);
    expect(body.x).toBeCloseTo((drawnAt.minX + drawnAt.maxX) / 2, 9);
    expect(body.z).toBeCloseTo((drawnAt.minZ + drawnAt.maxZ) / 2, 9);
    expect([body.width, body.depth].map(Math.round)).toEqual([6, 20]);
    // As it was: beside it, by the way the old body lay.
    const before = asNewBody(turnedSketchProfile(shown, turn, "toBody"));
    expect(Math.hypot(before.x - body.x, before.z - body.z)).toBeGreaterThan(50);
  });

  it("is what Finish does", () => {
    const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const finish = editor.indexOf("const finishSketch = useCallback");
    const block = editor.slice(finish, editor.indexOf("// Nothing changed: the body stays as it is", finish));
    expect(block).toContain("const turn = intoRevolve || (editingSketchShapeId && !editedBody) ? null : sketchEditTurnRef.current;");
  });
});
