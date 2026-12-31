import { describe, expect, it } from "vitest";
import type { SketchTool } from "@/components/SketchWorkspace";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";
import { clickedHandles, withBezierHandles, withBezierStartHandle } from "@/lib/sketchBezierHandles";
import { connectSketchSegment } from "@/lib/sketchConstruction";
import { discardLoneActiveSketchPoint, sketchEscapeAction } from "@/lib/sketchEscape";
import { changesLockedOutline, withoutDanglingSegments } from "@/lib/sketchLock";
import { sketchNumbersUsable } from "@/lib/sketchNumbers";
import { toolSwitchKeepsChain } from "@/lib/sketchPointerControls";
import { addLineIntersectionPoints, onlyMovesPoints } from "@/lib/sketchPointRefinement";
import { cloneSketchProfile, orderedSketchPaths, withSmoothSketchHandles } from "@/lib/sketchSmoothHandles";
import type { SketchProfile, SketchSelection } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

const emptyProfile = (): SketchProfile => ({ points: [], segments: [], images: [] });

function buildSketchEscapeHarness(initialProfile: SketchProfile, initialTool: SketchTool = "line") {
  let idCounter = 0;
  const createLocalId = (prefix: string) => `${prefix}-${++idCounter}`;
  const state = {
    tool: initialTool as SketchTool,
    profile: cloneSketchProfile(initialProfile),
    history: [cloneSketchProfile(initialProfile)],
    historyIndex: 0,
    activePointId: null as string | null,
    selection: null as SketchSelection,
    notices: [] as string[],
  };
  const sketchHistoryRef = { current: state.history };
  const sketchHistoryIndexRef = { current: state.historyIndex };
  const sketchChainStartPointIdRef = { current: null as string | null };
  const sketchCruisePrimitiveRef = { current: null };
  const viewModeRef = { current: null };
  const setViewModeRef = { current: () => undefined };

  const commitSource = editorSource("const sketchKeyRunRef = useRef", "/** Where the edited body's middle is in the sketch");
  const toolSource = editorSource("const setActiveSketchTool = useCallback", "const measureSketchPoint = useCallback");
  const drawSource = editorSource("const connectSketchPoint = useCallback", "/** The three-point arc (#643)");
  const escapeBody = editorSource(
    "const lineOpen = sketchActivePointId !== null && sketchProfile.points.some",
    "deleteSelection:",
  ).replace(/\},\s*$/, "");

  const piece = `${commitSource}\n${toolSource}\n${drawSource}\nconst onEscape = () => {\n${escapeBody}\n};`;

  const render = editorPiece<{
    commitSketchProfile: (next: SketchProfile, message?: string, keyRunKey?: string, replaceCurrent?: boolean) => boolean;
    setActiveSketchTool: (tool: SketchTool) => void;
    connectSketchPoint: (pointId: string, profile?: SketchProfile) => SketchProfile;
    addSketchPlanePoint: (position: { x: number; z: number }, handles?: { handleIn: { x: number; z: number }; handleOut: { x: number; z: number } }) => void;
    onEscape: () => void;
  }>(
    piece,
    () => ({
      sketchTool: state.tool,
      setSketchTool: (next: SketchTool) => { state.tool = next; },
      sketchProfile: state.profile,
      setSketchProfile: (next: SketchProfile) => { state.profile = next; },
      setSketchHistory: (next: SketchProfile[]) => { state.history = next; },
      setSketchHistoryIndex: (next: number) => { state.historyIndex = next; },
      sketchHistoryRef,
      sketchHistoryIndexRef,
      sketchActivePointId: state.activePointId,
      setSketchActivePointId: (next: string | null) => { state.activePointId = next; },
      sketchSelection: state.selection,
      setSketchSelection: (next: SketchSelection) => { state.selection = next; },
      sketchChainStartPointIdRef,
      sketchCruisePrimitiveRef,
      setSketchCruisePrimitive: () => undefined,
      noteMode: false,
      setNoteMode: () => undefined,
      setSketchMeasureStart: () => undefined,
      measureSketchPoint: () => undefined,
      sketchConstruction: false,
      sketchBezierSplit: false,
      sketchFromMiddle: false,
      viewModeRef,
      setViewModeRef,
      setNotice: (message: string) => { state.notices.push(message); },
      t: (key: string) => key,
      withoutDanglingSegments,
      cloneSketchProfile,
      onlyMovesPoints,
      addLineIntersectionPoints,
      createLocalId,
      changesLockedOutline,
      sketchNumbersUsable,
      continuesKeyRun: () => false,
      MAX_SKETCH_HISTORY_ENTRIES: 50,
      toolSwitchKeepsChain,
      connectSketchSegment,
      orderedSketchPaths,
      withBezierHandles,
      clickedHandles,
      withSmoothSketchHandles,
      withBezierStartHandle,
      sketchEscapeAction,
      discardLoneActiveSketchPoint,
    }),
    "{ commitSketchProfile, setActiveSketchTool, connectSketchPoint, addSketchPlanePoint, onEscape }",
  );

  return { state, render, sketchHistoryRef, sketchHistoryIndexRef, sketchChainStartPointIdRef };
}

