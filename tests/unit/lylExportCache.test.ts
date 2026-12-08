import { AsyncZipDeflate, ZipDeflate } from "fflate";
import { afterEach, describe, expect, it, vi } from "vitest";
import { forgetDeflatedProjectEntries } from "@/lib/boundedProjectZip";
import { editorHistoryEntry, hydrateEditorHistoryState, type EditorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, forgetProjectPackingCaches, importLylProject, type LylProjectExportInput } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

function box(id: string, x: number, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#12a4cc",
    x,
    z: 2,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 18,
    height: 16,
    rotation: 0,
    locked: false,
    hidden: false,
    ...overrides,
  };
}

/** A history of states that each differ from the one before, the way undo steps do. */
function history(): { entries: EditorHistoryEntry[]; shapes: WorkplaneShape[] } {
  const entries: EditorHistoryEntry[] = [];
  let shapes: WorkplaneShape[] = [];
  for (let step = 0; step < 6; step += 1) {
    shapes = [...shapes, box(`box-${step}`, step * 25, step === 3 ? { cadBrep: "BREP-TEXT-OF-A-BODY\nsecond line" } : {})];
    entries.push(editorHistoryEntry(shapes, [shapes[shapes.length - 1].id], [], undefined, 1_700_000_000_000 + step));
  }
  return { entries, shapes };
}

function exportInput(entries: EditorHistoryEntry[], shapes: WorkplaneShape[]): LylProjectExportInput {
  return {
    projectId: "project-cache",
    projectName: "Cache check",
    createdAt: 1_700_000_000_000,
    modifiedAt: 1_700_000_100_000,
    shapes,
    history: entries,
    historyIndex: entries.length - 1,
    assets: [],
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snapGrid: DEFAULT_SNAP_GRID,
    placementElevation: 0,
    compressionLevel: 1,
  };
}

afterEach(() => vi.restoreAllMocks());

