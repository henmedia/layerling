import { describe, expect, it } from "vitest";
import { ribbonWays, SBC_BOARD_ORDER, SBC_BOARDS } from "@/lib/sbcBoards";

// Antigravity round 39, point 11: with no clearance and no reach a way that ends right at the board's
// left, right or front edge (-0, the width, -0) was taken for one at the back, so a second ribbon at the
// same edge was stacked across the wrong axis. A clearance of a millionth of a mm read the edge right.
describe("ribbon cable ways at the board's edge", () => {
  it("are the same with no clearance as with a tiny one", () => {
    for (const type of SBC_BOARD_ORDER) {
      const board = SBC_BOARDS[type];
      const exact = ribbonWays(board, 0, 0);
      const grown = ribbonWays(board, 1e-6, 0);
      for (const [part, way] of exact) {
        const other = grown.get(part)!;
        for (const key of ["x0", "x1", "y0", "y1", "bottom", "top"] as const) expect(way[key], `${type} ${part.name} ${key}`).toBeCloseTo(other[key], 4);
      }
    }
  });
});
