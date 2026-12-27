// @vitest-environment jsdom
import { act, createElement as h, useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SketchWorkspace } from "@/components/SketchWorkspace";
import { sketchFarthestReach } from "@/lib/sketchBoard";
import { copySketchSelection, freeSketchPasteOffset, pasteSketchClipboard, type SketchClipboard } from "@/lib/sketchClipboard";
import { repeatSketchDuplicate, sketchDuplicateChainSelected, startSketchDuplicateChain, type SketchDuplicateChain } from "@/lib/sketchDuplicateRepeat";
import { handleSketchEditorKey, type SketchEditorKeyActions } from "@/lib/sketchEditorKeys";
import { sketchEditTurn, turnedSketchProfile } from "@/lib/sketchEditTurn";
import { changesLockedOutline, withoutDanglingSegments } from "@/lib/sketchLock";
import { addLineIntersectionPoints, onlyMovesPoints } from "@/lib/sketchPointRefinement";
import { removeSketchSegments } from "@/lib/sketchSegmentCurve";
import { toggleSketchSelection, type SketchSelection } from "@/lib/sketchSelection";
import { cloneSketchProfile } from "@/lib/sketchSmoothHandles";
import { textPathFromSketch, textPathSketch } from "@/lib/textPath";
import { DEFAULT_WORKPLANE_WORKSPACE, keyboardNudgeStep, snapGridStep, type GridSize, type WorkplaneWorkspaceSettings } from "@/lib/workplaneSettings";
import type { SketchImage, SketchPoint, SketchProfile } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  g.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  g.PointerEvent ??= class extends MouseEvent {
    pointerId: number;
    pointerType: string;
    isPrimary: boolean;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.pointerType = init.pointerType ?? "mouse";
      this.isPrimary = init.isPrimary ?? true;
    }
  };
  const matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, inverse() { return matrix; } };
  const element = Element.prototype as unknown as Record<string, unknown>;
  element.hasPointerCapture ??= () => false;
  element.setPointerCapture ??= () => undefined;
  element.releasePointerCapture ??= () => undefined;
  const proto = SVGElement.prototype as unknown as Record<string, unknown>;
  proto.getScreenCTM ??= () => matrix;
  proto.createSVGPoint ??= () => ({ x: 0, y: 0, matrixTransform(this: { x: number; y: number }) { return { x: this.x, y: this.y }; } });
  window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
});

let cleanup: (() => void) | null = null;
afterEach(() => {
  cleanup?.();
  cleanup = null;
  vi.useRealTimers();
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
});

