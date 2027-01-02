import { describe, expect, it } from "vitest";
import { normalizeCableOptions } from "@/lib/cableChannel";
import { mcpShapeParams } from "@/lib/layerlingMcpProtocol";
import { runMcpAction } from "./helpers/mcpActionHarness";

describe("audit gp57-29: make_cable_channel treats blank shape text as omitted", () => {
  const body = { id: "a", kind: "box", hole: false, hidden: false, locked: false };
  const makeScope = (onOptions: (options: ReturnType<typeof normalizeCableOptions>) => void) => ({
    currentShapes: () => [body],
    isNonSolidShape: () => false,
    bodyLocked: () => false,
    projectInfoRef: { current: { projectId: "p1" } },
    historyJumpRef: { current: 0 },
    projectShapesFingerprint: () => "fp",
    geometryAbortRef: { current: null },
    faceReadPositionsOffThread: async () => new Float32Array(9),
    cableEndNear: () => ({ point: [0, 5, 0], normal: [1, 0, 0] }),
    normalizeCableOptions,
    searchCableChannel: async (_target: unknown, _entry: unknown, _exit: unknown, options: ReturnType<typeof normalizeCableOptions>) => {
      onOptions(options);
      return {
        ok: true, length: 20, minBend: Infinity, minWall: 2, segments: [], tight: false, thin: false, holes: 0,
        exit: { point: [20, 5, 0], normal: [-1, 0, 0] },
      };
    },
    makeCableChannel: async () => ({ group: { id: "made" }, news: {} }),
    committedSummary: (shape: unknown) => shape,
    cableErrorMessage: (error: string) => error,
  });

  it("drops blank shape in mcpShapeParams for make_cable_channel", () => {
    expect(mcpShapeParams("make_cable_channel", { id: "a", shape: "", diameter: "  " })).toEqual({ id: "a" });
    expect(mcpShapeParams("make_cable_channel", { id: "a", shape: "   " })).toEqual({ id: "a" });
  });

  it("defaults to round when shape is empty or whitespace, and still refuses unknown shapes", async () => {
    let usedShape = "";
    const scope = makeScope((options) => { usedShape = options.shape; });
    await runMcpAction("make_cable_channel", { id: "a", entry: { x: 0, y: 5, z: 0 }, exit: { x: 20, y: 5, z: 0 }, shape: "", apply: false }, scope);
    expect(usedShape).toBe("round");

    usedShape = "";
    await runMcpAction("make_cable_channel", { id: "a", entry: { x: 0, y: 5, z: 0 }, exit: { x: 20, y: 5, z: 0 }, shape: "   ", apply: false }, scope);
    expect(usedShape).toBe("round");

    await expect(runMcpAction("make_cable_channel", { id: "a", entry: { x: 0, y: 5, z: 0 }, exit: { x: 20, y: 5, z: 0 }, shape: "hex", apply: false }, scope))
      .rejects.toThrow("Pass shape as round, square or slot");
  });
});