describe("exporting a project again", () => {
  // #1794: every autosave deflated every mesh and exact body of an imported assembly again, on the page's thread.
  it("deflates only the project file when a part was moved, and gives the package a save from nothing gives", async () => {
    const part = (index: number): WorkplaneShape => box(`part-${index}`, index, {
      importedMesh: {
        positions: Array.from({ length: 900 }, (_unused, at) => (at * 7 + index) % 31),
        baseWidth: 20,
        baseDepth: 18,
        baseHeight: 16,
        triangleCount: 100,
        sourceFormat: "step",
        brepStep: `ISO-10303-21; part ${index}; ${"#1=CARTESIAN_POINT('',(0.,1.,2.)); ".repeat(40)}`,
      },
    });
    const parts = Array.from({ length: 12 }, (_unused, index) => part(index));
    const before = [...parts, box("lid", 0)];
    const after = [...parts, box("lid", 5)];
    const entries = [editorHistoryEntry(before, [], [], undefined, 1_700_000_000_000)];
    await exportLylProject(exportInput(entries, before));
    const moved = [...entries, editorHistoryEntry(after, ["lid"], [], undefined, 1_700_000_000_001)];
    const onThread = vi.spyOn(ZipDeflate.prototype, "push");
    const offThread = vi.spyOn(AsyncZipDeflate.prototype, "push");
    const saved = await exportLylProject(exportInput(moved, after));
    expect(onThread.mock.calls.length + offThread.mock.calls.length).toBe(1);
    forgetDeflatedProjectEntries();
    const fresh = await exportLylProject(exportInput(structuredClone(moved), structuredClone(after)));
    expect(Buffer.from(saved).equals(Buffer.from(fresh))).toBe(true);
    const reopened = await importLylProject(saved);
    expect(reopened.shapes.find((shape) => shape.id === "lid")?.x).toBe(5);
    expect(reopened.shapes[0].importedMesh?.brepStep).toBe(parts[0].importedMesh?.brepStep);
  });

  it("gives the same package when the history was seen before as when it is new", async () => {
    const { entries, shapes } = history();
    const first = await exportLylProject(exportInput(entries, shapes));
    // The same entry objects: every state now comes from what the first export remembered.
    const again = await exportLylProject(exportInput(entries, shapes));
    // Copies of everything: nothing can be remembered, so every state is built from scratch.
    const fresh = await exportLylProject(exportInput(structuredClone(entries), structuredClone(shapes)));
    expect(Buffer.from(again).equals(Buffer.from(first))).toBe(true);
    expect(Buffer.from(fresh).equals(Buffer.from(first))).toBe(true);
  });

  // After an undo the active state is one kept from an earlier save; its indexes are kept with it instead of parsed again.
  it("gives the same package after an undo whether the active state was kept or is new", async () => {
    const { entries, shapes } = history();
    const undone = { ...exportInput(entries, shapes), historyIndex: 3, shapes: entries[3].shapes };
    await exportLylProject(exportInput(entries, shapes));
    const first = await exportLylProject(undone);
    const again = await exportLylProject(undone);
    const fresh = await exportLylProject({ ...undone, history: structuredClone(entries), shapes: structuredClone(entries[3].shapes) });
    expect(Buffer.from(again).equals(Buffer.from(first))).toBe(true);
    expect(Buffer.from(fresh).equals(Buffer.from(first))).toBe(true);
    const restored = await importLylProject(again);
    expect(restored.shapes.map((shape) => shape.id)).toEqual(["box-0", "box-1", "box-2", "box-3"]);
  });

  // An autosave walks the bodies of a state in the same order each time; seven or more exact bodies used to push each other out.
  it("keeps the exact bodies of a design with many of them in one package as before", async () => {
    const many = Array.from({ length: 12 }, (_, index) => box(`exact-${index}`, index * 25, { cadBrep: `BREP-${index}\n${"x".repeat(200)}` }));
    const entries = [editorHistoryEntry(many, [], [], undefined, 1_700_000_000_000)];
    const first = await exportLylProject(exportInput(entries, many));
    const fresh = await exportLylProject(exportInput(structuredClone(entries), structuredClone(many)));
    expect(Buffer.from(fresh).equals(Buffer.from(first))).toBe(true);
    const restored = await importLylProject(first);
    expect(restored.shapes.map((shape) => shape.cadBrep?.slice(0, 7))).toEqual(many.map((shape) => shape.cadBrep?.slice(0, 7)));
  });

  it("picks up a new state added after the last export and keeps the old ones intact", async () => {
    const { entries, shapes } = history();
    await exportLylProject(exportInput(entries, shapes));
    const grown = [...shapes, box("box-late", 400)];
    const moreEntries = [...entries, editorHistoryEntry(grown, ["box-late"], [], undefined, 1_700_000_000_099)];
    const exported = await exportLylProject(exportInput(moreEntries, grown));
    const restored = await importLylProject(exported);
    expect(restored.history).toHaveLength(7);
    expect(restored.shapes.map((shape) => shape.id)).toEqual(grown.map((shape) => shape.id));
    // An old state still has its own shapes.
    expect(restored.history[2].shapes.map((shape) => shape.id)).toEqual(["box-0", "box-1", "box-2"]);
    expect(restored.history[3].shapes[3].cadBrep).toBe("BREP-TEXT-OF-A-BODY\nsecond line");
    expect(restored.history[4].shapes[3].cadBrep).toBe("BREP-TEXT-OF-A-BODY\nsecond line");
  });

  it("notices a changed workplane for an entry that takes the current one", () => {
    const { entries, shapes } = history();
    const flat = hydrateEditorHistoryState(shapes, entries, entries.length - 1, "unlimited", []);
    const raised = hydrateEditorHistoryState(shapes, entries, entries.length - 1, "unlimited", [], {
      kind: "surface",
      origin: { x: 0, y: 10, z: 0 },
      normal: { x: 0, y: 1, z: 0 },
      elevation: 10,
    } as never);
    // Without a workplane of its own an entry takes the current one, so the two results differ.
    expect(flat.entries[0]).not.toBe(raised.entries[0]);
    // With the same inputs a repeated call hands back the remembered entries.
    const again = hydrateEditorHistoryState(shapes, entries, entries.length - 1, "unlimited", []);
    expect(again.entries[0]).toBe(flat.entries[0]);
  });
});

