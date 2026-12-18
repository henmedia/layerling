import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { appendEditorHistorySnapshot, type EditorHistoryEntry } from "@/lib/editorHistory";
import type { WorkplaneShape } from "@/types/layerling";

const editor = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function callback(name: string) {
  const start = editor.indexOf(`const ${name} = useCallback(`);
  expect(start, name).toBeGreaterThan(-1);
  const end = editor.indexOf("\n  const ", start + 10);
  return editor.slice(start, end === -1 ? undefined : end);
}

function mcpBranch(action: string) {
  const start = editor.indexOf(`if (command.action === "${action}")`);
  expect(start, action).toBeGreaterThan(-1);
  const end = editor.indexOf('if (command.action === "', start + 30);
  return editor.slice(start, end === -1 ? undefined : end);
}

function fakeEntry(fingerprint: string, width: number, withLid = false): EditorHistoryEntry {
  const body = { id: "body-1", kind: "cylinder", width, depth: width, height: 40 } as WorkplaneShape;
  const shapes = withLid ? [body, { id: "lid-1", kind: "imported", width, depth: width, height: 10 } as WorkplaneShape] : [body];
  return {
    fingerprint,
    shapes,
    selectedIds: [shapes[shapes.length - 1].id],
    notes: [],
    placementWorkplane: null,
    placementElevation: 0,
    createdAt: 0,
  };
}

describe("audit gp14-13: make_lid with fitNeck merges undo step and rolls back fit on failure", () => {
  it("makeLid and changeLid accept amendNewest and forward it to commitShapes", () => {
    const makeLidBody = callback("makeLid");
    expect(makeLidBody).toMatch(/stillWanted:\s*\(\)\s*=>\s*boolean\s*=\s*\(\)\s*=>\s*true,\s*amendNewest\s*=\s*false/);
    expect(makeLidBody).toContain("commitShapes(toPlateMiddle(list, targets, [lid]), lid.id, said, undefined, amendNewest);");
    expect(makeLidBody).toContain("commitShapes(toPlateMiddle(list, [body], [lid, ...loose]), lid.id, said, undefined, amendNewest);");

    const changeLidBody = callback("changeLid");
    expect(changeLidBody).toMatch(/stillWanted:\s*\(\)\s*=>\s*boolean\s*=\s*\(\)\s*=>\s*true,\s*amendNewest\s*=\s*false/);
    expect(changeLidBody).toContain("return makeLid(given, targets, undefined, stillWanted, amendNewest);");
    expect(changeLidBody).toContain("commitShapes(shapes, old.id, next.insert === \"remade\" ? `${next.last.message} ${t(\"status.insertRemade\")}` : next.last.message, undefined, amendNewest);");
  });

  it("make_lid threads amendNewest into changeLid only when fitBodyToNeck added a step, and rolls back fit on failure", () => {
    const branch = mcpBranch("make_lid");
    expect(branch).toContain("fitBodyToNeck(targets[0], threadStandard)");
    // Passes amend flag (whether fitBodyToNeck committed a step) to changeLid.
    expect(branch).toMatch(/changeLid\(\{[\s\S]*?\},\s*targets,\s*undefined,\s*fitCommitted\)/);
    // Rolls back the fit step on failure (and trims the abandoned redo entry).
    expect(branch).toContain("applyHistoryIndex(historyRef.current, index, index - 1)");
    expect(branch).toContain("historyRef.current.slice(0, index)");
    // Only appends the "(The body was fitted to the neck first, ...)" note when rollback did not run.
    expect(branch).toMatch(/!rolledBack\s*&&\s*fittedToNeck\s*!==\s*null/);
  });

  it("panel fitLidNeck and applyLidTool stay separate user steps", () => {
    const applyBody = callback("applyLidTool");
    expect(applyBody).toContain("changeLid(lidPanelAsk(options), targets, stillWanted)");
    expect(applyBody).not.toContain("fitBodyToNeck");
  });

  it("history snapshot with replaceCurrent=true collapses fit + lid into one undo step", () => {
    const initial = [fakeEntry("fp-before", 40, false)];
    const fitted = appendEditorHistorySnapshot(initial, 0, fakeEntry("fp-fit", 28, false), 50, 100, false);
    expect(fitted.entries).toHaveLength(2);
    expect(fitted.index).toBe(1);

    const withLid = appendEditorHistorySnapshot(fitted.entries, fitted.index, fakeEntry("fp-lid", 28, true), 50, 200, true);
    expect(withLid.entries).toHaveLength(2);
    expect(withLid.index).toBe(1);
    expect(withLid.entries[0].fingerprint).toBe("fp-before");
    expect(withLid.entries[1].fingerprint).toBe("fp-lid");
  });
});

describe("Audit gp14-13 (review): the fit is only taken back while it is the newest step", () => {
  it("checks that no step was made after the fit before trimming the history", () => {
    const body = editor.slice(editor.indexOf("const rollbackFit = () => {"), editor.indexOf("let result: Awaited<ReturnType<typeof changeLid>>;"));
    expect(body).toContain("index !== historyRef.current.length - 1");
  });
});
