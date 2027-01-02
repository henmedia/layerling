import { describe, expect, it } from "vitest";
import { mcpShapeParams } from "@/lib/layerlingMcpProtocol";
import { runMcpAction } from "./helpers/mcpActionHarness";

describe("audit gp57-16: optional boolean flags use mcpReadSwitches", () => {
  it("treats null and blank strings as omitted in mcpShapeParams", () => {
    expect(mcpShapeParams("select_objects", { invert: null, sameColor: "" })).toEqual({});
    expect(mcpShapeParams("list_backups", { all: null })).toEqual({});
    expect(mcpShapeParams("list_backups", { all: "  " })).toEqual({});
    expect(mcpShapeParams("close_group", { cancel: null })).toEqual({});
    expect(mcpShapeParams("close_group", { cancel: "" })).toEqual({});
    expect(mcpShapeParams("ungroup_objects", { allLevels: null })).toEqual({});
    expect(mcpShapeParams("ungroup_objects", { allLevels: "" })).toEqual({});
    expect(mcpShapeParams("create_qr_code", { asHole: "", quietZone: null })).toEqual({});
    expect(mcpShapeParams("export_drawing", { corners: "" })).toEqual({});
    expect(mcpShapeParams("export_mesh", { keepOverlaps: "" })).toEqual({});
  });

  it("parses 'true'/'false' text and rejects invalid switches in select_objects, list_backups, close_group, ungroup_objects", async () => {
    let inverted = false;
    let sameColored = false;
    const selectScope = {
      mcpObjectIds: () => [],
      projectInfoRef: { current: { projectId: "p1" } },
      readSelectionSets: () => [],
      writeSelectionSets: () => {},
      selectionSets: { remove: () => true },
      selectedIdsRef: { current: ["a"] },
      setSelectedIds: () => {},
      currentShapes: () => [{ id: "a" }, { id: "b" }],
      mcpShapeSummary: (s: unknown) => s,
      sceneSummary: (s: unknown) => s,
      invertSelection: () => { inverted = true; return ["b"]; },
      selectSameColor: () => { sameColored = true; return ["a"]; },
    };
    await expect(runMcpAction("select_objects", { invert: "yes" }, selectScope)).rejects.toThrow("invert must be true or false");
    await expect(runMcpAction("select_objects", { sameColor: 1 }, selectScope)).rejects.toThrow("sameColor must be true or false");
    expect((await runMcpAction("select_objects", { invert: "true" }, selectScope)).selectedIds).toEqual(["b"]);
    expect(inverted).toBe(true);
    expect((await runMcpAction("select_objects", { sameColor: "TRUE" }, selectScope)).selectedIds).toEqual(["a"]);
    expect(sameColored).toBe(true);

    let listAllCalls = 0;
    const backupScope = {
      projectInfoRef: { current: { projectId: "p1" } },
      listFileBackups: async () => { listAllCalls += 1; return []; },
      fileBackupsOfDesign: async () => [],
      linkedLylFile: () => null,
      fileBackupName: () => "b",
    };
    await expect(runMcpAction("list_backups", { all: "yes" }, backupScope)).rejects.toThrow("all must be true or false");
    expect((await runMcpAction("list_backups", { all: "true" }, backupScope)).scope).toBe("all");
    expect(listAllCalls).toBe(1);
    expect((await runMcpAction("list_backups", { all: "" }, backupScope)).scope).toBe("design");

    let cancelled = 0;
    let finished = 0;
    const closeScope = {
      cancelOpenGroup: () => { cancelled += 1; return { ok: true, message: "cancelled" }; },
      finishOpenGroup: async () => { finished += 1; return { ok: true, message: "finished" }; },
      findShape: () => null,
      mcpShapeSummary: (s: unknown) => s,
      sceneSummary: (s: unknown) => s,
    };
    await expect(runMcpAction("close_group", { cancel: "nope" }, closeScope)).rejects.toThrow("cancel must be true or false");
    await runMcpAction("close_group", { cancel: "true" }, closeScope);
    await runMcpAction("close_group", { cancel: "false" }, closeScope);
    expect([cancelled, finished]).toEqual([1, 1]);

    let usedAllLevels = false;
    const group = { id: "g1", groupedShapes: [{ id: "p1" }] };
    const ungroupScope = {
      mcpObjectIds: () => ["g1"],
      selectedIdsRef: { current: [] },
      currentShapes: () => [group],
      wasGroupBeforeEdgeTreatments: () => false,
      hasSeparableSketchOutlines: () => false,
      groupHeld: () => false,
      ungroupAllLevels: (g: typeof group) => { usedAllLevels = true; return g.groupedShapes; },
      ungroupedParts: (g: typeof group) => g.groupedShapes,
      filedAs: (p: unknown) => p,
      filedAsItIs: (p: unknown) => p,
      relinkCrossBodyLinks: (s: unknown) => s,
      commitShapes: () => true,
      committedSummary: (s: unknown) => s,
    };
    await expect(runMcpAction("ungroup_objects", { ids: ["g1"], allLevels: "all" }, ungroupScope)).rejects.toThrow("allLevels must be true or false");
    await runMcpAction("ungroup_objects", { ids: ["g1"], allLevels: "true" }, ungroupScope);
    expect(usedAllLevels).toBe(true);
  });

  it("validates boolean flags in create_qr_code, create_sbc_board, create_fan, create_stepper_motor, create_linear_rail, sketch_from_section, export_drawing, export_mesh", async () => {
    const qrScope = {
      projectInfoRef: { current: { projectId: "p1" } },
      QR_ERROR_CORRECTIONS: ["L", "M", "Q", "H"],
      QR_STYLES: ["code", "raised", "engraved"],
      MIN_QR_WIDTH: 10,
      MAX_QR_WIDTH: 200,
      MIN_QR_HEIGHT: 0.4,
      MAX_QR_HEIGHT: 50,
      MIN_QR_ENGRAVED_PLATE_THICKNESS: 1,
      DEFAULT_QR_WIDTH: 40,
      qrTextFits: () => true,
      normalizeQrSettings: (s: Record<string, unknown>) => s,
      qrCodeShape: async (s: Record<string, unknown>) => ({ id: "qr1", quietZone: s.quietZone }),
      workspaceSettingsRef: { current: { booleanTriangleLimit: 100000 } },
      withHoleMode: (b: Record<string, unknown>, hole: boolean) => ({ ...b, hole }),
      canonicalizeShape: (b: unknown) => b,
      currentShapes: () => [],
      commitShapes: () => true,
      qrMatrix: () => [[1]],
      qrModuleSize: () => 2,
      qrModuleTooSmall: () => false,
      mcpShapeSummary: (s: unknown) => s,
      sceneSummary: (s: unknown) => s,
    };
    await expect(runMcpAction("create_qr_code", { text: "hi", quietZone: "nope" }, qrScope)).rejects.toThrow("quietZone must be true or false");
    await expect(runMcpAction("create_qr_code", { text: "hi", asHole: "yes" }, qrScope)).rejects.toThrow("asHole must be true or false");
    const qrRes = await runMcpAction("create_qr_code", { text: "hi", quietZone: "false", asHole: "true" }, qrScope);
    expect(qrRes.object).toMatchObject({ quietZone: false, hole: true });

    const sbcScope = {
      projectInfoRef: { current: { projectId: "p1" } },
      DEFAULT_SBC_BOARD: "pi5",
      SBC_BOARD_ORDER: ["pi5"],
      MAX_SBC_CLEARANCE: 2,
      MAX_SBC_REACH: 50,
      MIN_SBC_UP_REACH: 0,
      MAX_SBC_UP_REACH: 50,
      MAX_SBC_BUTTON_REACH: 20,
      workspaceSettingsRef: { current: { booleanTriangleLimit: 100000 } },
      sbcBoardShape: async (opts: Record<string, unknown>) => ({ id: "sbc1", ...opts }),
      withHoleMode: (b: Record<string, unknown>, hole: boolean) => ({ ...b, hole }),
      canonicalizeShape: (b: unknown) => b,
      currentShapes: () => [],
      commitShapes: () => true,
      displayShapeName: () => "Pi 5",
      mcpShapeSummary: (s: unknown) => s,
      sceneSummary: (s: unknown) => s,
    };
    await expect(runMcpAction("create_sbc_board", { asHole: "yes" }, sbcScope)).rejects.toThrow("asHole must be true or false");
    const sbcRes = await runMcpAction("create_sbc_board", { ribbonUp: "true", asHole: "true" }, sbcScope);
    expect(sbcRes.object).toMatchObject({ ribbonUp: true, hole: true });

    const fanScope = {
      projectInfoRef: { current: { projectId: "p1" } },
      DEFAULT_FAN: "40mm",
      FAN_ORDER: ["40mm"],
      MAX_FAN_CLEARANCE: 2,
      MAX_FAN_REACH: 50,
      fanShape: async () => ({ id: "fan1" }),
      withHoleMode: (b: Record<string, unknown>, hole: boolean) => ({ ...b, hole }),
      canonicalizeShape: (b: unknown) => b,
      currentShapes: () => [],
      commitShapes: () => true,
      displayShapeName: () => "Fan",
      mcpShapeSummary: (s: unknown) => s,
      sceneSummary: (s: unknown) => s,
    };
    await expect(runMcpAction("create_fan", { asHole: 1 }, fanScope)).rejects.toThrow("asHole must be true or false");
    expect((await runMcpAction("create_fan", { asHole: "true" }, fanScope)).object).toMatchObject({ hole: true });

    const motorScope = {
      projectInfoRef: { current: { projectId: "p1" } },
      historyJumpRef: { current: 0 },
      DEFAULT_STEPPER_MOTOR: "nema17",
      STEPPER_MOTOR_ORDER: ["nema17"],
      MAX_STEPPER_CLEARANCE: 2,
      MIN_STEPPER_SHAFT: 5,
      MAX_STEPPER_SHAFT: 50,
      MAX_STEPPER_REACH: 50,
      MAX_STEPPER_CONNECTOR_CLEARANCE: 2,
      workspaceSettingsRef: { current: { booleanTriangleLimit: 100000 } },
      stepperMotorShape: async () => ({ id: "m1" }),
      withHoleMode: (b: Record<string, unknown>, hole: boolean) => ({ ...b, hole }),
      canonicalizeShape: (b: unknown) => b,
      currentShapes: () => [],
      commitShapes: () => true,
      displayShapeName: () => "NEMA 17",
      mcpShapeSummary: (s: unknown) => s,
      sceneSummary: (s: unknown) => s,
    };
    await expect(runMcpAction("create_stepper_motor", { asHole: "invalid" }, motorScope)).rejects.toThrow("asHole must be true or false");
    expect((await runMcpAction("create_stepper_motor", { asHole: "true" }, motorScope)).object).toMatchObject({ hole: true });

    const railScope = {
      DEFAULT_LINEAR_RAIL: { size: "mgn12" },
      DEFAULT_LINEAR_CARRIAGE: { type: "H" },
      LINEAR_RAIL_ORDER: ["mgn12"],
      LINEAR_CARRIAGE_TYPES: ["H"],
      linearFirstHoleRange: () => ({ min: 5, max: 20 }),
      MAX_LINEAR_CLEARANCE: 2,
      MAX_LINEAR_REACH: 50,
      MIN_LINEAR_RAIL_LENGTH: 50,
      MAX_LINEAR_RAIL_LENGTH: 500,
      MIN_LINEAR_SLOT_GAP: 0,
      MAX_LINEAR_SLOT_GAP: 2,
      normalizeLinearRailSettings: (s: unknown) => s,
      linearRailShape: (s: Record<string, unknown>) => ({ id: "r1", cut: s.cut }),
      canonicalizeShape: (b: unknown) => b,
      currentShapes: () => [],
      commitShapes: () => true,
      displayShapeName: () => "Rail",
      mcpShapeSummary: (s: unknown) => s,
      sceneSummary: (s: unknown) => s,
    };
    await expect(runMcpAction("create_linear_rail", { asHole: "bad" }, railScope)).rejects.toThrow("asHole must be true or false");
    expect((await runMcpAction("create_linear_rail", { asHole: "true" }, railScope)).object).toMatchObject({ cut: true });

    let receivedFlipped: boolean | null = null;
    const sectionScope = {
      window: { layerlingSectionView: () => ({ settings: { enabled: true, axis: "x", offset: 0, flipped: true } }) },
      viewedShapes: () => [],
      viewedWorkspace: () => ({ width: 200, depth: 200 }),
      getSectionBounds: () => ({ center: 0 }),
      sketchActiveRef: { current: false },
      projectInfoRef: { current: { projectId: "p1" } },
      projectShapesFingerprint: () => "fp",
      sectionSketchAt: async ({ flipped }: { flipped: boolean }) => {
        receivedFlipped = flipped;
        return { outlines: 1, openLeftOut: 0, profile: { segments: [] }, workplane: {} };
      },
      beginSketch: () => {},
    };
    await expect(runMcpAction("sketch_from_section", { flipped: "yes" }, sectionScope)).rejects.toThrow("flipped must be true or false");
    await runMcpAction("sketch_from_section", { flipped: "false" }, sectionScope);
    expect(receivedFlipped).toBe(false);
    await runMcpAction("sketch_from_section", { flipped: "" }, sectionScope);
    expect(receivedFlipped).toBe(true);

    const drawingScope = {
      mcpObjectIds: () => [],
      viewedShapes: () => [],
    };
    await expect(runMcpAction("export_drawing", { corners: "yes" }, drawingScope)).rejects.toThrow("corners must be true or false");

    const meshScope = {};
    await expect(runMcpAction("export_mesh", { keepOverlaps: "yes" }, meshScope)).rejects.toThrow("keepOverlaps must be true or false");
  });
});
