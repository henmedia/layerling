// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { editorEditKeysHeld, editorKeysHeld } from "@/lib/editorKeyTargets";
import { runCustomShortcutKey, writeCustomShortcuts } from "@/lib/customShortcuts";

/*
 * Audit gp17-08: the presentation gives the editor back "as it was" (guide, chapter 1). It took the selection away on
 * the way in, and with it an open tool (the fillet panel and its picked edges). Now the selection stays and only its
 * display is hidden, and the keys that edit (Delete, arrows, Ctrl+A, Ctrl+D, a tool's letter, a key of one's own) do
 * nothing while the presentation is on, so the hidden selection is neither deleted nor moved.
 */
const source = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

afterEach(() => {
  document.documentElement.removeAttribute("data-view-mode");
  writeCustomShortcuts({});
});

describe("the presentation keeps the selection and holds the editing keys (audit gp17-08)", () => {
  it("holds the editing keys in the presentation only", () => {
    expect(editorEditKeysHeld()).toBe(false);
    document.documentElement.setAttribute("data-view-mode", "preview");
    expect(editorEditKeysHeld()).toBe(false);
    document.documentElement.setAttribute("data-view-mode", "presentation");
    expect(editorEditKeysHeld()).toBe(true);
    // The view's own keys (Esc, the view keys, T, the camera) are not held.
    expect(editorKeysHeld()).toBe(false);
  });

  it("runs a key of one's own in the presentation only for the views", () => {
    let ran = "";
    const commands = () => [
      { id: "delete", enabled: true, run: () => { ran = "delete"; } },
      { id: "view-presentation", enabled: true, run: () => { ran = "view"; } },
    ];
    writeCustomShortcuts({ delete: { combo: "X", label: "Delete" }, "view-presentation": { combo: "Y", label: "Presentation" } });
    document.documentElement.setAttribute("data-view-mode", "presentation");
    const press = (key: string) => {
      const event = new KeyboardEvent("keydown", { key, code: `Key${key}`, cancelable: true });
      Object.defineProperty(event, "target", { value: document.body });
      return runCustomShortcutKey(event, commands, { allowed: (id) => id === "view-preview" || id === "view-presentation" || !editorEditKeysHeld() });
    };
    expect(press("x")).toBe(false);
    expect(ran).toBe("");
    expect(press("y")).toBe(true);
    expect(ran).toBe("view");
  });

  it("keeps the selection in the editor and hides it in the view", () => {
    const editor = source("apps/web/src/components/LayerlingEditor.tsx");
    const effect = editor.slice(editor.indexOf("const display = window.layerlingWorkplaneDisplay;") - 200, editor.indexOf("const display = window.layerlingWorkplaneDisplay;") + 400);
    expect(effect).not.toContain("setSelectedIds([])");
    expect(editor).toContain('const presentationOn = viewMode.mode === "presentation";');
    // The view gets the design as it is: no selection, no tool's preview, no picked edges.
    expect(editor).toContain("shapes={historyView.shapes ?? (presentationOn ? shapes : viewportShapes)}");
    expect(editor).toContain("selectedIds={historyViewState || presentationOn ? [] : selectedIds}");
    expect(editor).toContain("modifierEdges={presentationOn ? NO_MODIFIER_EDGES : modifierDisplayEdges}");
    expect(editor).toContain("selectedModifierEdgeIds={presentationOn ? NO_EDGE_IDS : edgeModifier?.selectedEdgeIds ?? NO_EDGE_IDS}");
  });

  it("guards every editing key handler with the presentation's hold", () => {
    const editor = source("apps/web/src/components/LayerlingEditor.tsx");
    // The editor's own keys, the split's and the edge tool's (Enter would apply the hidden fillet).
    expect(editor.match(/if \(editorEditKeysHeld\(\)\) return;/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
    const toolbar = source("apps/web/src/components/workplane/SecondaryToolbar.tsx");
    expect(toolbar).toContain("allowed: (id) => id === \"view-preview\" || id === \"view-presentation\" || !editorEditKeysHeld()");
    expect(toolbar).toContain("if (editorEditKeysHeld()) return;");
    const viewport = source("apps/web/src/components/WorkplaneViewport.tsx");
    expect(viewport).toContain("const editsHeld = editorEditKeysHeld();");
  });
});
