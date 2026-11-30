import { describe, expect, it, vi } from "vitest";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { describeHistoryStep, historyStepsAround } from "@/lib/historyStepDescription";
import { historyStepTextIn } from "@/lib/historyStepText";
import type { WorkplaneNote, WorkplaneShape } from "@/types/layerling";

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

const entry = (shapes: WorkplaneShape[], notes: WorkplaneNote[] = []) => editorHistoryEntry(shapes, [], notes);
const step = (before: WorkplaneShape[], after: WorkplaneShape[]) => describeHistoryStep(entry(before), entry(after));

describe("history step descriptions", () => {
  it("names the start of the history when there is no state before it", () => {
    expect(describeHistoryStep(undefined, entry([box()]))).toEqual({ key: "historyStep.start" });
  });

  it("names added and deleted objects", () => {
    const other = box({ id: "cyl", name: "Cylinder", kind: "cylinder" });
    expect(step([box()], [box(), other])).toEqual({ key: "historyStep.addedOne", values: { name: "Cylinder" } });
    expect(step([], [box(), other])).toEqual({ key: "historyStep.addedMany", values: { count: 2 } });
    expect(step([box(), other], [box()])).toEqual({ key: "historyStep.deletedOne", values: { name: "Cylinder" } });
  });

  it("tells moving, rotating, resizing and colouring apart", () => {
    expect(step([box()], [box({ x: 12, z: -3 })]).key).toBe("historyStep.movedOne");
    expect(step([box()], [box({ rotation: 45 })]).key).toBe("historyStep.rotatedOne");
    // A handle keeps the opposite side in place, so the centre moves with the size.
    expect(step([box()], [box({ width: 30, x: 5 })]).key).toBe("historyStep.resizedOne");
    expect(step([box()], [box({ color: "#00ff00" })]).key).toBe("historyStep.colorOne");
    // A stroke of paint, or all of it taken off, colours the body too.
    const paint = [{ mode: "fill" as const, color: "#00ff00", size: [10, 10, 10] as [number, number, number], point: [0, 10, 0] as [number, number, number], normal: [0, 1, 0] as [number, number, number], angle: 30 }];
    expect(step([box()], [box({ paint })]).key).toBe("historyStep.colorOne");
    expect(step([box({ paint })], [box()]).key).toBe("historyStep.colorOne");
    expect(step([box()], [box({ hole: true })]).key).toBe("historyStep.holeOne");
    expect(step([box({ hole: true })], [box({ hole: false })]).key).toBe("historyStep.solidOne");
    expect(step([box()], [box({ hidden: true })]).key).toBe("historyStep.hiddenOne");
    expect(step([box()], [box({ name: "Lid" })])).toEqual({ key: "historyStep.renamedOne", values: { name: "Box", newName: "Lid" } });
  });

  it("counts several objects with the same change and falls back when they differ", () => {
    const a = box({ id: "a" });
    const b = box({ id: "b" });
    expect(step([a, b], [{ ...a, x: 4 }, { ...b, x: 4 }])).toEqual({ key: "historyStep.movedMany", values: { count: 2 }, detail: { kind: "length", mm: 4 } });
    expect(step([a, b], [{ ...a, x: 4 }, { ...b, color: "#000000" }])).toEqual({ key: "historyStep.editedMany", values: { count: 2 } });
  });

  it("recognises grouping and ungrouping", () => {
    const a = box({ id: "a", name: "A" });
    const b = box({ id: "b", name: "B" });
    const group = box({ id: "g", name: "Group", kind: "group" as WorkplaneShape["kind"], groupedShapes: [a, b] });
    expect(step([a, b], [group])).toEqual({ key: "historyStep.grouped", values: { count: 2, name: "Group" } });
    expect(step([group], [a, b])).toEqual({ key: "historyStep.ungrouped", values: { name: "Group" } });
  });

  it("names what a tool laid beside a body it grouped with its cuts, not a split (a lid with magnets)", () => {
    const body = box({ id: "box-1", name: "Box" });
    const pocket = box({ id: "box-1-magnet-a", name: "Magnet pocket 1", kind: "cylinder", hole: true });
    const grouped = box({ id: "g", name: "Box", kind: "group" as WorkplaneShape["kind"], groupedShapes: [body, pocket] });
    const lid = box({ id: "box-1-lid", name: "Box lid", kind: "mesh" as WorkplaneShape["kind"] });
    expect(step([body], [grouped, lid])).toEqual({ key: "historyStep.addedOne", values: { name: "Box lid" } });
    // A box of a solid and a hole is grouped on its own first, a group deeper.
    const opening = box({ id: "box-hole", name: "Opening", hole: true });
    const inner = box({ id: "g-inner", name: "Box", kind: "group" as WorkplaneShape["kind"], groupedShapes: [body, opening] });
    const outer = box({ id: "g-outer", name: "Box", kind: "group" as WorkplaneShape["kind"], groupedShapes: [inner, pocket] });
    expect(step([body, opening], [outer, lid])).toEqual({ key: "historyStep.addedOne", values: { name: "Box lid" } });
    // A body cut in two is still a split: neither half holds the body.
    const half = (id: string) => box({ id, name: "Box half", kind: "mesh" as WorkplaneShape["kind"] });
    expect(step([body], [half("h1"), half("h2")])).toEqual({ key: "historyStep.splitOne", values: { name: "Box", count: 2 } });
  });

  it("names a change to the notes or reference points when no object changed", () => {
    const note: WorkplaneNote = { id: "n1", text: "Check this", x: 0, y: 0, z: 0 };
    const point: WorkplaneNote = { id: "p1", text: "", x: 1, y: 2, z: 3, kind: "point" };
    expect(describeHistoryStep(entry([box()]), entry([box()], [note])).key).toBe("historyStep.noteAdded");
    expect(describeHistoryStep(entry([box()]), entry([box()], [point])).key).toBe("historyStep.pointAdded");
    expect(describeHistoryStep(entry([box()], [point]), entry([box()], [{ ...point, x: 9 }])).key).toBe("historyStep.pointChanged");
  });
});

