import { describe, expect, it } from "vitest";
import { SPLIT_CONNECTOR_KINDS, normalizeSplitConnectorOptions, splitConnectorDefaults } from "@/lib/splitConnectors";
import { runMcpAction } from "./helpers/mcpActionHarness";

describe("audit gp57-16: split_objects rotation limit note, create_tool_insert project guard, reference_image base64", () => {
  it("reports clamped plane rotation in split_objects note", async () => {
    const box = { id: "b1", name: "Box", hidden: false, locked: false };
    const scope = {
      SPLIT_CONNECTOR_KINDS,
      MAX_STRETCH_LENGTH: 1000,
      MAX_SPLIT_PIECES: 20,
      MAX_CONNECTOR_SPOTS: 20,
      PATTERN_PERIOD_MIN: 1,
      PATTERN_PERIOD_MAX: 500,
      mcpObjectIds: () => ["b1"],
      selectedIdsRef: { current: [] },
      findShape: () => box,
      bodyLocked: () => false,
      mcpNonSolidRefusal: () => null,
      normalizeSplitConnectorOptions,
      splitConnectorDefaults,
      getPrinterPlay: () => null,
      placementWorkplaneRef: { current: null },
      splitAxisFromLabel: () => "y",
      splitAxisLabel: (a: string) => (a === "y" ? "Z" : a === "z" ? "Y" : "X"),
      splitRotationAxes: () => ["x", "z"],
      meshForShape: () => ({ vertices: [[0, 0, 0], [10, 10, 10]] }),
      modelSplitPlane: () => ({ axis: "y", position: 5, min: 0, max: 10, rotation: [180, 0] }),
      currentShapes: () => [box],
      projectShapesFingerprint: () => "fp",
      projectInfoRef: { current: { projectId: "p1" } },
      geometryAbortRef: { current: null },
      rebuildStretchedGroupRef: { current: null },
      splitShapesByPlaneOffThread: async () => ({ status: "done", splitCount: 1, replacements: new Map([["b1", [box]]]), closedHoles: 0 }),
      withLooseDowelsClear: (r: unknown) => r,
      workspaceSettingsRef: { current: {} },
      replaceInFolders: () => [box],
      commitShapes: () => true,
      withClosedHolesNote: (s: string) => s,
      withConnectorsNote: (s: string) => s,
      filamentDowels: () => false,
      committedSummary: (s: unknown) => s,
    };

    const result = await runMcpAction("split_objects", { ids: ["b1"], axis: "z", rotationX: 250 }, scope);
    expect(result.rotationX).toBe(180);
    expect(result.note).toContain("Not every number could be used as given: rotationX 250 became 180.");
  });

  it("refuses create_tool_insert if project changes during loadToolInsertLabelFonts before testPrint", async () => {
    const projectInfoRef = { current: { projectId: "p1" } };
    let placedTest = false;
    const scope = {
      projectInfoRef,
      MIN_TOOL_INSERT_CLEARANCE: 0,
      MAX_TOOL_INSERT_CLEARANCE: 5,
      MIN_TOOL_INSERT_POCKET_DEPTH: 1,
      MAX_TOOL_INSERT_POCKET_DEPTH: 100,
      MIN_TOOL_INSERT_FLOOR: 1,
      MAX_TOOL_INSERT_FLOOR: 50,
      MAX_TOOL_INSERT_CHAMFER: 5,
      MAX_TOOL_INSERT_SMOOTHING: 10,
      MIN_TOOL_INSERT_RIM: 1,
      MAX_TOOL_INSERT_RIM: 50,
      MIN_TOOL_INSERT_SIZE: 10,
      MAX_TOOL_INSERT_SIZE: 500,
      MAX_TOOL_INSERT_CORNER_RADIUS: 50,
      MIN_TOOL_INSERT_GRIP: 8,
      MAX_TOOL_INSERT_GRIP: 50,
      MIN_TOOL_INSERT_GRIP_DEPTH: 0.5,
      MAX_TOOL_INSERT_GRIP_DEPTH: 120,
      MIN_TOOL_INSERT_LABEL_SIZE: 3,
      MAX_TOOL_INSERT_LABEL_SIZE: 30,
      MIN_TOOL_INSERT_LABEL_DEPTH: 0.2,
      MAX_TOOL_INSERT_LABEL_DEPTH: 5,
      MIN_DRAWING_WIDTH: 10,
      MAX_DRAWING_WIDTH: 1000,
      MIN_PAPER_SIDE: 10,
      MAX_PAPER_SIDE: 1000,
      TOOL_INSERT_DEFAULTS: { sensitivity: 50 },
      MAX_TOOL_INSERT_GRIPS: 24,
      toolDrawingFromSvg: () => ({ width: 50 }),
      toolDrawingPicture: () => ({}),
      normalizeToolInsertSettings: (s: unknown) => s,
      toolField: () => ({}),
      pocketOutline: () => ({ rings: [[]] }),
      numberedPockets: () => [0],
      correctedOutline: (f: unknown) => f,
      clashingPockets: () => ({ rings: [] }),
      loadToolInsertLabelFonts: async () => { projectInfoRef.current.projectId = "p2"; },
      placeToolInsertTest: async () => { placedTest = true; return { shape: { id: "t" } }; },
    };

    await expect(runMcpAction("create_tool_insert", { svg: "<svg/>", testPrint: true }, scope))
      .rejects.toThrow("The project changed while creating the tool insert");
    expect(placedTest).toBe(false);
  });

  it("strips whitespace from reference_image base64 and throws a clear error on invalid base64", async () => {
    let seenBytes: Uint8Array | null = null;
    const scope = {
      projectInfoRef: { current: { projectId: "p1" } },
      prepareImportedImage: async (file: File) => {
        seenBytes = new Uint8Array(await file.arrayBuffer());
        throw new Error("stop after decode");
      },
    };

    await expect(runMcpAction("reference_image", { base64: "not!valid!base64" }, scope))
      .rejects.toThrow("base64 must be a base64-encoded PNG, JPG, WebP, GIF or BMP picture");
    await expect(runMcpAction("reference_image", { base64: "SGVs\nbG8=" }, scope))
      .rejects.toThrow("stop after decode");
    expect(new TextDecoder().decode(seenBytes!)).toBe("Hello");
  });
});
