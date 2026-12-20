import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { objectStepShown, objectStepTouch } from "@/lib/historyObjectSteps";
import type { WorkplaneShape } from "@/types/layerling";

function box(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "box-1",
    name: "Box",
    kind: "box",
    color: "#d41721",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    locked: false,
    hidden: false,
    ...overrides,
  };
}

const other = (overrides: Partial<WorkplaneShape> = {}) => box({ id: "other", name: "Other", ...overrides });
const entry = (shapes: WorkplaneShape[]) => editorHistoryEntry(shapes, []);
const touch = (before: WorkplaneShape[], after: WorkplaneShape[], ids: string[] = ["box-1"]) => objectStepTouch(entry(before), entry(after), ids);

describe("the steps of single objects in the History view (Discussion #2349)", () => {
  it("leaves out a step that only changed another object", () => {
    expect(touch([box(), other()], [box(), other({ x: 30 })])).toBeNull();
    expect(touch([box(), other()], [box(), other({ color: "#00aa00" })])).toBeNull();
  });

  it("tells a move or a turn from a change of settings", () => {
    expect(touch([box()], [box({ x: 12 })])).toEqual({ added: false, removed: false, moved: true, settings: false });
    expect(touch([box()], [box({ rotation: 45 })])).toEqual({ added: false, removed: false, moved: true, settings: false });
    expect(touch([box()], [box({ elevation: 5 })])?.moved).toBe(true);
    expect(touch([box()], [box({ color: "#00aa00" })])).toEqual({ added: false, removed: false, moved: false, settings: true });
    expect(touch([box()], [box({ name: "Lid" })])?.settings).toBe(true);
  });

  it("calls a resize from a handle both: it changes the size and moves the centre", () => {
    expect(touch([box()], [box({ width: 30, x: 5 })])).toEqual({ added: false, removed: false, moved: true, settings: true });
  });

  it("does not count a rebuilt B-Rep that only follows a move as a change of settings", () => {
    const before = box({ cadBrepFrame: { origin: [0, 0, 0] } } as Partial<WorkplaneShape>);
    const after = box({ x: 4, cadBrepFrame: { origin: [4, 0, 0] } } as Partial<WorkplaneShape>);
    expect(touch([before], [after])).toEqual({ added: false, removed: false, moved: true, settings: false });
  });

  it("sees an object made or deleted, and a part inside a group", () => {
    expect(touch([other()], [other(), box()])).toEqual({ added: true, removed: false, moved: false, settings: false });
    expect(touch([box(), other()], [other()])).toEqual({ added: false, removed: true, moved: false, settings: false });
    const part = (overrides: Partial<WorkplaneShape> = {}) => box({ id: "part", name: "Part", ...overrides });
    const group = (parts: WorkplaneShape[]) => box({ id: "group", name: "Group", kind: "group", groupedShapes: parts } as Partial<WorkplaneShape>);
    expect(touch([group([part()])], [group([part({ width: 9 })])], ["part"])?.settings).toBe(true);
    expect(touch([group([part()])], [group([part()])], ["part"])).toBeNull();
  });

  it("looks at several picked objects together and at none as nothing", () => {
    expect(touch([box(), other()], [box(), other({ x: 30 })], ["box-1", "other"])?.moved).toBe(true);
    expect(touch([box()], [box({ x: 12 })], [])).toBeNull();
    expect(objectStepTouch(undefined, entry([box()]), ["box-1"])).toBeNull();
  });

  it("stays quick when a group with a thousand parts is opened and all of them are picked", () => {
    const parts = Array.from({ length: 1000 }, (_, index) => box({ id: `part-${index}`, name: `Part ${index}`, x: index }));
    const group = (list: WorkplaneShape[]) => box({ id: "group", name: "Group", kind: "group", groupedShapes: list } as Partial<WorkplaneShape>);
    const entries = Array.from({ length: 100 }, (_, step) => entry([group(parts.map((part, index) => (index === step ? { ...part, color: "#00aa00" } : part)))]));
    const ids = parts.map((part) => part.id);
    const started = performance.now();
    const touches = entries.map((after, step) => objectStepTouch(entries[step - 1], after, ids));
    const took = performance.now() - started;
    expect(touches.slice(1).every((touch) => touch?.settings === true)).toBe(true);
    // Every lookup walked the whole tree before (1.5 s); with one index per state it is a few milliseconds.
    expect(took).toBeLessThan(1000);
  });

  it("filters the list: all, the object's steps, only its moves, only its other changes", () => {
    const moved = { added: false, removed: false, moved: true, settings: false };
    const changed = { added: false, removed: false, moved: false, settings: true };
    const made = { added: true, removed: false, moved: false, settings: false };
    expect(objectStepShown("all", null)).toBe(true);
    expect(objectStepShown("object", null)).toBe(false);
    expect(objectStepShown("object", moved)).toBe(true);
    expect(objectStepShown("moves", moved)).toBe(true);
    expect(objectStepShown("moves", changed)).toBe(false);
    expect(objectStepShown("settings", changed)).toBe(true);
    expect(objectStepShown("settings", moved)).toBe(false);
    // The step that made or deleted an object belongs to its settings, not to its moves.
    expect(objectStepShown("settings", made)).toBe(true);
    expect(objectStepShown("moves", made)).toBe(false);
  });
});
