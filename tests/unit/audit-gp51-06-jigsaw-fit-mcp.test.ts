import { describe, expect, it } from "vitest";
import { validateJigsawMcpParams } from "@/lib/jigsawPuzzle";
import { mcpShapeParams } from "@/lib/layerlingMcpProtocol";

describe("Audit gp51-06: jigsaw_puzzle and fit_piece MCP validation", () => {
  it("accepts valid jigsaw_puzzle parameters and strips nulls via mcpShapeParams", () => {
    expect(() => validateJigsawMcpParams({
      columns: 4, rows: 3, play: 0.2, tabShape: "round", tabSize: 0.3,
      irregular: 0.5, seed: 42, spread: 5, numbers: true, tray: true, trayLines: false,
    })).not.toThrow();
    expect(() => validateJigsawMcpParams({})).not.toThrow();
    const cleaned = mcpShapeParams("jigsaw_puzzle", { ids: ["a"], columns: null, play: null, tabShape: null });
    expect(cleaned).toEqual({ ids: ["a"] });
    expect(() => validateJigsawMcpParams(cleaned)).not.toThrow();
  });

  it("refuses wrong types, out-of-range numbers, unknown tabShape and >400 pieces on jigsaw_puzzle", () => {
    expect(() => validateJigsawMcpParams({ columns: 0 })).toThrow(/columns/);
    expect(() => validateJigsawMcpParams({ columns: 41 })).toThrow(/columns/);
    expect(() => validateJigsawMcpParams({ columns: 2.5 })).toThrow(/columns/);
    expect(() => validateJigsawMcpParams({ rows: -1 })).toThrow(/rows/);
    expect(() => validateJigsawMcpParams({ columns: 25, rows: 20 })).toThrow(/400/);
    expect(() => validateJigsawMcpParams({ play: 0.01 })).toThrow(/play/);
    expect(() => validateJigsawMcpParams({ play: 2 })).toThrow(/play/);
    expect(() => validateJigsawMcpParams({ tabSize: 0.1 })).toThrow(/tabSize/);
    expect(() => validateJigsawMcpParams({ tabSize: 0.5 })).toThrow(/tabSize/);
    expect(() => validateJigsawMcpParams({ irregular: 1.5 })).toThrow(/irregular/);
    expect(() => validateJigsawMcpParams({ seed: 0 })).toThrow(/seed/);
    expect(() => validateJigsawMcpParams({ seed: 10000 })).toThrow(/seed/);
    expect(() => validateJigsawMcpParams({ spread: -1 })).toThrow(/spread/);
    expect(() => validateJigsawMcpParams({ spread: 51 })).toThrow(/spread/);
    expect(() => validateJigsawMcpParams({ tabShape: "hexagon" })).toThrow(/tabShape/);
    expect(() => validateJigsawMcpParams({ numbers: "yes" })).toThrow(/numbers/);
    expect(() => validateJigsawMcpParams({ tray: 1 })).toThrow(/tray/);
    expect(() => validateJigsawMcpParams({ trayLines: "false" })).toThrow(/trayLines/);
  });

  it("strips null optional fields for fit_piece", () => {
    expect(mcpShapeParams("fit_piece", { ids: ["a", "b"], size: null })).toEqual({ ids: ["a", "b"] });
  });
});