describe("history step descriptions of the editor's own steps", () => {
  const parts = () => [box({ id: "a", name: "A", x: -20 }), box({ id: "b", name: "B", x: 20, color: "#00ff00" })];
  const realGroup = () => {
    const group = groupedShape(parts());
    if (!group) throw new Error("the parts did not group");
    return { ...group, name: "Group" };
  };

  it("recognises grouping, though grouping gives every part an id of its own", () => {
    const group = realGroup();
    expect(group.groupedShapes?.map((part) => part.id)).not.toContain("a");
    expect(step(parts(), [group])).toEqual({ key: "historyStep.grouped", values: { count: 2, name: "Group" } });
  });

  it("recognises ungrouping, which gives the parts ids of their own again", () => {
    const group = realGroup();
    expect(step([group], restoreGroupedChildren(group))).toEqual({ key: "historyStep.ungrouped", values: { name: "Group" } });
  });

  it("tells Edit group and Done from ungrouping and grouping by the groups open in each state", () => {
    const group = realGroup();
    const closed = entry([group]);
    const opened = entry(restoreGroupedChildren(group));
    const open = (state: typeof closed) => (state === opened ? 1 : 0);
    expect(describeHistoryStep(closed, opened, open)).toEqual({ key: "historyStep.groupOpened", values: { name: "Group" } });
    expect(describeHistoryStep(opened, closed, open)).toEqual({ key: "historyStep.groupClosed", values: { name: "Group" } });
    expect(historyStepsAround([closed, opened], 1, open).last).toEqual({ key: "historyStep.groupOpened", values: { name: "Group" } });
  });

  it("names the tool of a new edge treatment, even when it rebuilt the body", () => {
    const treated = (kind: "fillet" | "chamfer" | "shell" | "deleteFace") => box({ edgeTreatments: [{ kind, amount: 1, edgeCount: 4 }], cadBrep: "brep", kind: "imported" as WorkplaneShape["kind"] });
    expect(step([box()], [treated("fillet")]).key).toBe("historyStep.roundedOne");
    expect(step([box()], [treated("chamfer")]).key).toBe("historyStep.chamferedOne");
    expect(step([box()], [treated("shell")]).key).toBe("historyStep.hollowedOne");
    expect(step([box()], [treated("deleteFace")]).key).toBe("historyStep.facesDeletedOne");
  });

  it("names copies as copies: Duplicate, paste and a pattern", () => {
    const source = box({ name: "Peg" });
    const copy = (id: string, x: number) => box({ id, name: "Peg", x });
    expect(step([source], [source, copy("c1", 30)])).toEqual({ key: "historyStep.duplicatedOne", values: { name: "Peg" } });
    expect(step([source], [source, copy("c1", 30), copy("c2", 60), copy("c3", 90)])).toEqual({ key: "historyStep.copiesOf", values: { count: 3, name: "Peg" } });
    const other = box({ id: "cyl", name: "Cylinder", kind: "cylinder" });
    expect(step([source, other], [source, other, copy("c1", 30), { ...other, id: "c2", x: 50 }])).toEqual({ key: "historyStep.duplicatedMany", values: { count: 2 } });
    // A copy that differs in more than its place is a new object, as one brought back from the history with its time in the name.
    expect(step([source], [source, box({ id: "c1", name: "Peg (12:32)" })])).toEqual({ key: "historyStep.addedOne", values: { name: "Peg (12:32)" } });
  });
});

