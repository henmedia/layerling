import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { groupsStretchedInstead, groupsToKeepParts } from "@/lib/groupKeepParts";
import { groupNeedsThreadRecut } from "@/lib/groupThreadRecut";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { editorSource } from "./editorPiece";
import { platedGroup, resizeStage } from "./editorResizeStage";

const threadEffect = editorSource("const threadRecutRef = useRef", "const centerSelectionOnWorkplane = useCallback");
const keepPiece = editorSource("const keptPartsRunsRef = useRef", "// Undo past an opening brings that group back");

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe("audit gp35-49: Undo then drag-resize runs thread recut, keep-parts rebuild, and gridfinity label follow (gp35-29 blocker 1)", () => {
  it("recuts a tapped hole after Undo followed by a handle drag-resize", async () => {
    const editor = resizeStage(threadEffect, { groupNeedsThreadRecut }, platedGroup(20));
    editor.names.threadRecutGroup = editor.cut;
    editor.names.buildGroupedShapeOffThread = () => undefined;

    // Perform an edit, Undo (historyIndex < history.length - 1), then drag-resize group 20 -> 40 and release.
    editor.step("other", { x: 80 });
    editor.goTo(0);
    expect(editor.historyIndexRef.current).toBe(0);
    expect(editor.historyRef.current).toHaveLength(2);

    editor.move("group", { width: 40 });
    editor.letGo();
    await wait(150);

    expect(editor.s.builds).toBe(1);
    expect(editor.builtAt()).toBe(40);
    expect(editor.historyRef.current).toHaveLength(2);
  });

  it("rebuilds a keepParts group after Undo followed by a handle drag-resize", async () => {
    let labelFollowCalls = 0;
    const editor = resizeStage(
      keepPiece,
      {
        groupsStretchedInstead,
        groupsToKeepParts,
        shapeWidth,
        shapeDepth,
        openGroupsRef: { current: [] },
        gridfinityLabelsToFollow: (before: Map<string, WorkplaneShape>, after: WorkplaneShape[]) => {
          const bin = after.find((s) => s.id === "group");
          const prev = before.get("group");
          return bin && prev && bin.width !== prev.width ? [{ was: prev, bin }] : [];
        },
        gridfinitySwapLabelPlates: async () => { labelFollowCalls += 1; return []; },
        gridfinitySceneWithLabelsFollowed: (next: WorkplaneShape[]) => ({ shapes: next, locked: false, blank: 0 }),
        gridfinityLabelsTooLow: () => false,
        gridfinityWallLabelsTooLow: () => false,
        createLocalId: (p: string) => p,
        rebuildGroupFromParts: () => undefined,
      },
      platedGroup(20, { groupResize: "keepParts" }),
    );
    editor.names.keptPartsGroup = async (group: Parameters<typeof editor.cut>[0]) => ({ group: await editor.cut(group), mergeWarning: "", shrunk: 0 });

    // Edit, Undo, then drag-resize group 20 -> 40 and release.
    editor.step("other", { x: 80 });
    editor.goTo(0);
    editor.move("group", { width: 40 });
    editor.letGo();
    await wait(150);

    expect(editor.s.builds).toBe(1);
    expect(editor.builtAt()).toBe(40);
    expect(labelFollowCalls).toBe(1);
  });

  it("does not build or loop when a drag after Undo commits no step", async () => {
    const editor = resizeStage(threadEffect, { groupNeedsThreadRecut }, platedGroup(20));
    editor.names.threadRecutGroup = editor.cut;
    editor.names.buildGroupedShapeOffThread = () => undefined;

    // Resize 20 -> 40, let another edit overtake so Step 1 stays stretched while Step 2 is rebuilt, then Undo to Step 1.
    editor.step("group", { width: 40 });
    await wait(10);
    editor.step("other", { x: 80 });
    await wait(150);
    editor.goTo(1);
    expect(editor.builtAt()).toBe(20);
    const beforeBuilds = editor.s.builds;

    // Drag starts and ends without changing anything (finalizeInteractionHistory commits no step, stays non-tip).
    editor.move("other", { x: 60 });
    editor.letGo(false);
    await wait(200);

    expect(editor.s.builds).toBe(beforeBuilds);
  });
});
