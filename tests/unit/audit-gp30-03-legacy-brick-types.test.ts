import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import {
  BRICK_LIBRARY_ENTRIES,
  BRICK_TYPES,
  brickMeasures,
  brickNaturalSize,
  brickSettings,
  brickStudCentres,
  type BrickFields,
} from "@/lib/brick";
import { brickManifold, brickTriangles } from "@/lib/brickGeometry";
import { brickFromSize } from "@/lib/brickResize";
import { brickSettingsPatch } from "@/lib/brickEdit";
import { BRICK_EXACT_MAX_PIECES, brickPieceCount } from "@/lib/brickSolid";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

const LEGACY_TYPES = ["axle", "pin", "beam", "crank"] as const;

let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function materialAt(body: ReturnType<typeof brickManifold>, x: number, y: number, z: number) {
  return body.intersect(runtime.Manifold.cube([0.1, 0.1, 0.1], true).translate([x, y, z])).volume() > 1e-6;
}

function bounds(positions: Float32Array) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let axis = 0; axis < 3; axis += 1) {
      min[axis] = Math.min(min[axis], positions[i + axis]);
      max[axis] = Math.max(max[axis], positions[i + axis]);
    }
  }
  return { min, max };
}

function makeLegacyShape(id: string, brickType: string, extra: Record<string, unknown>, box: { width: number; depth: number; height: number }): WorkplaneShape {
  return {
    id,
    name: `Legacy ${brickType}`,
    kind: "brick",
    x: 0,
    z: 0,
    elevation: 0,
    size: Math.max(box.width, box.depth),
    width: box.width,
    depth: box.depth,
    height: box.height,
    rotation: 0,
    color: "#3a3d42",
    brickType: brickType as never,
    brickLength: 4,
    brickWidth: 1,
    brickPlates: 3,
    brickStuds: "all",
    brickHollow: true,
    brickScale: "normal",
    brickPlay: 0,
    brickArm: 1,
    ...extra,
  } as WorkplaneShape;
}