describe("history step measures (#1023)", () => {
  const treated = (kind: "fillet" | "chamfer" | "shell" | "offset", amount: number) =>
    box({ edgeTreatments: [{ kind, amount, edgeCount: 4 }], cadBrep: "brep", kind: "imported" as WorkplaneShape["kind"] });

  it("gives a treatment the size it was made with", () => {
    expect(step([box()], [treated("fillet", 5)])).toMatchObject({ key: "historyStep.roundedOne", detail: { kind: "length", mm: 5 } });
    expect(step([box()], [treated("chamfer", 1.5)]).detail).toEqual({ kind: "length", mm: 1.5 });
    expect(step([box()], [treated("shell", 2)]).detail).toEqual({ kind: "length", mm: 2 });
  });

  it("gives a move its distance, a turn about one axis its angle and a resize the new size", () => {
    expect(step([box()], [box({ x: 3, z: 4 })]).detail).toEqual({ kind: "length", mm: 5 });
    expect(step([box()], [box({ rotation: 90 })]).detail).toEqual({ kind: "angle", degrees: 90 });
    expect(step([box({ rotation: 350 })], [box({ rotation: 10 })]).detail).toEqual({ kind: "angle", degrees: 20 });
    expect(step([box()], [box({ rotation: 30, rotationX: 45 })]).detail).toBeUndefined();
    expect(step([box()], [box({ width: 30, x: 5 })]).detail).toEqual({ kind: "size", mm: [30, 20, 20] });
  });

  it("shares a measure between objects only when they changed alike", () => {
    const a = box({ id: "a", name: "A" });
    const b = box({ id: "b", name: "B", x: 40 });
    expect(step([a, b], [{ ...a, x: 10 }, { ...b, x: 50 }]).detail).toEqual({ kind: "length", mm: 10 });
    expect(step([a, b], [{ ...a, x: 10 }, { ...b, x: 45 }]).detail).toBeUndefined();
  });

  it("leaves steps without one number as they were", () => {
    expect(step([box()], [box({ color: "#00ff00" })]).detail).toBeUndefined();
    expect(step([box()], [box({ name: "Lid" })]).detail).toBeUndefined();
  });

  it("prints the measure after the sentence, in millimetres for the AI tools", () => {
    expect(historyStepTextIn("en", { key: "historyStep.roundedOne", values: { name: "Box" }, detail: { kind: "length", mm: 5 } })).toBe("Rounded the edges of Box (5 mm)");
    expect(historyStepTextIn("en", { key: "historyStep.resizedOne", values: { name: "Box" }, detail: { kind: "size", mm: [30, 20, 12.5] } })).toBe("Resized Box (30 × 20 × 12.5 mm)");
    expect(historyStepTextIn("en", { key: "historyStep.rotatedOne", values: { name: "Box" }, detail: { kind: "angle", degrees: -45 } })).toBe("Rotated Box (-45°)");
    expect(historyStepTextIn("en", { key: "historyStep.colorOne", values: { name: "Box" } })).toBe("Changed the colour of Box");
  });

  // Discussion #1637: the fields used to be compared as JSON text, which took seconds for a group with
  // its parts' CAD data. The comparison by structure must tell the same changes apart.
  it("reads a step of a group carrying large data by what changed, not by the data it carries", () => {
    const part = (id: string, brep: string) => box({ id, cadBrep: brep });
    const parts = [part("a", "B".repeat(200_000)), part("b", "C".repeat(200_000))];
    const group = (name: string, x: number, brep: string) => box({ id: "grp", name, kind: "group", x, groupedShapes: parts.map((p) => ({ ...p, cadBrep: p.id === "a" ? brep : p.cadBrep })) } as Partial<WorkplaneShape>);
    const same = "B".repeat(200_000);
    expect(step([group("Group", 0, same)], [group("Lid", 0, same)])).toEqual({ key: "historyStep.renamedOne", values: { name: "Group", newName: "Lid" } });
    expect(step([group("Group", 0, same)], [group("Group", 5, same)])?.key).toBe("historyStep.movedOne");
    expect(step([group("Group", 0, same)], [group("Group", 0, `${same}x`)])?.key).toBe("historyStep.editedOne");
  });

  it("treats a missing key and one set to undefined alike, and the order of keys as no change", () => {
    expect(describeHistoryStep(entry([box({ formulas: undefined } as Partial<WorkplaneShape>)]), entry([box()])).key).toBe("historyStep.changed");
    const ordered = { a: 1, b: [1, 2] };
    const reversed = { b: [1, 2], a: 1 };
    expect(step([box({ paint: ordered } as unknown as Partial<WorkplaneShape>)], [box({ paint: reversed } as unknown as Partial<WorkplaneShape>)])).toEqual({ key: "historyStep.changed" });
  });

  it("reads the same step only once", () => {
    const before = entry([box()]);
    const after = entry([box({ name: "Lid" })]);
    expect(describeHistoryStep(before, after)).toBe(describeHistoryStep(before, after));
  });
});

