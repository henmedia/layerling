import { describe, expect, it } from "vitest";
import * as projectHistory from "@/lib/editorHistory";
import { runMcpAction } from "./helpers/mcpActionHarness";

// A number where a text goes is its digits; it was passed over, so a place card or a title block field was missing without a word.
const text = { id: "a", kind: "text" };

describe("layer_text with names", () => {
  const tags = (params: Record<string, unknown>) => {
    const asked: { names?: string[]; gap?: number } = {};
    return runMcpAction("layer_text", { id: "a", ...params }, {
      currentShapes: () => [text], bodyLocked: () => false, offersTextLayers: () => true, textLayerStack: () => ({ source: text, layers: [], flush: null, back: null }), nameTagSource: (source: unknown) => source, limitedText: (value: string) => value,
      layerTextLayersError: () => null, DEFAULT_TEXT_LAYERS: [], shapeWidth: () => 10, shapeDepth: () => 10, resolveLayerTextKeyrings: () => ({ keyring: null, keyring2: null }), projectInfoRef: { current: { projectId: "one" } }, projectShapesFingerprint: () => "same",
      keyringRuntimeReady: async () => undefined, tagFlushArgument: () => null, tagBackArgument: () => null, commitShapes: () => undefined, committedSummary: (shape: unknown) => shape,
      nameTagsFor: (_tag: unknown, names: string[], gap: number) => { Object.assign(asked, { names, gap }); return names.map((name) => ({ id: name })); },
    }).then((answer) => ({ answer, asked }));
  };

  it("makes a tag of a number, names a gap it could not use and says where the list was cut", async () => {
    expect((await tags({ names: ["Ann", 7, " ", null] })).asked).toEqual({ names: ["Ann", "7"], gap: 5 });
    expect((await tags({ names: ["Ann"], gap: -4 })).answer.note).toBe("Not every number could be used as given: gap -4 became 0.");
    expect((await tags({ names: Array.from({ length: 101 }, (_, index) => index) })).answer.note).toBe("Only the first 100 names were used.");
    expect((await tags({ names: ["Ann"] })).answer).not.toHaveProperty("note");
  });

  it("counts only the names that are some before it says the list was cut", async () => {
    const list = Array.from({ length: 101 }, (_, index) => (index < 2 ? " " : `Name ${index}`));
    const { answer, asked } = await tags({ names: list });
    expect(asked.names).toHaveLength(99);
    expect(answer).not.toHaveProperty("note");
    expect((await tags({ names: [...list, "Ann", "Bo"] })).asked.names).toHaveLength(100);
  });

  it("refuses what is no name and no gap", async () => {
    await expect(tags({ names: ["Ann", { first: "Bo" }] })).rejects.toThrow("names[1] must be text");
    await expect(tags({ names: ["Ann"], gap: "wide" })).rejects.toThrow("gap must be a finite number");
  });
});

it("export_drawing takes a number for a field of the title block", async () => {
  let given: unknown;
  const draw = (params: Record<string, unknown>) => runMcpAction("export_drawing", params, {
    mcpObjectIds: () => [], viewedShapes: () => [], DRAWING_PRINT_PAPERS: ["a4"], drawingPrintPaper: () => "a4", projectInfoRef: { current: { projectName: "x" } },
    buildDrawing: async (_shapes: unknown, _all: unknown, _name: unknown, info: unknown) => { given = info; return { drawing: null, hiddenNote: false }; },
  });
  await expect(draw({ drawingNumber: 1042, revision: 2, drawnBy: "AB" })).rejects.toThrow("status.addSolidBeforeExport");
  expect(given).toEqual({ number: "1042", revision: "2", drawnBy: "AB" });
  await expect(draw({ drawnBy: ["AB"] })).rejects.toThrow("drawnBy must be text");
});

it("save_project says when it took another number of steps than asked for", async () => {
  const save = (history: unknown) => runMcpAction("save_project", { history }, {
    ...projectHistory, projectInteractionActiveRef: { current: false }, vaseBeingDragged: () => false, settleVases: () => undefined, flushPendingNoteCommitRef: { current: () => undefined }, historyToStore: () => ({ entries: [{ shapes: [] }], index: 0 }), projectInfoRef: { current: { projectId: "one" } }, workspaceSettingsRef: { current: { historyLimit: 20 } }, historyViewStateRef: { current: null }, EXPORT_PICTURE_DEADLINE_MS: 1,
    capturedDesignPicture: async () => null, isDesignPreview: () => false, ownDesignPreview: () => null, ownPreviewRef: { current: null }, lylThumbnailFiles: () => [], projectThumbnailPngBytes: async () => null, historyRef: { current: [{ shapes: [] }] }, historyIndexRef: { current: 0 },
    editorHistoryForExport: () => ({ entries: [], index: 0 }), shapesRef: { current: [] }, projectModifiedAtRef: { current: 0 }, snapGridRef: { current: 1 }, placementElevationRef: { current: 0 }, placementWorkplaneRef: { current: null }, mcpLiveProjectSaveFields: () => ({ projectName: "x" }),
    exportLylProject: async () => new Uint8Array(2), readPresentationText: () => "", notesRef: { current: [] }, projectAssetsRef: { current: [] }, projectAttachmentsRef: { current: [] }, projectExportFileName: () => "x.lyl",
  });
  expect((await save(-5)).note).toBe("Not every number could be used as given: history -5 became 0.");
  expect(await save(3)).not.toHaveProperty("note");
  expect(await save("all")).not.toHaveProperty("note");
});
