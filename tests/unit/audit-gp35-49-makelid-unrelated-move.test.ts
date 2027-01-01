import { describe, expect, it } from "vitest";
import { partsLaidOver } from "@/lib/drawerRebuild";
import { projectShapesFingerprint } from "@/lib/editorHistory";
import { mcpReadSwitches, withMcpLimitNote } from "@/lib/mcpLimits";
import { lidGroupBody, lidGroupForHollow } from "@/lib/lidGroup";
import { sceneShape } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

const box = (id: string, x: number, extra: Partial<WorkplaneShape> = {}) =>
  sceneShape({ id, name: id, kind: "box", color: "#5f6b76", x, z: 0, elevation: 0, width: 40, depth: 30, height: 20, ...extra });

const hollowedChild = (): WorkplaneShape => ({
  ...box("inner", 0),
  kind: "imported",
  importedMesh: {
    vertices: [[-20, 0, -15], [20, 0, -15], [20, 20, 15]],
    faces: [[0, 1, 2]],
    baseWidth: 40,
    baseDepth: 30,
    baseHeight: 20,
  },
  edgeTreatments: [
    { kind: "shell", amount: 2, openings: "top", shellEdges: "round" },
  ] as unknown as WorkplaneShape["edgeTreatments"],
  edgeTreatmentHistory: [
    {
      feature: { kind: "shell", amount: 2, openings: "top", shellEdges: "round" },
      before: { kind: "box", width: 40, depth: 30, height: 20 },
      appliedFrame: { x: 0, z: 0, elevation: 0, width: 40, depth: 30, height: 20, rotation: 0, rotationX: 0, rotationZ: 0 },
    },
  ] as unknown as WorkplaneShape["edgeTreatmentHistory"],
});

const lidGroupBox = (): WorkplaneShape => ({
  ...box("box", 0),
  groupOperation: "group",
  groupedShapes: [hollowedChild(), box("knuckles", 0, { width: 4, depth: 4, height: 4 })],
  groupedBaseWidth: 40,
  groupedBaseDepth: 30,
  groupedBaseHeight: 20,
});

