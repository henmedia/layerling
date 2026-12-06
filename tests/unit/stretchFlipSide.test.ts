import { pathToFileURL } from "node:url";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { restoreGroupedChildren, splitShapeIfCrossed, splitShapesByPlane } from "@/lib/editorBooleans";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { flipSplitPlaneSide } from "@/lib/modelSplit";
import type { WorkplaneShape } from "@/types/layerling";

function shape(id: string, kind: string, x: number, width: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind, color: "#2f9bd8", x, z: 0, elevation: 0, size: width, width, depth: kind === "cylinder" ? width : 20, height: 20, rotation: 0, locked: false, hidden: false, ...extra } as WorkplaneShape;
}

const atX: { axis: "x"; normal: [number, number, number]; position: number } = { axis: "x", normal: [1, 0, 0], position: 5 };

// Discussion #2428: Stretch only ever grew towards the arrow, so a cube could not be made longer to the left.
describe("Stretch's Flip direction", () => {
  beforeAll(() => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  });

  it("turns the plane round where it stands", () => {
    expect(flipSplitPlaneSide(atX)).toEqual({ axis: "x", normal: [-1, 0, 0], position: -5 });
    // No minus zero in the normal or the position.
    const flat = flipSplitPlaneSide({ normal: [0, 0, 1] as [number, number, number], position: 0 });
    expect(Object.is(flat.normal[0], 0)).toBe(true);
    expect(Object.is(flat.position, 0)).toBe(true);
  });

  it("grows a box to the minus side: its right end stays, its left end moves out", async () => {
    const box = shape("box", "box", 0, 40);
    const straight = await splitShapesByPlane([box], atX, () => true, splitShapeIfCrossed, undefined, 15);
    const flipped = await splitShapesByPlane([box], flipSplitPlaneSide(atX), () => true, splitShapeIfCrossed, undefined, 15);
    if (straight.status !== "done" || flipped.status !== "done") throw new Error("not stretched");
    const [right] = straight.replacements.get("box")!;
    const [left] = flipped.replacements.get("box")!;
    expect(right.width).toBeCloseTo(55, 3);
    expect(left.width).toBeCloseTo(55, 3);
    // Towards the arrow: -20 .. 35. Turned round: -35 .. 20.
    expect(right.x - right.width / 2).toBeCloseTo(-20, 3);
    expect(left.x + left.width / 2).toBeCloseTo(20, 3);
    expect(left.x - left.width / 2).toBeCloseTo(-35, 3);
  });

  it("moves a group's parts on the minus side along, those on the plus side stay", async () => {
    const built = await buildGroupedShapeFromSelection([shape("plate", "box", 0, 60), shape("near", "cylinder", -20, 6, { hole: true }), shape("far", "cylinder", 20, 6, { hole: true })], 200_000);
    if (!built.group) throw new Error("no group");
    const outcome = await splitShapesByPlane([{ ...built.group, id: "group", name: "Case" }], flipSplitPlaneSide({ ...atX, position: 0 }), () => true, splitShapeIfCrossed, undefined, 20, async (original, parts) => {
      const again = await buildGroupedShapeFromSelection(parts, 200_000);
      return again.group ? { ...again.group, id: original.id, name: original.name } : { error: "not built" };
    });
    if (outcome.status !== "done") throw new Error(outcome.status);
    const parts = restoreGroupedChildren(outcome.replacements.get("group")![0]);
    expect(parts.find((part) => part.id.startsWith("near"))!.x).toBeCloseTo(-40, 4);
    expect(parts.find((part) => part.id.startsWith("far"))!.x).toBeCloseTo(20, 4);
  });
});