describe("Esc in the sketch (#664)", () => {
  it("puts a drawing tool down and takes Select", () => {
    for (const tool of ["line", "arc", "bezier", "smooth", "rectangle", "circle", "refine", "erase", "measure"] as const) {
      expect(sketchEscapeAction(tool, false)).toBe("selectTool");
    }
  });

  it("ends a line being drawn first and keeps its tool for the next one (#3190)", () => {
    for (const tool of ["line", "bezier", "smooth"] as const) expect(sketchEscapeAction(tool, true)).toBe("endLine");
    // A point left over from a line says nothing to a tool that draws no chain.
    for (const tool of ["arc", "rectangle", "erase", "measure"] as const) expect(sketchEscapeAction(tool, true)).toBe("selectTool");
    expect(sketchEscapeAction("select", true)).toBe("clearSelection");
  });

  it("discards a lone single active point only when it matches the fresh chain start and preceding history step", () => {
    const empty = emptyProfile();
    const singlePoint: SketchProfile = {
      points: [{ id: "p1", x: 0, z: 0, mode: "corner" }],
      segments: [],
      images: [],
    };
    const cleaned = discardLoneActiveSketchPoint(singlePoint, "p1", "p1", empty);
    expect(cleaned).not.toBeNull();
    expect(cleaned!.points).toEqual([]);

    // Does not discard when the active point was not created by this chain start.
    expect(discardLoneActiveSketchPoint(singlePoint, "p1", null, empty)).toBeNull();
    expect(discardLoneActiveSketchPoint(singlePoint, "p1", "other", empty)).toBeNull();

    // Does not discard when the preceding history step does not match the sketch without that point.
    const unrelatedPrev: SketchProfile = {
      points: [{ id: "p0", x: 5, z: 5, mode: "corner" }],
      segments: [],
      images: [],
    };
    expect(discardLoneActiveSketchPoint(singlePoint, "p1", "p1", unrelatedPrev)).toBeNull();
    expect(discardLoneActiveSketchPoint(singlePoint, "p1", "p1", null)).toBeNull();

    const openChain: SketchProfile = {
      points: [
        { id: "p1", x: 0, z: 0, mode: "corner" },
        { id: "p2", x: 10, z: 0, mode: "corner" },
      ],
      segments: [{ id: "s1", startId: "p1", endId: "p2", kind: "line" }],
      images: [],
    };
    expect(discardLoneActiveSketchPoint(openChain, "p2", "p2", singlePoint)).toBeNull();

    const lockedPoint: SketchProfile = {
      points: [{ id: "p1", x: 0, z: 0, mode: "corner", locked: true }],
      segments: [],
      images: [],
    };
    expect(discardLoneActiveSketchPoint(lockedPoint, "p1", "p1", empty)).toBeNull();
  });

  it("editor code: discards a freshly placed lone start point on Escape and leaves no history step", () => {
    const h = buildSketchEscapeHarness(emptyProfile(), "line");
    h.render().addSketchPlanePoint({ x: 10, z: 20 });
    expect(h.state.profile.points).toHaveLength(1);
    expect(h.state.history).toHaveLength(2);
    expect(h.state.activePointId).toBe(h.state.profile.points[0].id);

    h.render().onEscape();
    expect(h.state.profile.points).toEqual([]);
    expect(h.state.history).toHaveLength(1);
    expect(h.state.historyIndex).toBe(0);
    expect(h.state.activePointId).toBeNull();
    expect(h.state.selection).toBeNull();
    expect(h.state.tool).toBe("line");
  });

  it("editor code: keeps an existing lone point clicked to start a chain when Escape is pressed", () => {
    const existing: SketchProfile = {
      points: [{ id: "kept-1", x: 10, z: 20, mode: "corner" }],
      segments: [],
      images: [],
    };
    const h = buildSketchEscapeHarness(existing, "line");
    // Click on the existing lone point via addSketchPlanePoint (routes to connectSketchPoint).
    h.render().addSketchPlanePoint({ x: 10, z: 20 });
    expect(h.state.activePointId).toBe("kept-1");
    expect(h.state.history).toHaveLength(1);

    h.render().onEscape();
    expect(h.state.profile.points.map((p) => p.id)).toEqual(["kept-1"]);
    expect(h.state.history).toHaveLength(1);
    expect(h.state.activePointId).toBeNull();
    expect(h.state.tool).toBe("line");
  });

  it("editor code: preserves an unrelated last history step on Escape instead of overwriting it", () => {
    const h = buildSketchEscapeHarness(emptyProfile(), "line");
    // Place a brand-new start point (history: [empty, with p1]).
    h.render().addSketchPlanePoint({ x: 10, z: 20 });
    const startId = h.state.activePointId!;
    expect(h.state.history).toHaveLength(2);

    // Commit an unrelated history step while the start point is still active (e.g. stroke change).
    h.render().commitSketchProfile({ ...h.state.profile, stroke: { width: 2, side: "center", cap: "round" } }, "stroke");
    expect(h.state.history).toHaveLength(3);
    expect(h.state.activePointId).toBe(startId);

    // Escape must NOT delete the point or overwrite the stroke step because removing p1 != history[1].
    h.render().onEscape();
    expect(h.state.profile.points.map((p) => p.id)).toEqual([startId]);
    expect(h.state.profile.stroke).toEqual({ width: 2, side: "center", cap: "round" });
    expect(h.state.history).toHaveLength(3);
    expect(h.state.historyIndex).toBe(2);
    expect(h.state.activePointId).toBeNull();
  });

  it("editor code: keeps an existing lone point when Bezier gives it handles at chain start and Escape is pressed", () => {
    const existing: SketchProfile = {
      points: [{ id: "bez-1", x: 10, z: 20, mode: "corner" }],
      segments: [],
      images: [],
    };
    const h = buildSketchEscapeHarness(existing, "bezier");
    h.render().addSketchPlanePoint(
      { x: 10, z: 20 },
      { handleIn: { x: 5, z: 20 }, handleOut: { x: 15, z: 20 } },
    );
    expect(h.state.activePointId).toBe("bez-1");
    expect(h.state.history).toHaveLength(2);
    expect(h.state.profile.points[0].handleOut).toEqual({ x: 15, z: 20 });

    h.render().onEscape();
    expect(h.state.profile.points).toHaveLength(1);
    expect(h.state.profile.points[0].id).toBe("bez-1");
    expect(h.state.profile.points[0].handleOut).toEqual({ x: 15, z: 20 });
    expect(h.state.history).toHaveLength(2);
    expect(h.state.activePointId).toBeNull();
    expect(h.state.tool).toBe("bezier");
  });

  it("editor code: clears the fresh start ref when switching tools or extending the chain", () => {
    const h = buildSketchEscapeHarness(emptyProfile(), "line");
    h.render().addSketchPlanePoint({ x: 0, z: 0 });
    const firstId = h.state.activePointId!;
    // Switching line -> bezier keeps the chain active, but clears the fresh-start ref.
    h.render().setActiveSketchTool("bezier");
    expect(h.state.activePointId).toBe(firstId);
    h.render().onEscape();
    expect(h.state.profile.points.map((p) => p.id)).toEqual([firstId]);
    expect(h.state.activePointId).toBeNull();

    // Extending a chain to 2 points keeps both points and the segment on Escape.
    const h2 = buildSketchEscapeHarness(emptyProfile(), "line");
    h2.render().addSketchPlanePoint({ x: 0, z: 0 });
    h2.render().addSketchPlanePoint({ x: 10, z: 0 });
    expect(h2.state.profile.points).toHaveLength(2);
    expect(h2.state.profile.segments).toHaveLength(1);
    h2.render().onEscape();
    expect(h2.state.profile.points).toHaveLength(2);
    expect(h2.state.profile.segments).toHaveLength(1);
    expect(h2.state.activePointId).toBeNull();
  });

  it("clears the selection only with Select in hand", () => {
    expect(sketchEscapeAction("select", false)).toBe("clearSelection");
  });

  it("leaves a key that a panel already used alone", () => {
    const event = new Event("keydown");
    expect(escapeWasHandled(event)).toBe(false);
    markEscapeHandled(event);
    expect(escapeWasHandled(event)).toBe(true);
  });
});
