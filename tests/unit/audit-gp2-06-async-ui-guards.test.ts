import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function sliceBetween(startMarker: string, endMarker: string) {
  const start = editor.indexOf(startMarker);
  expect(start).toBeGreaterThan(-1);
  const end = editor.indexOf(endMarker, start);
  expect(end).toBeGreaterThan(start);
  return editor.slice(start, end);
}

describe("audit gp2-06: async races, hydration, sketch draft isolation, and UI/key guards", () => {
  it("captures shapes, notes, and historyToStore atomically after async thumbnail encoding in .lyl export, snapshots, and server saves", () => {
    const lylBlock = sliceBetween("const thumbnailDataUrl = await capturedDesignPicture(", "const { historyTrimmed } = await saveWithLessHistoryIfNeeded(exportedHistory.entries, exportedHistory.index, packDesign");
    const pngPos = lylBlock.indexOf("await projectThumbnailPngBytes(thumbnailDataUrl)");
    const historyPos = lylBlock.indexOf("historyToStore(shapesNow)");
    expect(pngPos).toBeGreaterThan(-1);
    expect(historyPos).toBeGreaterThan(pngPos);

    const snapshotBlock = sliceBetween("takeSnapshotRef.current = async () => {", "const pickProjectFile = useCallback");
    const snapPngPos = snapshotBlock.indexOf("await projectThumbnailPngBytes(await capturedDesignPicture())");
    const snapHistoryPos = snapshotBlock.indexOf("historyToStore(shapesNow)");
    expect(snapPngPos).toBeGreaterThan(-1);
    expect(snapHistoryPos).toBeGreaterThan(snapPngPos);
    expect(snapshotBlock).toContain("window.cancelIdleCallback(idleHandle)");
    expect(snapshotBlock).toContain("if (!bytes || projectInfoRef.current.projectId !== snapshotProjectId) return false;");

    const serverBlock = sliceBetween("const saveToServerNow = useCallback(async () => {", "const saveToServerRef = useRef");
    const serverPngPos = serverBlock.indexOf("await projectThumbnailPngBytes(thumbnailDataUrl)");
    const serverHistoryPos = serverBlock.indexOf("historyToStore(shapesNow)");
    expect(serverPngPos).toBeGreaterThan(-1);
    expect(serverHistoryPos).toBeGreaterThan(serverPngPos);
    expect(serverBlock).toContain("if (projectInfoRef.current.projectId !== sourceProjectId) return;\n        await onSaveSharedProject(");
  });

  it("resets serverSaveStoppedRef, open groups, history view, and workplane on same-projectId re-hydration", () => {
    const hydrateBlock = sliceBetween("const projectChanged = lastProjectIdRef.current !== projectId;", "hiddenNoticePendingRef.current = true;");
    expect(hydrateBlock).toContain("incomingNormalizedWorkplane,\n    );");
    expect(hydrateBlock).toContain("workplaneForHistoryIndex(hydratedHistory.entries, hydratedHistory.index, incomingNormalizedWorkplane)");
    expect(hydrateBlock).toContain("serverSaveStoppedRef.current = false;");
    expect(hydrateBlock).toContain("setOpenGroupLevels([]);");
    expect(hydrateBlock).toContain("setHistoryViewIndex(null);");
  });

  it("flushes previous project sketch draft and closes leaked open sketch on project switch and leaveToDashboard", () => {
    const draftBlock = sliceBetween("const sketchDraftOpenForRef = useRef<string | null>(null);", "window.addEventListener(\"layerling:save-now\", writeNow);");
    expect(draftBlock).toContain("if (sketchActive && sketchDraftOpenForRef.current && sketchDraftOpenForRef.current !== projectId)");
    expect(draftBlock).toContain("sketchDraftWriteRef.current?.();");
    expect(draftBlock).toContain("setSketchActive(false);");

    const beginBlock = sliceBetween("const initial = cloneSketchProfile(turn ? turnedSketchProfile(own, turn, \"toPlate\") : own);", "setActiveSketchWorkplane(");
    expect(beginBlock).toContain("setShellTool(null);");
    expect(beginBlock).toContain("setPaintTool(null);");
    expect(beginBlock).toContain("setDeleteFaceTool(null);");

    const leaveBlock = sliceBetween("const leaveToDashboard = useCallback(() => {", "const insertLylDesign = useCallback");
    expect(leaveBlock).toContain("sketchDraftWriteRef.current?.();");
    expect(leaveBlock).toContain("+ sketchItems");
  });

  it("guards createProjectFromHistoryState, makeSelectedExact/takeExactOffer, makeStackLid, cookieCutter, creators, and background rebuilds", () => {
    const branchBlock = sliceBetween("const historyProjectCreatingRef = useRef(false);", "const openNewDesignFromSelection = useCallback");
    expect(branchBlock).toContain("if (!view || historyProjectCreating || historyProjectCreatingRef.current) return;");
    expect(branchBlock).toContain("historyProjectCreatingRef.current = true;");

    const stackLidBlock = sliceBetween("const makeStackLid = useCallback", "const replaceRebuiltShape = useCallback");
    expect(stackLidBlock).toContain("if (shellRunRef.current !== run) return;");

    const relaySketchBlock = sliceBetween("const relaySketchEdgeTreatments = useCallback", "const applyEdgeModifier = useCallback");
    expect(relaySketchBlock).toContain("if (projectInfoRef.current.projectId !== sourceProjectId || historyViewStateRef.current) return;");

    const cookieBlock = sliceBetween("const cookieCutterToolOpen = Boolean(cookieCutterTool);", "const refuseOpenGroupStep");
    expect(cookieBlock).toContain("if (!cookieCutterToolOpen) cookieCutterRunRef.current += 1;");

    const creatorsBlock = sliceBetween("const iconTagCreateRunRef = useRef(0);", "const regenerateSelectedQrCode = useCallback");
    expect(creatorsBlock).toContain("if (iconTagCreateRunRef.current !== run || projectInfoRef.current.projectId !== sourceProjectId || historyViewStateRef.current) return;");
    expect(creatorsBlock).toContain("if (qrCodeCreateRunRef.current !== run || projectInfoRef.current.projectId !== sourceProjectId || historyViewStateRef.current) return;");
    expect(creatorsBlock).toContain("if (toolInsertCreateRunRef.current !== run || projectInfoRef.current.projectId !== sourceProjectId || historyViewStateRef.current) return;");

    const exactBlock = sliceBetween("const makeSelectedExact = useCallback", "const offerExactAfterImport = useCallback");
    expect(exactBlock).toContain("if (makeExactBusy || makeExactBusyRef.current || exactOfferBusyRef.current) return;");
    expect(exactBlock).toContain("if (!liveTarget || bodyLocked(liveTarget) || projectShapesFingerprint([liveTarget]) !== sourceFingerprint)");
  });

  it("includes paintTool in handleKeyDown dependencies and enforces non-solid, bundle, hidden, and companion-lock guards", () => {
    const keyDeps = sliceBetween("window.addEventListener(\"keydown\", handleKeyDown);", "const [shapeContextMenu, setShapeContextMenu]");
    expect(keyDeps).toContain("\n    paintTool,\n");
    expect(keyDeps).toContain("\n    selectedIds,\n");
    expect(keyDeps).toContain("\n    toggleSelectionMulticolor,\n");

    const holeModeBlock = sliceBetween("const setSelectionHoleMode = useCallback", "const toggleSelectionTransparency = useCallback");
    expect(holeModeBlock).toContain("!isNonSolidShape(shape)");

    const menuBlock = sliceBetween("const shapeContextMenuItems = (): ShapeContextMenuItem[] => {", "return (\n    <div className={`layerling-editor");
    expect(menuBlock).toContain("if (single && !bodyHeld && !isNonSolidShape(single))");
    expect(menuBlock).toContain("single.groupOperation !== \"bundle\"");

    const toolbarBlock = sliceBetween("<SecondaryToolbar", "onSplit={toggleSplitMode}");
    expect(toolbarBlock).toContain("!sketchActive && !edgeModifier");
    expect(toolbarBlock).toContain("selectedShapes[0].groupOperation !== \"bundle\"");
    expect(toolbarBlock).toContain("canPaint={!selectionLocked && selectedShapes.length === 1 && !selectedShapes[0].hidden && canPaintShape(selectedShapes[0])}");
  });
});
