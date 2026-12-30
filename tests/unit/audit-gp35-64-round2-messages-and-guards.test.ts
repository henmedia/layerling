import { readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * Audit gp35-64 Round 2:
 * - F4: tags, keyring, simplify, energy chain, wrap, and make exact must not show "while grouping" (`status.groupChanged`).
 * - F2: `clearHistory` must not bump `historyJumpRef` (clearing history changes no bodies).
 * - F3: `createIconTag`, `createQrCode`, `createToolInsert` only add a new body and must not drop on unrelated Undo.
 * - F5: `makeStackLid` must land when the box is only recoloured/renamed or another body is undone, and drop with notice if the box is gone.
 * - F6: `wrapSelectionAroundCylinder` must not overwrite an existing notice from what removed/changed the body.
 * - `commitPlateShapes` must use `commitShapes`'s return value so closed-editor refusals return false.
 */
const source = () => readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function sliceBetween(src: string, startAnchor: string, endAnchor: string) {
  const start = src.indexOf(startAnchor);
  const end = src.indexOf(endAnchor, start + startAnchor.length);
  expect(start, `missing anchor: ${startAnchor}`).toBeGreaterThan(-1);
  expect(end, `missing end anchor: ${endAnchor}`).toBeGreaterThan(start);
  return src.slice(start, end);
}

function transpile(snippet: string) {
  return ts.transpileModule(snippet, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
}

describe("audit gp35-64 round 2: fitting messages (F4) and narrow guard rules (F2, F3, F5, F6)", () => {
  it("F4: makeSelectedExact uses makeExact.changed, and tags/simplify/energy-chain/keyring use threadInsert.status.changedWhile", async () => {
    const src = source();

    // 1) makeSelectedExact uses makeExact.changed (not status.groupChanged)
    const exCode = transpile(`${sliceBetween(src, "const makeSelectedExact = useCallback(", "/** Make exact from the offer")}\nreturn makeSelectedExact;`);
    const exNotices: string[] = [];
    let exRelease!: () => void;
    const exGate = new Promise<void>((r) => { exRelease = r; });
    const exTarget = { id: "mesh-1", importedMesh: { triangleCount: 100 } };
    const exShapesRef = { current: [exTarget] };
    const makeExact = new Function(
      "useCallback", "makeExactBusy", "makeExactBusyRef", "exactOfferBusyRef", "refuseBodyLockedSelection",
      "selectedShapes", "selectedShape", "offersMakeExact", "projectInfoRef", "historyJumpRef",
      "historyViewStateRef", "geometryAbortRef", "shapesRef", "notesRef",
      "projectShapesFingerprint", "setMakeExactBusy", "setNotice", "t", "formatTriangleCount",
      "makeExactShape", "droppedUnderHistory", "bodyLocked", "bodyLockRefusalMessage",
      "notesOnNewFrame", "commitShapes", "makeExactSummary", "localizedError",
      exCode,
    )(
      (cb: unknown) => cb, false, { current: false }, { current: false }, () => false,
      [exTarget], exTarget, () => true, { current: { projectId: "p1" } }, { current: 0 },
      { current: null }, { current: new AbortController() }, exShapesRef, { current: [] },
      (s: unknown) => JSON.stringify(s), () => undefined, (m: string) => exNotices.push(m), (k: string) => k, (n: number) => String(n),
      async (cur: unknown) => { await exGate; return { shape: cur, report: {} }; }, () => false, () => false, () => "locked",
      (n: unknown) => n, () => true, () => "done", (m: string) => m,
    ) as () => Promise<void>;
    const exRun = makeExact();
    exShapesRef.current = [{ id: "mesh-1", importedMesh: { triangleCount: 200 } }];
    exRelease();
    await exRun;
    expect(exNotices).toContain("makeExact.changed");
    expect(exNotices).not.toContain("status.groupChanged");

    // 2) layerSelectedText uses threadInsert.status.changedWhile (not status.groupChanged)
    const txtCode = transpile(`${sliceBetween(src, "const layerSelectedText = useCallback(", "/** One tag like the selected text")}\nreturn layerSelectedText;`);
    let releaseTxt!: () => void;
    const txtTarget = { id: "t1", kind: "text", x: 0 };
    const txtShapesRef = { current: [txtTarget] };
    const txtNotices: string[] = [];
    const layerText = new Function(
      "useCallback", "selectedShapes", "selectedShape", "bodyLocked", "bodyLockRefusalMessage", "offersTextLayers",
      "textLayerStack", "layersOnlyRecolored", "recoloredTagLayers", "commitShapes", "shapesRef", "t",
      "nameTagSource", "getPrinterPlay", "NAME_TAG_LAYERS", "projectInfoRef", "historyJumpRef", "historyViewStateRef",
      "geometryAbortRef", "projectShapesFingerprint", "keyringRuntimeReady", "loadedManifoldRuntime",
      "getManifoldRuntime", "setNotice", "layeredTextShape", "keyringTabAt", "textFreeKeyringPlace", "keyringTabShape",
      "DEFAULT_KEYRING_DIAMETER",
      txtCode,
    )(
      (cb: unknown) => cb, [txtTarget], txtTarget, () => false, () => "locked", () => true,
      () => ({ source: { text: "Hi" }, layers: [{ color: "#111", height: 2 }], ids: [], keyring: null, keyring2: null, flush: null, back: null }),
      () => false, (s: unknown) => s, () => true, txtShapesRef, (k: string) => k,
      (s: unknown) => s, () => 0.2, [{ color: "#111", height: 2 }], { current: { projectId: "p1" } }, { current: 0 }, { current: null },
      { current: new AbortController() }, (s: unknown) => JSON.stringify(s),
      () => new Promise<void>((r) => { releaseTxt = r; }), () => true, async () => null, (m: string) => txtNotices.push(m),
      () => ({ id: "t1" }), () => ({}), () => ({}), () => ({}), 4,
    ) as (patch: object) => Promise<void>;
    const pTxt = layerText({ text: "Bye" });
    txtShapesRef.current = [];
    releaseTxt();
    await pTxt;
    expect(txtNotices).toContain("threadInsert.status.changedWhile");
    expect(txtNotices).not.toContain("status.groupChanged");

    // 3) None of the non-grouping functions use status.groupChanged ("while grouping").
    for (const [start, end] of [
      ["const fixKeyringTab = useCallback(", "/** Ends the preview of an intersection:"],
      ["const layerSelectedText = useCallback(", "const layerSelectedIcon = useCallback("],
      ["const layerSelectedIcon = useCallback(", "const iconTagControls = useMemo<"],
      ["const createIconTag = useCallback(", "const updateToolInsert = useCallback("],
      ["const regenerateSelectedEnergyChain = useCallback(", "const energyChainControls = useMemo("],
      ["const makeSelectedExact = useCallback(", "const separateSelectedParts = useCallback("],
      ["const separateSelectedParts = useCallback(", "const applySplit = useCallback("],
    ]) {
      const startIdx = src.indexOf(start);
      const endIdx = end === "const applySplit = useCallback(" ? src.indexOf("\n  const ", startIdx + start.length) : src.indexOf(end, startIdx + start.length);
      expect(startIdx, start).toBeGreaterThan(-1);
      expect(endIdx, end).toBeGreaterThan(startIdx);
      expect(src.slice(startIdx, endIdx), start).not.toContain("status.groupChanged");
    }
  });

  it("F2, F3, F5, F6: clearHistory keeps historyJumpRef; creators land across Undo; makeStackLid survives recolour; wrap keeps newer notice; commitPlateShapes uses return value", async () => {
    const src = source();

    // F2: clearHistory must not bump historyJumpRef
    const clearBody = sliceBetween(src, "const clearHistory = useCallback(", "/**\n   * ");
    expect(clearBody).not.toContain("historyJumpRef");

    // F3: createIconTag / createQrCode / createToolInsert land when another body is undone
    const createIconCode = transpile(`${sliceBetween(src, "const createIconTag = useCallback(", "/** The icon tag window's OK when it was opened")}\nreturn createIconTag;`);
    let releaseIcon!: () => void;
    const iconJumpRef = { current: 0 };
    const iconCommits: unknown[] = [];
    const createIconTag = new Function(
      "useCallback", "projectInfoRef", "historyJumpRef", "iconTagCreateRunRef", "iconTagFromSvg",
      "geometryAbortRef", "droppedUnderHistory", "historyViewStateRef", "ontoActivePlate",
      "commitShapes", "shapesRef", "t", "displayShapeName", "setIconTagPanelOpen", "setNotice",
      createIconCode,
    )(
      (cb: unknown) => cb, { current: { projectId: "p1" } }, iconJumpRef, { current: 0 },
      async () => { await new Promise<void>((r) => { releaseIcon = r; }); return { id: "ic-1" }; },
      { current: new AbortController() }, () => false, { current: null }, (a: unknown) => a,
      (n: unknown) => { iconCommits.push(n); return true; }, { current: [] }, (k: string) => k, () => "icon", () => undefined, () => undefined,
    ) as (s: { name: string; svg: string }, w: number) => Promise<void>;
    const pIcon = createIconTag({ name: "star", svg: "<svg/>" }, 20);
    iconJumpRef.current += 1;
    releaseIcon();
    await pIcon;
    expect(iconCommits).toHaveLength(1);

    // F5: makeStackLid still lands when the box is recoloured/renamed or another body is undone, and drops with notice if deleted.
    const stackCode = transpile(`${sliceBetween(src, "const makeStackLid = useCallback(", "// The panel belongs to one selected body;")}\nreturn makeStackLid;`);
    const runStackLid = async (mutate: (shapesRef: { current: Array<{ id: string; color: string }> }, jumpRef: { current: number }) => void) => {
      let release!: () => void;
      const gate = new Promise<void>((r) => { release = r; });
      const box = { id: "box-1", color: "#111" };
      const shapesRef = { current: [box] };
      const jumpRef = { current: 0 };
      const commits: unknown[] = [];
      const notices: string[] = [];
      const fn = new Function(
        "useCallback", "shellTool", "selectedShape", "selectedShapes", "shapesRef", "projectInfoRef",
        "historyJumpRef", "historyViewStateRef", "geometryAbortRef", "shellRunRef", "droppedUnderHistory",
        "shellPreviewRunnerRef", "workspaceSettingsRef", "setShellTool", "setNotice", "t",
        "shellRebuildEntry", "restoreShapeBeforeEdgeTreatment", "shellRebuildReference", "shellStackFloor",
        "shapeWidth", "cloneWorkplaneShapeTreeWithFreshIds", "canonicalizeShape", "displayShapeName",
        "shellShape", "commitShapes", "statusLength", "localizedError", "projectShapesFingerprint",
        "shellCancelAbortRef", "HollowCalledOff",
        stackCode,
      )(
        (cb: unknown) => cb, { busy: false, stack: 3, thickness: 2, edges: "round" }, box, [box], shapesRef, { current: { projectId: "p1" } },
        jumpRef, { current: null }, { current: new AbortController() }, { current: 1 }, () => false,
        { current: { settled: () => Promise.resolve() } }, { current: {} }, () => undefined, (m: string) => notices.push(m), (k: string) => k,
        () => null, (s: unknown) => s, () => null, () => 2,
        () => 20, (s: { id: string }) => ({ ...s, id: "lid-1" }), (s: unknown) => s, (s: { id: string }) => s.id,
        async (lid: unknown) => { await gate; return lid; }, (n: unknown) => { commits.push(n); return true; }, (n: number) => `${n}`, (m: string) => m, (s: unknown) => JSON.stringify(s),
        { current: null }, class HollowCalledOff extends Error {},
      ) as () => void;
      fn();
      await Promise.resolve();
      mutate(shapesRef, jumpRef);
      release();
      await new Promise((r) => setTimeout(r, 15));
      return { commits, notices };
    };
    const recolored = await runStackLid((shapesRef, jumpRef) => {
      jumpRef.current += 1;
      shapesRef.current = [{ id: "box-1", color: "#ff0000" }];
    });
    expect(recolored.commits).toHaveLength(1);
    const deleted = await runStackLid((shapesRef) => { shapesRef.current = []; });
    expect(deleted.commits).toHaveLength(0);
    expect(deleted.notices).toContain("shell.errorProjectChanged");

    // F6: wrapSelectionAroundCylinder must not overwrite an existing notice from what deleted the body.
    const wrapCode = transpile(`${sliceBetween(src, "const wrapPendingRef = useRef(false);", "/** Puts a mesh's turn into its points")}\nreturn wrapSelectionAroundCylinder;`);
    const target = { id: "w1", x: 0 };
    const wrapShapesRef = { current: [target] };
    const noticeRef = { current: "" };
    const wrapNotices: string[] = [];
    const wrap = new Function(
      "window", "useRef", "useCallback", "selectedShapes", "shapesRef", "projectInfoRef",
      "historyJumpRef", "historyViewStateRef", "geometryAbortRef",
      "workspaceSettingsRef", "noticeRef", "setNotice", "dismissNotice", "t",
      "canWrapAroundCylinder", "bodyLocked", "bodyLockRefusalMessage", "displayShapeName",
      "trianglesToWrap", "WRAP_NOTICE_TRIANGLES", "cylinderWrappedShapes", "cylinderWrapErrorText",
      "commitShapes", "shownNumber", "formatLengthMm", "lengthDisplayUnit", "projectShapesFingerprint", "lostItsColors",
      wrapCode,
    )(
      { setTimeout: globalThis.setTimeout.bind(globalThis) }, (v: unknown) => ({ current: v }), (cb: unknown) => cb,
      [target], wrapShapesRef, { current: { projectId: "p1" } }, { current: 0 }, { current: null }, { current: new AbortController() },
      { current: { accuracy: 2 } }, noticeRef, (m: string) => { noticeRef.current = m; wrapNotices.push(m); }, () => { noticeRef.current = ""; }, (k: string) => k,
      () => true, () => false, () => "locked", (s: { id: string }) => s.id,
      () => ({ triangles: 50_000, built: {} }), 1000, (s: unknown) => s, (e: string) => e,
      () => true, (n: number) => String(n), (n: number) => n, () => ({ label: "mm" }), (s: unknown) => JSON.stringify(s), () => false,
    ) as (d: number, inward: boolean) => Promise<void>;
    const pWrap = wrap(20, false);
    // Another action deletes the shape and sets its own notice during the 60ms wait.
    wrapShapesRef.current = [];
    noticeRef.current = "Deleted w1";
    await pWrap;
    expect(noticeRef.current).toBe("Deleted w1");
    expect(wrapNotices).toEqual(["status.wrapping"]);

    // commitPlateShapes uses commitShapes return value directly.
    const plateCommitBody = sliceBetween(src, "const commitPlateShapes = useCallback(", "const buildPlates = useBuildPlates(");
    expect(plateCommitBody).toContain("const taken = commitShapes(");
  });
});