// What packing keeps of an encoded body must not outlive a failure, and one very large body must not cost the others their place.
describe("what packing remembers of an encoded body", () => {
  const at = 1_700_000_000_000;
  const outOfMemory = () => new RangeError("Array buffer allocation failed");

  /** Counts how often each text is encoded, and lets one text fail the first time. */
  function watchTextEncoding(failOnce?: string) {
    const encode = TextEncoder.prototype.encode;
    const counts = new Map<string, number>();
    let failed = false;
    vi.spyOn(TextEncoder.prototype, "encode").mockImplementation(function (this: TextEncoder, input?: string) {
      const text = input ?? "";
      counts.set(text, (counts.get(text) ?? 0) + 1);
      if (text === failOnce && !failed) {
        failed = true;
        throw outOfMemory();
      }
      return encode.call(this, text);
    });
    return counts;
  }

  it("saves again after the text of an exact body could not be encoded once", async () => {
    const text = `BREP-FAILS-ONCE\n${"y".repeat(300)}`;
    const shapes = [box("exact", 0, { cadBrep: text })];
    const entries = [editorHistoryEntry(shapes, [], [], undefined, at)];
    watchTextEncoding(text);
    await expect(exportLylProject(exportInput(entries, shapes))).rejects.toThrow("Array buffer allocation failed");
    const saved = await exportLylProject(exportInput(entries, shapes));
    expect((await importLylProject(saved)).shapes[0].cadBrep).toBe(text);
  });

  it("saves again after the display edges of a body could not be encoded once", async () => {
    const edges = [{ points: [0, 0, 0, 10, 0, 0] }, { points: [10, 0, 0, 10, 10, 0] }];
    const shapes = [box("edged", 0, { cadBrep: "BREP-WITH-EDGES\nline", cadDisplayEdges: edges })];
    const entries = [editorHistoryEntry(shapes, [], [], undefined, at)];
    const setFloat64 = DataView.prototype.setFloat64;
    let failed = false;
    vi.spyOn(DataView.prototype, "setFloat64").mockImplementation(function (this: DataView, ...args: Parameters<DataView["setFloat64"]>) {
      if (!failed) {
        failed = true;
        throw outOfMemory();
      }
      return setFloat64.apply(this, args);
    });
    await expect(exportLylProject(exportInput(entries, shapes))).rejects.toThrow("Array buffer allocation failed");
    const saved = await exportLylProject(exportInput(entries, shapes));
    expect((await importLylProject(saved)).shapes[0].cadDisplayEdges).toEqual(edges);
  });

  it("keeps a body encoded for the next save when an abandoned encoding of it fails late", async () => {
    const text = `BREP-HASHED-TWICE\n${"z".repeat(300)}`;
    const shapes = [box("exact", 0, { cadBrep: text })];
    const entries = [editorHistoryEntry(shapes, [], [], undefined, at)];
    const subtle = globalThis.crypto.subtle;
    const digest = subtle.digest.bind(subtle);
    let failFirst: (() => void) | undefined;
    let reached: (() => void) | undefined;
    const firstReached = new Promise<void>((resolve) => { reached = resolve; });
    vi.spyOn(subtle, "digest").mockImplementation((algorithm, data) => {
      if (!failFirst && (data as ArrayBuffer).byteLength === text.length) {
        return new Promise<ArrayBuffer>((_resolve, reject) => {
          failFirst = () => reject(new Error("digest failed"));
          reached?.();
        });
      }
      return digest(algorithm, data);
    });
    const abandoned = exportLylProject(exportInput(entries, shapes));
    const abandonedFailed = expect(abandoned).rejects.toThrow("digest failed");
    await firstReached;
    // Another design is opened and this one again while the first save still hashes.
    forgetProjectPackingCaches();
    await exportLylProject(exportInput(entries, shapes));
    failFirst?.();
    await abandonedFailed;
    const counts = watchTextEncoding();
    const moved = [box("exact", 5, { cadBrep: text })];
    await exportLylProject(exportInput([...entries, editorHistoryEntry(moved, [], [], undefined, at + 1)], moved));
    expect(counts.get(text) ?? 0).toBe(0);
  });

  it("keeps the small bodies encoded beside one larger than the whole budget", async () => {
    forgetProjectPackingCaches();
    const huge = `BREP-HUGE\n${"h".repeat(48 * 1024 * 1024)}`;
    const small = Array.from({ length: 3 }, (_, index) => `BREP-SMALL-${index}\n${"s".repeat(200)}`);
    const bodies = (x: number) => [
      ...small.map((cadBrep, index) => box(`small-${index}`, index * 25, { cadBrep })),
      box("huge", 100, { cadBrep: huge }),
      box("lid", x),
    ];
    const before = bodies(0);
    const entries = [editorHistoryEntry(before, [], [], undefined, at)];
    await exportLylProject(exportInput(entries, before));
    const counts = watchTextEncoding();
    const after = bodies(5);
    const saved = await exportLylProject(exportInput([...entries, editorHistoryEntry(after, ["lid"], [], undefined, at + 1)], after));
    expect([...small, huge].map((text) => counts.get(text) ?? 0)).toEqual([0, 0, 0, 0]);
    vi.restoreAllMocks();
    forgetProjectPackingCaches();
    forgetDeflatedProjectEntries();
    const freshEntries = [editorHistoryEntry(bodies(0), [], [], undefined, at), editorHistoryEntry(bodies(5), ["lid"], [], undefined, at + 1)];
    const fresh = await exportLylProject(exportInput(freshEntries, freshEntries[1].shapes));
    expect(Buffer.from(saved).equals(Buffer.from(fresh))).toBe(true);
    forgetProjectPackingCaches();
  }, 120_000);
});
