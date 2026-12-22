import { describe, expect, it, vi } from "vitest";
import { normalizeToolInsertRecord, normalizeToolInsertSettings, TOOL_INSERT_DEFAULTS, type PocketOutline } from "@/lib/toolInsert";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

vi.mock("@/lib/editorSketchCad", async () => {
  const { createLocalId } = await import("@/lib/localIds");
  return {
    cadShapeFromSketchProfile: async (sketchProfile: SketchProfile, height: number) => ({
      id: createLocalId("sketch-extrusion"),
      name: "Sketch",
      kind: "box",
      color: "#888888",
      x: 0,
      z: 0,
      elevation: 0,
      size: 20,
      width: 20,
      depth: 10,
      height,
      rotation: 0,
      sketchProfile,
      sketchOperation: "extrude",
    }),
  };
});

const mocks = vi.hoisted(() => ({
  bevelCalls: 0,
  onRuntime: null as null | (() => void),
}));

vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: async () => {
    mocks.onRuntime?.();
    return {};
  },
}));

vi.mock("@/lib/toolInsertBevel", () => ({
  pocketBevelPositions: () => {
    mocks.bevelCalls += 1;
    return null;
  },
}));

vi.mock("@/lib/geometryWorker", () => ({
  buildGroupedShapeOffThread: async (parts: WorkplaneShape[]) => ({
    group: {
      id: "group-built",
      name: "Group",
      kind: "mesh",
      color: "#5f6b76",
      x: 0,
      z: 0,
      elevation: 0,
      size: 40,
      width: 40,
      depth: 30,
      height: 12,
      rotation: 0,
      groupOperation: "group",
      groupedShapes: parts,
    },
    failureNotice: null,
  }),
}));

import { regeneratedToolInsertShape, toolInsertShape } from "@/lib/editorToolInsert";

const OUTLINE: PocketOutline = {
  rings: [{
    nodes: [
      { x: 10, y: 10, corner: true },
      { x: 50, y: 10, corner: true },
      { x: 50, y: 30, corner: true },
      { x: 10, y: 30, corner: true },
    ],
  }],
  box: { minX: 10, minY: 10, maxX: 50, maxY: 30 },
};

describe("Audit gp30-05: regeneratedToolInsertShape formulas/abort and normalizeToolInsertRecord bounds", () => {
  it("preserves shape formulas when regenerating a tool insert", async () => {
    mocks.onRuntime = null;
    const settings = normalizeToolInsertSettings({ ...TOOL_INSERT_DEFAULTS, pocketDepth: 8 });
    const first = await toolInsertShape(OUTLINE, settings, 250_000);
    const placed: WorkplaneShape = {
      ...first,
      x: 25,
      z: -15,
      elevation: 2,
      rotation: 45,
      formulas: { x: "20 + 5", z: "-15" },
    };
    const next = await regeneratedToolInsertShape(placed, OUTLINE, { ...settings, pocketDepth: 12 }, 250_000);
    expect(next.formulas).toEqual({ x: "20 + 5", z: "-15" });
    expect(next.x).toBe(25);
    expect(next.z).toBe(-15);
    expect(next.elevation).toBe(2);
    expect(next.rotation).toBe(45);
  });

  it("aborts before running pocketBevelPositions when signal aborts during getManifoldRuntime", async () => {
    mocks.bevelCalls = 0;
    const controller = new AbortController();
    mocks.onRuntime = () => controller.abort();
    const settings = normalizeToolInsertSettings({ ...TOOL_INSERT_DEFAULTS, chamfer: 1.5, rim: 6 });
    await expect(toolInsertShape(OUTLINE, settings, 250_000, controller.signal)).rejects.toThrow(/Aborted/);
    expect(mocks.bevelCalls).toBe(0);
    mocks.onRuntime = null;
  });

  it("rejects kept pocket records whose coordinates or cubic curves overflow boxOfRings to non-finite spans", () => {
    const overflowingSpan = {
      settings: TOOL_INSERT_DEFAULTS,
      pockets: {
        rings: [{
          nodes: [
            { x: -1e308, y: 0, corner: true },
            { x: 1e308, y: 10, corner: true },
            { x: 0, y: 10, corner: true },
          ],
        }],
      },
    };
    const overflowingCentre = {
      settings: TOOL_INSERT_DEFAULTS,
      pockets: {
        rings: [{
          nodes: [
            { x: 1e308, y: 0, corner: true },
            { x: 1e308, y: 10, corner: true },
            { x: 1e308, y: 20, corner: true },
          ],
        }],
      },
    };
    expect(normalizeToolInsertRecord(overflowingSpan)).toBeNull();
    expect(normalizeToolInsertRecord(overflowingCentre)).toBeNull();
    // Control: normal curved ring stays accepted
    const valid = normalizeToolInsertRecord({
      settings: TOOL_INSERT_DEFAULTS,
      pockets: OUTLINE,
    });
    expect(valid?.pockets.box).toEqual({ minX: 10, minY: 10, maxX: 50, maxY: 30 });
  });
});
