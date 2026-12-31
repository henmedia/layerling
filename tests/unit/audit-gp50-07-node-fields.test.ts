import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { saveWithLessHistoryIfNeeded } from "@/lib/historyTrim";
import { exportLylProject, forgetProjectPackingCaches, importLylProject, LYL_LIMITS } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/** A valid shape with > 64 serialized keys (node + definition), so <= 150,000 nodes can exceed LYL_LIMITS.nodeFields. */
const richGear = (index: number, x = index): WorkplaneShape => ({
  id: `gear-${index}`,
  name: `gear-${index}`,
  kind: "gear",
  color: "#12a4cc",
  x,
  z: 0,
  elevation: 0,
  size: 20,
  width: 20,
  depth: 20,
  height: 10,
  rotation: 0,
  rotationX: 0,
  rotationY: 0,
  rotationZ: 0,
  locked: false,
  hidden: false,
  hole: false,
  mirrorX: false,
  mirrorY: false,
  mirrorZ: false,
  teeth: 16,
  toothSize: 3,
  toothWidth: 2.5,
  centerHoleSize: 5,
  gearType: "helical",
  helixAngle: 15,
  helixQuality: 16,
  gearPressureAngle: 20,
  gearBacklash: 0.1,
  gearChamfer: 0.2,
  gearHubDiameter: 10,
  gearHubHeight: 4,
  gearHubSide: "top",
  gearRimThickness: 2,
  gearWebThickness: 2,
  gearSpokeCount: 4,
  gearSpokeWidth: 2,
  gearKeywayWidth: 2,
  gearKeywayDepth: 1,
  gearSetScrewDiameter: 2,
  gearSetScrewCount: 1,
  gearDoubleHelical: false,
  gearInternal: false,
  gearBevelAngle: 0,
  gearRackLength: 40,
  gearRackHeight: 10,
  gearRackWidth: 10,
  gearRackMountHoles: false,
  gearWormStarts: 1,
  gearWormDiameter: 12,
  gearWormLength: 20,
  gearPitchDiameter: 20,
  gearModule: 1.5,
  gearAddendum: 1,
  gearDedendum: 1.25,
  gearClearance: 0.25,
  gearRootFillet: 0.2,
  gearTipRelief: 0,
  gearProfileShift: 0,
  gearBoreShape: "round",
  gearBoreFlat: 0,
  gearBoreHex: 0,
  gearBoreSquare: 0,
  gearBoreDFlat: 0,
  gearBoreTolerance: 0,
  multicolor: false,
} as unknown as WorkplaneShape);

describe("pooled export checks nodeFields limit so saved designs always reopen (GP50-07)", () => {
  it("refuses a pooled history past nodeFields so saveWithLessHistoryIfNeeded trims it to a readable file", { timeout: 60_000 }, async () => {
    forgetProjectPackingCaches();
    // 279 steps * 500 gears = 139,500 nodes (<= LYL_LIMITS.nodeRefs = 150,000),
    // but 69 keys/node -> 9,625,500 fields (> LYL_LIMITS.nodeFields = 9,600,000).
    const bodies = 500;
    const steps = 279;
    expect(steps * bodies).toBeLessThanOrEqual(LYL_LIMITS.nodeRefs);
    const base = Array.from({ length: bodies }, (_, index) => richGear(index));
    const history = Array.from({ length: steps }, (_, step) => editorHistoryEntry(
      base.map((shape, index) => (index === step % bodies ? { ...shape, x: 500 + step } : shape)),
      [],
      [],
      undefined,
      1_700_000_000_000 + step,
    ));
    const pack = (entries: typeof history, historyIndex: number) => exportLylProject({
      projectId: "node-fields-limit",
      projectName: "Node fields limit",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: entries[historyIndex].shapes,
      history: entries,
      historyIndex,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
      compressionLevel: 1,
    });

    await expect(pack(history, history.length - 1)).rejects.toThrow(/64 MB project file limit/);

    let savedBytes: Uint8Array | null = null;
    const result = await saveWithLessHistoryIfNeeded(
      history,
      history.length - 1,
      pack,
      async (bytes) => { savedBytes = bytes; },
    );
    expect(result.historyTrimmed?.kept).toBeLessThan(steps);
    expect(savedBytes).not.toBeNull();
    const restored = await importLylProject(savedBytes!);
    expect(restored.history).toHaveLength(result.historyTrimmed!.kept);
    expect(restored.shapes).toHaveLength(bodies);
  });

  it("keeps every step of a history past nodeRefs that fits 64 MB, written as before version 7", { timeout: 60_000 }, async () => {
    forgetProjectPackingCaches();
    const bodies = 800;
    const steps = 200;
    expect(steps * bodies).toBeGreaterThan(LYL_LIMITS.nodeRefs);
    const base = Array.from({ length: bodies }, (_, index) => ({
      id: `box-${index}`, name: "Box", kind: "box", mode: "solid", color: "#38bdf8",
      x: index, y: 0, z: 0, width: 10, depth: 10, height: 10, size: 10, elevation: 0, rotation: 0,
    } as unknown as WorkplaneShape));
    const history = Array.from({ length: steps }, (_, step) => editorHistoryEntry(
      base.map((shape, index) => (index === step ? { ...shape, x: 5000 + step } : shape)), [], [], undefined, 1_700_000_000_000 + step,
    ));
    const bytes = await exportLylProject({
      projectId: "node-refs-limit", projectName: "Node refs limit", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes: history[steps - 1].shapes, history, historyIndex: steps - 1, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, compressionLevel: 1,
    });
    const restored = await importLylProject(bytes);
    expect(restored.history).toHaveLength(steps);
    expect(restored.history[17].shapes[17].x).toBe(5017);
    expect(restored.history[18].shapes[17].x).toBe(17);
  });
});
