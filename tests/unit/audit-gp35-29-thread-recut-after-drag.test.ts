import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { groupNeedsThreadRecut } from "@/lib/groupThreadRecut";
import { editorSource } from "./editorPiece";
import { platedGroup, resizeStage } from "./editorResizeStage";

// Discussion #1066: a tapped hole in a resized group is cut again, round and at its size. The editor's own effect is run here.
const effect = editorSource("const threadRecutRef = useRef", "const centerSelectionOnWorkplane = useCallback");

// The clock of the test runs, not the PC's: a busy one would let the waits below overtake the builds.
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

function stage(first = platedGroup(20)) {
  const made = resizeStage(effect, { groupNeedsThreadRecut }, first);
  made.names.threadRecutGroup = made.cut;
  made.names.buildGroupedShapeOffThread = () => undefined;
  return made;
}

describe("a group with a tapped hole, resized (gp35-29)", () => {
  it("is cut again once the handle is let go, in the step of the drag", async () => {
    const editor = stage();
    editor.move("group", { width: 30 });
    editor.move("group", { width: 40 });
    await wait(20);
    expect(editor.s.builds).toBe(0);
    editor.letGo();
    await wait(150);
    expect(editor.builtAt()).toBe(40);
    expect(editor.s.builds).toBe(1);
    // One step for the drag and the cut: Undo goes back to the group as it was.
    expect(editor.historyRef.current).toHaveLength(2);
    expect(editor.historyRef.current[1].find((shape) => shape.id === "group")?.groupedBaseWidth).toBe(40);
    expect(editor.historyRef.current[0].find((shape) => shape.id === "group")?.width).toBe(20);
  });

  it("is cut again although another body is changed while it is being cut", async () => {
    const editor = stage();
    editor.step("group", { width: 40 });
    await wait(5);
    editor.step("other", { x: 61 });
    await wait(200);
    expect(editor.builtAt()).toBe(40);
    expect(editor.s.shapes.find((shape) => shape.id === "other")?.x).toBe(61);
    expect(editor.s.builds).toBe(2);
  });

  it("is cut again when it is given the same size once more after Undo", async () => {
    const editor = stage();
    editor.step("group", { width: 40 });
    await wait(120);
    editor.goTo(0);
    editor.step("group", { width: 40 });
    await wait(120);
    expect(editor.builtAt()).toBe(40);
  });

  it("is cut when Redo brings back a size whose cut Undo had overtaken", async () => {
    const editor = stage();
    editor.step("group", { width: 40 });
    await wait(5);
    editor.goTo(0);
    await wait(100);
    expect(editor.historyRef.current).toHaveLength(2);
    editor.goTo(1);
    await wait(120);
    expect(editor.builtAt()).toBe(40);
    expect(editor.historyRef.current).toHaveLength(2);
  });

  it("is tried once per size when no cut can be made, and leaves a group without a stretch alone", async () => {
    const editor = stage();
    editor.names.threadRecutGroup = async () => { editor.s.builds += 1; return null; };
    editor.step("other", { x: 61 });
    await wait(30);
    expect(editor.s.builds).toBe(0);
    editor.step("group", { width: 40 });
    await wait(60);
    editor.step("other", { x: 62 });
    editor.step("other", { x: 63 });
    await wait(60);
    expect(editor.s.builds).toBe(1);
  });
});
