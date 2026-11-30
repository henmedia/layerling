import { describe, expect, it } from "vitest";
import {
  editorHistoryEntry,
  forgetStringSignatures,
  historyEntryResources,
  historyStateAt,
  hydrateEditorHistoryState,
  serializedSceneSignature,
  type EditorHistoryEntry,
} from "@/lib/editorHistory";
import { exportLylProject, importLylProject, type LylProjectExportInput } from "@/lib/lylProject";
import { placementWorkplaneIsBase, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

function box(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "box-1",
    name: "Box",
    kind: "box",
    color: "#12a4cc",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    locked: false,
    hidden: false,
    ...overrides,
  };
}

function faceAt(y: number): PlacementWorkplane {
  return { origin: { x: 0, y, z: 0 }, normal: { x: 0, y: 1, z: 0 }, xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: 1 } };
}

function exportInput(shapes: WorkplaneShape[], history: EditorHistoryEntry[], historyIndex: number, overrides: Partial<LylProjectExportInput> = {}): LylProjectExportInput {
  return {
    projectId: "project-history",
    projectName: "History",
    createdAt: 1_700_000_000_000,
    modifiedAt: 1_700_000_100_000,
    shapes,
    history,
    historyIndex,
    assets: [],
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snapGrid: DEFAULT_SNAP_GRID,
    placementElevation: 0,
    ...overrides,
  };
}

