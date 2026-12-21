import { describe, expect, it } from "vitest";
import { normalizeSkadisBoardPattern, normalizeSkadisPatternRib, skadisBoardPatternSetting } from "@/lib/skadisBoardPattern";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { mcpSkadisUpdatePatch } from "@/lib/mcpShapeSettings";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit gp24-11: MCP update_object clears board-only Wall-System fields when skadisPart leaves board", () => {
  it("clears skadisBoardPattern, skadisPatternRib, chamfer, split, screw spacing/size, and open edges when skadisPart changes away from board", () => {
    // Since gp24-06 the MCP update path does this in mcpSkadisUpdatePatch, clearing what ShapeInspector clears on a part switch.
    const boardAsset = libraryShapeAssets.find((entry) => entry.id === "skadisBoard")!;
    const board = {
      ...makeShapeFromAsset(boardAsset, { x: 0, z: 0 }, { skadisBoardPattern: "voronoi", skadisPatternRib: 4 }),
      skadisSlotChamfer: 0.6,
      skadisSplitBed: 256,
      skadisScrewSpacing: 120,
      skadisScrewSize: 4,
      skadisOpenEdges: true,
    } as WorkplaneShape;
    const out = mcpSkadisUpdatePatch(board, { skadisPart: "bin" }, { skadisPart: "bin" });
    for (const key of [
      "skadisBoardPattern",
      "skadisPatternRib",
      "skadisSlotChamfer",
      "skadisSplitBed",
      "skadisScrewSpacing",
      "skadisScrewSize",
      "skadisOpenEdges",
    ] as const) {
      expect(key in out, `missing clear for ${key}`).toBe(true);
      expect(out[key], key).toBeUndefined();
    }
    // A plain move of the board keeps them.
    const move = mcpSkadisUpdatePatch(board, { x: 5 }, { x: 5 });
    expect("skadisBoardPattern" in move).toBe(false);
  });

  it("keeps create-from-asset defaults and pattern normalization idempotent", () => {
    const boardAsset = libraryShapeAssets.find((entry) => entry.id === "skadisBoard")!;
    const binAsset = libraryShapeAssets.find((entry) => entry.id === "skadisBin")!;
    const board = makeShapeFromAsset(boardAsset, { x: 0, z: 0 }, { skadisBoardPattern: "voronoi", skadisPatternRib: 4 });
    expect(board.skadisBoardPattern).toBe("voronoi");
    expect(board.skadisPatternRib).toBe(4);
    const bin = makeShapeFromAsset(binAsset, { x: 0, z: 0 }, { skadisBoardPattern: "voronoi", skadisPatternRib: 4 });
    expect(bin.skadisBoardPattern).toBeUndefined();
    expect(bin.skadisPatternRib).toBeUndefined();
    expect(skadisBoardPatternSetting("mesh", "board")).toBe("mesh");
    expect(skadisBoardPatternSetting("solid", "board")).toBeUndefined();
    expect(skadisBoardPatternSetting("mesh", "bin")).toBeUndefined();
    expect(normalizeSkadisBoardPattern(normalizeSkadisBoardPattern("octagon"))).toBe("octagon");
    expect(normalizeSkadisPatternRib(normalizeSkadisPatternRib(4.5))).toBe(4.5);
  });
});