// A duplicated mesh of a million triangles was written out as JSON text, twice, to see that the copy is one: past
// what the browser holds as one string, and the History view fell over (29.11.2026).
describe("a copy of a large mesh is known without writing the mesh out", () => {
  const positions = Array.from({ length: 90_000 }, (_unused, index) => (index * 7919) % 1000 / 10);
  const mesh = (overrides: Partial<WorkplaneShape> = {}) => box({
    id: "mesh-1", name: "Part", kind: "mesh",
    importedMesh: { positions, baseWidth: 20, baseDepth: 20, baseHeight: 20, triangleCount: 10_000, sourceFormat: "stl" },
    ...overrides,
  });

  it("tells a duplicate and a pattern of it, with no text of the mesh made", () => {
    const source = mesh();
    const before = entry([source]);
    const one = entry([source, mesh({ id: "mesh-2", x: 40 })]);
    const many = entry([source, mesh({ id: "mesh-2", x: 40 }), mesh({ id: "mesh-3", x: 80 }), mesh({ id: "mesh-4", x: 120 })]);
    const stringify = vi.spyOn(JSON, "stringify");
    try {
      expect(describeHistoryStep(before, one)).toEqual({ key: "historyStep.duplicatedOne", values: { name: "Part" } });
      expect(describeHistoryStep(before, many)).toEqual({ key: "historyStep.copiesOf", values: { count: 3, name: "Part" } });
      const longest = Math.max(0, ...stringify.mock.results.map((result) => (typeof result.value === "string" ? result.value.length : 0)));
      expect(longest).toBeLessThan(10_000);
    } finally {
      stringify.mockRestore();
    }
  });

  it("still tells a copy whose mesh is an equal one of its own, and an added body whose mesh differs", () => {
    const source = mesh();
    const equal = mesh({ id: "mesh-2", x: 40, importedMesh: { ...source.importedMesh!, positions: [...positions] } });
    expect(step([source], [source, equal])).toEqual({ key: "historyStep.duplicatedOne", values: { name: "Part" } });
    const other = mesh({ id: "mesh-2", x: 40, importedMesh: { ...source.importedMesh!, positions: positions.map((value, index) => (index === 4711 ? value + 1 : value)) } });
    expect(step([source], [source, other])).toEqual({ key: "historyStep.addedOne", values: { name: "Part" } });
  });

  it("tells a copy of a group by its parts, whatever ids the copy gave them", () => {
    const group = box({ id: "group-1", name: "Group", groupedShapes: [box({ id: "a" }), mesh({ id: "b", x: 5 })] });
    const copy = { ...group, id: "group-2", x: 60, groupedShapes: [box({ id: "a-copy" }), mesh({ id: "b-copy", x: 5 })] };
    expect(step([group], [group, copy])).toEqual({ key: "historyStep.duplicatedOne", values: { name: "Group" } });
    const changed = { ...copy, groupedShapes: [box({ id: "a-copy", width: 21 }), mesh({ id: "b-copy", x: 5 })] };
    expect(step([group], [group, changed])).toEqual({ key: "historyStep.addedOne", values: { name: "Group" } });
  });
});
