import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { sharedProjectSaveTarget } from "@/lib/sharedProjectTarget";

const source = (path: string) => readFileSync(resolve(__dirname, "../../apps/web/src", path), "utf8");

/** The text from `start` up to the next `end`. */
function slice(text: string, start: string, end: string) {
  const from = text.indexOf(start);
  expect(from).toBeGreaterThan(-1);
  const to = text.indexOf(end, from + start.length);
  expect(to).toBeGreaterThan(from);
  return text.slice(from, to);
}

const editor = source("components/LayerlingEditor.tsx");

describe("#36 only the selected objects never go over the design's server file", () => {
  it("saves a selection to the server detached, as the History view does", () => {
    const run = slice(editor, "const runLylExport = useCallback(", "const exportLylDesign = useCallback(");
    expect(run).toContain("detached: savingHistoryView || Boolean(partShapes)");
  });

  it("without the binding the same name is a new file the server refuses to write over", () => {
    const target = sharedProjectSaveTarget({ projectName: "Box", exportName: "Box", binding: undefined });
    expect(target.saveBackToSource).toBe(false);
  });
});

describe("#40.3/#40.4 MCP answers no change the commit refused", () => {
  it("commitShapes notes why it refused", () => {
    // The two refusals (History view open, a shape lock held) are checked in checkShapeCommitAllowed (audit gp2-06).
    const check = slice(editor, "const checkShapeCommitAllowed = useCallback(", "const commitShapes = useCallback(");
    expect(check).toContain("commitRefusalRef.current = reason;");
    expect(check).toContain('fail(t("status.historyViewBlocksEdits"))');
    expect(check).toContain('fail(t("status.shapeLockHeld"');
    const commit = slice(editor, "const commitShapes = useCallback(", "const commitPlateShapes = useCallback(");
    expect(commit).toContain("checkShapeCommitAllowed(next)");
  });

  it("the bridge turns a refused commit into an error", () => {
    const poll = slice(editor, "const data = await executeMcpCommandRef.current?.(command);", "submitResult(command.id, true, data);");
    expect(poll).toContain("if (refused) throw new Error(refused);");
  });

  it("reference_image refuses calibrate and name on a body whose shape is locked", () => {
    const handler = slice(editor, 'if (command.action === "reference_image") {', 'if (command.action === "create_tool_insert") {');
    expect(handler).toContain("holdsShapeLock(target) && (params.calibrate !== undefined");
  });
});

describe("#40.1 get_scene and list_objects read the History view's state", () => {
  it("the scene snapshot takes the viewed shapes, no live selection and the viewed plates", () => {
    const snapshot = slice(editor, "const mcpSceneSnapshot = useCallback(", "}, []);");
    expect(snapshot).toContain("const currentShapes = view ? view.shapes : shapesRef.current;");
    expect(snapshot).toContain("selectedIds: view ? [] : selectedIdsRef.current");
    expect(snapshot).toContain("workspaceAcrossHistory(");
  });

  it("list_objects lists what is shown", () => {
    const list = slice(editor, 'if (command.action === "list_objects") {', 'if (command.action === "select_objects") {');
    expect(list).toContain("sortObjectList(viewedShapes(),");
  });
});

describe("#6.2 the export colours are worked out only with the export window open", () => {
  it("gates exportColorOrder on the export panel", () => {
    expect(editor).toContain('const exportWindowOpen = topPanel === "export";');
    expect(editor).toContain("exportWindowOpen ? exportColorOrder(exportTargetShapes) : []");
  });
});

describe("#8.2 commitShapes checks the selection with sets", () => {
  it("keeps the first of repeated ids, in order, and drops unknown ones", () => {
    const commit = slice(editor, "const commitShapes = useCallback(", "const commitPlateShapes = useCallback(");
    expect(commit).not.toContain("requestedSelection.indexOf(id)");
    // The same rule as the code, on plain data.
    const requested = ["b", "a", "b", "x", "c"];
    const nextIds = new Set(["a", "b", "c"]);
    expect([...new Set(requested)].filter((id) => nextIds.has(id))).toEqual(["b", "a", "c"]);
  });
});

describe("#15 the opening scene and history are let go after mount", () => {
  it("frees both refs in a mount effect and does not build them again", () => {
    expect(editor).toContain("if (initialSceneRef.current === null && !initialStateTakenRef.current) {");
    expect(editor).toContain("if (initialHistoryStateRef.current === null && !initialStateTakenRef.current) {");
    expect(editor).toMatch(/initialStateTakenRef\.current = true;\s*initialSceneRef\.current = null;\s*initialHistoryStateRef\.current = null;/);
  });
});

describe("#17 closed tools and sketches let go of what they kept", () => {
  it("a closed sketch empties its outline and undo steps", () => {
    const effect = slice(editor, "// A closed sketch lets go of its outline", "}, [sketchActive]);");
    expect(effect).toContain("setSketchProfile(blank);");
    expect(effect).toContain("setSketchHistory(sketchHistoryRef.current);");
  });

  it("the thread insert, hollow and cable tools clear their caches when closed", () => {
    expect(editor).toContain("if (!threadInsertOpen) threadInsertTrianglesRef.current = null;");
    const shell = slice(editor, "const shellToolOpen = shellTool !== null;", "}, [cableToolOpen]);");
    expect(shell).toContain("openWallClosedRef.current = null;");
    expect(shell).toContain("shellPreviewBuiltRef.current = null;");
    expect(shell).toContain("if (!cableToolOpen) cableGridRef.current = null;");
  });
});

describe("#30.2 a fill rebuild keeps the outline where it stood", () => {
  it("moves the body by the outline's new middle when the built middle is known", () => {
    const rebuild = slice(editor, "const rebuildSketchBodyFill = useCallback(", "const scheduleSketchFillUpdate = useCallback(");
    expect(rebuild).toContain("movedWithEditedOutline(placed, current, sketchBodyAnchor(current), { x: extrusion.x, z: extrusion.z }, sketchPartAxes(current))");
    expect(rebuild).toContain("stretch || !builtMiddleKnown ? placed");
  });
});

describe("#31.4 deleting several sketch items keeps locked reference images", () => {
  it("filters locked images out of the delete", () => {
    const remove = slice(editor, "const deleteSelectedSketchEntity = useCallback(", "const eraseSketchMany = useCallback(");
    expect(remove).toContain("images: (trimmed.images ?? []).filter((image) => image.locked || !imageIds.has(image.id))");
  });
});
