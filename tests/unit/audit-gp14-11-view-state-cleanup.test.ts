import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as sectionMeasure from "@/lib/sectionMeasure";

const root = path.resolve(__dirname, "../..");
const read = (rel: string) => readFileSync(path.join(root, rel), "utf8");

describe("audit gp14-11: view state cleanup after structural changes", () => {
  it("sectionMeasureShapesChanged detects deleted, added, or modified shapes while ignoring pure selection re-renders", () => {
    const fn = (sectionMeasure as Record<string, unknown>).sectionMeasureShapesChanged as
      | ((prev: readonly unknown[], next: readonly unknown[]) => boolean)
      | undefined;
    expect(typeof fn).toBe("function");
    const box = { id: "a", x: 0 };
    const cyl = { id: "b", x: 20 };
    expect(fn!([box, cyl], [box, cyl])).toBe(false);
    expect(fn!([box, cyl], [box])).toBe(true);
    expect(fn!([box], [box, cyl])).toBe(true);
    expect(fn!([box, cyl], [{ ...box, x: 5 }, cyl])).toBe(true);

    const viewport = read("apps/web/src/components/WorkplaneViewport.tsx");
    expect(viewport).toContain("sectionMeasureShapesChanged(");
  });

  it("LayerlingEditor clears layFlatPickMode when selection empties, locks, or plate/project changes", () => {
    const editor = read("apps/web/src/components/LayerlingEditor.tsx");
    const emptyBlock = editor.indexOf("if (selectedShapes.length === 0) {");
    expect(emptyBlock).toBeGreaterThan(-1);
    const emptySlice = editor.slice(emptyBlock, emptyBlock + 420);
    expect(emptySlice).toContain("setLayFlatPickMode(false);");

    const plateSwitch = editor.indexOf("setAlignFramePickMode(false);\n  }, [projectId, buildPlates.active]);");
    const plateSwitchWithLayFlat = editor.indexOf("setLayFlatPickMode(false);\n  }, [projectId, buildPlates.active]);");
    expect(plateSwitch).toBe(-1);
    expect(plateSwitchWithLayFlat).toBeGreaterThan(-1);
  });

  it("WorkplaneViewport and SketchWorkspace clear editingNoteId when the edited note is removed or undone", () => {
    const viewport = read("apps/web/src/components/WorkplaneViewport.tsx");
    const sketch = read("apps/web/src/components/SketchWorkspace.tsx");
    expect(viewport).toContain("if (editingNoteId && !notes.some((note) => note.id === editingNoteId)) setEditingNoteId(null);");
    expect(sketch).toContain("if (editingNoteId && !(notes ?? []).some((note) => note.id === editingNoteId)) setEditingNoteId(null);");
  });
});

import { sectionMeasureShapesChanged as cutChanged } from "@/lib/sectionMeasure";

describe("Audit gp14-11: a section measurement stays when only colour, name or lock change", () => {
  const a = { id: "a", kind: "box", width: 20, color: "#ff0000", name: "Box" };
  const b = { id: "b", kind: "cylinder", width: 10, color: "#00ff00", name: "Cylinder" };
  it("keeps it for a recolour, a rename or a lock", () => {
    expect(cutChanged([a, b], [{ ...a, color: "#0000ff" }, b])).toBe(false);
    expect(cutChanged([a, b], [{ ...a, name: "Lid" }, b])).toBe(false);
    expect(cutChanged([a, b], [a, { ...b, locked: true }])).toBe(false);
  });
  it("clears it when a body changes size, is hidden or goes", () => {
    expect(cutChanged([a, b], [{ ...a, width: 30 }, b])).toBe(true);
    expect(cutChanged([a, b], [{ ...a, hidden: true }, b])).toBe(true);
    expect(cutChanged([a, b], [a])).toBe(true);
  });
});
