import { afterEach, describe, expect, it, vi } from "vitest";
import { projectShapesFingerprint } from "@/lib/editorHistory";
import { normalizeSketchRevolveSettings } from "@/lib/sketchRevolve";
import { overWaiting, withAskedFields } from "@/lib/waitingSettings";
import type { SketchRevolveSettings, WorkplaneShape } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

const schedulePiece = editorSource("const scheduleRevolveShapeUpdate = useCallback(", "const updateShape = useCallback(");
const updatePiece = editorSource("const updateShape = useCallback(", "const applyPatch = (current: WorkplaneShape[]) => {");

const piece = `const waitingRevolveRef = useRef(new Map());
const waitingFillRef = useRef(new Map());
const sketchRevolveUpdateTimerRef = useRef(new Map());
const sketchRevolveUpdateRequestRef = useRef(new Map());
${schedulePiece}
${updatePiece}
  }, [scheduleRevolveShapeUpdate]);`;

function createStage(initialRevolve: SketchRevolveSettings) {
  const shape = {
    id: "rev",
    name: "Helix",
    kind: "imported",
    sketchOperation: "revolve",
    sketchProfile: { points: [{ x: 10, z: 0 }, { x: 15, z: 0 }, { x: 15, z: 5 }] },
    sketchRevolve: initialRevolve,
  } as unknown as WorkplaneShape;

  const shapesRef = { current: [shape] };
  const builtSettings: SketchRevolveSettings[] = [];
  const render = editorPiece<(id: string, patch: { sketchRevolve?: SketchRevolveSettings }) => void>(
    piece,
    () => ({
      window: globalThis,
      shapesRef,
      selectedIdsRef: { current: ["rev"] },
      notesRef: { current: [] },
      projectInfoRef: { current: { projectId: "p1" } },
      historyJumpRef: { current: 0 },
      projectShapesFingerprint,
      sketchActiveRef: { current: false },
      sketchOnScreenRef: { current: false },
      historyViewStateRef: { current: null },
      editorClosedRef: { current: false },
      settleVases: () => undefined,
      LOCKED_SHAPE_PATCH_KEYS: new Set<string>(),
      holdsShapeLock: () => false,
      patchFitsShapeLock: () => true,
      bodyLockRefusalMessage: () => "",
      cleanShapePatch: <T,>(p: T) => p,
      normalizeSketchRevolveSettings,
      overWaiting,
      rebuiltBodyMayLand: () => true,
      revolvedShapeWithSettings: async (_id: string, settings: SketchRevolveSettings) => {
        builtSettings.push(settings);
        return { ...shape, sketchRevolve: settings };
      },
      sketchRebuildDropsTreatments: () => false,
      notesOnRebuiltBody: (n: unknown) => n,
      commitShapes: (next: WorkplaneShape[]) => { shapesRef.current = next; },
      scheduleSketchFillUpdate: () => undefined,
      setNotice: () => undefined,
      t: (k: string) => k,
      localizedError: (m: string) => m,
    }),
    "updateShape",
  );
  return { updateShape: render(), builtSettings, shapesRef };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("audit gp35-49: sliding helical revolve pitch to 0 and back keeps turns (gp35-27 follow-up 3)", () => {
  it("preserves 2 turns (720 deg) when pitch slides to 0 and back to 5 within 120 ms", async () => {
    vi.useFakeTimers();
    const committed = normalizeSketchRevolveSettings({ startAngle: 0, sweepAngle: 720, pitch: 5, sides: 64, quality: 6 });
    expect(committed.sweepAngle).toBe(720);
    expect(committed.pitch).toBe(5);
    const { updateShape, builtSettings } = createStage(committed);

    const sendInspectorPatch = (patch: Partial<SketchRevolveSettings>) => {
      updateShape("rev", {
        sketchRevolve: withAskedFields(normalizeSketchRevolveSettings({ ...committed, ...patch }), patch),
      });
    };

    // Drag pitch down to 0, then right back to 5 before the 120 ms debounce fires
    sendInspectorPatch({ pitch: 0 });
    await vi.advanceTimersByTimeAsync(50);
    sendInspectorPatch({ pitch: 5 });
    await vi.advanceTimersByTimeAsync(200);

    expect(builtSettings).toHaveLength(1);
    expect(builtSettings[0].pitch).toBe(5);
    expect(builtSettings[0].sweepAngle).toBe(720);
  });

  it("preserves both a sibling field change and original turns when pitch slides through 0", async () => {
    vi.useFakeTimers();
    const committed = normalizeSketchRevolveSettings({ startAngle: 0, sweepAngle: 720, pitch: 5, sides: 64, quality: 6 });
    const { updateShape, builtSettings } = createStage(committed);
    const send = (patch: Partial<SketchRevolveSettings>) =>
      updateShape("rev", { sketchRevolve: withAskedFields(normalizeSketchRevolveSettings({ ...committed, ...patch }), patch) });

    send({ pitch: 0 });
    await vi.advanceTimersByTimeAsync(30);
    send({ sides: 32 });
    await vi.advanceTimersByTimeAsync(30);
    send({ pitch: 5 });
    await vi.advanceTimersByTimeAsync(200);

    expect(builtSettings).toHaveLength(1);
    expect(builtSettings[0]).toMatchObject({ pitch: 5, sides: 32, sweepAngle: 720 });
  });

  it("still respects an explicit sweepAngle change made while pitch was 0", async () => {
    vi.useFakeTimers();
    const committed = normalizeSketchRevolveSettings({ startAngle: 0, sweepAngle: 720, pitch: 5, sides: 64, quality: 6 });
    const { updateShape, builtSettings } = createStage(committed);
    const send = (patch: Partial<SketchRevolveSettings>) =>
      updateShape("rev", { sketchRevolve: withAskedFields(normalizeSketchRevolveSettings({ ...committed, ...patch }), patch) });

    send({ pitch: 0 });
    send({ sweepAngle: 180 });
    send({ pitch: 5 });
    await vi.advanceTimersByTimeAsync(200);

    expect(builtSettings).toHaveLength(1);
    expect(builtSettings[0]).toMatchObject({ pitch: 5, sweepAngle: 180 });
  });
});
