import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const editor = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

/** The body of the function declared as `const <name> = useCallback(`, up to the next top-level `const`. */
function callback(name: string) {
  const start = editor.indexOf(`const ${name} = useCallback(`);
  expect(start, name).toBeGreaterThan(-1);
  const end = editor.indexOf("\n  const ", start + 10);
  return editor.slice(start, end);
}

describe("Antigravity round 38, fork A: editor", () => {
  it("H1: an open group is neither ended nor opened while the history view shows another state", () => {
    expect(callback("commitOpenGroupTransition")).toMatch(/if \(historyViewStateRef\.current\) \{\s*setNotice\(t\("status\.historyViewBlocksEdits"\)\);\s*return;\s*\}\s*setOpenGroupLevels\(levels\);/);
    for (const name of ["openGroupForEditing", "cancelOpenGroup"]) {
      expect(callback(name)).toContain('if (historyViewStateRef.current) return refuseOpenGroupStep(t("status.historyViewBlocksEdits"));');
    }
    // Done checks before and after the group is built again.
    expect(callback("finishOpenGroup").match(/if \(historyViewStateRef\.current\) return refuseOpenGroupStep/g)?.length).toBe(2);
    expect(callback("openHistoryView")).toMatch(/if \(openGroupBusyRef\.current\) \{\s*setNotice\(t\("group\.busy"\)\);/);
    expect(editor).toContain('{openGroup && !historyViewState ? (\n        <div className="open-group-banner"');
  });

  it("H2: during a drag the editor's keys below Escape wait; Escape itself still cancels the drag", () => {
    const escape = editor.indexOf('if (event.key === "Escape") {\n        // A drag that the work area cancels');
    const guard = editor.indexOf("if (projectInteractionActiveRef.current) {\n        if (shortcut && !event.altKey && [");
    const remove = editor.indexOf('if (event.key === "Delete" || event.key === "Backspace") {\n        event.preventDefault();\n        // With Delete face open');
    expect(escape).toBeGreaterThan(-1);
    expect(guard).toBeGreaterThan(escape);
    expect(remove).toBeGreaterThan(guard);
  });

  it("H3: MCP hollow and offset refuse locked and hidden bodies (hollow a ruler too)", () => {
    expect(editor).toContain('if (bodyLocked(target)) throw new Error("Unlock the object before hollowing it");');
    expect(editor).toContain('if (target.hidden) throw new Error("Show the object before hollowing it");');
    expect(editor).toContain('if (isNonSolidShape(target)) throw new Error("hollow_object needs a solid body");');
    expect(editor).toContain('if (bodyLocked(target)) throw new Error("Unlock the object before offsetting it");');
    expect(editor).toContain('if (target.hidden) throw new Error("Show the object before offsetting it");');
    // Before the box is taken out of its lid group.
    const hollow = editor.indexOf('if (command.action === "hollow_object")');
    expect(editor.indexOf("Unlock the object before hollowing it", hollow)).toBeLessThan(editor.indexOf("lidGroupForHollow(shapesRef.current, target)", hollow));
  });

  it("M13: the lid and flexi panels pass a run check that closing the panel ends", () => {
    expect(callback("applyLidTool")).toContain("changeLid(lidPanelAsk(options), targets, stillWanted, false, abort.signal)");
    expect(callback("applyFlexiTool")).toMatch(/\}, targets, stillWanted, abort\.signal\)\.then\(\(result\) => \{\s*(?:if \(droppedUnderHistory\([^)]*\)\) return;\s*)?if \(!stillWanted\(\)\) return;/);
    expect(editor).toContain("if (!lidToolOpen) lidApplyRunRef.current += 1;");
    expect(editor).toContain("if (!flexiToolOpen) flexiApplyRunRef.current += 1;");
    expect(editor).toContain("if (!jigsawToolOpen) jigsawApplyRunRef.current += 1;");
    expect(callback("makeLid")).toContain("const changed = () => !stillWanted() ||");
    expect(callback("changeLid")).toMatch(/if \(!stillWanted\(\)\) return \{ ok: false as const/);
    expect(callback("changeLid")).toContain("projectInfoRef.current.projectId !== sourceProjectId");
  });

  it("M14: a carried selection is set down as it stands now, not when locked, and the history view drops it", () => {
    const drop = callback("dropCarried");
    expect(drop).toContain("const current = shapesRef.current;");
    expect(drop).toMatch(/if \(live\.some\(\(shape\) => shape\.locked\)\) \{\s*setNotice\(t\("status\.objectLocked"\)\);/);
    expect(callback("openHistoryView")).toContain("setCarryIds(null);");
  });

  it("M15: a sketch fill or revolve rebuilt after its wait does not land on a locked body or another design", () => {
    expect(callback("scheduleSketchFillUpdate").match(/rebuiltBodyMayLand\(id, sourceProjectId\b/g)?.length).toBe(2);
    expect(callback("scheduleRevolveShapeUpdate").match(/rebuiltBodyMayLand\(id, sourceProjectId\b/g)?.length).toBe(2);
    expect(editor).toContain("sketchFillUpdateTimerRef.current.forEach((timer) => window.clearTimeout(timer));");
  });

  it("M16: fixing a key ring tab refuses a locked tag and a tag changed meanwhile", () => {
    const fix = callback("fixKeyringTab");
    expect(fix).toMatch(/if \(bodyLocked\(tag\)\) \{\s*setNotice\(bodyLockRefusalMessage\(\[tag\]\)\);/);
    expect(fix).toContain("if (projectInfoRef.current.projectId !== sourceProjectId || historyViewStateRef.current || tagNow !== tag || tabNow !== tab) {");
  });

  it("M17: MCP layer_icon and paint_object check the body after their awaits; paint refuses a hidden one", () => {
    expect(editor).toContain("currentShapes().find((shape) => shape.id === layeredSource!.id) !== layeredSource");
    expect(editor).toContain('if (target.hidden) throw new Error("Show the object before painting it");');
    expect(editor).toMatch(/await getManifoldRuntime\(\)\.catch\(\(\) => null\);\s*\/\/[^\n]*\n\s*if \(projectInfoRef\.current\.projectId !== sourceProjectId \|\| currentShapes\(\)\.find\(\(shape\) => shape\.id === target\.id\) !== target\)/);
  });

  it("M19: sketch edits turned away keep the selection; trace selects the split pieces; an image goes into the sketch as it is now", () => {
    expect(callback("cutSketchSelection")).toMatch(/if \(!deleteSelectedSketchEntity\(\)\) return;\s*setSketchClipboard\(copied\);/);
    expect(callback("deleteSelectedSketchEntity")).toContain("const deleteSelectedSketchEntity = useCallback((): boolean => {");
    expect(callback("traceSketchImage")).toContain("addedPrimitiveSelection(committed, sketchProfile,");
    for (const name of ["insertSketchCopy", "mirrorSketchSelectionAction", "insertSketchPoint", "applySketchCornersHandler"]) {
      expect(callback(name), name).toMatch(/if \((result\.inserted && )?!commitSketchProfile\(/);
    }
    const corners = callback("applySketchCornersHandler");
    expect(corners.indexOf("rememberSketchCornerSize(kind, size)")).toBeGreaterThan(corners.indexOf("!commitSketchProfile("));
    expect(callback("addSketchImageFile")).toContain("const latest = sketchHistoryRef.current[");
  });

  it("N21: several bodies changed together are checked one by one, so see-through reaches a body of locked shape", () => {
    const together = callback("updateShapesTogether");
    expect(together).not.toContain("refuseBodyLockedSelection()");
    expect(together).toContain("!patchFitsShapeLock(patch)");
    expect(together).toContain("Object.keys(patch).some((key) => !LOCKED_SHAPE_PATCH_KEYS.has(key))");
  });
});
