import { describe, expect, it } from "vitest";
import { projectShapesFingerprint, sameBodies } from "@/lib/editorHistory";
import type { WorkplaneShape } from "@/types/layerling";
import { runMcpAction } from "./helpers/mcpActionHarness";

const box = (id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({ id, name: id, kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, locked: false, hidden: false, ...extra });
const looks: Partial<WorkplaneShape>[] = [{ name: "Lid", nameTyped: true }, { color: "#00ff00" }, { listFolder: "Brackets" }, { locked: true }, { shapeLocked: true }, { transparent: true }];
const forms: Partial<WorkplaneShape>[] = [{ width: 21 }, { x: 1 }, { rotation: 5 }, { hidden: true }, { hole: true }];

// Work that only reads a body - a test piece, a jig, an adapter - goes on when that body was renamed, coloured, filed or locked.
describe("a body that work only reads", () => {
  it.each(looks)("is the same with %j, alone and inside a group", (change) => {
    expect(sameBodies([box("a")], [box("a", change)])).toBe(true);
    expect(sameBodies([box("g", { groupedShapes: [box("a")] })], [box("g", { groupedShapes: [box("a", change)] })])).toBe(true);
  });

  it.each(forms)("is another one with %j", (change) => {
    expect(sameBodies([box("a")], [box("a", change)])).toBe(false);
    expect(sameBodies([box("g", { groupedShapes: [box("a")] })], [box("g", { groupedShapes: [box("a", change)] })])).toBe(false);
  });

  it("is another one when it is gone", () => expect(sameBodies([box("a"), box("b")], [box("a")])).toBe(false));

  const fit = (change: Partial<WorkplaneShape>) => {
    let shapes = [box("a"), box("b")];
    return runMcpAction("fit_piece", { ids: ["a", "b"] }, {
      sameBodies, projectShapesFingerprint, mcpObjectIds: (ids: string[]) => ids, currentShapes: () => shapes, clearanceSourceShapes: (list: unknown[]) => list, clearanceSurroundings: () => ({ lidMates: [], looseHoles: [], all: [] }),
      projectInfoRef: { current: { projectId: "one" } }, workspaceSettingsRef: { current: {} }, layerCheckPlateCenters: () => [], closedLidLeastGap: () => 0, getPrinterPlay: () => null, checkClearanceOffThread: async () => ({ notClosed: [] }),
      fitPairKey: () => "a|b", fitPairOf: () => ({ gapMm: 0.2 }), fitPieceOffThread: async () => { shapes = [box("a", change), box("b")]; return { refused: null, pieces: [box("p"), box("q")], size: 1, whole: 2, least: 1 }; },
      placeFitPieces: (pieces: WorkplaneShape[]) => ({ shapes: pieces }), mcpShapeSummary: (shape: WorkplaneShape) => shape.id,
    });
  };

  it("gives the test piece cut from it, and none once its form changed", async () => {
    for (const change of looks) await expect(fit(change)).resolves.toMatchObject({ pieces: ["p", "q"] });
    await expect(fit({ width: 9 })).rejects.toThrow("The objects were changed while the pieces were cut");
  });
});
