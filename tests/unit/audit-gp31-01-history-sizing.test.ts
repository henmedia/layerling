import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { editorHistoryEntry, historyEntryResources } from "@/lib/editorHistory";
import * as stepSizes from "@/lib/historyStepSizes";
import type { WorkplaneShape } from "@/types/layerling";

function box(id: string, x = 0, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: `Box ${id}`,
    kind: "box",
    color: "#d41721",
    x,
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

function meshShape(id: string, seed: number, triangles = 40): WorkplaneShape {
  const positions = Array.from({ length: triangles * 9 }, (_v, i) => ((i * 7 + seed * 13) % 97) / 3 + seed);
  return box(id, seed, {
    kind: "mesh",
    importedMesh: { positions, baseWidth: 20, baseDepth: 20, baseHeight: 20, triangleCount: triangles, sourceFormat: "json" },
  });
}

describe("history sizing fast path and total-only helper (Audit gp31-01)", () => {
  it("exports historyTotalBytes matching historyStepSizes().total across parametric, compact, shared, and noted entries", () => {
    const historyTotalBytes = (stepSizes as { historyTotalBytes?: (entries: readonly ReturnType<typeof editorHistoryEntry>[]) => number }).historyTotalBytes;
    expect(typeof historyTotalBytes).toBe("function");
    const m1 = meshShape("m1", 1);
    const m2 = meshShape("m2", 2);
    const b1 = box("b1", 10, { cadBrep: `DBRep_${"a".repeat(200)}` });
    const entries = [
      editorHistoryEntry([box("p1"), box("p2", 30)], []),
      editorHistoryEntry([box("p1"), m1, b1], ["m1"], [{ id: "n1", text: "note 1", x: 0, y: 10, z: 0 }]),
      editorHistoryEntry([{ ...m1, x: 50 }, b1, m2], ["m2"]),
      editorHistoryEntry([box("grp", 0, { kind: "group", groupedShapes: [box("c1"), m2] })], []),
    ];
    expect(historyTotalBytes!(entries)).toBe(stepSizes.historyStepSizes(entries).total);
    expect(historyTotalBytes!([])).toBe(0);
  });

  it("skips JS replacer JSON.stringify on parametric scenes and reuses cached analysis from editorHistoryEntry", () => {
    const shapes = Array.from({ length: 20 }, (_, i) => box(`p-${i}`, i * 25));
    const entry = editorHistoryEntry(shapes, []);
    const spy = vi.spyOn(JSON, "stringify");
    try {
      // Entry was already analyzed by editorHistoryEntry -> historyEntryResources must hit cache with 0 JSON.stringify calls.
      const cached = historyEntryResources(entry.shapes);
      expect(cached.sceneBytes).toBeGreaterThan(0);
      expect(cached.resources.size).toBe(0);
      expect(spy).toHaveBeenCalledTimes(0);

      // Cold call on non-compact shapes must call JSON.stringify WITHOUT a replacer callback.
      const fresh = Array.from({ length: 10 }, (_, i) => box(`f-${i}`, i * 10));
      const cold = historyEntryResources(fresh);
      expect(cold.sceneBytes).toBeGreaterThan(0);
      expect(cold.resources.size).toBe(0);
      expect(spy.mock.calls.length).toBeGreaterThan(0);
      for (const call of spy.mock.calls) {
        expect(call[1]).toBeUndefined();
      }
    } finally {
      spy.mockRestore();
    }
  });

  it("uses historyTotalBytes in LayerlingEditor and clears stale historyBytes on projectId switch", () => {
    const editor = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8").replace(/\r\n/g, "\n");
    const start = editor.indexOf("const countHistoryBytes = useCallback(");
    expect(start).toBeGreaterThan(0);
    const end = editor.indexOf("}, [countHistoryBytes, history, projectId]);", start);
    expect(end).toBeGreaterThan(start);
    const block = editor.slice(start, end + 60);
    expect(block).toContain("historyTotalBytes(entries)");
    expect(block).not.toContain("historyStepSizes(entries).total");
    expect(block).toContain("setHistoryBytes(0);");
  });
});