describe("Audit gp30-03: legacy brick types (axle, pin, beam, crank) remain readable, buildable and resizable (#2942)", () => {
  it("keeps the four removed types out of BRICK_TYPES and BRICK_LIBRARY_ENTRIES", () => {
    for (const old of LEGACY_TYPES) {
      expect(BRICK_TYPES as readonly string[], old).not.toContain(old);
      expect(BRICK_LIBRARY_ENTRIES.some((entry) => (entry.preset.brickType as string | undefined) === old), old).toBe(false);
    }
  });

  it("opens saved .lyl projects holding axle, pin, beam and crank without refusing or turning them into blocks", async () => {
    const savedShapes = [
      makeLegacyShape("legacy-axle", "axle", { brickLength: 4, brickWidth: 1, brickPlates: 3 }, { width: 31.8, depth: 4.8, height: 4.8 }),
      makeLegacyShape("legacy-pin", "pin", { brickLength: 2, brickWidth: 1, brickPlates: 3 }, { width: 6, depth: 6, height: 15.8 }),
      makeLegacyShape("legacy-beam", "beam", { brickLength: 5, brickWidth: 1, brickPlates: 3 }, { width: 39.8, depth: 7.8, height: 7.8 }),
      makeLegacyShape("legacy-crank", "crank", { brickLength: 3, brickWidth: 1, brickPlates: 2 }, { width: 23.8, depth: 7.8, height: 14.4 }),
    ];
    const legacyBytes = await exportLylProject({
      projectName: "Legacy Bricks 1.210.0",
      createdAt: 1,
      modifiedAt: 2,
      shapes: savedShapes,
      history: [editorHistoryEntry(savedShapes, [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });

    const reopened = await importLylProject(legacyBytes);
    expect(reopened.shapes.map((s) => s.brickType)).toEqual(["axle", "pin", "beam", "crank"]);
    expect(reopened.shapes.map((s) => ({ w: s.width, d: s.depth, h: s.height }))).toEqual([
      { w: 31.8, d: 4.8, h: 4.8 },
      { w: 6, d: 6, h: 15.8 },
      { w: 39.8, d: 7.8, h: 7.8 },
      { w: 23.8, d: 7.8, h: 14.4 },
    ]);
  });

  it("preserves settings, natural sizes, stud exclusion, piece counts and resizing for all four legacy types", () => {
    expect(brickSettings({ brickType: "axle" as never, brickLength: 4, brickWidth: 3 })).toMatchObject({ brickType: "axle", brickLength: 4, brickWidth: 1 });
    expect(brickNaturalSize({ brickType: "axle" as never, brickLength: 4 })).toEqual({ width: 31.8, depth: 4.8, height: 4.8 });
    expect(brickFromSize({ brickType: "axle" as never, brickLength: 4 }, { width: 63.8, depth: 12 })).toMatchObject({ brickLength: 8 });

    expect(brickSettings({ brickType: "pin" as never, brickLength: 8, brickWidth: 3 })).toMatchObject({ brickType: "pin", brickLength: 4, brickWidth: 1 });
    expect(brickNaturalSize({ brickType: "pin" as never, brickLength: 2 })).toEqual({ width: 6, depth: 6, height: 15.8 });
    expect(brickFromSize({ brickType: "pin" as never, brickLength: 2 }, { height: 24 })).toMatchObject({ brickLength: 3 });

    const beam = brickSettings({ brickType: "beam" as never, brickLength: 5, brickWidth: 3, brickPlates: 6 });
    expect(beam).toMatchObject({ brickType: "beam", brickLength: 5, brickWidth: 1 });
    expect(brickNaturalSize(beam)).toEqual({ width: 39.8, depth: 7.8, height: 7.8 });
    expect(brickPieceCount(beam)).toBe(15);

    const crank = brickSettings({ brickType: "crank" as never, brickLength: 1, brickPlates: 2 });
    expect(crank).toMatchObject({ brickType: "crank", brickLength: 2, brickWidth: 1, brickPlates: 2 });
    expect(brickNaturalSize(crank)).toEqual({ width: 15.8, depth: 7.8, height: 14.4 });

    for (const brickType of LEGACY_TYPES) {
      expect(brickStudCentres(brickSettings({ brickType: brickType as never })), brickType).toEqual([]);
      expect(brickPieceCount({ brickType: brickType as never, brickLength: 12, brickHollow: true }), brickType).toBeLessThanOrEqual(BRICK_EXACT_MAX_PIECES);
    }

    const axleShape = makeLegacyShape("a", "axle", { brickLength: 4, brickWidth: 1 }, { width: 31.8, depth: 4.8, height: 4.8 });
    const patched = brickSettingsPatch(axleShape, { brickLength: 6 });
    expect(patched).toMatchObject({ brickType: "axle", brickLength: 6, width: 47.8, depth: 4.8, height: 4.8 });
  });

  it("builds watertight meshes with exact geometry for axle, pin, beam and crank", () => {
    const cases: Array<{ label: string; fields: BrickFields }> = [
      { label: "axle 4", fields: { brickType: "axle" as never, brickLength: 4 } },
      { label: "pin 2", fields: { brickType: "pin" as never, brickLength: 2 } },
      { label: "beam 5", fields: { brickType: "beam" as never, brickLength: 5 } },
      { label: "beam 1", fields: { brickType: "beam" as never, brickLength: 1 } },
      { label: "crank 3", fields: { brickType: "crank" as never, brickLength: 3, brickPlates: 2 } },
    ];
    for (const { label, fields } of cases) {
      const settings = brickSettings(fields);
      const body = brickManifold(runtime, settings);
      expect(body.status(), label).toBe("NoError");
      expect(body.isEmpty(), label).toBe(false);
      expect(body.decompose().length, label).toBe(1);
      const size = brickNaturalSize(settings);
      const box = bounds(brickTriangles(settings));
      expect(box.max[0] - box.min[0], `${label} width`).toBeCloseTo(size.width, 3);
      expect(box.max[1] - box.min[1], `${label} height`).toBeCloseTo(size.height, 3);
      expect(box.max[2] - box.min[2], `${label} depth`).toBeCloseTo(size.depth, 3);
      expect(box.min[1], `${label} bottom`).toBeCloseTo(0, 6);
    }

    // Axle cross section: arm solid, corner open.
    const axle = brickManifold(runtime, brickSettings({ brickType: "axle" as never, brickLength: 4 }));
    expect(materialAt(axle, 0, 0, 2.4)).toBe(true);
    expect(materialAt(axle, 0, 2.1, 2.4)).toBe(true);
    expect(materialAt(axle, 0, 1.8, 4.2)).toBe(false);

    // Pin collar wider than shaft in the middle.
    const pin = brickManifold(runtime, brickSettings({ brickType: "pin" as never, brickLength: 2 }));
    expect(materialAt(pin, 2.7, 0, 7.9)).toBe(true);
    expect(materialAt(pin, 2.7, 0, 2)).toBe(false);

    // Beam pin holes and collar seats at each stud centre.
    const beamSettings = brickSettings({ brickType: "beam" as never, brickLength: 5 });
    const m = brickMeasures(beamSettings);
    const beam = brickManifold(runtime, beamSettings);
    for (const x of [-16, -8, 0, 8, 16]) {
      expect(materialAt(beam, x, 0, 3.9), `beam hole at ${x}`).toBe(false);
      expect(materialAt(beam, x + m.hole / 2 + 0.2, 0, 3.9), `beam wall at ${x}`).toBe(true);
      expect(materialAt(beam, x + m.hole / 2 + 0.2, 0, 0.4), `beam seat at ${x}`).toBe(false);
    }

    // Crank cross hole at first stud, standing handle at last stud.
    const crank = brickManifold(runtime, brickSettings({ brickType: "crank" as never, brickLength: 2, brickPlates: 2 }));
    expect(materialAt(crank, -4 + 2, 0, 3), "crank cross hole arm").toBe(false);
    expect(materialAt(crank, -4 + 1.6, 1.6, 3), "crank between cross hole arms").toBe(true);
    expect(materialAt(crank, 4, 0, 6.4 + 7.5), "crank handle").toBe(true);
    expect(materialAt(crank, -4, 0, 6.4 + 1), "nothing above crank axle").toBe(false);
  });
});