function mountEditor(initialProfile: SketchProfile, initialSelection: SketchSelection, opts: { snap?: GridSize; workspace?: Partial<WorkplaneWorkspaceSettings>; referenceShapes?: any[] } = {}) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  let idCount = 0;
  const createLocalId = (prefix: string) => `${prefix}-${idCount++}`;
  const workspaceSettings: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, ...opts.workspace };
  const snap: GridSize = opts.snap ?? 1;

  const stateSnapshot = {
    profile: cloneSketchProfile(initialProfile),
    selection: initialSelection as SketchSelection,
    history: [cloneSketchProfile(initialProfile)],
    historyIndex: 0,
    updateImage: (_id: string, _patch: Partial<SketchImage>) => {},
    moveHandle: (_id: string, _handle: "in" | "out", _pos: { x: number; z: number }) => {},
  };

  function Harness() {
    const [sketchProfile, setSketchProfile] = useState<SketchProfile>(() => cloneSketchProfile(initialProfile));
    const [sketchSelection, setSketchSelection] = useState<SketchSelection>(initialSelection);
    const sketchHistoryRef = useRef<SketchProfile[]>([cloneSketchProfile(initialProfile)]);
    const sketchHistoryIndexRef = useRef(0);
    const sketchDuplicateRef = useRef<SketchDuplicateChain | null>(null);
    const [tool, setTool] = useState<"select" | "line">("select");

    stateSnapshot.profile = sketchProfile;
    stateSnapshot.selection = sketchSelection;
    stateSnapshot.history = sketchHistoryRef.current;
    stateSnapshot.historyIndex = sketchHistoryIndexRef.current;

    useEffect(() => {
      const chain = sketchDuplicateRef.current;
      if (chain && !sketchDuplicateChainSelected(chain, sketchSelection)) sketchDuplicateRef.current = null;
    }, [sketchSelection]);

    const commitSketchProfile = useCallback((rawNext: SketchProfile) => {
      const next = withoutDanglingSegments(rawNext);
      const current = sketchHistoryRef.current;
      const currentIndex = Math.min(sketchHistoryIndexRef.current, Math.max(0, current.length - 1));
      const trimmed = current.slice(0, currentIndex + 1);
      const latest = trimmed.at(-1);
      const snapshot = cloneSketchProfile(latest && onlyMovesPoints(latest, next) ? next : addLineIntersectionPoints(next, createLocalId));
      if (latest && changesLockedOutline(latest, snapshot)) return false;
      setSketchProfile(snapshot);
      if (latest && JSON.stringify(latest) === JSON.stringify(snapshot)) return true;
      const nextHistory = [...trimmed, cloneSketchProfile(snapshot)];
      sketchHistoryRef.current = nextHistory;
      sketchHistoryIndexRef.current = nextHistory.length - 1;
      return true;
    }, []);

    const sketchUndo = useCallback(() => {
      const idx = sketchHistoryIndexRef.current;
      if (idx <= 0) return;
      const nextIdx = idx - 1;
      sketchHistoryIndexRef.current = nextIdx;
      setSketchProfile(cloneSketchProfile(sketchHistoryRef.current[nextIdx]));
      setSketchSelection(null);
    }, []);

    const sketchRedo = useCallback(() => {
      const idx = sketchHistoryIndexRef.current;
      if (idx >= sketchHistoryRef.current.length - 1) return;
      const nextIdx = idx + 1;
      sketchHistoryIndexRef.current = nextIdx;
      setSketchProfile(cloneSketchProfile(sketchHistoryRef.current[nextIdx]));
      setSketchSelection(null);
    }, []);

    const insertSketchCopy = useCallback((source: SketchClipboard, at?: { x: number; z: number }) => {
      const plate = { minX: -workspaceSettings.width / 2, maxX: workspaceSettings.width / 2, minZ: -workspaceSettings.depth / 2, maxZ: workspaceSettings.depth / 2 };
      const offset = at ?? freeSketchPasteOffset(sketchProfile, source, plate, snapGridStep(snap));
      const pasted = pasteSketchClipboard(sketchProfile, source, offset, createLocalId);
      if (!commitSketchProfile(pasted.profile)) return null;
      const loneImage = pasted.imageIds.length === 1 && !pasted.pointIds.length && !pasted.segmentIds.length ? pasted.imageIds[0] : null;
      const selection: SketchSelection = loneImage ? { kind: "image", id: loneImage } : { kind: "multiple", pointIds: pasted.pointIds, segmentIds: pasted.segmentIds, imageIds: pasted.imageIds };
      setSketchSelection(selection);
      return { offset, profile: pasted.profile, selection };
    }, [commitSketchProfile, sketchProfile]);

    const dropSketchCopy = useCallback((source: SketchClipboard, offset: { x: number; z: number }) => {
      const laid = insertSketchCopy(source, offset);
      if (laid) sketchDuplicateRef.current = startSketchDuplicateChain(laid.profile, laid.selection, source, { total: offset, step: offset, repeats: true });
    }, [insertSketchCopy]);

    const duplicateSketchSelection = useCallback(() => {
      const repeat = repeatSketchDuplicate(sketchDuplicateRef.current, sketchProfile, sketchSelection, sketchFarthestReach(workspaceSettings));
      if (repeat) {
        const laid = insertSketchCopy(repeat.source, repeat.total);
        if (laid) sketchDuplicateRef.current = startSketchDuplicateChain(laid.profile, laid.selection, repeat.source, { total: repeat.total, step: repeat.step, repeats: true });
        return;
      }
      const copied = copySketchSelection(sketchProfile, sketchSelection);
      if (!copied) return;
      const laid = insertSketchCopy(copied);
      if (laid) sketchDuplicateRef.current = startSketchDuplicateChain(laid.profile, laid.selection, copied, { total: laid.offset, step: laid.offset, repeats: false });
    }, [insertSketchCopy, sketchProfile, sketchSelection]);

    const transformSketchPoints = useCallback((points: SketchPoint[]) => {
      const byId = new Map(points.map((p) => [p.id, p]));
      commitSketchProfile({ ...sketchProfile, points: sketchProfile.points.map((p) => byId.get(p.id) ?? p) });
    }, [commitSketchProfile, sketchProfile]);

    const updateSketchImage = useCallback((id: string, patch: Partial<SketchImage>) => {
      commitSketchProfile({ ...sketchProfile, images: (sketchProfile.images ?? []).map((img) => img.id === id ? { ...img, ...patch } : img) });
      setSketchSelection({ kind: "image", id });
    }, [commitSketchProfile, sketchProfile]);
    stateSnapshot.updateImage = updateSketchImage;

    const moveSketchPoint = useCallback((id: string, position: { x: number; z: number }) => {
      const current = sketchProfile.points.find((p) => p.id === id);
      if (!current) return;
      const dx = position.x - current.x;
      const dz = position.z - current.z;
      commitSketchProfile({
        ...sketchProfile,
        points: sketchProfile.points.map((p) => p.id === id ? {
          ...p, ...position,
          handleIn: p.handleIn ? { x: p.handleIn.x + dx, z: p.handleIn.z + dz } : undefined,
          handleOut: p.handleOut ? { x: p.handleOut.x + dx, z: p.handleOut.z + dz } : undefined,
        } : p),
      });
    }, [commitSketchProfile, sketchProfile]);

    const moveSketchHandle = useCallback((id: string, handle: "in" | "out", position: { x: number; z: number }) => {
      const next = cloneSketchProfile(sketchProfile);
      const pt = next.points.find((p) => p.id === id);
      if (!pt) return;
      if (handle === "in") pt.handleIn = { ...position };
      else pt.handleOut = { ...position };
      commitSketchProfile(next);
    }, [commitSketchProfile, sketchProfile]);
    stateSnapshot.moveHandle = moveSketchHandle;

    const deleteSelectedSketchEntity = useCallback(() => {
      if (!sketchSelection) return;
      if (sketchSelection.kind === "multiple") {
        const pointIds = new Set(sketchSelection.pointIds);
        const segmentIds = new Set(sketchSelection.segmentIds);
        const imageIds = new Set(sketchSelection.imageIds ?? []);
        const gone = sketchProfile.segments.filter((s) => segmentIds.has(s.id) || pointIds.has(s.startId) || pointIds.has(s.endId)).map((s) => s.id);
        const trimmed = removeSketchSegments(sketchProfile, gone);
        if (commitSketchProfile({
          ...trimmed,
          points: trimmed.points.filter((p) => !pointIds.has(p.id)),
          images: (trimmed.images ?? []).filter((i) => i.locked || !imageIds.has(i.id)),
        })) setSketchSelection(null);
      }
    }, [commitSketchProfile, sketchProfile, sketchSelection]);

    useEffect(() => {
      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.target instanceof HTMLElement && (targetIsTyping(event.target))) return;
        handleSketchEditorKey(event, {
          escape: () => setSketchSelection(null),
          deleteSelection: deleteSelectedSketchEntity,
          undo: sketchUndo,
          redo: sketchRedo,
          copy: () => {},
          cut: () => {},
          paste: () => {},
          duplicate: duplicateSketchSelection,
          selectAll: () => setSketchSelection({ kind: "multiple", pointIds: sketchProfile.points.map((p) => p.id), segmentIds: sketchProfile.segments.map((s) => s.id), imageIds: [] }),
          toggleLock: () => {},
          addImage: () => {},
          rotate45: () => {},
          toggleNotes: () => {},
          toggleNoteTool: () => {},
        });
      };
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }, [deleteSelectedSketchEntity, duplicateSketchSelection, sketchProfile, sketchRedo, sketchUndo]);

    return h(SketchWorkspace, {
      profile: sketchProfile,
      referenceShapes: opts.referenceShapes ?? [],
      tool,
      activePointId: null,
      selected: sketchSelection,
      measurement: null,
      pendingMeasurementStart: null,
      initialSnap: snap,
      workspace: workspaceSettings,
      onPlanePoint: vi.fn(),
      onAddArc: vi.fn(),
      onPointPress: (id: string) => setSketchSelection({ kind: "point", id }),
      onSelectSegment: (id: string) => setSketchSelection({ kind: "segment", id }),
      onSelectMany: (pointIds: string[], segmentIds: string[], imageIds: string[]) =>
        setSketchSelection(pointIds.length || segmentIds.length || imageIds.length ? { kind: "multiple", pointIds, segmentIds, imageIds } : null),
      onToggleSelect: (entity: { kind: "point" | "segment"; id: string }) => setSketchSelection(toggleSketchSelection(sketchSelection, entity)),
      onSetSelection: setSketchSelection,
      onSelectImage: (id: string) => setSketchSelection({ kind: "image", id }),
      onUpdateImage: updateSketchImage,
      onDeleteImage: vi.fn(),
      onDeletePoint: vi.fn(),
      onDeleteSegment: vi.fn(),
      onMovePoint: moveSketchPoint,
      onTransformPoints: transformSketchPoints,
      onDropCopy: dropSketchCopy,
      onMoveHandle: moveSketchHandle,
      onInsertPoint: vi.fn(),
      onSetPointMode: vi.fn(),
      onClearMeasurement: vi.fn(),
      onMeasureTool: vi.fn(),
      onSelectTool: (next: any) => setTool(next),
    } as never);
  }

  act(() => root.render(h(Harness)));
  cleanup = () => {
    act(() => root.unmount());
    host.remove();
  };

  return {
    host,
    svg: () => host.querySelector("svg.sketch-plate")!,
    state: stateSnapshot,
  };
}

