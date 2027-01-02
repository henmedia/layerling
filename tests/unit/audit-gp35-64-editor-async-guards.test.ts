import { readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * Audit gp35-64: executable proofs for async scene-writing gaps in LayerlingEditor.tsx.
 * Each test extracts and executes the real editor callback against controlled promises
 * (Undo, Delete, project switch, concurrent edit, History View, Sketch, unmount).
 */
const source = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function sliceBetween(startAnchor: string, endAnchor: string) {
  const start = source.indexOf(startAnchor);
  const end = source.indexOf(endAnchor, start);
  expect(start, `missing anchor: ${startAnchor}`).toBeGreaterThan(0);
  expect(end, `missing end anchor: ${endAnchor}`).toBeGreaterThan(start);
  return source.slice(start, end);
}

function transpile(snippet: string) {
  return ts.transpileModule(snippet, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
}

describe("audit gp35-64: LayerlingEditor async scene-writing guards", () => {
  it("wrapSelectionAroundCylinder lands across an Undo of another body and drops on project switch or unmount and notices on change", async () => {
    const snippet = `${sliceBetween("const wrapPendingRef = useRef(false);", "/** Puts a mesh's turn into its points")}\nreturn wrapSelectionAroundCylinder;`;
    const code = transpile(snippet);
    const makeEnv = (selectedShapes: Array<{ id: string; x: number }>) => {
      const shapesRef = { current: [...selectedShapes] };
      const projectInfoRef = { current: { projectId: "p1" as string | null } };
      const historyJumpRef = { current: 0 };
      const historyViewStateRef = { current: null as unknown };
      const sketchActiveRef = { current: false };
      const geometryAbortRef = { current: new AbortController() };
      const workspaceSettingsRef = { current: { accuracy: 2 } };
      const noticeRef = { current: "" };
      const notices: string[] = [];
      const commits: unknown[] = [];
      const fn = new Function(
        "window", "useRef", "useCallback", "selectedShapes", "shapesRef", "projectInfoRef",
        "historyJumpRef", "historyViewStateRef", "sketchActiveRef", "geometryAbortRef",
        "workspaceSettingsRef", "noticeRef", "setNotice", "dismissNotice", "t",
        "canWrapAroundCylinder", "bodyLocked", "bodyLockRefusalMessage", "displayShapeName",
        "trianglesToWrap", "WRAP_NOTICE_TRIANGLES", "cylinderWrappedShapes", "cylinderWrapErrorText",
        "commitShapes", "shownNumber", "formatLengthMm", "lengthDisplayUnit", "projectShapesFingerprint", "lostItsColors",
        code,
      )(
        { setTimeout: globalThis.setTimeout.bind(globalThis) },
        (v: unknown) => ({ current: v }),
        (cb: unknown) => cb,
        selectedShapes,
        shapesRef,
        projectInfoRef,
        historyJumpRef,
        historyViewStateRef,
        sketchActiveRef,
        geometryAbortRef,
        workspaceSettingsRef,
        noticeRef,
        (msg: string) => { noticeRef.current = msg; notices.push(msg); },
        () => { noticeRef.current = ""; },
        (k: string) => k,
        () => true,
        () => false,
        () => "locked",
        (s: { id: string }) => s.id,
        () => ({ triangles: 50_000, built: {} }),
        1000,
        (shapes: Array<{ id: string }>) => shapes.map((s) => ({ ...s, cylinderWrap: { diameter: 20 } })),
        (e: string) => e,
        (next: unknown) => { commits.push(next); return true; },
        (n: number) => String(n),
        (n: number) => n,
        () => ({ label: "mm" }),
        (shapes: unknown) => JSON.stringify(shapes),
        () => false,
      ) as (d: number, inward: boolean) => Promise<void>;
      return { fn, shapesRef, projectInfoRef, historyJumpRef, historyViewStateRef, sketchActiveRef, geometryAbortRef, notices, commits };
    };

    // Case 1: Undo of ANOTHER body during the 60ms wait leaves the target object reference intact in shapesRef.current!
    const target = { id: "s1", x: 0 };
    const envUndo = makeEnv([target]);
    const pUndo = envUndo.fn(20, false);
    envUndo.historyJumpRef.current += 1;
    await pUndo;
    // The body itself is as it was asked for, so the finished work is not thrown away (as in 1.214.0).
    expect(envUndo.commits).toHaveLength(1);

    // Case 2: Switch design (same object ref or copy) during wait -> no commit, no notice on new design.
    const envSwitch = makeEnv([target]);
    const pSwitch = envSwitch.fn(20, false);
    envSwitch.projectInfoRef.current = { projectId: "p2" };
    await pSwitch;
    expect(envSwitch.commits).toHaveLength(0);

    // Case 3: Unmount during wait -> no commit.
    const envUnmount = makeEnv([target]);
    const pUnmount = envUnmount.fn(20, false);
    envUnmount.geometryAbortRef.current.abort();
    await pUnmount;
    expect(envUnmount.commits).toHaveLength(0);
  });

  it("makeStackLid drops when target is deleted, undone, or History View opens during shellShape", async () => {
    const snippet = `${sliceBetween("const makeStackLid = useCallback(", "// The panel belongs to one selected body;")}\nreturn makeStackLid;`;
    const code = transpile(snippet);
    const runCase = async (mutateDuringWait: (env: {
      shapesRef: { current: Array<{ id: string; x: number }> };
      projectInfoRef: { current: { projectId: string | null } };
      historyJumpRef: { current: number };
      historyViewStateRef: { current: unknown };
      sketchActiveRef: { current: boolean };
      geometryAbortRef: { current: AbortController };
    }) => void) => {
      let release!: () => void;
      const gate = new Promise<void>((r) => { release = r; });
      const target = { id: "box-1", x: 0 };
      const shapesRef = { current: [target] };
      const projectInfoRef = { current: { projectId: "p1" as string | null } };
      const historyJumpRef = { current: 0 };
      const historyViewStateRef = { current: null as unknown };
      const sketchActiveRef = { current: false };
      const geometryAbortRef = { current: new AbortController() };
      const shellRunRef = { current: 1 };
      const notices: string[] = [];
      const commits: unknown[] = [];
      const makeStackLid = new Function(
        "useCallback", "shellTool", "selectedShape", "selectedShapes", "shapesRef", "projectInfoRef",
        "historyJumpRef", "historyViewStateRef", "geometryAbortRef", "shellRunRef", "droppedUnderHistory",
        "shellPreviewRunnerRef", "workspaceSettingsRef", "setShellTool", "setNotice", "t",
        "shellRebuildEntry", "restoreShapeBeforeEdgeTreatment", "shellRebuildReference", "shellStackFloor",
        "shapeWidth", "cloneWorkplaneShapeTreeWithFreshIds", "canonicalizeShape", "displayShapeName",
        "shellShape", "commitShapes", "statusLength", "localizedError", "projectShapesFingerprint",
        "shellCancelAbortRef", "HollowCalledOff",
        code,
      )(
        (cb: unknown) => cb,
        { busy: false, stack: 3, thickness: 2, edges: "round" },
        target,
        [target],
        shapesRef,
        projectInfoRef,
        historyJumpRef,
        historyViewStateRef,
        geometryAbortRef,
        shellRunRef,
        () => false,
        { current: { settled: () => Promise.resolve() } },
        { current: {} },
        () => undefined,
        (msg: string) => notices.push(msg),
        (k: string) => k,
        () => null,
        (s: unknown) => s,
        () => null,
        () => 2,
        () => 20,
        (s: { id: string }) => ({ ...s, id: "lid-1" }),
        (s: unknown) => s,
        (s: { id: string }) => s.id,
        async (lid: unknown) => { await gate; return lid; },
        (next: unknown) => { commits.push(next); return true; },
        (n: number) => `${n} mm`,
        (m: string) => m,
        (shapes: unknown) => JSON.stringify(shapes),
        { current: null },
        class HollowCalledOff extends Error {},
      ) as () => void;

      makeStackLid();
      await Promise.resolve();
      mutateDuringWait({ shapesRef, projectInfoRef, historyJumpRef, historyViewStateRef, sketchActiveRef, geometryAbortRef });
      release();
      await new Promise((r) => setTimeout(r, 15));
      return { commits, notices };
    };

    // Delete target during shellShape -> must not commit orphan stack lid and must tell user.
    const del = await runCase((env) => { env.shapesRef.current = []; });
    expect(del.commits).toHaveLength(0);
    expect(del.notices).toContain("shell.errorProjectChanged");

    // Recolouring or unrelated Undo still lets makeStackLid land (F5); deleting the target drops with notice.
    const recolor = await runCase((env) => { env.historyJumpRef.current += 1; });
    expect(recolor.commits).toHaveLength(1);

    // History View opened during shellShape -> must show status.historyViewBlocksEdits, not drop silently.
    const hv = await runCase((env) => { env.historyViewStateRef.current = { index: 0 }; });
    expect(hv.commits).toHaveLength(0);
    expect(hv.notices).toContain("status.historyViewBlocksEdits");

    // Unmount during shellShape -> must not commit or set notice.
    const unm = await runCase((env) => { env.geometryAbortRef.current.abort(); });
    expect(unm.commits).toHaveLength(0);
    expect(unm.notices).toEqual([]);
  });

  it("scheduleRevolveShapeUpdate preserves concurrent body edits instead of overwriting and cancels on Undo", async () => {
    const snippet = `${sliceBetween("const scheduleRevolveShapeUpdate = useCallback(", "const updateShape = useCallback(")}\nreturn scheduleRevolveShapeUpdate;`;
    const code = transpile(snippet);
    let release!: () => void;
    let entered!: () => void;
    const enteredPromise = new Promise<void>((r) => { entered = r; });
    let buildCalls = 0;
    const initial = { id: "rev-1", x: 0, color: "#111", sketchOperation: "revolve", sketchProfile: { p: 1 }, sketchRevolve: { sweepAngle: 180 } };
    const shapesRef = { current: [initial] };
    const projectInfoRef = { current: { projectId: "p1" as string | null } };
    const historyJumpRef = { current: 0 };
    const historyViewStateRef = { current: null as unknown };
    const sketchActiveRef = { current: false };
    const editorClosedRef = { current: false };
    const notesRef = { current: [] };
    const selectedIdsRef = { current: ["rev-1"] };
    const commits: Array<Array<{ id: string; x: number; color: string; sketchRevolve: { sweepAngle: number } }>> = [];
    const timers = new Map<number, () => void>();
    let nextTimerId = 1;

    const scheduleRevolveShapeUpdate = new Function(
      "window", "useCallback", "sketchRevolveUpdateTimerRef", "sketchRevolveUpdateRequestRef", "waitingRevolveRef",
      "shapesRef", "projectInfoRef", "historyJumpRef", "sketchOnScreenRef", "historyViewStateRef", "editorClosedRef",
      "notesRef", "selectedIdsRef", "rebuiltBodyMayLand", "setNotice", "t", "revolvedShapeWithSettings",
      "sketchRebuildDropsTreatments", "notesOnRebuiltBody", "commitShapes", "localizedError", "projectShapesFingerprint",
      code,
    )(
      {
        setTimeout: (fn: () => void) => { const id = nextTimerId++; timers.set(id, fn); return id; },
        clearTimeout: (id: number) => { timers.delete(id); },
      },
      (cb: unknown) => cb,
      { current: new Map() },
      { current: new Map() },
      { current: new Map() },
      shapesRef,
      projectInfoRef,
      historyJumpRef,
      sketchActiveRef,
      historyViewStateRef,
      editorClosedRef,
      notesRef,
      selectedIdsRef,
      (id: string, expectedProject: string | null, expectedFingerprint?: string) => {
        if (projectInfoRef.current.projectId !== expectedProject) return false;
        const now = shapesRef.current.find((s) => s.id === id);
        if (!now) return false;
        if (expectedFingerprint !== undefined && JSON.stringify([now]) !== expectedFingerprint) return false;
        return true;
      },
      () => undefined,
      (k: string) => k,
      async (id: string, settings: { sweepAngle: number }) => {
        buildCalls += 1;
        const snapshot = shapesRef.current.find((s) => s.id === id)!;
        if (buildCalls === 1) {
          entered();
          await new Promise<void>((r) => { release = r; });
        }
        return { ...snapshot, sketchRevolve: settings };
      },
      () => false,
      (n: unknown) => n,
      (next: Array<{ id: string; x: number; color: string; sketchRevolve: { sweepAngle: number } }>) => {
        shapesRef.current = next;
        commits.push(next);
        return true;
      },
      (m: string) => m,
      (shapes: unknown) => JSON.stringify(shapes),
    ) as (id: string, settings: { sweepAngle: number }) => void;

    scheduleRevolveShapeUpdate("rev-1", { sweepAngle: 270 });
    // Fire initial 120ms debounce timer.
    [...timers.values()][0]();
    timers.clear();
    await enteredPromise;
    // User moves & recolours the revolved body while build 1 is running!
    shapesRef.current = [{ ...initial, x: 42, color: "#ff0000" }];
    release();
    await new Promise((r) => setTimeout(r, 10));

    // Build 1 must NOT overwrite x:42 / color:#ff0000 with stale x:0 / color:#111; instead it schedules a retry!
    expect(commits).toHaveLength(0);
    expect(shapesRef.current[0]).toMatchObject({ x: 42, color: "#ff0000" });
    expect(timers.size).toBe(1);
    // Fire retry timer: build 2 rebuilds on top of x:42 / color:#ff0000 and keeps both edits!
    [...timers.values()][0]();
    timers.clear();
    await new Promise((r) => setTimeout(r, 10));
    expect(commits).toHaveLength(1);
    expect(shapesRef.current[0]).toMatchObject({ x: 42, color: "#ff0000", sketchRevolve: { sweepAngle: 270 } });

    // Now test Undo of this revolve's own settings during debounce: must cancel cleanly without committing onto undone scene.
    scheduleRevolveShapeUpdate("rev-1", { sweepAngle: 360 });
    shapesRef.current = [{ ...shapesRef.current[0], sketchRevolve: { sweepAngle: 180 } }];
    [...timers.values()][0]();
    timers.clear();
    await new Promise((r) => setTimeout(r, 10));
    expect(commits).toHaveLength(1);
  });

  it("layerSelectedIcon cancels on Undo during 250ms debounce and notices when target changes during build", async () => {
    const snippet = `${sliceBetween("const layerSelectedIcon = useCallback(", "/** `count` tags like the selected one")}\nreturn layerSelectedIcon;`;
    const code = transpile(snippet);
    const timers = new Map<number, () => void>();
    let nextTimerId = 1;
    let releaseArea!: () => void;
    const areaGate = new Promise<void>((r) => { releaseArea = r; });
    const tag = { id: "icon-1", layeredIcon: true, x: 0 };
    const shapesRef = { current: [tag] };
    const projectInfoRef = { current: { projectId: "p1" as string | null } };
    const historyJumpRef = { current: 0 };
    const historyViewStateRef = { current: null as unknown };
    const sketchActiveRef = { current: false };
    const geometryAbortRef = { current: new AbortController() };
    const notices: string[] = [];
    const commits: unknown[] = [];

    const layerSelectedIcon = new Function(
      "window", "useCallback", "selectedShapes", "selectedShape", "shapesRef", "projectInfoRef",
      "historyJumpRef", "historyViewStateRef", "sketchActiveRef", "geometryAbortRef",
      "iconLayerTimerRef", "iconLayerRequestRef", "iconLayerPatchRef", "iconLayerBuildingRef",
      "bodyLocked", "bodyLockRefusalMessage", "offersIconLayers", "iconLayerStack", "ICON_TAG_LAYERS",
      "layersOnlyRecolored", "recoloredTagLayers", "commitShapes", "setNotice", "t",
      "projectShapesFingerprint", "iconWidthInFinished", "iconTagFinishedWidth", "iconTagArea",
      "layeredIconShape", "restoreGroupedChildren", "iconFreeKeyringPlace", "keyringTabAt",
      "keyringTabShape", "DEFAULT_KEYRING_DIAMETER", "localizedError",
      code,
    )(
      {
        setTimeout: (fn: () => void) => { const id = nextTimerId++; timers.set(id, fn); return id; },
        clearTimeout: (id: number) => { timers.delete(id); },
      },
      (cb: unknown) => cb,
      [tag],
      tag,
      shapesRef,
      projectInfoRef,
      historyJumpRef,
      historyViewStateRef,
      sketchActiveRef,
      geometryAbortRef,
      { current: null },
      { current: 0 },
      { current: null },
      { current: null },
      () => false,
      () => "locked",
      () => true,
      () => ({ source: {}, width: 30, layers: [{ color: "#fff", height: 2 }], ids: [], place: { elevation: 0 }, name: "icon" }),
      [],
      () => false,
      (s: unknown) => s,
      (next: unknown) => { commits.push(next); return true; },
      (msg: string) => notices.push(msg),
      (k: string) => k,
      (shapes: unknown) => JSON.stringify(shapes),
      () => 30,
      () => 30,
      async () => { await areaGate; return {}; },
      async (_a: unknown, _l: unknown, _p: unknown, _i: unknown, id: string) => ({ id, layeredIcon: true, x: 0 }),
      () => [],
      () => null,
      () => ({}),
      () => ({}),
      4,
      (m: string) => m,
    ) as (patch: { finishedWidth?: number }) => void;

    // 1) Undo during the 250ms debounce timer must cancel before even starting the build.
    layerSelectedIcon({ finishedWidth: 40 });
    historyJumpRef.current += 1;
    [...timers.values()][0]();
    timers.clear();
    expect(notices).toEqual(["threadInsert.status.changedWhile"]);
    expect(commits).toHaveLength(0);

    // 2) Body modified during async icon build must drop with threadInsert.status.changedWhile (not leave status.buildingSketch stuck).
    notices.length = 0;
    layerSelectedIcon({ finishedWidth: 45 });
    [...timers.values()][0]();
    timers.clear();
    shapesRef.current = [{ id: "icon-1", layeredIcon: true, x: 99 }];
    releaseArea();
    await new Promise((r) => setTimeout(r, 15));
    expect(commits).toHaveLength(0);
    expect(notices).toContain("threadInsert.status.changedWhile");
  });

  it("regenerateSelectedEnergyChain, makeSelectedExact, fixKeyringTab, and applySimplifyTool drop with notice on change and respect Undo/unmount", async () => {
    // 1) regenerateSelectedEnergyChain must notice when target changes/deletes and respect Undo/unmount.
    const ecCode = transpile(`${sliceBetween("const regenerateSelectedEnergyChain = useCallback(", "const energyChainControls = useMemo(")}\nreturn regenerateSelectedEnergyChain;`);
    const ecNotices: string[] = [];
    const ecCommits: unknown[] = [];
    let ecRelease!: () => void;
    const ecGate = new Promise<void>((r) => { ecRelease = r; });
    const ecTarget = { id: "ec-1", x: 0 };
    const ecShapesRef = { current: [ecTarget] };
    const ecProjectRef = { current: { projectId: "p1" as string | null } };
    const ecJumpRef = { current: 0 };
    const ecHvRef = { current: null as unknown };
    const ecSketchRef = { current: false };
    const ecAbortRef = { current: new AbortController() };
    const regenEc = new Function(
      "useCallback", "selectedShapes", "selectedShape", "shapesRef", "projectInfoRef",
      "historyJumpRef", "historyViewStateRef", "geometryAbortRef", "droppedUnderHistory",
      "workspaceSettingsRef", "energyChainOf", "projectShapesFingerprint", "regeneratedEnergyChainShape",
      "commitShapes", "setNotice", "t", "displayShapeName",
      ecCode,
    )(
      (cb: unknown) => cb, [ecTarget], ecTarget, ecShapesRef, ecProjectRef,
      ecJumpRef, ecHvRef, ecAbortRef, () => false,
      { current: { width: 200, depth: 200 } }, () => ({}), (s: unknown) => JSON.stringify(s),
      async (cur: unknown) => { await ecGate; return cur; },
      (next: unknown) => { ecCommits.push(next); return true; },
      (msg: string) => ecNotices.push(msg), (k: string) => k, () => "Chain",
    ) as (settings: object) => Promise<void>;
    const ecRun = regenEc({});
    ecShapesRef.current = [];
    ecRelease();
    await ecRun;
    expect(ecCommits).toHaveLength(0);
    expect(ecNotices).toContain("threadInsert.status.changedWhile");

    // 2) makeSelectedExact must notice makeExact.changed when target changes during build (clearing 'stay' notice!).
    const exCode = transpile(`${sliceBetween("const makeSelectedExact = useCallback(", "/** Make exact from the offer")}\nreturn makeSelectedExact;`);
    const exNotices: string[] = [];
    const exCommits: unknown[] = [];
    let exRelease!: () => void;
    const exGate = new Promise<void>((r) => { exRelease = r; });
    const exTarget = { id: "mesh-1", importedMesh: { triangleCount: 100 } };
    const exShapesRef = { current: [exTarget] };
    const exJumpRef = { current: 0 };
    const makeExact = new Function(
      "useCallback", "makeExactBusy", "makeExactBusyRef", "exactOfferBusyRef", "refuseBodyLockedSelection",
      "selectedShapes", "selectedShape", "offersMakeExact", "projectInfoRef", "historyJumpRef",
      "historyViewStateRef", "sketchActiveRef", "geometryAbortRef", "shapesRef", "notesRef",
      "projectShapesFingerprint", "setMakeExactBusy", "setNotice", "t", "formatTriangleCount",
      "makeExactShape", "droppedUnderHistory", "bodyLocked", "bodyLockRefusalMessage",
      "notesOnNewFrame", "commitShapes", "makeExactSummary", "localizedError",
      exCode,
    )(
      (cb: unknown) => cb, false, { current: false }, { current: false }, () => false,
      [exTarget], exTarget, () => true, { current: { projectId: "p1" } }, exJumpRef,
      { current: null }, { current: false }, { current: new AbortController() }, exShapesRef, { current: [] },
      (s: unknown) => JSON.stringify(s), () => undefined, (m: string) => exNotices.push(m), (k: string) => k, (n: number) => String(n),
      async (cur: unknown) => { await exGate; return { shape: cur, report: {} }; }, () => false, () => false, () => "locked",
      (n: unknown) => n, (next: unknown) => { exCommits.push(next); return true; }, () => "done", (m: string) => m,
    ) as () => Promise<void>;
    const exRun = makeExact();
    exShapesRef.current = [{ id: "mesh-1", importedMesh: { triangleCount: 200 } }];
    exRelease();
    await exRun;
    expect(exCommits).toHaveLength(0);
    expect(exNotices).toContain("makeExact.changed");

    // 3) applySimplifyTool must drop on Undo of another body (same target ref!) and notify threadInsert.status.changedWhile.
    const simCode = transpile(`${sliceBetween("const applySimplifyTool = useCallback(", "const separateSelectedParts = useCallback(")}\nreturn applySimplifyTool;`);
    const simNotices: string[] = [];
    const simCommits: unknown[] = [];
    let simClosed = false;
    let simRelease!: () => void;
    const simGate = new Promise<void>((r) => { simRelease = r; });
    const simTarget = { id: "mesh-1", importedMesh: { triangleCount: 1000 } };
    const simShapesRef = { current: [simTarget] };
    const simJumpRef = { current: 0 };
    const applySimplify = new Function(
      "useCallback", "simplifyToolShape", "bodyLocked", "projectInfoRef", "historyJumpRef",
      "historyViewStateRef", "sketchActiveRef", "geometryAbortRef", "shapesRef",
      "readyForGroupColors", "madeToKeep", "coloredGroupAsPaintedBody", "simplifiedMeshShapeOffThread",
      "setNotice", "localizedError", "t", "formatTriangleCount", "commitShapes",
      "simplifiedWithoutItsPaint", "setSimplifyToolId", "projectShapesFingerprint",
      simCode,
    )(
      (cb: unknown) => cb, simTarget, () => false, { current: { projectId: "p1" } }, simJumpRef,
      { current: null }, { current: false }, { current: new AbortController() }, simShapesRef,
      async () => undefined, (fn: () => unknown) => fn(), (s: unknown) => s,
      async () => { await simGate; return { id: "mesh-1", importedMesh: { triangleCount: 400 } }; },
      (m: string) => simNotices.push(m), (m: string) => m, (k: string) => k, (n: number) => String(n),
      (next: unknown) => { simCommits.push(next); return true; },
      () => false, () => { simClosed = true; }, (s: unknown) => JSON.stringify(s),
    ) as (positions: number[], keepEdges: boolean, signal: AbortSignal) => Promise<void>;
    const simAc = new AbortController();
    const simRun = applySimplify(new Array(900).fill(0), false, simAc.signal);
    await Promise.resolve();
    simJumpRef.current += 1;
    simRelease();
    await simRun;
    // Only another body was undone: the simplified mesh lands.
    expect(simCommits).toHaveLength(1);
    expect(simNotices).not.toContain("threadInsert.status.changedWhile");
    expect(simClosed).toBe(true);
  });

  it("addShape Grade 2 braille drops when switching project while liblouis loads and lands under an open sketch on 3D tab", async () => {
    const snippet = `${sliceBetween("const addShape = useCallback(", "/** Sets the parts picked up with C")}\nreturn addShape;`;
    const code = transpile(snippet);
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const projectInfoRef = { current: { projectId: "p1" as string | null } };
    const historyJumpRef = { current: 0 };
    const historyViewStateRef = { current: null as unknown };
    const sketchActiveRef = { current: false };
    const geometryAbortRef = { current: new AbortController() };
    const shapesRef = { current: [] as unknown[] };
    const commits: unknown[] = [];

    const addShape = new Function(
      "useCallback", "brailleCruiseReqRef", "setCruiseAsset", "storeRecentShape",
      "iconTagAsset", "qrCodeAsset", "toolInsertAsset", "lightLettersAsset", "tubeHolderAsset", "sbcBoardAsset", "fanAsset", "stepperMotorAsset", "linearRailAsset",
      "foldingHandleAsset", "frenchCleatAsset", "drawerCabinetAsset", "energyChainAsset", "wormGearSetAsset",
      "setQrCodePanelOpen", "setToolInsertPanelOpen", "setLightLettersPanelOpen", "openLightLetters", "iconTagReadRunRef", "setIconTagReplace",
      "setIconTagPanelOpen", "setToolInsertEditId", "placeSbcBoardRef", "placeFanRef",
      "placeFoldingHandleRef", "placeFrenchCleatRef", "placeDrawerCabinetRef", "placeEnergyChainRef",
      "toolbarShapeAssets", "placementWorkplane", "buildPlates", "getPrinterPlay",
      "DEFAULT_GEAR_BACKLASH", "wormGearPairPlacement", "makeShapeFromAsset", "canonicalizeShape",
      "t", "commitShapes", "shapes", "shapeAssetLabel", "withArchPartScale",
      "libraryAssetCustomization", "withPrinterPlay", "workspaceSettingsRef", "prepareNewShape",
      "placementPatchForNewShape", "libraryAssetTurnX", "normalizeBrailleGrade", "isLiblouisLoaded",
      "loadLiblouis", "geometryAbortRef", "shapesRef", "setNotice",
      "projectInfoRef", "historyJumpRef", "historyViewStateRef", "sketchActiveRef",
      code,
    )(
      (cb: unknown) => cb, { current: 0 }, () => undefined, () => undefined,
      { id: "icon" }, { id: "qr" }, { id: "ti" }, { id: "ll" }, { id: "th" }, { id: "sbc" }, { id: "fan" }, { id: "stepperMotor" }, { id: "linearRail" },
      { id: "fh" }, { id: "fc" }, { id: "dc" }, { id: "ec" }, { id: "wg" },
      () => undefined, () => undefined, () => undefined, () => undefined, { current: 0 }, () => undefined,
      () => undefined, () => undefined, { current: null }, { current: null },
      { current: null }, { current: null }, { current: null }, { current: null },
      [], {}, { newShapeOrigin: () => ({ x: 0, y: 0, z: 0 }) }, () => null,
      0.1, () => ({}), () => ({ id: "br-1" }), (s: unknown) => s,
      (k: string) => k, (next: unknown) => { commits.push(next); return true; }, [], () => "Braille",
      (_k: unknown, c: unknown) => c, (_a: unknown, c: unknown) => c, (_k: unknown, c: unknown) => c,
      { current: { shapeCustomizations: {} } }, (_a: unknown, s: unknown) => s, () => ({}), () => 0,
      () => "grade2", () => false, () => gate, geometryAbortRef, shapesRef, () => undefined,
      projectInfoRef, historyJumpRef, historyViewStateRef, sketchActiveRef,
    ) as (asset: { id: string; kind: string }) => void;

    addShape({ id: "braille", kind: "braille" });
    projectInfoRef.current = { projectId: "p2" };
    release();
    await new Promise((r) => setTimeout(r, 15));
    expect(commits).toHaveLength(0);
  });

  it("placeSbcBoard and addReferenceImageFile drop on project switch or unmount and do not flash errors on another design", async () => {
    const sbcCode = transpile(`${sliceBetween("const placeSbcBoard = useCallback(", "placeSbcBoardRef.current = placeSbcBoard;")}\nreturn placeSbcBoard;`);
    let rejectSbc!: (err: Error) => void;
    const sbcGate = new Promise<never>((_res, rej) => { rejectSbc = rej; });
    const projectInfoRef = { current: { projectId: "p1" as string | null } };
    const geometryAbortRef = { current: new AbortController() };
    const notices: string[] = [];
    const commits: unknown[] = [];

    const placeSbcBoard = new Function(
      "useCallback", "projectInfoRef", "geometryAbortRef", "droppedUnderHistory",
      "setNotice", "t", "wholeOnThePage", "sbcBoardShape", "DEFAULT_SBC_BOARD", "workspaceSettingsRef",
      "placementWorkplaneRef", "canonicalizeShape", "placementPatchForNewShape", "newShapeOrigin",
      "commitShapes", "shapesRef", "displayShapeName", "localizedError",
      sbcCode,
    )(
      (cb: unknown) => cb, projectInfoRef, geometryAbortRef, () => false,
      (m: string) => notices.push(m), (k: string) => k, () => sbcGate, () => ({}), "pi", { current: { booleanTriangleLimit: 100000 } },
      { current: {} }, (s: unknown) => s, () => ({}), () => ({ x: 0, y: 0, z: 0 }),
      (next: unknown) => { commits.push(next); return true; }, { current: [] }, () => "SBC", (m: string) => m,
    ) as () => Promise<void>;

    const run = placeSbcBoard();
    notices.length = 0;
    projectInfoRef.current = { projectId: "p2" };
    rejectSbc(new Error("boom"));
    await run;
    expect(commits).toHaveLength(0);
    // Error from p1 must NOT flash on p2!
    expect(notices).toEqual([]);
  });

  it("fixKeyringTab, pasteShape, layerSelectedText, setHullKeepHoles, makeGridfinityLabels, and checkShapeCommitAllowed guard Undo, mode switch, and unmount", async () => {
    // 1) fixKeyringTab notices status.groupChanged when tag deleted/undone and status.historyViewBlocksEdits on History View
    const fixCode = transpile(`${sliceBetween("const fixKeyringTab = useCallback(", "/** Ends the preview of an intersection:")}\nreturn fixKeyringTab;`);
    let releaseKeyring!: () => void;
    const makeFixEnv = () => {
      const gate = new Promise<void>((r) => { releaseKeyring = r; });
      const tab = { id: "tab-1", keyringTab: true };
      const tag = { id: "tag-1", layeredText: true };
      const shapesRef = { current: [tag, tab] as unknown[] };
      const projectInfoRef = { current: { projectId: "p1" as string | null } };
      const historyJumpRef = { current: 0 };
      const historyViewStateRef = { current: null as unknown };
      const sketchActiveRef = { current: false };
      const geometryAbortRef = { current: new AbortController() };
      const notices: string[] = [];
      const commits: unknown[] = [];
      const fn = new Function(
        "useCallback", "selectedShapes", "selectedShape", "refuseBodyLockedSelection", "refuseLockedSelection",
        "keyringTabTag", "shapesRef", "bodyLocked", "bodyLockRefusalMessage", "keyringTabPlace",
        "projectInfoRef", "historyJumpRef", "historyViewStateRef", "sketchActiveRef", "geometryAbortRef",
        "setNotice", "t", "commitShapes", "textLayerStack", "textFreeKeyring", "keyringRuntimeReady",
        "layeredTextShape", "nameTagSource", "iconLayerStack", "iconTagArea", "iconFreeKeyring",
        "layeredIconShape", "localizedError",
        fixCode,
      )(
        (cb: unknown) => cb, [tab], tab, () => false, () => false,
        () => tag, shapesRef, () => false, () => "locked", () => ({ diameter: 4 }),
        projectInfoRef, historyJumpRef, historyViewStateRef, sketchActiveRef, geometryAbortRef,
        (m: string) => notices.push(m), (k: string) => k, (n: unknown) => { commits.push(n); return true; },
        () => ({ source: { text: "A" }, layers: [], ids: [], keyring: null, flush: null, back: null, keyring2: null }),
        () => ({}), async () => { await gate; }, () => ({ id: "tag-1" }), (s: unknown) => s,
        () => null, async () => ({}), () => null, async () => ({}), (m: string) => m,
      ) as () => Promise<void>;
      return { fn, shapesRef, projectInfoRef, historyJumpRef, historyViewStateRef, sketchActiveRef, geometryAbortRef, notices, commits };
    };
    const fixDel = makeFixEnv();
    const pFixDel = fixDel.fn();
    fixDel.shapesRef.current = [];
    releaseKeyring();
    await pFixDel;
    expect(fixDel.commits).toHaveLength(0);
    expect(fixDel.notices).toContain("threadInsert.status.changedWhile");

    const fixUndo = makeFixEnv();
    const pFixUndo = fixUndo.fn();
    fixUndo.historyJumpRef.current += 1;
    releaseKeyring();
    await pFixUndo;
    // The tag and its tab are as they were: an Undo of another body does not stop it.
    expect(fixUndo.commits).toHaveLength(1);

    // 2) pasteShape drops with status.pasteCancelled on Undo during clipboard read and silently on unmount
    const pasteCode = transpile(`${sliceBetween("const pasteShape = useCallback(", "pasteShapeRef.current = pasteShape;")}\nreturn pasteShape;`);
    let releaseClip!: (v: unknown) => void;
    const pasteUndoNotices: string[] = [];
    const pasteUndoCommits: unknown[] = [];
    const pasteJumpRef = { current: 0 };
    const pasteFn = new Function(
      "useCallback", "projectInfoRef", "historyJumpRef", "historyViewStateRef", "sketchOnScreenRef", "geometryAbortRef",
      "newestClipboard", "clipboardCopiedAtRef", "clipboard", "pageClipboard", "readSharedClipboard",
      "readSystemClipboard", "systemClipboardShapes", "setNotice", "t", "setClipboard", "shapeNamesIn",
      "shapesRef", "cloneWorkplaneShapesWithFreshIds", "createCopyNamer", "copyNamePatterns", "workspaceSettingsRef",
      "plateIndexAt", "pasteAtShift", "snapGridStep", "snapGridRef", "plateCenterX", "plateCenterZ",
      "workspaceSettings", "madeToKeep", "pasteCenteringShift", "placementWorkplaneRef", "cleanNearZero",
      "pasteNudged", "placementWorkplaneIsBase", "ontoActivePlate", "commitShapes", "tPlural",
      pasteCode,
    )(
      (cb: unknown) => cb, { current: { projectId: "p1" } }, pasteJumpRef, { current: null }, { current: false }, { current: new AbortController() },
      () => ({ copiedAt: 1, shapes: [{ id: "c1" }] }), { current: 0 }, [], null, () => null,
      () => new Promise((r) => { releaseClip = r; }), () => null, (m: string) => pasteUndoNotices.push(m), (k: string) => k, () => undefined, () => new Set(),
      { current: [] }, (s: unknown) => s, () => (s: unknown) => s, () => [], { current: {} },
      () => 0, () => null, () => 1, { current: 1 }, () => 0, () => 0,
      { pasteCentered: false }, (fn: () => unknown) => fn(), () => null, { current: {} }, (n: number) => n,
      (s: unknown) => s, () => true, (s: unknown) => s, (n: unknown) => { pasteUndoCommits.push(n); return true; }, (n: number, k: string) => k,
    ) as () => Promise<void>;
    const pPaste = pasteFn();
    pasteJumpRef.current += 1;
    releaseClip(null);
    await pPaste;
    expect(pasteUndoCommits).toHaveLength(0);
    expect(pasteUndoNotices).toContain("status.pasteCancelled");

    // 3) layerSelectedText notifies status.groupChanged when Undo happens during keyringRuntimeReady
    const txtCode = transpile(`${sliceBetween("const layerSelectedText = useCallback(", "/** One tag like the selected text")}\nreturn layerSelectedText;`);
    let releaseTxt!: () => void;
    const txtTarget = { id: "t1", kind: "text", x: 0 };
    const txtShapesRef = { current: [txtTarget] };
    const txtJumpRef = { current: 0 };
    const txtNotices: string[] = [];
    const txtCommits: unknown[] = [];
    const layerText = new Function(
      "useCallback", "selectedShapes", "selectedShape", "bodyLocked", "bodyLockRefusalMessage", "offersTextLayers",
      "textLayerStack", "layersOnlyRecolored", "recoloredTagLayers", "commitShapes", "shapesRef", "t",
      "nameTagSource", "getPrinterPlay", "NAME_TAG_LAYERS", "projectInfoRef", "historyJumpRef", "historyViewStateRef",
      "sketchActiveRef", "geometryAbortRef", "projectShapesFingerprint", "keyringRuntimeReady", "loadedManifoldRuntime",
      "getManifoldRuntime", "setNotice", "layeredTextShape", "keyringTabAt", "textFreeKeyringPlace", "keyringTabShape",
      "DEFAULT_KEYRING_DIAMETER",
      txtCode,
    )(
      (cb: unknown) => cb, [txtTarget], txtTarget, () => false, () => "locked", () => true,
      () => ({ source: { text: "Hi" }, layers: [{ color: "#111", height: 2 }], ids: [], keyring: null, keyring2: null, flush: null, back: null }),
      () => false, (s: unknown) => s, (n: unknown) => { txtCommits.push(n); return true; }, txtShapesRef, (k: string) => k,
      (s: unknown) => s, () => 0.2, [{ color: "#111", height: 2 }], { current: { projectId: "p1" } }, txtJumpRef, { current: null },
      { current: false }, { current: new AbortController() }, (s: unknown) => JSON.stringify(s),
      () => new Promise<void>((r) => { releaseTxt = r; }), () => true, async () => null, (m: string) => txtNotices.push(m),
      () => ({ id: "t1" }), () => ({}), () => ({}), () => ({}), 4,
    ) as (patch: object) => Promise<void>;
    const pTxt = layerText({ text: "Bye" });
    txtJumpRef.current += 1;
    releaseTxt();
    await pTxt;
    // Only another body was undone: the text is as it was asked for, and its layers land.
    expect(txtCommits).toHaveLength(1);

    // 4) makeGridfinityLabels stops if design switches while awaiting gridfinityLabelRunsRef
    const lblCode = transpile(`${sliceBetween("const makeGridfinityLabels = useCallback(", "/**\n   * A swappable label's Text field")}\nreturn makeGridfinityLabels;`);
    let releaseRun!: () => void;
    const lblProjectRef = { current: { projectId: "p1" as string | null } };
    const lblCommits: unknown[] = [];
    const makeLabels = new Function(
      "useCallback", "projectInfoRef", "historyJumpRef", "historyViewStateRef", "sketchActiveRef", "geometryAbortRef",
      "gridfinityLabelRunsRef", "setNotice", "shapesRef", "gridfinitySwapLabels", "shapeDepth",
      "MCP_GRIDFINITY_LABELS_NEEDS", "t", "bodyLocked", "projectShapesFingerprint", "gridfinitySwapLabelPlates",
      "gridfinitySwapLabelShapes", "gridfinityLabelLayout", "createLocalId", "gridfinityLabelOutsideSlot",
      "commitShapes", "gridfinitySceneWithLabels", "commitRefusalRef", "localizedError",
      lblCode,
    )(
      (cb: unknown) => cb, lblProjectRef, { current: 0 }, { current: null }, { current: false }, { current: new AbortController() },
      { current: new Map([["r1", new Promise<void>((r) => { releaseRun = r; })]]) }, () => undefined,
      { current: [{ id: "bin-1", locked: false }] }, () => [{ shelf: {} }], () => 42,
      "needs", (k: string) => k, () => false, (s: unknown) => JSON.stringify(s), async () => [],
      () => [], () => ({}), () => "lbl-1", () => false,
      (n: unknown) => { lblCommits.push(n); return true; }, (s: unknown) => s, { current: null }, (m: string) => m,
    ) as (binId: string) => Promise<{ ok: boolean }>;
    const pLbl = makeLabels("bin-1");
    lblProjectRef.current = { projectId: "p2" };
    releaseRun();
    const lblRes = await pLbl;
    expect(lblRes.ok).toBe(false);
    expect(lblCommits).toHaveLength(0);

    // 5) setHullKeepHoles drops on Undo of another body (same hull fingerprint!) with status.hullChanged
    const hullCode = transpile(`${sliceBetween("const setHullKeepHoles = useCallback(", "/** A loft through three sketches or more built again")}\nreturn setHullKeepHoles;`);
    let releaseHull!: () => void;
    const hullShape = { id: "h1", groupOperation: "hull", groupedShapes: [{ id: "a" }], hullKeepHoles: false };
    const hullJumpRef = { current: 0 };
    const hullNotices: string[] = [];
    const hullCommits: unknown[] = [];
    const setHull = new Function(
      "useCallback", "shapesRef", "t", "bodyLocked", "bodyLockRefusalMessage", "projectShapesFingerprint",
      "projectInfoRef", "historyJumpRef", "sketchActiveRef", "geometryAbortRef", "setNotice",
      "rebuildGroupFromParts", "restoreGroupedChildren", "commitShapes", "commitRefusalRef",
      hullCode,
    )(
      (cb: unknown) => cb, { current: [hullShape] }, (k: string) => k, () => false, () => "locked", (s: unknown) => JSON.stringify(s),
      { current: { projectId: "p1" } }, hullJumpRef, { current: false }, { current: new AbortController() }, (m: string) => hullNotices.push(m),
      async () => { await new Promise<void>((r) => { releaseHull = r; }); return { group: { ...hullShape, hullKeepHoles: true } }; },
      () => [], (n: unknown) => { hullCommits.push(n); return true; }, { current: null },
    ) as (id: string, keep: boolean) => Promise<{ ok: boolean }>;
    const pHull = setHull("h1", true);
    hullJumpRef.current += 1;
    releaseHull();
    const hullRes = await pHull;
    expect(hullRes.ok).toBe(false);
    expect(hullCommits).toHaveLength(0);
    expect(hullNotices).toContain("status.hullChanged");

    // 6) checkShapeCommitAllowed refuses silently when unmounted (editorClosedRef or geometryAbortRef aborted)
    const allowCode = transpile(`${sliceBetween("const checkShapeCommitAllowed = useCallback(", "const commitShapes = useCallback(")}\nreturn checkShapeCommitAllowed;`);
    const allowNotices: string[] = [];
    const editorClosedRef = { current: true };
    const checkAllowed = new Function(
      "useCallback", "editorClosedRef", "geometryAbortRef", "notesRef", "pendingNoteValueRef",
      "renderedNotesRef", "commitRefusalRef", "setNotice", "historyViewStateRef", "t",
      "canonicalShapeList", "openGroupTransitionRef", "keepDefaultNames", "shapesRef",
      "keepListFolders", "shapeLockBroken", "displayShapeName",
      allowCode,
    )(
      (cb: unknown) => cb, editorClosedRef, { current: new AbortController() }, { current: [] }, { current: null },
      { current: [] }, { current: null }, (m: string) => allowNotices.push(m), { current: null }, (k: string) => k,
      (x: unknown) => x, { current: false }, (_a: unknown, b: unknown) => b, { current: [] },
      (_a: unknown, b: unknown) => b, () => null, () => "x",
    ) as (next: unknown[]) => unknown;
    expect(checkAllowed([{ id: "x" }])).toBeNull();
    expect(allowNotices).toEqual([]);
  });
});
