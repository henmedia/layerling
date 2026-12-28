import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import type * as THREE from "three";
import { shapeGeometrySignature, tapeShapeTopologyKey } from "@/components/workplane/viewportShapeObjects";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { mcpSkadisUpdatePatch } from "@/lib/mcpShapeSettings";
import { meshPartCountOfPositions } from "@/lib/meshPartCount";
import { libraryShapeAssets, makeShapeFromAsset, sceneShape } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import {
  createSkadisGeometry,
  normalizeSkadisHookCount,
  skadisCadHook,
  skadisCupPlateWidth,
  skadisDepthForHolder,
  skadisHookCells,
  skadisHookMarksFromCount,
  skadisHookPlacing,
  skadisLayout,
  skadisSnapLockPlan,
  skadisWidthForHooks,
} from "@/lib/skadisGeometry";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
// @ts-expect-error - the bridge is plain JavaScript and carries no types.
import { creatableShapeKinds, lookupSettingSchema } from "../../scripts/layerling-mcp-tools.mjs";
// @ts-expect-error - the bridge is plain JavaScript and carries no types.
import { lookupShapeSettings } from "../../scripts/layerling-mcp-shape-settings.mjs";

/*
 * The number of hooks side by side on a Nordic Hook, Box or Cup (Discussion #3172): a wide holder can hang on two hooks
 * instead of one at every slot, and they spread evenly, always a whole number of slots apart.
 */

function signedVolume(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const vertex = (i: number) => (index ? index.getX(i) : i);
  const count = index ? index.count : position.count;
  let volume = 0;
  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [vertex(i), vertex(i + 1), vertex(i + 2)];
    const ax = position.getX(a), ay = position.getY(a), az = position.getZ(a);
    const bx = position.getX(b), by = position.getY(b), bz = position.getZ(b);
    const cx = position.getX(c), cy = position.getY(c), cz = position.getZ(c);
    volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return volume;
}

const box = { width: 124, height: 60, depth: skadisDepthForHolder(30), skadisPart: "bin" as const };

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

describe("the number of hooks: where they sit", () => {
  const columns = (width: number, count?: number, snapLock = false) => skadisLayout(width, 60, undefined, snapLock, count).columns;

  it("spreads fewer hooks than slots evenly round the middle", () => {
    expect(columns(124)).toEqual([-40, 0, 40]);
    expect(columns(124, 2)).toEqual([-40, 40]);
    expect(columns(124, 1)).toEqual([0]);
    expect(columns(150, 2)).toEqual([-60, 60]);
    expect(columns(150, 3)).toEqual([-40, 0, 40]);
    expect(columns(80, 1)).toEqual([0]);
  });

  it("holds the number to the slots there are, and 0 is one at every slot", () => {
    expect(columns(60, 5)).toEqual([-20, 20]);
    expect(columns(124, 0)).toEqual([-40, 0, 40]);
    expect(columns(124, 3)).toEqual([-40, 0, 40]);
  });

  it("keeps every number at every width centred, on the slots' distance and within the part", () => {
    for (const snapLock of [false, true]) {
      for (let width = 11; width <= 1000; width += 23) {
        const slots = columns(width, undefined, snapLock);
        for (let count = 1; count <= slots.length; count += 1) {
          const xs = columns(width, count, snapLock);
          expect(xs).toHaveLength(count);
          expect(xs[0] + xs[count - 1]).toBeCloseTo(0, 9);
          expect(xs[count - 1]).toBeLessThanOrEqual(slots[slots.length - 1] + 1e-9);
          const gaps = new Set(xs.slice(1).map((x, index) => x - xs[index]));
          expect(gaps.size).toBeLessThanOrEqual(1);
          for (const gap of gaps) expect(gap % 40).toBe(0);
        }
      }
    }
  });

  it("knows the least width for a number of hooks", () => {
    for (const clearance of [0, 0.2, 0.5]) for (const snapLock of [false, true]) for (const count of [1, 2, 3, 10]) {
      const least = skadisWidthForHooks(count, clearance, snapLock);
      expect(skadisLayout(least, 60, clearance, snapLock).columns).toHaveLength(count);
      if (count > 1) expect(skadisLayout(least - 0.01, 60, clearance, snapLock).columns).toHaveLength(count - 1);
    }
  });

  it("reads a number as a whole one in range, and anything else as none", () => {
    expect([2, 2.4, -1, 0, 99, Number.NaN, "2", null, undefined].map(normalizeSkadisHookCount)).toEqual([2, 2, 0, 0, 32, 0, 0, 0, 0]);
  });

  it("gives way to hooks placed by hand, and is only of the parts that hang by hooks", () => {
    expect(skadisHookPlacing({ skadisHookCount: 2 })).toBe(2);
    expect(skadisHookPlacing({ skadisPart: "cup", skadisHookCount: 2, skadisHookMarks: "H-H" })).toBe("H-H");
    expect(skadisHookPlacing({ skadisPart: "board", skadisHookCount: 2 })).toBeUndefined();
    expect(skadisHookPlacing({ skadisHookCount: 0 })).toBeUndefined();
  });

  it("hands the same number, as far apart, to the hooks placed by hand", () => {
    const marks = (width: number, count?: number, everyRow = false) => skadisHookMarksFromCount(skadisLayout(width, 60), everyRow, count);
    expect(marks(124)).toBe("HHH/PPP");
    expect(marks(124, 5)).toBe("HHH/PPP");
    expect(marks(124, 2)).toBe("H-H/P-P");
    expect(marks(124, 1, true)).toBe("-H-/-H-");
    // One hook between two slots, and three between four, move to the slots on the right.
    expect(marks(80, 1)).toBe("-H/-P");
    expect(marks(150, 3)).toBe("-HHH/-PPP");
    for (let width = 30; width < 420; width += 40) for (let count = 1; count <= 10; count += 1) {
      const layout = skadisLayout(width, 60);
      const hooks = skadisHookCells(layout, false, skadisHookMarksFromCount(layout, false, count)).filter((cell) => cell.mark === "hook");
      expect(hooks).toHaveLength(skadisLayout(width, 60, undefined, false, count).columns.length);
    }
  });
});

