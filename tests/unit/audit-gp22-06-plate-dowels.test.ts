import { describe, expect, it } from "vitest";
import { plateOfShape, type PlateWorkspace } from "@/lib/buildPlates";
import { withLooseDowelsClear } from "@/lib/editorBooleans";
import { t } from "@/lib/i18n";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(id: string, name: string, x: number, z: number, width = 40, depth = 40, height = 20): WorkplaneShape {
  return {
    id,
    name,
    kind: "box",
    color: "#3b82f6",
    x,
    z,
    elevation: 0,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
  };
}

describe("Audit gp22-06: withLooseDowelsClear keeps dowels on their source plate in multi-plate designs", () => {
  const twoPlates: PlateWorkspace = { width: 250, depth: 250, plates: ["Plate 1", "Plate 2"] };

  it("moves overlapping dowels clear of bodies on the same plate (single-plate baseline)", () => {
    const source = makeBox("a", "Block", 0, 0, 40, 40, 20);
    const left = makeBox("a-pos", "Block (X+)", 10, 0, 20, 40, 20);
    const right = makeBox("a-neg", "Block (X-)", -10, 0, 20, 40, 20);
    const dowels = makeBox("a-dowels", t("split.dowelsName", { name: "Block" }), 10, 0, 10, 10, 10);
    const replacements = new Map<string, WorkplaneShape[]>([["a", [left, right, dowels]]]);
    const cleared = withLooseDowelsClear(replacements, [source], { width: 250, depth: 250 });
    const movedDowels = cleared.get("a")![2]!;
    // Right of maxX(20) + 2*3 = 26 -> center at 26 + 5 = 31.
    expect(movedDowels.x).toBeCloseTo(31, 4);
  });

  it("does not teleport Plate 1 dowels onto Plate 2 when Plate 2 holds another body", () => {
    const plate1Source = makeBox("a", "Block", 0, 0, 40, 40, 20);
    const plate2Body = makeBox("b", "Other", 270, 0, 40, 40, 20);
    const left = makeBox("a-pos", "Block (X+)", 10, 0, 20, 40, 20);
    const right = makeBox("a-neg", "Block (X-)", -10, 0, 20, 40, 20);
    // Dowels overlap `left` on Plate 1.
    const dowels = makeBox("a-dowels", t("split.dowelsName", { name: "Block" }), 10, 0, 10, 10, 10);
    const replacements = new Map<string, WorkplaneShape[]>([["a", [left, right, dowels]]]);

    const cleared = withLooseDowelsClear(replacements, [plate1Source, plate2Body], twoPlates);
    const movedDowels = cleared.get("a")![2]!;

    // Must stay on Plate 1 beside the Plate 1 pieces (x = 31), NOT jump past Plate 2 (x = 301).
    expect(plateOfShape(twoPlates, movedDowels)).toBe(0);
    expect(movedDowels.x).toBeCloseTo(31, 4);
  });
});
