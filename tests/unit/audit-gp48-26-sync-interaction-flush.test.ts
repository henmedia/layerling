import { describe, expect, it } from "vitest";
import { sceneShape } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

const box = (id: string, width = 20): WorkplaneShape =>
  sceneShape({ id, name: id, kind: "box", color: "#5f6b76", x: 0, z: 0, elevation: 0, width, depth: 20, height: 10 });

const updatePiece = editorSource("const updateShape = useCallback(", "const updatePins = useCallback(");
const labelPiece = editorSource("const retextGridfinityLabel = useCallback(", "const splitBoltForPrint = useCallback(");

function makeUpdateHarness(initial: WorkplaneShape[]) {
  const shapesRef = { current: initial };
  const selectedIdsRef = { current: initial.map((s) => s.id) };
  const projectInteractionActiveRef = { current: true };
  const interactionHistoryChangedRef = { current: false };
  const interactionStartShapesRef = { current: initial };
  const waitingRevolveRef = { current: new Map() };
  const waitingFillRef = { current: new Map() };
  const queuedUpdaters: Array<unknown> = [];
  // Mimic React 18/19 deferred setState: functional updaters do NOT run synchronously during event handlers.
  const setShapes = (next: unknown) => {
    queuedUpdaters.push(next);
  };

  const api = editorPiece<{
    updateShape: (id: string, patch: Partial<WorkplaneShape>) => void;
    updateShapeBatch: (changes: readonly { id: string; patch: Partial<WorkplaneShape> }[]) => void;
    updateShapesTogether: (changes: readonly { id: string; patch: Partial<WorkplaneShape> }[]) => void;
  }>(
    updatePiece,
    () => ({
      shapesRef,
      selectedIdsRef,
      projectInteractionActiveRef,
      interactionHistoryChangedRef,
      interactionStartShapesRef,
      waitingRevolveRef,
      waitingFillRef,
      writeOwnPivotRef: { current: () => undefined },
      setShapes,
      setNotice: () => undefined,
      dismissNotice: () => undefined,
      settleVases: () => undefined,
      commitShapes: () => true,
      scheduleRevolveShapeUpdate: () => undefined,
      scheduleSketchFillUpdate: () => undefined,
      t: (k: string) => k,
      LOCKED_SHAPE_PATCH_KEYS: new Set(["locked", "hidden", "name"]),
      holdsShapeLock: () => false,
      patchFitsShapeLock: () => true,
      bodyLockRefusalMessage: () => "",
      cleanShapePatch: (p: Partial<WorkplaneShape>) => p,
      shapeWithInspectorPatch: (s: WorkplaneShape, p: Partial<WorkplaneShape>) => ({ ...s, ...p }),
      workplaneShapesEqual: (a: WorkplaneShape, b: WorkplaneShape) => JSON.stringify(a) === JSON.stringify(b),
      withPartsFollowingOne: (_prev: WorkplaneShape[], next: WorkplaneShape[]) => next,
      shapesWithPatchesInTurn: (
        current: WorkplaneShape[],
        patchesById: Map<string, Array<{ patch: Partial<WorkplaneShape> }>>,
        apply: (s: WorkplaneShape, item: { patch: Partial<WorkplaneShape> }) => WorkplaneShape,
        eq: (a: WorkplaneShape, b: WorkplaneShape) => boolean,
      ) => {
        let changed = false;
        const next = current.map((s) => {
          const list = patchesById.get(s.id);
          if (!list) return s;
          let out = s;
          for (const item of list) out = apply(out, item);
          if (!eq(s, out)) changed = true;
          return out;
        });
        return { changed, next };
      },
      textsOnOneBaseline: () => ({ moved: false, nextShapes: shapesRef.current }),
      baselineAlignMessage: () => "",
    }),
    "{ updateShape, updateShapeBatch, updateShapesTogether }",
  );

  return { ...api(), shapesRef, interactionHistoryChangedRef, queuedUpdaters };
}

describe("Audit gp48-26: active interaction updates shapesRef synchronously before pagehide/undo flush", () => {
  it("updates shapesRef and interactionHistoryChangedRef synchronously in updateShape, updateShapeBatch, and updateShapesTogether", () => {
    // 1. updateShape (e.g. RangeProperty commitDraftValue called from FLUSH_INPUT_DRAFTS_EVENT on pagehide)
    const single = makeUpdateHarness([box("b1", 20)]);
    single.updateShape("b1", { width: 55 });
    expect(single.shapesRef.current[0].width).toBe(55);
    expect(single.interactionHistoryChangedRef.current).toBe(true);

    // 2. updateShapeBatch (e.g. viewport drag / multi-shape edit during active interaction)
    const batch = makeUpdateHarness([box("b1", 20), box("b2", 30)]);
    batch.updateShapeBatch([{ id: "b1", patch: { width: 40 } }, { id: "b2", patch: { width: 60 } }]);
    expect(batch.shapesRef.current.map((s) => s.width)).toEqual([40, 60]);
    expect(batch.interactionHistoryChangedRef.current).toBe(true);

    // 3. updateShapesTogether (e.g. multi-select inspector slider / typed value)
    const together = makeUpdateHarness([box("b1", 20), box("b2", 30)]);
    together.updateShapesTogether([{ id: "b1", patch: { width: 45 } }, { id: "b2", patch: { width: 65 } }]);
    expect(together.shapesRef.current.map((s) => s.width)).toEqual([45, 65]);
    expect(together.interactionHistoryChangedRef.current).toBe(true);
  });

  it("updates shapesRef and interactionHistoryChangedRef synchronously in retextGridfinityLabel while typing", () => {
    const bin = sceneShape({ id: "bin-1", name: "Bin", kind: "gridfinity", color: "#4f8ef7", x: 0, z: 0, elevation: 0, width: 42, depth: 42, height: 21 });
    const label = { ...box("lbl-1", 20), gridfinityLabelOf: "bin-1" };
    const shapesRef = { current: [bin, label] };
    const interactionHistoryChangedRef = { current: false };
    const queued: unknown[] = [];

    const api = editorPiece<{ retextGridfinityLabel: (id: string, text: string, plates: WorkplaneShape[]) => WorkplaneShape | null }>(
      labelPiece,
      () => ({
        shapesRef,
        projectInteractionActiveRef: { current: true },
        interactionStartShapesRef: { current: [bin, label] },
        interactionHistoryChangedRef,
        historyViewStateRef: { current: null },
        bodyLocked: () => false,
        gridfinityLabelWithText: (lbl: WorkplaneShape, _b: WorkplaneShape, _p: WorkplaneShape[], text: string) => ({ ...lbl, name: text }),
        createLocalId: () => "swap-1",
        setShapes: (next: unknown) => { queued.push(next); },
        commitShapes: () => true,
      }),
      "{ retextGridfinityLabel }",
    );

    const updated = api().retextGridfinityLabel("lbl-1", "Bolts", []);
    expect(updated?.name).toBe("Bolts");
    expect(shapesRef.current.find((s) => s.id === "lbl-1")?.name).toBe("Bolts");
    expect(interactionHistoryChangedRef.current).toBe(true);
    expect(queued).toHaveLength(1);
  });
});