describe("the number of hooks: the bodies", () => {
  it("leaves out what the hooks between had, on the box, the cup and the hook plate", () => {
    const shapes = [box, { ...box, skadisPart: "cup" as const, depth: skadisDepthForHolder(124) }, { width: 124, height: 60, depth: 12 }];
    for (const shape of shapes) for (const more of [{}, { skadisRound: 1, skadisFillet: 1 }, { skadisSnapLock: true, depth: Math.max(20, shape.depth) }]) {
      const full = signedVolume(createSkadisGeometry({ ...shape, ...more }));
      const two = createSkadisGeometry({ ...shape, ...more, skadisHookCount: 2 });
      expect(meshPartCountOfPositions(two.getAttribute("position").array, 0.0005)).toBe(1);
      expect(Math.abs(signedVolume(two) - full)).toBeGreaterThan(1);
      // At three slots, two hooks are the outer ones, as the same two placed by hand.
      expect(signedVolume(two)).toBeCloseTo(signedVolume(createSkadisGeometry({ ...shape, ...more, skadisHookMarks: "H-H/P-P" })), 3);
      expect(signedVolume(createSkadisGeometry({ ...shape, ...more, skadisHookCount: 9 }))).toBeCloseTo(full, 3);
    }
  });

  it("puts the snap lock's tongues over them, and builds the exact hook from them", () => {
    const locked = { width: 130, height: 60, depth: 20, skadisSnapLock: true, skadisHookCount: 2 };
    expect(skadisSnapLockPlan(locked)?.tongues.map((tongue) => tongue.x)).toEqual([-40, 40]);
    const exact = skadisCadHook(locked)!;
    expect(exact.hooks).toHaveLength(2 * 2 + 2);
    expect(exact.lock?.tongues).toHaveLength(2);
  });

  it("keeps the cup's back as wide as with every hook", () => {
    const geometry = createSkadisGeometry({ ...box, skadisPart: "cup", depth: skadisDepthForHolder(124), skadisHookCount: 1 });
    const position = geometry.getAttribute("position");
    let back = 0;
    const plate = box.width;
    geometry.computeBoundingBox();
    expect(geometry.boundingBox!.max.x - geometry.boundingBox!.min.x).toBeCloseTo(plate, 1);
    // The back's corners reach as far as its own width.
    const behind = geometry.boundingBox!.min.z;
    for (let i = 0; i < position.count; i += 1) if (position.getZ(i) < behind + 12) back = Math.max(back, Math.abs(position.getX(i)));
    expect(back).toBeGreaterThanOrEqual(skadisCupPlateWidth(plate) / 2 - 0.01);
  });
});

