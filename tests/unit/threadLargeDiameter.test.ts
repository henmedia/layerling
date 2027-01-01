import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import {
  MAX_THREAD_DIAMETER,
  THREAD_DIAMETER_SLIDER_MAX,
  createThreadGeometry,
  threadNaturalFootprint,
  threadQualityForDiameter,
  threadSettings,
} from "@/lib/threadGeometry";
import type { ThreadRole } from "@/types/layerling";

// A jar lid or a pipe fitting is wider than 160 mm: typed, a thread now goes to 500 mm.
describe("threads wider than 160 mm", () => {
  it("keeps a typed diameter up to the new limit and clamps beyond it", () => {
    expect(THREAD_DIAMETER_SLIDER_MAX).toBe(160);
    expect(MAX_THREAD_DIAMETER).toBe(500);
    expect(threadSettings({ threadRole: "rod", threadDiameter: 250, threadPitch: 4 }).diameter).toBe(250);
    expect(threadSettings({ threadRole: "rod", threadDiameter: 900, threadPitch: 4 }).diameter).toBe(MAX_THREAD_DIAMETER);
  });

  it.each<ThreadRole>(["rod", "nut"])("builds a 300 mm %s as wide as asked", (role) => {
    const overrides = { threadRole: role, threadDiameter: 300, threadPitch: 4 };
    const footprint = threadNaturalFootprint(threadSettings(overrides));
    expect(footprint.width).toBeGreaterThanOrEqual(300);
    const geometry = createThreadGeometry({ width: footprint.width, depth: footprint.depth, height: 20, ...overrides });
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    expect(box.max.x - box.min.x).toBeGreaterThan(299);
    expect(geometry.getAttribute("position").count).toBeGreaterThan(0);
  });

  it("keeps a wide thread as round as one of 160 mm", () => {
    const off = (diameter: number) => (diameter / 2) * (1 - Math.cos(Math.PI / threadQualityForDiameter(diameter)));
    expect(threadQualityForDiameter(160)).toBe(96);
    for (const diameter of [161, 200, 250, 300, 400, 500]) {
      expect(threadQualityForDiameter(diameter) % 12).toBe(0);
      expect(off(diameter)).toBeLessThanOrEqual(off(160) * 1.001);
    }
    expect(threadQualityForDiameter(500)).toBe(180);
  });

  it("does not shrink a wide thread when the shape is tidied", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "thread")!;
    const shape = canonicalizeShape(makeShapeFromAsset(asset, { x: 0, z: 0 }, { threadRole: "rod", threadDiameter: 220, threadPitch: 3 }));
    expect(shape.threadDiameter).toBe(220);
  });

  it("opens a saved project with a 220 mm thread", async () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "thread")!;
    const shapes = [makeShapeFromAsset(asset, { x: 0, z: 0 }, { threadRole: "nut", threadDiameter: 220, threadPitch: 3 })];
    expect(shapes[0].threadQuality).toBeGreaterThan(96);
    const bytes = await exportLylProject({
      projectId: "project-wide-thread",
      projectName: "Wide thread",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes,
      history: [editorHistoryEntry(shapes, [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const restored = await importLylProject(bytes);
    expect(restored.shapes[0].threadDiameter).toBe(220);
  });

  it("keeps a wide default thread diameter in the shape settings", () => {
    const map = normalizeShapeCustomizations({ thread: { threadDiameter: 240 } });
    expect(map.thread?.threadDiameter).toBe(240);
  });
});
