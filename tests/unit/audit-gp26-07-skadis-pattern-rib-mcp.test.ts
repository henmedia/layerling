import { describe, expect, it } from "vitest";
import { mcpSkadisUpdatePatch } from "@/lib/mcpShapeSettings";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { DEFAULT_SKADIS_PATTERN_RIB } from "@/lib/skadisBoardPattern";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit gp26-07: MCP update_object clears default skadisPatternRib to undefined on patterned boards", () => {
  const boardAsset = libraryShapeAssets.find((entry) => entry.id === "skadisBoard")!;

  it("clears skadisPatternRib to undefined when set back to DEFAULT_SKADIS_PATTERN_RIB (matching create_shape and ShapeInspector)", () => {
    const board = makeShapeFromAsset(boardAsset, { x: 0, z: 0 }, { skadisBoardPattern: "voronoi", skadisPatternRib: 4.5 }) as WorkplaneShape;
    expect(board.skadisPatternRib).toBe(4.5);

    const resetPatch = mcpSkadisUpdatePatch(
      board,
      { skadisPatternRib: DEFAULT_SKADIS_PATTERN_RIB },
      { skadisPatternRib: DEFAULT_SKADIS_PATTERN_RIB },
    );
    expect("skadisPatternRib" in resetPatch).toBe(true);
    expect(resetPatch.skadisPatternRib).toBeUndefined();

    // Matches create_shape output and does not pollute saved shape defaults.
    const createdDefault = makeShapeFromAsset(boardAsset, { x: 0, z: 0 }, { skadisBoardPattern: "voronoi", skadisPatternRib: DEFAULT_SKADIS_PATTERN_RIB });
    expect(createdDefault.skadisPatternRib).toBeUndefined();
    const updated = { ...board, ...resetPatch };
    expect(updated.skadisPatternRib).toBeUndefined();
    expect(shapeDefaultsFromShape(updated).skadisPatternRib).toBeUndefined();
  });

  it("keeps non-default skadisPatternRib values unchanged and stays idempotent on default boards", () => {
    const defaultPatternBoard = makeShapeFromAsset(boardAsset, { x: 0, z: 0 }, { skadisBoardPattern: "mesh" }) as WorkplaneShape;
    expect(defaultPatternBoard.skadisPatternRib).toBeUndefined();

    // Sending default rib (3) again yields undefined (no spurious state change from undefined -> 3).
    const sameAgain = mcpSkadisUpdatePatch(
      defaultPatternBoard,
      { skadisPatternRib: DEFAULT_SKADIS_PATTERN_RIB },
      { skadisPatternRib: DEFAULT_SKADIS_PATTERN_RIB },
    );
    expect(sameAgain.skadisPatternRib).toBeUndefined();

    // Sending a non-default rib (5) preserves it.
    const custom = mcpSkadisUpdatePatch(defaultPatternBoard, { skadisPatternRib: 5 }, { skadisPatternRib: 5 });
    expect("skadisPatternRib" in custom).toBe(false);
  });
});
