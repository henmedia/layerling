import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { groupsStretchedInstead, groupsToKeepParts } from "@/lib/groupKeepParts";
import { groupNeedsThreadRecut } from "@/lib/groupThreadRecut";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import { editorSource } from "./editorPiece";
import { platedGroup, resizeStage } from "./editorResizeStage";

const threadEffect = editorSource("const threadRecutRef = useRef", "const centerSelectionOnWorkplane = useCallback");
const keepPiece = editorSource("const keptPartsRunsRef = useRef", "// Undo past an opening brings that group back");

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe("audit gp35-49: Undo over an overtaken cut/rebuild followed by a new edit rebuilds the stretched group (gp35-29 follow-up 4)", () => {
  it("recuts a tapped hole after overtaken cut -> 1 Undo -> new edit", async () => {
    const interactionHistoryTimerRef = { current: null as number | null };
    const editor = resizeStage(threadEffect, { groupNeedsThreadRecut, interactionHistoryTimerRef }, platedGroup(20));
    editor.names.threadRecutGroup = editor.cut;
    editor.names.buildGroupedShapeOffThread = () => undefined;

    // Step 1: resize group 20 -> 40; arrow key overtakes cut -> Step 2 gets amended (builtAt 40).
    editor.step("group", { width: 40 });
    await wait(10);
    editor.step("other", { x: 61 });
    await wait(150);
    expect(editor.builtAt()).toBe(40);

    // Undo once -> Step 1 still has width 40, groupedBaseWidth 20 (stretched).
    editor.goTo(1);
    expect(editor.group().width).toBe(40);
    expect(editor.builtAt()).toBe(20);

    // New edit creates a new tip -> must recut the stretched group at 40!
    editor.step("other", { x: 70 });
    await wait(150);
    expect(editor.builtAt()).toBe(40);
  });

  it("rebuilds a keepParts group after overtaken rebuild -> 1 Undo -> new edit", async () => {
    const interactionHistoryTimerRef = { current: null as number | null };
    const editor = resizeStage(
      keepPiece,
      {
        groupsStretchedInstead,
        groupsToKeepParts,
        shapeWidth,
        shapeDepth,
        openGroupsRef: { current: [] },
        gridfinityLabelsToFollow: () => [],
        rebuildGroupFromParts: () => undefined,
        interactionHistoryTimerRef,
      },
      platedGroup(20, { groupResize: "keepParts" }),
    );
    editor.names.keptPartsGroup = async (group: Parameters<typeof editor.cut>[0]) => ({ group: await editor.cut(group), mergeWarning: "", shrunk: 0 });

    // Step 1: resize group 20 -> 40; arrow key overtakes rebuild -> Step 2 gets amended (builtAt 40).
    editor.step("group", { width: 40 });
    await wait(10);
    editor.step("other", { x: 61 });
    await wait(150);
    expect(editor.builtAt()).toBe(40);

    // Undo once -> Step 1 still has width 40, groupedBaseWidth 20 (stretched).
    editor.goTo(1);
    expect(editor.group().width).toBe(40);
    expect(editor.builtAt()).toBe(20);

    // New edit creates a new tip -> must rebuild the stretched keepParts group at 40!
    editor.step("other", { x: 70 });
    await wait(150);
    expect(editor.builtAt()).toBe(40);
  });
});
