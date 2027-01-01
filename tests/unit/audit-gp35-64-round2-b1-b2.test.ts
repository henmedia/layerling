import { readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * Audit gp35-64 Round 2 (B1 & B2):
 * An open sketch stays open while the user works on the 3D tab (`sketchActiveRef.current === true`,
 * `sketchOnScreenRef.current === false`). 3D async actions and textured hollow-body resize rebuilds
 * must land normally instead of dropping or looping forever.
 */
const editorSource = () => readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function sliceBetween(source: string, startAnchor: string, endAnchor: string) {
  const start = source.indexOf(startAnchor);
  const end = source.indexOf(endAnchor, start + startAnchor.length);
  expect(start, `missing anchor: ${startAnchor}`).toBeGreaterThan(-1);
  expect(end, `missing end anchor: ${endAnchor}`).toBeGreaterThan(start);
  return source.slice(start, end);
}

function transpile(snippet: string) {
  return ts.transpileModule(snippet, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
}

describe("audit gp35-64 round 2: B1 open sketch under 3D tab & B2 textured hollow rebuild loop", () => {
  it("B1: pasteShape, setBlend, setGroupHoleDiameters, and makeStackLid land when sketchActiveRef is true under 3D tab", async () => {
    const src = editorSource();

    // 1) pasteShape lands when sketchActiveRef=true & sketchOnScreenRef=false, and stops when sketchOnScreenRef=true.
    const pasteCode = transpile(`${sliceBetween(src, "const pasteShape = useCallback(", "pasteShapeRef.current = pasteShape;")}\nreturn pasteShape;`);
    const runPaste = async (sketchActive: boolean, sketchOnScreen: boolean) => {
      const commits: unknown[] = [];
      const notices: string[] = [];
      const fn = new Function(
        "shapesNeedVasePatternMaps", "useCallback", "projectInfoRef", "historyJumpRef", "historyViewStateRef", "sketchActiveRef", "sketchOnScreenRef", "geometryAbortRef",
        "newestClipboard", "clipboardCopiedAtRef", "clipboard", "pageClipboard", "readSharedClipboard",
        "readSystemClipboard", "systemClipboardShapes", "setNotice", "t", "setClipboard", "shapeNamesIn",
        "shapesRef", "cloneWorkplaneShapesWithFreshIds", "createCopyNamer", "copyNamePatterns", "workspaceSettingsRef",
        "plateIndexAt", "pasteAtShift", "snapGridStep", "snapGridRef", "plateCenterX", "plateCenterZ",
        "workspaceSettings", "madeToKeep", "pasteCenteringShift", "placementWorkplaneRef", "cleanNearZero",
        "pasteNudged", "placementWorkplaneIsBase", "ontoActivePlate", "commitShapes", "tPlural",
        pasteCode,
      )(
        () => false, (cb: unknown) => cb, { current: { projectId: "p1" } }, { current: 0 }, { current: null }, { current: sketchActive }, { current: sketchOnScreen }, { current: new AbortController() },
        () => ({ copiedAt: 1, shapes: [{ id: "c1", x: 0, z: 0, elevation: 0 }] }), { current: 0 }, [], null, () => null,
        async () => null, () => null, (m: string) => notices.push(m), (k: string) => k, () => undefined, () => new Set(),
        { current: [] }, (s: unknown) => s, () => (s: unknown) => s, () => [], { current: {} },
        () => 0, () => null, () => 1, { current: 1 }, () => 0, () => 0,
        { pasteCentered: false }, (fn2: () => unknown) => fn2(), () => null, { current: {} }, (n: number) => n,
        (s: unknown) => s, () => true, (s: unknown) => s, (n: unknown) => { commits.push(n); return true; }, (_n: number, k: string) => k,
      ) as () => Promise<void>;
      await fn();
      return { commits, notices };
    };
    const pastedUnder3d = await runPaste(true, false);
    expect(pastedUnder3d.commits).toHaveLength(1);
    expect(pastedUnder3d.notices).not.toContain("status.pasteCancelled");

    const blockedOnSketchScreen = await runPaste(true, true);
    expect(blockedOnSketchScreen.commits).toHaveLength(0);

    // 2) setGroupHoleDiameters lands under an open sketch on the 3D tab.
    const holeStart = src.indexOf("const holeDiameterRunRef = useRef");
    const holeEnd = src.indexOf("/**\n   * A bin's swappable labels", holeStart);
    const holeCode = transpile(`${src.slice(holeStart, holeEnd)}\nreturn setGroupHoleDiameters;`);
    const holeCommits: unknown[] = [];
    const holeGroup = { id: "g1", groupedShapes: [{ id: "h1", diameter: 4 }] };
    const holeShapesRef = { current: [holeGroup] };
    const setGroupHoleDiameters = new Function(
      "useRef", "useCallback", "shapesRef", "selectedIdsRef", "projectInfoRef", "historyJumpRef", "historyViewStateRef",
      "sketchActiveRef", "geometryAbortRef", "editorClosedRef", "commitRefusalRef", "waitForInteractionEnd", "flushPendingInteractionHistory",
      "setNotice", "t", "bodyLocked", "groupHeld", "bodyLockRefusalMessage",
      "projectShapesFingerprint", "withHoleDiameters", "rebuildGroupFromParts", "commitShapes",
      holeCode,
    )(
      (v: unknown) => ({ current: v }), (cb: unknown) => cb, holeShapesRef, { current: ["g1"] }, { current: { projectId: "p1" } }, { current: 0 }, { current: null },
      { current: true }, { current: new AbortController() }, { current: false }, { current: null }, async () => undefined, () => undefined,
      () => undefined, (k: string) => k, () => false, () => false, () => "locked",
      (s: unknown) => JSON.stringify(s),
      async (g: typeof holeGroup, change: { all?: number }, rebuild: (orig: typeof holeGroup, parts: unknown[]) => Promise<unknown>) => {
        const nextParts = g.groupedShapes.map((p) => ({ ...p, diameter: change.all ?? p.diameter }));
        return rebuild({ ...g, groupedShapes: nextParts }, nextParts);
      },
      async (orig: typeof holeGroup) => ({ group: orig, failure: "" }),
      (next: unknown) => { holeCommits.push(next); return true; },
    ) as (id: string, change: { all?: number }) => Promise<void>;
    await setGroupHoleDiameters("g1", { all: 6 });
    expect(holeCommits).toHaveLength(1);

    // 3) None of the 3D async commands guard on sketchActiveRef.current.
    for (const [start, end] of [
      ["const applyArrayTool = useCallback(", "const setArrayFitGap = useCallback("],
      ["const pasteShape = useCallback(", "pasteShapeRef.current = pasteShape;"],
      ["const applySplit = useCallback(", "const postCadModifierRequest = useCallback("],
      ["const cutOutShape = useCallback(", "const punchShape = useCallback("],
      ["const makeFlexi = useCallback(", "const flexiExtent = useCallback("],
      ["const makeLid = useCallback(", "const changeLid = useCallback("],
      ["const makeMold = useCallback(", "const startMoldTool = useCallback("],
      ["const applyShellTool = useCallback(", "const shellPreviewKeyNow = useMemo("],
      ["const keepHollowing = useCallback(", "const keepHollowingRef = useRef("],
      ["const makeStackLid = useCallback(", "// The panel belongs to one selected body;"],
      ["const setBlendNow = useCallback(", "const holeDiameterRunRef = useRef"],
      ["const holeDiameterRunRef = useRef", "const gridfinityLabelRunsRef = useRef"],
      ["const wrapSelectionAroundCylinder = useCallback(", "/** Puts a mesh's turn into its points"],
      ["const makeSurfaceTexture = useCallback(", "const textureSelectedSurface = useCallback("],
      ["const layerSelectedText = useCallback(", "const layerSelectedIcon = useCallback("],
      ["const layerSelectedIcon = useCallback(", "const replaceIconSvg = useCallback("],
      ["const makeSelectedExact = useCallback(", "const applySimplifyTool = useCallback("],
      ["const applySimplifyTool = useCallback(", "const separateSelectedParts = useCallback("],
      ["const importFiles = useCallback(", "const selectFiles = useCallback("],
    ]) {
      const body = sliceBetween(src, start, end);
      expect(body, start).not.toContain("sketchActiveRef.current");
    }
  });

  it("B2: resized textured hollow body rebuilds once and lands even when a sketch is open", async () => {
    const src = editorSource();
    const effectBody = sliceBetween(
      src,
      "/**\n   * A textured hollow body that has been resized:",
      "/**\n   * \"Fit the body to the neck\"",
    );
    const code = transpile(`let runEffect;\nconst useEffect = (fn) => { runEffect = fn; };\n${effectBody}\nreturn () => runEffect();`);

    let rebuildCalls = 0;
    let replacedCalls = 0;
    let round = 0;
    const staleShape = { id: "box-1", surfaceTexture: { kind: "rib" }, stale: true };
    const shapesRef = { current: [staleShape] as Array<{ id: string; surfaceTexture: { kind: string }; stale: boolean }> };
    const timers: Array<() => void> = [];

    const makeRunner = () => new Function(
      "window", "historyViewState", "projectInteractionActive", "edgeModifier", "shellTool", "deleteFaceTool",
      "shellRebuildBusyRef", "textureRebuildBusyRef", "shapes", "shapesRef", "bodyLocked", "canChangeSurfaceTexture",
      "looseBricksChanged", "shapeUnderSurfaceTexture", "shellNeedingRebuild", "bodyIsLeft", "rebuildLeftRef",
      "projectInfoRef", "historyJumpRef", "projectShapesFingerprint", "shellDrawerMustFit", "shellRebuildEntry",
      "rehollowedShape", "surfaceTexturedAgain", "canonicalizeShape", "withInsertRemade", "editorClosedRef",
      "sketchActiveRef", "drawerRefusal", "settleRefusedDrawer", "drawerRebuildEditorRef", "replaceRebuiltShape",
      "setNotice", "partsRemadeNote", "changedMeanwhile", "workerStopped", "t", "localizedError", "leaveBody",
      "setTextureRebuildRound", "shellRebuildRound", "textureRebuildRound",
      code,
    )(
      { setTimeout: (fn: () => void) => { timers.push(fn); return timers.length; }, clearTimeout: () => undefined },
      null, false, null, null, null,
      { current: false }, { current: false }, shapesRef.current, shapesRef, () => false, () => true,
      () => false, (s: typeof staleShape) => s, (s: typeof staleShape) => s.stale, () => false, { current: new Map() },
      { current: { projectId: "p1" } }, { current: 0 }, (s: unknown) => JSON.stringify(s), () => false, () => null,
      async (under: typeof staleShape) => { rebuildCalls += 1; return { ...under, stale: false }; },
      async (rebuilt: typeof staleShape) => ({ ...rebuilt, stale: false }),
      (s: unknown) => s,
      async () => ({ shapes: shapesRef.current, insert: null, insertFailed: null }),
      { current: false },
      { current: true }, // Sketch is open!
      () => null, () => undefined, { current: { rebuiltNote: () => "rebuilt" } },
      (_id: string, _fp: string, next: typeof staleShape) => {
        replacedCalls += 1;
        shapesRef.current = [next];
        return true;
      },
      () => undefined, (s: string) => s, () => false, () => false, (k: string) => k, (m: string) => m, () => undefined,
      (updater: (r: number) => number) => { round = updater(round); },
      0, round,
    ) as () => void;

    // Simulate up to 3 effect rounds (if B2 regresses, it keeps finding stale and rebuilding every round!).
    for (let step = 0; step < 3; step += 1) {
      timers.length = 0;
      const run = makeRunner();
      run();
      if (timers.length === 0) break;
      timers.shift()!();
      await new Promise((r) => setTimeout(r, 10));
    }

    expect(replacedCalls).toBe(1);
    expect(rebuildCalls).toBe(1);
    expect(shapesRef.current[0].stale).toBe(false);
  });
});
