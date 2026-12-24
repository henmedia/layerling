import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A vase's body is built off the main thread and handed on later. Whatever else builds on the vase has it finished first
 * (vaseDraft.ts, settleVases in the editor); the behaviour itself is in audit-gp33-12-vase-panel-and-board.test.ts, whose
 * small editor makes the same calls as the real one.
 */
const source = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8").replace(/\r\n/g, "\n");
const between = (from: string, to: string) => {
  const start = source.indexOf(from);
  expect(start, from).toBeGreaterThan(0);
  const end = source.indexOf(to, start);
  expect(end, to).toBeGreaterThan(start);
  return source.slice(start, end);
};

/** The first thing done in it, before anything of the design is read. */
const starts = (from: string) => between(from, "\n  }, [").slice(0, 700);

describe("Audit gp33-12: the editor has a vase still being built finished before it goes on", () => {
  it.each([
    ["Undo", "const undo = useCallback("],
    ["Redo", "const redo = useCallback("],
    ["a step of the history", "const goToHistoryState = useCallback("],
    ["opening the History view", "const openHistoryView = useCallback("],
    // Every vase, not only the one the change is for: one let go of holds the interaction, and took the change into its step.
    ["a change of one shape", "const updateShape = useCallback("],
    ["a change of several at once, from the view", "const updateShapeBatch = useCallback("],
    ["a change of several at once, from their panel", "const updateShapesTogether = useCallback("],
    ["a vase's accessories", "const layOutVaseAccessories = useCallback("],
    // Dragged in the object list: a press before the field in use hands its value on, and no click after it.
    ["a place in the object list", "const moveShapeInList = useCallback("],
    ["a folder of the object list", "const arrangeShapesInList = useCallback("],
    ["dropped into a group", "const addShapesToGroup = useCallback("],
    ["taken out of a group", "const takePartOutOfGroup = useCallback("],
  ])("%s", (_, from) => {
    const body = starts(from);
    const settled = body.search(/settleVases\((undefined, true)?\);/);
    expect(settled).toBeGreaterThan(0);
    for (const read of ["shapesRef.current;", "projectInteractionActiveRef.current", "historyRef.current"]) {
      const at = body.indexOf(read);
      if (at >= 0) expect(settled, read).toBeLessThan(at);
    }
  });

  it("an assistant's command, drawn before the command of that render is taken", () => {
    expect(source).toMatch(/settleVasesDrawn\(\);\n\s*const data = await executeMcpCommandRef\.current\?\.\(command\);/);
  });

  it("a drag, saving and closing the design", () => {
    expect(between("const updateProjectInteractionActive = useCallback(", "projectInteractionActiveRef.current = true;")).toMatch(/settleVases\(\);\n\s*flushPendingInteractionHistory\(\);/);
    expect(between("const saveProjectShapesNow = useCallback(", "flushHeldProjectShapes();")).toMatch(/^[^;]*finishVases\(undefined, true\);/);
    expect(source).toMatch(/forgetVases\(\);\n\s*releaseIdleVaseWorker\(\);/);
  });

  it("whatever is pressed next (vaseSettling.ts, its behaviour in audit-gp33-12-vase-next-command.test.ts)", () => {
    expect(source).toContain("const settleVasesDrawn = useVasesSettledFirst(settleVases, selectedIdsRef);");
  });

  it("a press in the view, after the field in use has handed its value on and before the press picks or drags", () => {
    expect(source).toContain("onFieldLeft={settleVasesDrawn}");
    expect(readFileSync(path.resolve(__dirname, "../../apps/web/src/components/WorkplaneViewport.tsx"), "utf8")).toContain("onPointerDownCapture={(event) => { if (releaseControlForView(event.currentTarget, event.target) && event.button === 0) onFieldLeft?.(); }}");
  });

  it("an assistant's change while a value of a vase is dragged is refused before anything of it is done; what only reads is not", () => {
    const command = between("const executeMcpCommand = useCallback(", 'if (command.action === "get_scene") {');
    expect(command).toMatch(/if \(vaseBeingDragged\(\) && !HISTORY_VIEW_MCP_ACTIONS\.has\(command\.action\) && !readsOnly\) \{\n\s*throw new Error\("Finish the current action before /);
    const reads = between("const HISTORY_VIEW_MCP_ACTIONS = new Set([", "]);");
    for (const action of ["get_scene", "list_objects", "export_mesh", "capture_image", "check_print"]) expect(reads).toContain(`"${action}"`);
  });

  it("a step of its own: written before the change that comes next", () => {
    expect(between("const settleVases = useCallback(", "}, [flush")).toContain("flushPendingInteractionHistory();");
  });

  it("a length typed for a measurement by an assistant is refused as well while a value of a vase is dragged", () => {
    expect(between("const typesLength = ", "window.layerlingMeasurements({")).toMatch(/if \(typesLength\) \{[^}]*if \(vaseBeingDragged\(\)\) throw new Error\("Finish the current action before changing the design"\);/);
  });

  it("another state of the design loaded lets go of a held vase", () => {
    expect(source).toMatch(/one of the design before\.\n\s*dropVases\(true\);/);
  });

  it("a drag in the object list ends a value still in use too", () => {
    for (const name of ["moveShapeInList", "arrangeShapesInList", "addShapesToGroup", "takePartOutOfGroup"]) {
      expect(between(`const ${name} = useCallback(`, "Ref.current;"), name).toContain("settleVases(undefined, true);");
    }
  });

  it("the panel in the view works on the vase of the design, not on the step shown", () => {
    const view = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    expect(view).toContain("shape={shapeWithParametricSource(shapeInDesign ?? selectedShape)}");
    expect(view).toContain("onUpdateShape(selectedShape.id, patchFromInspector(shapeInDesign ?? selectedShape, patch, options,");
  });
});
