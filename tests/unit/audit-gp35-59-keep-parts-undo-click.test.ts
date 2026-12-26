import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { groupsStretchedInstead, groupsToKeepParts } from "@/lib/groupKeepParts";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import { editorSource } from "./editorPiece";
import { platedGroup, resizeStage } from "./editorResizeStage";

const keepPiece = editorSource("const keptPartsRunsRef = useRef", "// Undo past an opening brings that group back");

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe("audit gp35-59: keep-parts baseline survives a mere click after Undo over an overtaken rebuild", () => {
  it("still rebuilds the keepParts group after overtaken rebuild -> 1 Undo -> click without edit -> new edit", async () => {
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

    // Undo once -> Step 1 is stretched (width 40, groupedBaseWidth 20), baseline remembered.
    editor.goTo(1);
    expect(editor.group().width).toBe(40);
    expect(editor.builtAt()).toBe(20);
    const buildsAfterUndo = editor.s.builds;

    // Click any body (pointerdown/up toggles interaction active with no step committed).
    editor.move("other", {});
    editor.letGo(false);
    await wait(150);

    // The click must neither rebuild nor loop while history is not at its tip.
    expect(editor.s.builds).toBe(buildsAfterUndo);
    expect(editor.builtAt()).toBe(20);

    // Next edit creates a new tip -> must still rebuild the stretched keepParts group at 40!
    editor.step("other", { x: 70 });
    await wait(150);
    expect(editor.builtAt()).toBe(40);
  });
});
