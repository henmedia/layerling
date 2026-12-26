import { projectShapesFingerprint } from "@/lib/editorHistory";
import type { WorkplaneShape } from "@/types/layerling";
import { editorPiece } from "./editorPiece";

const box = (id: string, x: number) => ({ id, name: id, kind: "box", color: "#888888", x, z: 0, elevation: 0, rotation: 0, width: 20, depth: 20, height: 10, size: 20 }) as unknown as WorkplaneShape;
const tapped = { ...box("tap", 0), kind: "thread", width: 6, depth: 6, size: 6, threadDiameter: 6, threadPitch: 1, threadRole: "bore", hole: true } as WorkplaneShape;

/** A plate with a tapped hole as one group, built 20 mm wide and now `width` wide. */
export function platedGroup(width: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { ...box("group", 0), width, groupOperation: "group", groupedShapes: [box("plate", 0), tapped], groupedBaseWidth: 20, groupedBaseDepth: 20, groupedBaseHeight: 10, ...extra } as WorkplaneShape;
}

/**
 * The design, its history and a drag, as far as the editor's effects for a resized group read them. `step` is a finished
 * change, `move` one of a drag, `letGo` its end (its step is written a moment later, as in the editor). A cut takes `cutMs`.
 */
export function resizeStage(source: string, extra: Record<string, unknown>, first: WorkplaneShape) {
  const s = {
    shapes: [first, box("other", 60)] as WorkplaneShape[],
    history: [] as WorkplaneShape[][],
    index: 0,
    dragging: false,
    builds: 0,
    running: 0,
    mostAtOnce: 0,
    amended: [] as number[],
    cutMs: 30,
  };
  s.history = [s.shapes];
  const shapesRef = { current: s.shapes };
  const historyRef = { current: s.history };
  const historyIndexRef = { current: 0 };
  const dragRef = { current: false };
  const interactionHistoryTimerRef = { current: null as number | null };
  const show = (next: WorkplaneShape[]) => { s.shapes = next; shapesRef.current = next; };
  const write = (next: WorkplaneShape[], amend: boolean) => {
    historyRef.current = [...historyRef.current.slice(0, historyIndexRef.current + (amend ? 0 : 1)), next];
    historyIndexRef.current = historyRef.current.length - 1;
  };
  const commitShapes = (next: WorkplaneShape[], _selection: unknown, _message: unknown, _key: unknown, amend = false) => {
    show(next);
    write(next, amend);
    if (amend) s.amended.push(historyIndexRef.current);
    render();
  };
  const cut = async (group: WorkplaneShape) => {
    s.builds += 1;
    s.running += 1;
    s.mostAtOnce = Math.max(s.mostAtOnce, s.running);
    const from = { width: group.width, depth: group.depth, height: group.height };
    await new Promise((resolve) => { setTimeout(resolve, s.cutMs); });
    s.running -= 1;
    return { ...group, groupedBaseWidth: from.width, groupedBaseDepth: from.depth, groupedBaseHeight: from.height } as WorkplaneShape;
  };
  const scope = () => ({
    historyViewState: null, shapes: s.shapes, projectInteractionActive: s.dragging, projectInteractionActiveRef: dragRef,
    interactionHistoryTimerRef,
    projectInfoRef: { current: { projectId: "p" } }, projectShapesFingerprint, shapesRef, historyRef, historyIndexRef,
    historyViewStateRef: { current: null }, historyJumpRef: { current: 0 }, editorClosedRef: { current: false }, workspaceSettingsRef: { current: { booleanTriangleLimit: 1 } }, geometryAbortRef: { current: null },
    waitForInteractionEnd: async () => undefined, flushPendingInteractionHistory: () => undefined,
    selectedIdsRef: { current: [] }, commitShapes, setNotice: () => undefined, t: (key: string) => key, displayShapeName: (shape: WorkplaneShape) => shape.name,
    window: globalThis, ...extra, ...names,
  });
  const names: Record<string, unknown> = {};
  const render = editorPiece(source, scope);
  render();
  const group = () => s.shapes.find((shape) => shape.id === "group")!;
  const edit = (id: string, patch: Partial<WorkplaneShape>) => s.shapes.map((shape) => (shape.id === id ? { ...shape, ...patch } as WorkplaneShape : shape));
  return {
    s, names, cut, group, historyRef, historyIndexRef,
    step: (id: string, patch: Partial<WorkplaneShape>) => commitShapes(edit(id, patch), null, null, null),
    move: (id: string, patch: Partial<WorkplaneShape>) => { s.dragging = true; dragRef.current = true; render(); show(edit(id, patch)); render(); },
    letGo: (commit = true) => {
      dragRef.current = false;
      s.dragging = false;
      interactionHistoryTimerRef.current = 1;
      setTimeout(() => {
        interactionHistoryTimerRef.current = null;
        if (commit) write(s.shapes, false);
      }, 0);
      render();
    },
    goTo: (index: number) => { historyIndexRef.current = index; show(historyRef.current[index]); render(); },
    /** The width the group's body was built at. */
    builtAt: () => group().groupedBaseWidth,
  };
}