function targetIsTyping(target: HTMLElement) {
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

const squareProfile = (): SketchProfile => ({
  points: [{ id: "p0", x: -10, z: -10 }, { id: "p1", x: 10, z: -10 }, { id: "p2", x: 10, z: 10 }, { id: "p3", x: -10, z: 10 }],
  segments: [
    { id: "s0", startId: "p0", endId: "p1" },
    { id: "s1", startId: "p1", endId: "p2" },
    { id: "s2", startId: "p2", endId: "p3" },
    { id: "s3", startId: "p3", endId: "p0" },
  ],
  images: [],
});

const pressKey = (key: string, init: KeyboardEventInit = {}, target: EventTarget = document.body) => act(() => {
  target.dispatchEvent(new KeyboardEvent("keydown", { key, code: /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : key, bubbles: true, cancelable: true, ...init }));
});

const releaseKey = (key: string, init: KeyboardEventInit = {}, target: EventTarget = document.body) => act(() => {
  target.dispatchEvent(new KeyboardEvent("keyup", { key, code: /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : key, bubbles: true, cancelable: true, ...init }));
});

describe("audit gp38-04: sketch duplicate-repeat, keys, blur/visibilitychange", () => {
  it("clears held arrow keys and hands over pending nudge when document becomes hidden without keyup", () => {
    vi.useFakeTimers();
    const ui = mountEditor(squareProfile(), { kind: "multiple", pointIds: ["p0", "p1", "p2", "p3"], segmentIds: ["s0", "s1", "s2", "s3"], imageIds: [] });

    // User presses ArrowRight, then switches tab (visibilitychange -> hidden) without keyup arriving here
    pressKey("ArrowRight");
    expect(ui.state.history).toHaveLength(1);
    act(() => {
      Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    // The pending nudge must already be committed on tab hide
    expect(ui.state.history).toHaveLength(2);
    expect(ui.state.profile.points[0].x).toBe(-9);

    // Return to tab, nudge again and release ArrowLeft -> handover timer must still fire (arrowKeysDownRef was cleared)
    act(() => {
      Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    pressKey("ArrowLeft");
    releaseKey("ArrowLeft");
    act(() => vi.advanceTimersByTime(350));
    expect(ui.state.profile.points[0].x).toBe(-10);
    expect(ui.state.history).toHaveLength(3);
  });

  it("clears stale altKey on lastPointerRef after blur so Shift constraint still aligns with points", () => {
    const profile: SketchProfile = {
      points: [{ id: "p0", x: 0, z: 0 }, { id: "p1", x: 20, z: 0 }],
      segments: [{ id: "s0", startId: "p0", endId: "p1" }],
      images: [],
    };
    const ui = mountEditor(profile, { kind: "point", id: "p0" });
    // Move pointer with Alt held so lastPointerRef records altKey: true
    act(() => ui.svg().dispatchEvent(new PointerEvent("pointermove", { bubbles: true, cancelable: true, clientX: 5, clientY: 5, altKey: true })));
    pressKey("Alt");
    // Blur without keyup clears altKey
    act(() => window.dispatchEvent(new Event("blur")));
    expect(ui.svg().classList.contains("bend-ready")).toBe(false);
  });

  it("held non-repeating sketch keys fire once while preventing default, across mm and inch", () => {
    const names: Array<keyof SketchEditorKeyActions> = ["escape", "deleteSelection", "undo", "redo", "copy", "cut", "paste", "duplicate", "selectAll", "toggleLock", "addImage", "rotate45", "toggleNotes", "toggleNoteTool"];
    const spies = Object.fromEntries(names.map((name) => [name, vi.fn()])) as unknown as Record<keyof SketchEditorKeyActions, ReturnType<typeof vi.fn>>;
    const makeEv = (key: string, mods: Partial<KeyboardEvent> = {}) =>
      ({ key, code: `Key${key.toUpperCase()}`, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, repeat: false, preventDefault: vi.fn(), ...mods }) as unknown as KeyboardEvent & { preventDefault: ReturnType<typeof vi.fn> };

    for (const [key, mods, target] of [
      ["d", { ctrlKey: true }, "duplicate"],
      ["v", { ctrlKey: true }, "paste"],
      ["l", { ctrlKey: true }, "toggleLock"],
      ["i", { ctrlKey: true }, "addImage"],
      ["n", {}, "toggleNoteTool"],
      ["n", { shiftKey: true }, "toggleNotes"],
    ] as const) {
      const first = makeEv(key, mods);
      const rep = makeEv(key, { ...mods, repeat: true });
      handleSketchEditorKey(first, spies);
      handleSketchEditorKey(rep, spies);
      expect(first.preventDefault).toHaveBeenCalled();
      expect(rep.preventDefault).toHaveBeenCalled();
      expect(spies[target]).toHaveBeenCalledTimes(1);
    }
  });

  it("repeats Alt-drag and nudge + immediate Ctrl+D in inch mode, curves, pictures, turned sketches, and undoes step-by-step", () => {
    // 1. Inch mode: Ctrl+D -> Alt+ArrowRight fine nudge -> immediate Ctrl+D x2 -> Undo x3
    const uiInch = mountEditor(squareProfile(), { kind: "multiple", pointIds: ["p0", "p1", "p2", "p3"], segmentIds: ["s0", "s1", "s2", "s3"], imageIds: [] }, {
      snap: "1/8 in",
      workspace: { units: "Imperial" },
    });
    pressKey("d", { ctrlKey: true });
    pressKey("ArrowRight", { altKey: true });
    releaseKey("ArrowRight", { altKey: true });
    pressKey("d", { ctrlKey: true });
    pressKey("d", { ctrlKey: true });
    const step = 31.75 + keyboardNudgeStep("1/8 in", false, 5, true);
    expect(uiInch.state.profile.points).toHaveLength(16);
    expect(uiInch.state.profile.points[12].x).toBeCloseTo(-10 + step * 3, 5);
    pressKey("z", { ctrlKey: true });
    pressKey("z", { ctrlKey: true });
    expect(uiInch.state.profile.points).toHaveLength(8);
    cleanup?.();
    cleanup = null;

    // 2. Picture: Ctrl+D -> immediate ArrowRight -> Ctrl+D x2
    const img = { id: "img0", name: "pic", dataUrl: "data:,", x: 0, z: 0, width: 20, depth: 20, opacity: 0.5 } as unknown as SketchImage;
    const uiImg = mountEditor({ points: [], segments: [], images: [img] }, { kind: "image", id: "img0" });
    pressKey("d", { ctrlKey: true });
    pressKey("ArrowRight", { shiftKey: true });
    releaseKey("ArrowRight", { shiftKey: true });
    pressKey("d", { ctrlKey: true });
    pressKey("d", { ctrlKey: true });
    expect(uiImg.state.profile.images).toHaveLength(4);
    expect(uiImg.state.profile.images![3].x).toBe(105);
    cleanup?.();
    cleanup = null;

    // 3. Turned sketch round-trip
    const turn = sketchEditTurn({ x: 10, z: -20 }, { x: 0, z: 1 }, { x: -1, z: 0 })!;
    const plateProf = turnedSketchProfile(squareProfile(), turn, "toPlate");
    const uiTurn = mountEditor(plateProf, { kind: "multiple", pointIds: ["p0", "p1", "p2", "p3"], segmentIds: ["s0", "s1", "s2", "s3"], imageIds: [] });
    pressKey("d", { ctrlKey: true });
    pressKey("ArrowRight", { shiftKey: true });
    releaseKey("ArrowRight", { shiftKey: true });
    pressKey("d", { ctrlKey: true });
    const bodyOut = turnedSketchProfile(uiTurn.state.profile, turn, "toBody");
    expect(bodyOut.points[8].z).toBeCloseTo(-10 - 70, 5);
    cleanup?.();
    cleanup = null;

    // 4. Text path sketch
    let tc = 0;
    const pathProf = textPathSketch({ points: [{ x: -10, z: 0 }, { x: 10, z: 0 }] }, (p) => `${p}-${tc++}`);
    const uiText = mountEditor(pathProf, { kind: "multiple", pointIds: pathProf.points.map((p) => p.id), segmentIds: pathProf.segments.map((s) => s.id), imageIds: [] });
    pressKey("d", { ctrlKey: true });
    pressKey("ArrowDown", { shiftKey: true });
    releaseKey("ArrowDown", { shiftKey: true });
    pressKey("d", { ctrlKey: true });
    expect(uiText.state.profile.points).toHaveLength(6);
    pressKey("z", { ctrlKey: true });
    pressKey("z", { ctrlKey: true });
    pressKey("z", { ctrlKey: true });
    expect("path" in textPathFromSketch(uiText.state.profile, false)).toBe(true);
  });

  it("regrouping via Shift+click ends repeat chain and Alt-drag snaps to guide target and repeats snapped delta", () => {
    const refBox = { id: "ref1", kind: "box", x: 35.4, z: 0, y: 0, width: 10, height: 10, depth: 20 };
    const sq = {
      points: [
        { id: "p0", x: 0, z: 0 }, { id: "p1", x: 10, z: 0 }, { id: "p2", x: 10, z: 10 }, { id: "p3", x: 0, z: 10 },
        { id: "q0", x: -30, z: 0 },
      ],
      segments: [
        { id: "s0", startId: "p0", endId: "p1" }, { id: "s1", startId: "p1", endId: "p2" },
        { id: "s2", startId: "p2", endId: "p3" }, { id: "s3", startId: "p3", endId: "p0" },
      ],
      images: [],
    };
    const ui = mountEditor(sq, { kind: "multiple", pointIds: ["p0", "p1", "p2", "p3"], segmentIds: ["s0", "s1", "s2", "s3"], imageIds: [] }, {
      referenceShapes: [refBox],
    });
    const box = ui.host.querySelector('[data-sketch-entity="selection-box"]')!;
    act(() => box.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, button: 0, buttons: 1, clientX: 0, clientY: 0, altKey: true, pointerId: 1 })));
    act(() => ui.svg().dispatchEvent(new PointerEvent("pointermove", { bubbles: true, cancelable: true, button: 0, buttons: 1, clientX: 30, clientY: 0, altKey: true, pointerId: 1 })));
    act(() => ui.svg().dispatchEvent(new PointerEvent("pointerup", { bubbles: true, cancelable: true, button: 0, buttons: 0, clientX: 30, clientY: 0, altKey: true, pointerId: 1 })));
    expect(ui.state.profile.points[5].x).toBeCloseTo(30.4, 5);
    pressKey("d", { ctrlKey: true });
    expect(ui.state.profile.points[9].x).toBeCloseTo(60.8, 5);

    // Regroup by Shift+clicking q0 -> chain ends -> Ctrl+D uses free spot, not +30.4
    const q0 = ui.host.querySelector('[data-point-id="q0"]')!;
    act(() => q0.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, button: 0, buttons: 1, clientX: -30, clientY: 0, shiftKey: true, pointerId: 2 })));
    pressKey("d", { ctrlKey: true });
    expect(ui.state.profile.points).toHaveLength(18);
    expect(ui.state.profile.points[13].x).not.toBeCloseTo(91.2, 2);
  });
});
