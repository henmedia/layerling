import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { groupsStretchedInstead, groupsToKeepParts } from "@/lib/groupKeepParts";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import { editorSource } from "./editorPiece";
import { platedGroup, resizeStage } from "./editorResizeStage";

// Discussion #526: a group set to keep its holes and small parts is built again after a resize. The editor's own code is run here.
const piece = editorSource("const keptPartsRunsRef = useRef", "// Undo past an opening brings that group back");

// The clock of the test runs, not the PC's: a busy one would let the waits below overtake the builds.
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

function stage() {
  const made = resizeStage(piece, {
    groupsStretchedInstead, groupsToKeepParts, shapeWidth, shapeDepth, openGroupsRef: { current: [] },
    gridfinityLabelsToFollow: () => [], rebuildGroupFromParts: () => undefined,
  }, platedGroup(20, { groupResize: "keepParts" }));
  made.names.keptPartsGroup = async (group: Parameters<typeof made.cut>[0]) => ({ group: await made.cut(group), mergeWarning: "", shrunk: 0 });
  return made;
}

describe("a group that keeps its holes and small parts, resized (gp35-29)", () => {
  it("is built again once, in the step of the drag", async () => {
    const editor = stage();
    editor.move("group", { width: 40 });
    editor.letGo();
    await wait(150);
    expect(editor.builtAt()).toBe(40);
    expect(editor.s.builds).toBe(1);
    expect(editor.historyRef.current).toHaveLength(2);
  });

  it("is built again although it is nudged while it is being built", async () => {
    const editor = stage();
    editor.step("group", { width: 40 });
    await wait(10);
    editor.step("group", { x: 1 });
    await wait(200);
    expect(editor.builtAt()).toBe(40);
    expect(editor.group().x).toBe(1);
    expect(editor.s.builds).toBe(2);
  });

  it("is built again after a run of changes, one build at a time", async () => {
    const editor = stage();
    editor.step("group", { width: 40 });
    for (let x = 1; x <= 12; x += 1) {
      await wait(10);
      editor.step("other", { x: 60 + x });
    }
    await wait(250);
    expect(editor.builtAt()).toBe(40);
    // Not one beside the other for each of the twelve changes.
    expect(editor.s.mostAtOnce).toBe(1);
  });

  it("is built when Redo brings back a size whose build Undo had overtaken, and never while the history stands further back", async () => {
    const editor = stage();
    editor.step("group", { width: 40 });
    await wait(10);
    editor.goTo(0);
    await wait(150);
    expect(editor.s.builds).toBe(1);
    expect(editor.historyRef.current).toHaveLength(2);
    editor.goTo(1);
    await wait(150);
    expect(editor.builtAt()).toBe(40);
  });

  it("is not tried over and over when it cannot be built", async () => {
    const editor = stage();
    editor.names.keptPartsGroup = async () => { editor.s.builds += 1; return { group: null, failure: "no", mergeWarning: "", shrunk: 0 }; };
    editor.step("group", { width: 40 });
    await wait(60);
    editor.step("other", { x: 61 });
    editor.step("other", { x: 62 });
    await wait(80);
    expect(editor.s.builds).toBe(1);
  });
});
