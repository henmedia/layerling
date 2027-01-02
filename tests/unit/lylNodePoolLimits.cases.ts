// The tests of lylNodePoolLimits.part1.test.ts to part3.test.ts, which share them out via partOfTests.ts.
import { describe, expect, vi } from "vitest";
import { itOfPart } from "./partOfTests";
const it = itOfPart([1, 2, 3]);
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, forgetProjectPackingCaches, importLylProject, inspectLylProjectPackage, LYL_LIMITS, recoverReadableLylProject } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The limits of a pooled package (format version 7, Discussion #3224): whatever is saved opens again, and a history
 * that fitted the plain form is still saved whole.
 */

const box = (index: number, more: Record<string, unknown> = {}) => ({
  id: `box-${String(index).padStart(8, "0")}-7a16-49de-92f8-2068cbc24e48`, name: "Box", kind: "box", color: "#12a4cc", x: index, z: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, ...more,
}) as unknown as WorkplaneShape;

function design(bodies: number, steps: number, more: Record<string, unknown> = {}) {
  const base = Array.from({ length: bodies }, (_, index) => box(index, more));
  const history = Array.from({ length: steps }, (_, step) => editorHistoryEntry(base.map((shape, index) => (index === step % bodies ? { ...shape, x: 5000 + step } : shape)), [], [], undefined, 1_700_000_000_000 + step));
  return { shapes: history[steps - 1].shapes, history, historyIndex: steps - 1 };
}

const exported = (input: ReturnType<typeof design>) => exportLylProject({
  projectId: "limits", projectName: "Limits", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000, compressionLevel: 1,
  ...input, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
});
const formatOf = (bytes: Uint8Array) => JSON.parse(strFromU8(unzipSync(bytes)["project.json"])).formatVersion;

describe("the limits of a package with one list of nodes", () => {
  it("writes a history of more listings than the list may have as before, when it fits so", { timeout: 120_000 }, async () => {
    forgetProjectPackingCaches();
    const input = design(1000, 152);
    expect(1000 * 152).toBeGreaterThan(LYL_LIMITS.nodeRefs);
    const bytes = await exported(input);
    expect(formatOf(bytes)).toBe(2);
    const restored = await importLylProject(bytes);
    expect(restored.history).toHaveLength(152);
    expect(restored.shapes.map((shape) => shape.x)).toEqual(input.shapes.map((shape) => shape.x));
  });

  it("does not write a list whose bodies have more fields than a reader restores", { timeout: 120_000 }, async () => {
    forgetProjectPackingCaches();
    const more = Object.fromEntries(Array.from({ length: 100 }, (_, index) => [`setting${index}`, 1]));
    // 90,000 listings, well within their number, but of more than 120 fields each.
    await expect(exported(design(300, 300, more))).rejects.toThrow(/64 MB project file limit/);
    const bytes = await exported(design(300, 200, more));
    expect(formatOf(bytes)).toBe(7);
    expect((await importLylProject(bytes)).history).toHaveLength(200);
  });

  it("checks a body that is the same in many states once", { timeout: 120_000 }, async () => {
    forgetProjectPackingCaches();
    const points = Array.from({ length: 20_000 }, (_, index) => ({ id: `p${index}`, x: index * 0.01, z: Math.sin(index) * 5 }));
    const segments = points.map((point, index) => ({ id: `s${index}`, startId: point.id, endId: points[(index + 1) % points.length].id }));
    const sketch = box(1, { kind: "sketch", sketchProfile: { points, segments } });
    const history = Array.from({ length: 12 }, (_, step) => editorHistoryEntry([sketch, box(2, { x: step })], [], [], undefined, 1_700_000_000_000 + step));
    const bytes = await exported({ shapes: history[11].shapes, history, historyIndex: 11 });
    expect(formatOf(bytes)).toBe(7);
    const isFinite = vi.spyOn(Number, "isFinite");
    try {
      await inspectLylProjectPackage(bytes);
      expect(isFinite.mock.calls.length).toBeGreaterThanOrEqual(points.length * 2);
      expect(isFinite.mock.calls.length).toBeLessThan(points.length * 4);
    } finally {
      isFinite.mockRestore();
    }
    const restored = await importLylProject(bytes);
    expect(restored.history).toHaveLength(12);
    for (const entry of restored.history) expect(entry.shapes[0].sketchProfile?.points).toHaveLength(points.length);

    // The salvage of a damaged package as well: here one step has a body that cannot be read.
    const files = unzipSync(bytes);
    const document = JSON.parse(strFromU8(files["project.json"]));
    document.nodePool.find((node: { definition: { id: string; x: number } }) => node.definition.id === box(2).id && node.definition.x === 0).definition.width = "broken";
    const damaged = zipSync({ ...files, "project.json": strToU8(JSON.stringify(document)) });
    const checks = vi.spyOn(Number, "isFinite");
    let recovered: Awaited<ReturnType<typeof recoverReadableLylProject>>;
    try {
      recovered = await recoverReadableLylProject(damaged);
      expect(checks.mock.calls.length).toBeLessThan(points.length * 4);
    } finally {
      checks.mockRestore();
    }
    expect(recovered?.missingBodies).toHaveLength(0);
    expect(recovered?.droppedHistorySteps).toBe(1);
    expect(recovered?.project.history.map((entry) => entry.shapes[1].x)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    for (const entry of recovered?.project.history ?? []) expect(entry.shapes[0].sketchProfile?.points).toHaveLength(points.length);
  });

  it("stops at a history that is too long instead of writing out all of it first", { timeout: 120_000 }, async () => {
    forgetProjectPackingCaches();
    const input = design(300, 1500, { name: "n".repeat(1000) });
    const stringify = vi.spyOn(JSON, "stringify");
    try {
      await expect(exported(input)).rejects.toThrow(/64 MB project file limit/);
      expect(stringify.mock.calls.length).toBeLessThan(LYL_LIMITS.nodeRefs * 1.1);
    } finally {
      stringify.mockRestore();
    }
  });
});
