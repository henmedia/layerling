import { describe, expect, it } from "vitest";
import { bugReportText } from "@/lib/bugReport";
import { historyStateClockLabel } from "@/lib/historyRestore";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKSPACE_SETTINGS } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const sampleBox: WorkplaneShape = canonicalizeShape({
  id: "b1",
  name: "Box",
  kind: "box",
  color: "#3b82f6",
  x: 0,
  z: 0,
  elevation: 0,
  width: 20,
  depth: 20,
  height: 10,
  size: 20,
  rotation: 0,
});

describe("Audit gp24-07: out-of-range Date timestamps do not throw or leak 'Invalid Date'", () => {
  it("historyStateClockLabel returns null for out-of-range finite timestamps and formats valid timestamps", () => {
    expect(historyStateClockLabel(1e20, "en")).toBeNull();
    expect(historyStateClockLabel(-1e20, "en")).toBeNull();
    expect(historyStateClockLabel(Number.NaN, "en")).toBeNull();

    const now = Date.UTC(2026, 11, 21, 14, 30);
    const valid = historyStateClockLabel(now, "en", now);
    expect(typeof valid).toBe("string");
    expect(valid).not.toBe("");
    expect(valid).not.toContain("Invalid Date");
  });

  it("exportLylProject tolerates out-of-range createdAt, modifiedAt, and history entry.at without throwing RangeError", async () => {
    const entry = editorHistoryEntry([sampleBox], ["b1"], [], undefined, 1e20);
    const bytes = await exportLylProject({
      projectId: "proj-ts",
      projectName: "Timestamp Test",
      createdAt: 1e20,
      modifiedAt: 1e20,
      shapes: [sampleBox],
      history: [entry],
      historyIndex: 0,
      notes: [],
      workspace: DEFAULT_WORKSPACE_SETTINGS,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
      assets: [],
    });
    expect(bytes.byteLength).toBeGreaterThan(0);
    const imported = await importLylProject(bytes);
    expect(Number.isFinite(imported.createdAt)).toBe(true);
    expect(Math.abs(imported.createdAt)).toBeLessThanOrEqual(8.64e15);
    expect(imported.history[0]?.at).toBeUndefined();
  });

  it("bugReportText handles out-of-range createdAt and event timestamps without throwing RangeError", () => {
    const text = bugReportText({
      version: "1.209.0",
      address: "https://layerling.com/",
      createdAt: 1e20,
      language: "en",
      userAgent: "test",
      screen: { width: 1920, height: 1080, pixelRatio: 1 },
      viewport: { width: 1280, height: 720 },
      touch: false,
      webgl: "WebGL2",
      unit: "mm",
      printer: "none",
      shapeCount: 1,
      shapeKinds: { box: 1 },
      selectedCount: 1,
      workplane: "plate",
      openGroup: false,
      sketchActive: false,
      notices: [{ at: 1e20, text: "hello" }],
      errors: [{ at: Number.NaN, text: "oops" }],
    });
    expect(text).toContain("layerling bug report");
    expect(text).toContain("Created:      unknown UTC");
    expect(text).toContain("hello");
    expect(text).toContain("oops");
  });
});
