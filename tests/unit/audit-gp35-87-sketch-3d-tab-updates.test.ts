import { afterEach, describe, expect, it, vi } from "vitest";
import type { SketchProfile, SketchRevolveSettings, WorkplaneShape } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

const fillAndRevolvePiece = () => `
const waitingFillRef = useRef(new Map());
const waitingRevolveRef = useRef(new Map());
const sketchFillUpdateTimerRef = useRef(new Map());
const sketchFillUpdateRequestRef = useRef(new Map());
const sketchRevolveUpdateTimerRef = useRef(new Map());
const sketchRevolveUpdateRequestRef = useRef(new Map());
${editorSource("const rebuiltBodyMayLand = useCallback(", "const revolvedShapeWithSettings = useCallback(")}
${editorSource("const scheduleRevolveShapeUpdate = useCallback(", "const updateShape = useCallback(")}
`;

afterEach(() => {
  vi.useRealTimers();
});

describe("Audit gp35-87: 3D sketch fill, revolve settings, and stretch rebuild run while a sketch stays open under the 3D tab", () => {
  it("applies fill/stroke updates in the 3D tab when a sketch is open in the background, while still deferring on the Sketch tab", async () => {
    vi.useFakeTimers();
    const initialProfile = { points: [{ id: "p1", x: 0, z: 0 }], segments: [] } as unknown as SketchProfile;
    const nextProfile = { ...initialProfile, stroke: { width: 2, align: "center", join: "miter" } } as unknown as SketchProfile;
    const shape = {
      id: "ext-1",
      kind: "box",
      name: "Sketch 1",
      sketchProfile: initialProfile,
    } as unknown as WorkplaneShape;

    const shapesRef = { current: [shape] };
    const sketchActiveRef = { current: true };
    const sketchOnScreenRef = { current: false };
    const committed: WorkplaneShape[][] = [];
    const rebuiltCalls = vi.fn(async (_id: string, profile: SketchProfile) => ({ ...shape, sketchProfile: profile }));

    const render = editorPiece<{ scheduleSketchFillUpdate: (id: string, profile: SketchProfile) => void }>(
      fillAndRevolvePiece(),
      () => ({
        window: globalThis,
        shapesRef,
        selectedIdsRef: { current: ["ext-1"] },
        notesRef: { current: [] },
        projectInfoRef: { current: { projectId: "p1" } },
        sketchActiveRef,
        sketchOnScreenRef,
        historyViewStateRef: { current: null },
        editorClosedRef: { current: false },
        bodyLocked: () => false,
        bodyLockRefusalMessage: () => "",
        projectShapesFingerprint: (list: WorkplaneShape[]) => JSON.stringify(list),
        rebuildSketchBodyFill: rebuiltCalls,
        sketchRebuildDropsTreatments: () => false,
        notesOnRebuiltBody: (n: unknown) => n,
        commitShapes: (next: WorkplaneShape[]) => { shapesRef.current = next; committed.push(next); },
        revolvedShapeWithSettings: async () => null,
        setNotice: () => undefined,
        t: (k: string) => k,
        localizedError: (m: string) => m,
      }),
      "{ scheduleSketchFillUpdate }",
    );

    const { scheduleSketchFillUpdate } = render();
    scheduleSketchFillUpdate("ext-1", nextProfile);
    await vi.advanceTimersByTimeAsync(350);

    expect(rebuiltCalls).toHaveBeenCalledTimes(1);
    expect(committed).toHaveLength(1);
    expect(shapesRef.current[0].sketchProfile).toEqual(nextProfile);

    // While the Sketch tab itself is on screen, a fill update still waits until the user returns to 3D.
    sketchOnScreenRef.current = true;
    const thirdProfile = { ...initialProfile, silhouette: true } as unknown as SketchProfile;
    scheduleSketchFillUpdate("ext-1", thirdProfile);
    await vi.advanceTimersByTimeAsync(350);
    expect(rebuiltCalls).toHaveBeenCalledTimes(1);

    sketchOnScreenRef.current = false;
    await vi.advanceTimersByTimeAsync(300);
    expect(rebuiltCalls).toHaveBeenCalledTimes(2);
    expect(shapesRef.current[0].sketchProfile).toEqual(thirdProfile);
  });

  it("applies revolve setting updates in the 3D tab when a sketch is open in the background, while still deferring on the Sketch tab", async () => {
    vi.useFakeTimers();
    const initialRevolve: SketchRevolveSettings = { startAngle: 0, sweepAngle: 360, sides: 64 };
    const nextRevolve: SketchRevolveSettings = { startAngle: 0, sweepAngle: 180, sides: 64 };
    const shape = {
      id: "rev-1",
      kind: "imported",
      name: "Revolve 1",
      sketchOperation: "revolve",
      sketchProfile: { points: [{ id: "p1", x: 10, z: 0 }], segments: [] },
      sketchRevolve: initialRevolve,
    } as unknown as WorkplaneShape;

    const shapesRef = { current: [shape] };
    const sketchActiveRef = { current: true };
    const sketchOnScreenRef = { current: false };
    const revolveCalls = vi.fn(async (_id: string, settings: SketchRevolveSettings) => ({ ...shape, sketchRevolve: settings }));

    const render = editorPiece<{ scheduleRevolveShapeUpdate: (id: string, settings: SketchRevolveSettings) => void }>(
      fillAndRevolvePiece(),
      () => ({
        window: globalThis,
        shapesRef,
        selectedIdsRef: { current: ["rev-1"] },
        notesRef: { current: [] },
        projectInfoRef: { current: { projectId: "p1" } },
        sketchActiveRef,
        sketchOnScreenRef,
        historyViewStateRef: { current: null },
        editorClosedRef: { current: false },
        bodyLocked: () => false,
        bodyLockRefusalMessage: () => "",
        projectShapesFingerprint: (list: WorkplaneShape[]) => JSON.stringify(list),
        rebuildSketchBodyFill: async () => null,
        sketchRebuildDropsTreatments: () => false,
        notesOnRebuiltBody: (n: unknown) => n,
        commitShapes: (next: WorkplaneShape[]) => { shapesRef.current = next; },
        revolvedShapeWithSettings: revolveCalls,
        setNotice: () => undefined,
        t: (k: string) => k,
        localizedError: (m: string) => m,
      }),
      "{ scheduleRevolveShapeUpdate }",
    );

    const { scheduleRevolveShapeUpdate } = render();
    scheduleRevolveShapeUpdate("rev-1", nextRevolve);
    await vi.advanceTimersByTimeAsync(200);

    expect(revolveCalls).toHaveBeenCalledTimes(1);
    expect(shapesRef.current[0].sketchRevolve).toEqual(nextRevolve);

    // On the Sketch tab itself, the update still defers until switching back to the 3D tab.
    sketchOnScreenRef.current = true;
    const thirdRevolve: SketchRevolveSettings = { startAngle: 45, sweepAngle: 180, sides: 64 };
    scheduleRevolveShapeUpdate("rev-1", thirdRevolve);
    await vi.advanceTimersByTimeAsync(350);
    expect(revolveCalls).toHaveBeenCalledTimes(1);

    sketchOnScreenRef.current = false;
    await vi.advanceTimersByTimeAsync(300);
    expect(revolveCalls).toHaveBeenCalledTimes(2);
    expect(shapesRef.current[0].sketchRevolve).toEqual(thirdRevolve);
  });

  it("rebuilds a stretched sketch body in the 3D tab while a sketch stays open in the background", async () => {
    vi.useFakeTimers();
    const stale = {
      id: "ext-2",
      kind: "box",
      name: "Stretched",
      sketchProfile: { points: [{ id: "p1", x: 0, z: 0 }], segments: [] },
    } as unknown as WorkplaneShape;
    let currentShapes: WorkplaneShape[] = [stale];
    const replaced = vi.fn((_id: string, _fp: string, next: WorkplaneShape) => {
      currentShapes = [next];
    });
    let toolbarMode: "geometry" | "sketch" = "geometry";
    const render = editorPiece<{ held: { current: boolean } }>(
      editorSource("const sketchRebuildBusyRef = useRef(false);", "  useEffect(() => {\n    const base = cadModifierBaseShapeRef.current;"),
      () => ({
        window: globalThis,
        waitWhile: async () => undefined,
        SKETCH_REBUILD_WAIT_MS: 1000,
        shapesRef: { current: currentShapes },
        historyViewState: null,
        projectInteractionActive: false,
        edgeModifier: null,
        shellTool: null,
        deleteFaceTool: null,
        sketchActive: true,
        toolbarMode,
        shapes: currentShapes,
        bodyLocked: () => false,
        sketchBodyStretch: (s: WorkplaneShape) => (s === stale ? { x: 2, z: 1, height: 10 } : null),
        revolveBodyStretch: () => null,
        projectShapesFingerprint: (list: WorkplaneShape[]) => JSON.stringify(list),
        stretchedSketchProfile: (p: SketchProfile) => p,
        assertSketchReadAsBuilt: async () => undefined,
        cadShapeFromSketchProfile: async () => ({ ...stale, width: 40 }),
        geometryAbortRef: { current: null },
        editorClosedRef: { current: false },
        placeSketchShape: (s: WorkplaneShape) => s,
        placementWorkplaneRef: { current: null },
        replaceRebuiltShape: replaced,
        setNotice: () => undefined,
        t: (k: string) => k,
        getManifoldRuntime: async () => null,
        sketchOutlineBounds: () => null,
        revolveBuildProfile: (_r: unknown, p: SketchProfile) => p,
        scaledRevolveSketchProfile: (p: SketchProfile) => p,
        scaledRevolveSettings: (s: SketchRevolveSettings) => s,
        shapeFromRevolvedSketchProfile: async () => stale,
        canonicalizeShape: (s: WorkplaneShape) => s,
      }),
      "{ held: sketchRebuildHeldRef }",
    );

    const { held } = render();
    expect(held.current).toBe(false);
    await vi.advanceTimersByTimeAsync(1000);
    expect(replaced).toHaveBeenCalledTimes(1);

    // When the Sketch tab is on screen, sketch rebuild is held.
    toolbarMode = "sketch";
    const onSketch = render();
    expect(onSketch.held.current).toBe(true);
  });
});
