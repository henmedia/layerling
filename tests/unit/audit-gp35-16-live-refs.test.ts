import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = () => readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function sliceBetween(source: string, startAnchor: string, endAnchor: string) {
  const start = source.indexOf(startAnchor);
  expect(start, `missing anchor: ${startAnchor}`).toBeGreaterThan(-1);
  const end = source.indexOf(endAnchor, start + startAnchor.length);
  expect(end, `missing end anchor: ${endAnchor}`).toBeGreaterThan(start);
  return source.slice(start, end);
}

describe("Audit gp35-16: fast synchronous edit commands read live shapesRef and selectedIdsRef", () => {
  it("reads live shapesRef/selectedIdsRef in deleteSelected, duplicateSelected, copySelected, and cutSelected", () => {
    const src = editorSource();

    const del = sliceBetween(src, "const deleteSelected = useCallback(", "const smartDuplicateRef =");
    expect(del).toContain("liveSelection()");
    expect(del).not.toContain("if (!hasSelection)");

    const dup = sliceBetween(src, "const duplicateSelected = useCallback(", "const planScaleByPercent =");
    expect(dup).toContain("liveSelection()");
    expect(dup).not.toContain("if (!hasSelection)");

    const copy = sliceBetween(src, "const copySelected = useCallback(", "const pasteShape =");
    expect(copy).toContain("liveSelection()");
    expect(copy).not.toContain("if (!hasSelection)");

    const cut = sliceBetween(src, "const cutSelected = useCallback(", "const raiseSelected =");
    expect(cut).toContain("liveSelection()");
    expect(cut).not.toContain("if (!hasSelection)");
  });

  it("reads live shapesRef/selectedIdsRef in lock guards, addShape, visibility/lock toggles, snap, drop, group/bundle/ungroup, and Ctrl+A / Escape", () => {
    const src = editorSource();

    const lockGuards = sliceBetween(src, "const liveSelection = useCallback(", "const canSplitSelection =");
    expect(lockGuards).toContain("shapesRef.current");
    expect(lockGuards).toContain("selectedIdsRef.current");
    expect(lockGuards).toContain("const refuseLockedSelection = useCallback(");
    expect(lockGuards).toContain("const refuseBodyLockedSelection = useCallback(");
    expect(lockGuards).toContain("const refuseHeldGroupSelection = useCallback(");

    const add = sliceBetween(src, "const addShape = useCallback(", "const dropCarried =");
    expect(add).toContain("[...shapesRef.current, wormShape, wheelShape]");
    expect(add).toContain("placeMadeShape(shape, shapesRef.current)");

    const snap = sliceBetween(src, "const snapSelected = useCallback(", "const toggleHidden =");
    expect(snap).toContain("liveSelection()");

    const toggleHid = sliceBetween(src, "const toggleHidden = useCallback(", "const showHidden =");
    expect(toggleHid).toContain("liveSelection()");

    const showHid = sliceBetween(src, "const showHidden = useCallback(", "showHiddenRef.current = showHidden;");
    expect(showHid).toContain("shapesRef.current");
    expect(showHid).toContain("selectedIdsRef.current");

    const toggleLock = sliceBetween(src, "const toggleLocked = useCallback(", "const toggleShapeLocked =");
    expect(toggleLock).toContain("liveSelection()");

    const toggleShapeLock = sliceBetween(src, "const toggleShapeLocked = useCallback(", "const toggleOutliner =");
    expect(toggleShapeLock).toContain("liveSelection()");

    const byIdLocks = sliceBetween(src, "const toggleShapeLockById = useCallback(", "const toggleShapeHiddenById =");
    expect(byIdLocks).toContain("shapesRef.current");
    expect(byIdLocks).toContain("selectedIdsRef.current");

    const byIdHide = sliceBetween(src, "const toggleShapeHiddenById = useCallback(", "}, [commitShapes");
    expect(byIdHide).toContain("shapesRef.current");
    expect(byIdHide).toContain("selectedIdsRef.current");

    const drop = sliceBetween(src, "const dropSelectedToWorkplane = useCallback(", "const toggleLayFlat =");
    expect(drop).toContain("liveSelection()");

    const group = sliceBetween(src, "const groupSelected = useCallback(async () => {", "const bundleSelected = useCallback(");
    expect(group).toContain("liveSelection()");

    const bundle = sliceBetween(src, "const bundleSelected = useCallback(", "const choosePortPresetWithScrewHoles =");
    expect(bundle).toContain("liveSelection()");

    const ungroup = sliceBetween(src, "const ungroupSelection = useCallback(", "const ungroupSelected =");
    expect(ungroup).toContain("liveSelection()");

    const selectAll = sliceBetween(src, 'if (shortcut && !event.altKey && !event.shiftKey && key === "a")', 'if (shortcut && !event.altKey && key === "b"');
    expect(selectAll).toContain("shapesRef.current");
    expect(selectAll).toContain("selectedIdsRef.current =");

    const clearSel = sliceBetween(src, "if (viewEscapeRef.current?.()) {", "if (projectInteractionActiveRef.current) {");
    expect(clearSel).toContain("selectedIdsRef.current = []");
  });
});