describe("audit gp35-49: makeLid with into ignores unrelated moves and hollow refuses stripping lid-group hardware (gp35-27 blocker 2)", () => {
  it("makeLid with into succeeds when an unrelated body moves, still aborts without into or on project switch", async () => {
    const makeLidSource = editorSource("const makeLid = useCallback(", "const withLidsRemade = useCallback(");
    const body = box("box", 0);
    const other = box("other", 100);
    const lidMadeShape = box("new-lid", 60, { height: 4 });
    const shapesRef = { current: [body, other] };
    const projectInfoRef = { current: { projectId: "p1" } };
    const committed: WorkplaneShape[][] = [];
    let onLidCompute: () => void = () => undefined;

    const render = editorPiece<(...args: unknown[]) => Promise<{ ok: boolean; message?: string }>>(
      makeLidSource,
      () => ({
        selectedShapes: [body],
        shapesRef,
        projectInfoRef,
        workspaceSettingsRef: { current: { accuracy: 1, booleanTriangleLimit: 10000 } },
        geometryAbortRef: { current: null },
        historyJumpRef: { current: 0 },
        sketchActiveRef: { current: false },
        commitRefusalRef: { current: null },
        rebuildStretchedGroupRef: { current: null },
        toolbarShapeAssets: [],
        setNotice: () => undefined,
        t: (key: string) => key,
        tPlural: (_n: number, key: string) => key,
        isNonSolidShape: () => false,
        lidHingedBefore: () => false,
        normalizeLidOptions: () => ({ type: "plug", depth: 3, gap: 0.2, centreOnPlate: false, latches: 0, latchLabel: "", hinge: false, hingePin: 1.75, hingeSide: "back", stackTop: false, magnets: false, cornerScrews: false, clickBumps: false, gasket: false, handle: "none", bayonetTurn: 0 }),
        lidDefaults: () => ({}),
        getPrinterPlay: () => 0.2,
        lidSlides: () => false,
        lidIsBayonet: () => false,
        bodyLocked: () => false,
        bodyLockRefusalMessage: () => "locked",
        projectShapesFingerprint,
        lidSetToPlateMiddle: () => ({ dx: 0, dz: 0 }),
        lidSetMoved: (list: WorkplaneShape[]) => list,
        lidTargetsWithoutCorners: async (targets: WorkplaneShape[]) => ({ targets }),
        lidGeometryTargets: async (targets: WorkplaneShape[]) => targets,
        lidForShapesOffThread: async () => {
          onLidCompute();
          return { lid: lidMadeShape, leaning: false, openings: false };
        },
        exactLid: async () => null,
        lengthDisplayUnit: () => ({ label: "mm" }),
        formatLengthWithUnit: (v: number) => `${v} mm`,
        numberLocale: () => "en-US",
        lidBodyUp: () => "top",
        LID_DEFAULTS: { depth: 3 },
        withInsertRemade: async (list: WorkplaneShape[]) => ({ shapes: list, insert: null, insertFailed: null }),
        partsRemadeNote: (m: string) => m,
        commitShapes: (next: WorkplaneShape[]) => { committed.push(next); },
      }),
      "makeLid",
    );
    const makeLid = render();

    // 1. With `into`: moving unrelated body B during lid build must NOT abort.
    let plan: unknown = null;
    onLidCompute = () => {
      shapesRef.current = shapesRef.current.map((s) => (s.id === "other" ? { ...s, x: 200 } : s));
    };
    const withInto = await makeLid({}, [body], (made: unknown) => { plan = made; });
    expect(withInto.ok).toBe(true);
    expect(plan).not.toBeNull();
    expect(committed).toHaveLength(0);

    // 2. Without `into`: moving B during lid build MUST still abort so it doesn't overwrite the scene.
    onLidCompute = () => {
      shapesRef.current = shapesRef.current.map((s) => (s.id === "other" ? { ...s, x: 300 } : s));
    };
    const withoutInto = await makeLid({}, [body]);
    expect(withoutInto.ok).toBe(false);
    expect(withoutInto.message).toBe("lid.error.changed");
    expect(committed).toHaveLength(0);

    // 3. With `into`, switching project MUST still abort.
    plan = null;
    onLidCompute = () => {
      projectInfoRef.current = { projectId: "p2" };
    };
    const switched = await makeLid({}, [body], (made: unknown) => { plan = made; });
    expect(switched.ok).toBe(false);
    expect(switched.message).toBe("lid.error.changed");
    expect(plan).toBeNull();
  });

  it("applyShellTool, keepHollowing, and hollow_object refuse to commit when a lid-group's lid remake fails", async () => {
    const applyPiece = editorSource("const applyShellTool = useCallback(", "const shellPreviewKeyNow = useMemo(");
    const keepPiece = editorSource("const keepHollowing = useCallback(", "const keepHollowingRef = useRef(");
    const hollowMcpPiece = editorSource('if (command.action === "hollow_object") {', 'if (command.action === "offset_object") {');
    const combined = `${applyPiece}\n${keepPiece}\nconst runHollowMcp = async (params: Record<string, unknown>) => { const command = { action: "hollow_object" }; ${hollowMcpPiece} };`;

    const standing = lidGroupBox();
    const bare = lidGroupBody(standing)!;
    expect(bare).not.toBeNull();
    expect(bare.groupedShapes).toBeUndefined();
    const lid: WorkplaneShape = { ...box("lid", 60, { height: 4 }), lidFor: { body: "box", options: { hinge: true }, parts: [] } };
    const hollowedBare = { ...bare, name: "hollowed-bare" };

    const makeRunner = () => {
      const shapesRef = { current: [standing, lid] as WorkplaneShape[] };
      const committed: WorkplaneShape[][] = [];
      let shellToolState: Record<string, unknown> | null = { thickness: 2, openings: "top", edges: "round", busy: false, error: null };
      const notices: string[] = [];

      const render = editorPiece<{
        applyShellTool: () => void;
        keepHollowing: (target: WorkplaneShape, tool: Record<string, unknown>) => Promise<boolean>;
        runHollowMcp: (params: Record<string, unknown>) => Promise<unknown>;
      }>(
        combined,
        () => ({
          shellTool: shellToolState,
          setShellTool: (next: unknown) => {
            shellToolState = typeof next === "function" ? (next as (c: unknown) => Record<string, unknown> | null)(shellToolState) : next as Record<string, unknown> | null;
          },
          selectedShape: standing,
          selectedShapes: [standing],
          shellBody: bare,
          shellRunRef: { current: 1 },
          shellCancelAbortRef: { current: null },
          shapesRef,
          selectedIdsRef: { current: ["box"] },
          notesRef: { current: [] },
          projectInfoRef: { current: { projectId: "p1" } },
          historyViewStateRef: { current: null },
          historyJumpRef: { current: 0 },
          sketchActiveRef: { current: false },
          geometryAbortRef: { current: null },
          editorClosedRef: { current: false },
          workspaceSettingsRef: { current: {} },
          shellPreviewBuiltRef: { current: null },
          shellPreviewRunnerRef: {
            current: {
              request: async () => hollowedBare,
              hold: () => Promise.resolve(hollowedBare),
            },
          },
          rehollowRef: { current: async () => hollowedBare },
          droppedUnderHistory: () => false,
          waitForInteractionEnd: async () => undefined,
          flushPendingInteractionHistory: () => undefined,
          refuseBodyLockedSelection: () => false,
          bodyLocked: () => false,
          isNonSolidShape: () => false,
          projectShapesFingerprint,
          shellPreviewKey: () => "k",
          shellPreviewGroup: () => "g",
          hollowedWithTool: async () => hollowedBare,
          offsetShape: async () => ({ shape: hollowedBare, asMesh: false }),
          shellToolErrorText: (e: unknown) => (e instanceof Error ? e.message : String(e)),
          cadModifierUserErrorMessage: (raw: string) => raw,
          HollowCalledOff: class HollowCalledOff extends Error {},
          // Lid remake FAILS -> remade: 0, failed: "lid.error.hingeKernel", box in shapes is still bare hollowedBare!
          withPartsRemade: async (list: WorkplaneShape[]) => ({
            shapes: list,
            remade: 0,
            failed: "lid.error.hingeKernel",
            insert: null,
            insertFailed: null,
          }),
          drawerRefusal: () => null,
          notesOnNewFrame: (notes: unknown) => notes,
          shellOpenSides: () => ["top"],
          statusLength: () => "2 mm",
          partsLaidOver,
          partsRemadeNote: (m: string) => m,
          hollowedAsMesh: () => false,
          outwardHollowNote: () => "",
          shellKeepsOriginal: () => false,
          commitShapes: (next: WorkplaneShape[]) => {
            shapesRef.current = next;
            committed.push(next);
          },
          setNotice: (msg: string) => { notices.push(msg); },
          t: (key: string, vars?: Record<string, unknown>) => (vars?.reason ? `${key}:${vars.reason}` : key),
          findShape: (id: string) => shapesRef.current.find((s) => s.id === id) ?? null,
          mcpCheckFiniteNumbers: () => undefined,
          mcpReadSwitches,
          withMcpLimitNote,
          mcpHollowUsed: () => ({}),
          mcpCheckPositiveNumbers: () => undefined,
          mcpCheckEnum: () => undefined,
          mcpNumber: (_v: unknown, fallback: number) => fallback,
          MAX_SHELL_OUTWARD_WALL: 20,
          SHELL_SIDES: ["top", "bottom", "front", "back", "left", "right"],
          SHELL_INSERT_KNOB_KINDS: [],
          SHELL_RAIL_KINDS: [],
          SHELL_INSERT_FRONT_KINDS: [],
          shellOpeningsFor: () => "top",
          clampShellStackHeight: () => 0,
          normalizeShellGrid: () => null,
          normalizeShellDividers: () => null,
          normalizeShellStackFoot: () => null,
          normalizeShellOpenWall: () => null,
          DEFAULT_SHELL_OPEN_WALL: { cell: 10, web: 2, seed: 1, supportFree: false },
          DIVIDERS_WITH_GRID_MESSAGE: "",
          RAILS_NEED_SIDE_MESSAGE: "",
          shellDividerCount: () => 0,
          shellDrawerOffered: () => false,
          shellFloorApplies: () => true,
          normalizeShellFloor: () => null,
          lidsAllOnTop: () => true,
          lidGroupBody,
          lidGroupForHollow,
          shellRebuildEntry: () => null,
          shellShape: async () => hollowedBare,
          withOpenWall: async (_o: unknown, s: WorkplaneShape) => s,
          committedSummary: (s: WorkplaneShape) => ({ id: s.id }),
          clampShellRailSize: () => 0,
        }),
        "{ applyShellTool, keepHollowing, runHollowMcp }",
      );

      return { api: render(), shapesRef, committed, notices, shellToolState: () => shellToolState };
    };

    // 1. applyShellTool
    const r1 = makeRunner();
    r1.api.applyShellTool();
    for (let i = 0; i < 8; i += 1) await Promise.resolve();
    expect(r1.committed).toHaveLength(0);
    expect(r1.shapesRef.current[0].groupedShapes).toHaveLength(2);
    expect(r1.shellToolState()?.busy).toBe(false);
    expect(r1.shellToolState()?.error).toContain("lid.error.hingeKernel");

    // 2. keepHollowing
    const r2 = makeRunner();
    const kept = await r2.api.keepHollowing(bare, { thickness: 2, openings: "top", edges: "round", busy: false, error: null });
    expect(kept).toBe(false);
    expect(r2.committed).toHaveLength(0);
    expect(r2.shapesRef.current[0].groupedShapes).toHaveLength(2);

    // 3. hollow_object (MCP)
    const r3 = makeRunner();
    await expect(r3.api.runHollowMcp({ id: "box", thickness: 2 })).rejects.toThrow("lid.error.hingeKernel");
    expect(r3.committed).toHaveLength(0);
    expect(r3.shapesRef.current[0].groupedShapes).toHaveLength(2);
  });
});
