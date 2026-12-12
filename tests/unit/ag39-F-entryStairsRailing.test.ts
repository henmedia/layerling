import { describe, expect, it } from "vitest";
import { entryStairsLayout, entryStairsNaturalSize, entryStairsSettings, type EntryStairsFields } from "@/lib/entryStairs";
import { entryStairsSettingsPatch } from "@/lib/entryStairsEdit";
import { transformMesh } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

function shape(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const natural = entryStairsNaturalSize(extra);
  return { id: "stairs-1", name: "Entry stairs", kind: "entryStairs", x: 10, z: 5, elevation: 0, size: natural.width, width: natural.width, depth: natural.depth, height: natural.height, rotation: 0, color: "#a9a49b", ...entryStairsSettings({}), ...extra } as WorkplaneShape;
}

/** The middle of the clear width at the wall, in the design: the point that stands at the door. */
function door(s: WorkplaneShape) {
  const layout = entryStairsLayout(s as EntryStairsFields);
  const across = (-(layout.rightExtra - layout.leftExtra) / 2) * (s.width! / layout.totalWidth);
  return transformMesh({ name: "p", vertices: [[across, 0, -s.depth! / 2]], faces: [] }, s).vertices[0];
}

// Antigravity round 39, point 31: a railing on one side only moved the box's middle, and the stairs were kept in place by
// that middle, so they slid half a rail sideways out of the door.
describe("entry stairs: the railing changed", () => {
  it("keeps the clear width's middle at the door, also turned and stretched", () => {
    for (const rotation of [0, 90, 35]) {
      for (const [from, to] of [["both", "left"], ["both", "right"], ["left", "right"], ["none", "left"], ["right", "none"]] as const) {
        const base = shape({ stairsRailing: from, rotation });
        const before = { ...base, width: base.width! * 1.5 } as WorkplaneShape;
        const after = { ...before, ...entryStairsSettingsPatch(before, { stairsRailing: to }) } as WorkplaneShape;
        door(after).forEach((value, i) => expect(value, `${rotation} ${from}→${to} ${i}`).toBeCloseTo(door(before)[i], 6));
      }
    }
  });
});