describe("workplane of earlier history steps", () => {
  const face = faceAt(20);

  it("leaves a step made on the base plate on the base plate when a later step set a face workplane", () => {
    // The second step changes nothing but the workplane.
    const stored = [editorHistoryEntry([box()], []), editorHistoryEntry([box()], [], [], face)];
    expect(stored[0].placementWorkplane).toBeUndefined();

    const hydrated = hydrateEditorHistoryState([box()], stored, 1, "unlimited", [], face);

    expect(hydrated.entries).toHaveLength(2);
    expect(hydrated.index).toBe(1);
    expect(hydrated.entries[0].placementWorkplane).toBeUndefined();
    expect(hydrated.entries[1].placementWorkplane?.origin.y).toBe(20);
    expect(hydrated.entries[0].fingerprint).not.toBe(hydrated.entries[1].fingerprint);
    expect(hydrated.entries[0].fingerprint).toBe(stored[0].fingerprint);
    expect(hydrated.entries[0].estimatedBytes).toBe(editorHistoryEntry([box()], [], [], faceAt(0)).estimatedBytes);
    // Undo reads the step before: the base plate.
    const undone = historyStateAt(hydrated.entries, 0);
    expect(undone && placementWorkplaneIsBase(undone.placementWorkplane)).toBe(true);
    expect(undone?.placementElevation).toBe(0);
  });

  it("keeps it so through a second hydration, as every save does", () => {
    const stored = [editorHistoryEntry([box({ x: 0 })], []), editorHistoryEntry([box({ x: 5 })], [], [], face), editorHistoryEntry([box({ x: 9 })], [], [], face)];
    const once = hydrateEditorHistoryState([box({ x: 9 })], stored, 2, "unlimited", [], face);
    const twice = hydrateEditorHistoryState([box({ x: 9 })], once.entries, 2, "unlimited", [], face);
    expect(twice.entries.map((entry) => entry.placementWorkplane?.origin.y)).toEqual([undefined, 20, 20]);
  });

  it("keeps the base plate of an earlier step through a stored design", async () => {
    const history = [editorHistoryEntry([box()], []), editorHistoryEntry([box()], [], [], face)];
    const bytes = await exportLylProject(exportInput([box()], history, 1, { placementWorkplane: face, placementElevation: 20 }));
    const restored = await importLylProject(bytes);

    expect(restored.history).toHaveLength(2);
    expect(restored.historyIndex).toBe(1);
    expect(restored.history[0].placementWorkplane).toBeUndefined();
    expect(restored.history[1].placementWorkplane?.origin.y).toBe(20);
    expect(restored.history[0].fingerprint).not.toBe(restored.history[1].fingerprint);
    const undone = historyStateAt(restored.history, 0);
    expect(undone && placementWorkplaneIsBase(undone.placementWorkplane)).toBe(true);

    // And once more, as the next save and the next opening would.
    const again = await importLylProject(await exportLylProject(exportInput(restored.shapes, restored.history, restored.historyIndex, { placementWorkplane: restored.placementWorkplane, placementElevation: restored.placementElevation })));
    expect(again.history[0].placementWorkplane).toBeUndefined();
    expect(again.history[1].placementWorkplane?.origin.y).toBe(20);
  });

  it("keeps the step the design stands at on the workplane given when it carries none itself", () => {
    // The step in use is read with the workplane the editor is on, or the history would not belong to the design.
    const stored = [editorHistoryEntry([box({ x: 0 })], [], [], face), editorHistoryEntry([box({ x: 5 })], [])];
    const hydrated = hydrateEditorHistoryState([box({ x: 5 })], stored, 1, "unlimited", [], faceAt(30));
    expect(hydrated.entries).toHaveLength(2);
    expect(hydrated.entries[0].placementWorkplane?.origin.y).toBe(20);
    expect(hydrated.entries[1].placementWorkplane?.origin.y).toBe(30);
  });

  it("gives every step of a history stored without workplanes the one given, as before", () => {
    const stored = [0, 5, 9].map((x) => editorHistoryEntry([box({ x })], []));
    const hydrated = hydrateEditorHistoryState([box({ x: 5 })], stored, 1, "unlimited", [], faceAt(12.5));
    expect(hydrated.entries).toHaveLength(3);
    expect(hydrated.index).toBe(1);
    expect(hydrated.entries.map((entry) => entry.placementWorkplane?.origin.y)).toEqual([12.5, 12.5, 12.5]);
    const expected = stored.map((entry) => editorHistoryEntry(entry.shapes, [], [], faceAt(12.5)).fingerprint);
    expect(hydrated.entries.map((entry) => entry.fingerprint)).toEqual(expected);
  });

  it("opens a stored design whose history carries no workplane on the height it was stored with, as before", async () => {
    const history = [editorHistoryEntry([box({ x: 0 })], []), editorHistoryEntry([box({ x: 5 })], [])];
    const restored = await importLylProject(await exportLylProject(exportInput([box({ x: 5 })], history, 1, { placementElevation: 12.5 })));
    expect(restored.history).toHaveLength(2);
    expect(restored.history.map((entry) => entry.placementWorkplane?.origin.y)).toEqual([12.5, 12.5]);
    expect(restored.placementElevation).toBe(12.5);
  });

  it("hands back the same entries of earlier steps when only the workplane in use changes", () => {
    // The editor keeps its own entries and hands the same ones to every save.
    const first = [editorHistoryEntry([box({ x: 0 })], []), editorHistoryEntry([box({ x: 3 })], []), editorHistoryEntry([box({ x: 3 })], [], [], face)];
    const saved = hydrateEditorHistoryState([box({ x: 3 })], first, 2, "unlimited", [], face);
    // The next step is made on another face.
    const other = faceAt(40);
    const second = [...first, editorHistoryEntry([box({ x: 3 })], [], [], other)];
    const savedAgain = hydrateEditorHistoryState([box({ x: 3 })], second, 3, "unlimited", [], other);
    expect(savedAgain.entries).toHaveLength(4);
    for (let index = 0; index < 3; index += 1) expect(savedAgain.entries[index]).toBe(saved.entries[index]);
    // And back on the base plate, with a step of its own.
    const base = faceAt(0);
    const third = [...second, editorHistoryEntry([box({ x: 3 })], [], [], base)];
    const savedThird = hydrateEditorHistoryState([box({ x: 3 })], third, 4, "unlimited", [], base);
    for (let index = 0; index < 4; index += 1) expect(savedThird.entries[index]).toBe(savedAgain.entries[index]);
    expect(savedThird.entries[4].placementWorkplane).toBeUndefined();
    // One more step on the base plate: the one before it is no longer the one in use, and stays the same entry.
    const fourth = [...third, editorHistoryEntry([box({ x: 8 })], [], [], base)];
    const savedFourth = hydrateEditorHistoryState([box({ x: 8 })], fourth, 5, "unlimited", [], base);
    for (let index = 0; index < 5; index += 1) expect(savedFourth.entries[index]).toBe(savedThird.entries[index]);
    expect(savedFourth.entries.map((entry) => entry.placementWorkplane?.origin.y)).toEqual([undefined, undefined, 20, 40, undefined, undefined]);
  });

  it("keeps a history read without a workplane as it is stored", () => {
    const stored = [editorHistoryEntry([box({ x: 0 })], []), editorHistoryEntry([box({ x: 5 })], [], [], face)];
    const hydrated = hydrateEditorHistoryState([box({ x: 5 })], stored, 1);
    expect(hydrated.entries.map((entry) => entry.placementWorkplane?.origin.y)).toEqual([undefined, 20]);
    expect(hydrated.entries.map((entry) => entry.estimatedBytes)).toEqual(stored.map((entry) => entry.estimatedBytes));
  });
});