describe("the number of hooks: the setting", () => {
  it("is offered to an AI client for the Wall-System parts", () => {
    expect(lookupSettingSchema.skadisHookCount).toMatchObject({ type: "integer" });
    expect(lookupShapeSettings(lookupSettingSchema, creatableShapeKinds, ["skadis"]).kinds.skadis).toContain("skadisHookCount");
  });

  it("is carried to every place that builds or keeps the part", async () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisBin")!;
    const kept = { skadisHookCount: 2 };
    const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }, kept), id: "bin" } as WorkplaneShape;
    expect(shape).toMatchObject(kept);
    const other = { ...shape, skadisHookCount: 1 };
    expect(shapeGeometrySignature(shape)).not.toBe(shapeGeometrySignature(other));
    expect(tapeShapeTopologyKey(shape)).not.toBe(tapeShapeTopologyKey(other));
    expect(workplaneShapesEqual(shape, other)).toBe(false);
    expect(sceneShape(shape)).toMatchObject(kept);
    expect(mcpShapeSummary(shape)).toMatchObject({ settings: kept });
    expect(shapeDefaultsFromShape(shape)).toMatchObject(kept);
    expect(normalizeShapeCustomizations({ skadis: { skadisHookCount: 2.2 } }, {}).skadis).toMatchObject(kept);
    expect(normalizeShapeCustomizations({ skadis: { skadisHookCount: 0 } }, {}).skadis?.skadisHookCount).toBeUndefined();
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }).skadisHookCount).toBeUndefined();
    const board = libraryShapeAssets.find((entry) => entry.id === "skadisBoard")!;
    expect(makeShapeFromAsset(board, { x: 0, z: 0 }, kept).skadisHookCount).toBeUndefined();
    const save = (shapes: WorkplaneShape[]) => exportLylProject({ projectId: "hooks", projectName: "Hooks", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    expect((await importLylProject(await save([shape]))).shapes[0]).toMatchObject(kept);
    await expect(importLylProject(await save([{ ...shape, skadisHookCount: -1 }]))).rejects.toThrow("skadisHookCount is outside the supported range");
  });

  it("places the hooks over MCP also where they were placed by hand, unless marks come with it", () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisBin")!;
    const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), skadisHookMarks: "H-" } as WorkplaneShape;
    const patch = (from: WorkplaneShape, params: Partial<WorkplaneShape>) => {
      const merged = { ...params, ...mcpSkadisUpdatePatch(from, params, params) };
      return { ...from, ...merged };
    };
    expect(patch(shape, { skadisHookCount: 2 })).toMatchObject({ skadisHookCount: 2, skadisHookMarks: undefined });
    expect(patch(shape, { skadisHookCount: 2, skadisHookMarks: "-H" })).toMatchObject({ skadisHookCount: 2, skadisHookMarks: "-H" });
    expect(patch(shape, { skadisHookCount: 99 }).skadisHookCount).toBe(32);
    const counted = { ...shape, skadisHookMarks: undefined, skadisHookCount: 2 } as WorkplaneShape;
    expect(patch(counted, { skadisHookCount: 0 }).skadisHookCount).toBeUndefined();
    expect(patch(counted, { x: 3 }).skadisHookCount).toBe(2);
    // Another part starts afresh; a board takes none at all.
    expect(patch(counted, { skadisPart: "cup" }).skadisHookCount).toBeUndefined();
    expect(patch(counted, { skadisPart: "cup", skadisHookCount: 3 }).skadisHookCount).toBe(3);
    expect(patch(counted, { skadisPart: "board", skadisHookCount: 3 }).skadisHookCount).toBeUndefined();
  });
});
