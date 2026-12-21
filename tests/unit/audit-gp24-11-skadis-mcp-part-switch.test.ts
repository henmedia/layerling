import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { normalizeSkadisBoardPattern, normalizeSkadisPatternRib, skadisBoardPatternSetting } from "@/lib/skadisBoardPattern";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";

describe("Audit gp24-11: MCP update_object clears board-only Wall-System fields when skadisPart leaves board", () => {
  it("clears skadisBoardPattern, skadisPatternRib, chamfer, split, screw spacing/size, and open edges when skadisPart changes away from board", () => {
    const source = readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const startAnchor = 'if (target.kind === "skadis" && params.skadisBoardPattern !== undefined)';
    const endAnchor = "if (settings.cornerFillet !== undefined && target.cornerFillets)";
    const start = source.indexOf(startAnchor);
    expect(start).toBeGreaterThan(-1);
    const end = source.indexOf(endAnchor, start);
    expect(end).toBeGreaterThan(start);
    const block = source.slice(start, end);

    // Must clear board-only fields when the resulting skadisPart is not "board" (matching ShapeInspector.tsx).
    expect(block).toMatch(/normalizeSkadisPart\(patch\.skadisPart \?\? target\.skadisPart\)\s*!==\s*"board"/);
    for (const key of [
      "skadisBoardPattern",
      "skadisPatternRib",
      "skadisSlotChamfer",
      "skadisSplitBed",
      "skadisScrewSpacing",
      "skadisScrewSize",
      "skadisOpenEdges",
    ]) {
      expect(block, `missing clear for ${key}`).toContain(`"${key}"`);
    }
    // Keeps gp23-03 solid-board rib guard intact as well.
    expect(block).toContain('normalizeSkadisBoardPattern(target.skadisBoardPattern) === "solid"');
    expect(block).toContain("delete patch.skadisPatternRib;");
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