describe("fingerprints of exact bodies' text", () => {
  // The hash a text is known by, written out again here.
  function textFingerprint(text: string) {
    let hashA = 2166136261;
    let hashB = 5381;
    for (let index = 0; index < text.length; index += 1) {
      const code = text.charCodeAt(index);
      hashA = Math.imul(hashA ^ code, 16777619);
      hashB = Math.imul(hashB, 33) ^ code;
    }
    return `${text.length}:${hashA >>> 0}:${hashB >>> 0}`;
  }

  function brep(index: number, length = 300) {
    let text = `ISO-10303-21;body ${index};`;
    while (text.length < length) text += `#${text.length}=CARTESIAN_POINT('',(${index}.${text.length},0.,1.));`;
    return text;
  }

  function scene(count: number) {
    return Array.from({ length: count }, (_unused, index) => box({ id: `body-${index}`, x: index, cadBrep: brep(index, 300 + index) }));
  }

  /** How many characters of texts of at least `minLength` are read while `run` works. */
  function charactersRead(minLength: number, run: () => void, maxLength = 1000) {
    const original = String.prototype.charCodeAt;
    let count = 0;
    String.prototype.charCodeAt = function counted(this: string, position: number) {
      if (this.length >= minLength && this.length < maxLength) count += 1;
      return original.call(this, position);
    };
    try {
      run();
    } finally {
      String.prototype.charCodeAt = original;
    }
    return count;
  }

  it("names each text by its length and its two hashes, however many a scene holds", () => {
    forgetStringSignatures();
    const shapes = scene(150);
    for (let round = 0; round < 3; round += 1) {
      const { resources } = historyEntryResources(shapes);
      expect(resources.size).toBe(150);
      shapes.forEach((shape) => {
        const text = shape.cadBrep as string;
        expect(resources.get(`cadBrep:${textFingerprint(text)}`)).toBe(text.length * 2);
      });
    }
  });

  it("gives a scene the same signature whether its texts are known or not", () => {
    forgetStringSignatures();
    const shapes = scene(150);
    const cold = serializedSceneSignature(shapes);
    const warm = serializedSceneSignature(shapes);
    const reversed = serializedSceneSignature([...shapes].reverse());
    forgetStringSignatures();
    expect(serializedSceneSignature(shapes)).toEqual(cold);
    expect(warm).toEqual(cold);
    expect(reversed.estimatedBytes).toBe(cold.estimatedBytes);
    expect(reversed.fingerprint).not.toBe(cold.fingerprint);
    // A body moved leaves its text, and the size counted for the scene, as they were.
    const moved = shapes.map((shape, index) => (index === 7 ? { ...shape, x: 123 } : shape));
    const movedSignature = serializedSceneSignature(moved);
    expect(movedSignature.fingerprint).not.toBe(cold.fingerprint);
    expect(Math.abs(movedSignature.estimatedBytes - cold.estimatedBytes)).toBeLessThan(16);
  });

  it("does not read the texts of a scene of many exact bodies again on the next change", () => {
    forgetStringSignatures();
    const shapes = scene(150);
    const total = shapes.reduce((sum, shape) => sum + (shape.cadBrep as string).length, 0);
    expect(charactersRead(300, () => serializedSceneSignature(shapes))).toBe(total);
    const moved = shapes.map((shape, index) => (index === 7 ? { ...shape, x: 123 } : shape));
    expect(charactersRead(300, () => serializedSceneSignature(moved))).toBe(0);
    expect(charactersRead(300, () => historyEntryResources(moved))).toBe(0);
    // Forgotten with the design they belonged to, they are read once more.
    forgetStringSignatures();
    expect(charactersRead(300, () => serializedSceneSignature(moved))).toBe(total);
  });

  it("keeps the texts of a few very large bodies known, as it always did", () => {
    forgetStringSignatures();
    // Three texts of 17 million characters: more together than the budget of 48 * 1024 * 1024.
    const length = 17_000_000;
    const shapes = [0, 1, 2].map((index) => box({ id: `large-${index}`, cadBrep: `${index}`.repeat(length) }));
    expect(length * 3).toBeGreaterThan(48 * 1024 * 1024);
    const first = serializedSceneSignature(shapes);
    const moved = shapes.map((shape, index) => (index === 1 ? { ...shape, x: 5 } : shape));
    expect(charactersRead(length, () => serializedSceneSignature(moved), length + 1)).toBe(0);
    expect(serializedSceneSignature(shapes)).toEqual(first);
    forgetStringSignatures();
  });
});
