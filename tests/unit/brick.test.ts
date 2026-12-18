import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { BRICK_LIBRARY_ENTRIES, BRICK_LIMITS, BRICK_TYPES, brickHingePlan, brickFencePlan, brickFrameOpening, brickGearPlan, brickEntrySettings, brickMeasures, brickNaturalSize, brickSettings, brickSlopeAngle, brickStudCentres, brickWarnings, normalizeBrickNumber } from "@/lib/brick";
import { brickManifold, brickTriangles } from "@/lib/brickGeometry";
import { brickSettingsPatch, brickUpdatePatch } from "@/lib/brickEdit";
import { transformMesh } from "@/lib/editorMeshCore";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";
import { guideHref, guideChapterForShape, guideSectionForShape } from "@/lib/guideLinks";
import type { BrickFields } from "@/lib/brick";
import type { WorkplaneShape } from "@/types/layerling";

const TYPES = BRICK_TYPES;

function shape(extra: BrickFields & Partial<WorkplaneShape> = {}): WorkplaneShape {
  const natural = brickNaturalSize(extra);
  return { id: "brick-1", name: "Brick", kind: "brick", x: 0, z: 0, elevation: 0, size: natural.width, width: natural.width, depth: natural.depth, height: natural.height, rotation: 0, color: "#c9302c", ...brickSettings(extra), ...extra } as WorkplaneShape;
}

/** One closed body that fills the box the settings give, standing on the table. */
function expectWhole(fields: BrickFields, label: string) {
  const settings = brickSettings(fields);
  const body = brickManifold(runtime, settings);
  expect(body.status(), label).toBe("NoError");
  expect(body.isEmpty(), label).toBe(false);
  expect(body.decompose().length, label).toBe(1);
  const size = brickNaturalSize(settings);
  const box = bounds(brickTriangles(settings));
  expect(box.max[0] - box.min[0], label).toBeCloseTo(size.width, 3);
  expect(box.max[1] - box.min[1], label).toBeCloseTo(size.height, 3);
  expect(box.max[2] - box.min[2], label).toBeCloseTo(size.depth, 3);
  expect(box.min[1], label).toBeCloseTo(0, 6);
}

let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function bounds(positions: Float32Array) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let a = 0; a < 3; a += 1) {
      min[a] = Math.min(min[a], positions[i + a]);
      max[a] = Math.max(max[a], positions[i + a]);
    }
  }
  return { min, max };
}

describe("building bricks", () => {
  it("measures a 2 × 4 brick as the system does", () => {
    const size = brickNaturalSize({});
    expect(size.width).toBeCloseTo(31.8, 6);
    expect(size.depth).toBeCloseTo(15.8, 6);
    expect(size.height).toBeCloseTo(9.6 + 1.8, 6);
    expect(brickStudCentres(brickSettings({}))).toHaveLength(8);
  });

  it("builds every library entry as one closed body that fills its box", () => {
    for (const entry of BRICK_LIBRARY_ENTRIES) {
      const settings = brickEntrySettings(entry.id);
      const body = brickManifold(runtime, settings);
      expect(body.status(), entry.id).toBe("NoError");
      expect(body.isEmpty(), entry.id).toBe(false);
      expect(body.decompose().length, entry.id).toBe(1);
      const size = brickNaturalSize(settings);
      const box = bounds(brickTriangles(settings));
      expect(box.max[0] - box.min[0], entry.id).toBeCloseTo(size.width, 3);
      expect(box.max[1] - box.min[1], entry.id).toBeCloseTo(size.height, 3);
      expect(box.max[2] - box.min[2], entry.id).toBeCloseTo(size.depth, 3);
      expect(box.min[1], entry.id).toBeCloseTo(0, 6);
    }
  });

  it("is hollow underneath with tubes, and solid when asked", () => {
    const hollow = brickManifold(runtime, { brickLength: 2, brickWidth: 2 });
    const solid = brickManifold(runtime, { brickLength: 2, brickWidth: 2, brickHollow: false });
    expect(hollow.volume()).toBeLessThan(solid.volume() * 0.6);
    // A stud of the part below fits between the walls and the tube: the tube's middle is 4 mm in from each wall's inside.
    const m = brickMeasures(brickSettings({}));
    expect(m.tubeOuter / 2 + m.stud / 2).toBeLessThan(Math.SQRT2 * 4 + 1e-9);
  });

  it("puts studs only on the flat row of a slope and none on a tile", () => {
    expect(brickStudCentres(brickSettings({ brickType: "slope", brickLength: 2, brickWidth: 3 }))).toHaveLength(2);
    expect(brickStudCentres(brickSettings({ brickType: "slope", brickLength: 2, brickWidth: 1 }))).toHaveLength(0);
    expect(brickStudCentres(brickSettings({ brickStuds: "none" }))).toHaveLength(0);
    expect(brickStudCentres(brickSettings({ brickStuds: "center" }))).toEqual([{ x: 0, z: 0 }]);
    expect(brickNaturalSize({ brickStuds: "none", brickPlates: 1 }).height).toBeCloseTo(3.2, 6);
  });

  it("gives a 2 × 2 slope about 45 degrees and a steep one more", () => {
    expect(brickSlopeAngle(brickSettings({ brickType: "slope", brickWidth: 2 }))).toBeGreaterThan(40);
    expect(brickSlopeAngle(brickSettings({ brickType: "slope", brickWidth: 2 }))).toBeLessThan(50);
    expect(brickSlopeAngle(brickSettings({ brickType: "slope", brickWidth: 2, brickPlates: 6 }))).toBeGreaterThan(60);
    expect(brickSlopeAngle(brickSettings({}))).toBe(0);
  });

  it("keeps numbers within their limits, whole where they count studs", () => {
    expect(normalizeBrickNumber("brickLength", 0)).toBe(BRICK_LIMITS.brickLength.min);
    expect(normalizeBrickNumber("brickLength", 99)).toBe(BRICK_LIMITS.brickLength.max);
    expect(normalizeBrickNumber("brickLength", 2.6)).toBe(3);
    expect(normalizeBrickNumber("brickPlay", 0.123)).toBe(0.12);
    expect(normalizeBrickNumber("brickPlates", Number.NaN)).toBe(3);
    // A round brick is as wide as long; a corner keeps a corner to cut away.
    expect(brickSettings({ brickType: "round", brickLength: 3, brickWidth: 1 }).brickWidth).toBe(3);
    expect(brickSettings({ brickType: "corner", brickLength: 2, brickWidth: 4, brickArm: 9 }).brickArm).toBe(1);
  });

  it("builds the extremes: 1 × 1 at every scale and type, and the largest baseplate", () => {
    for (const brickType of TYPES) {
      for (const brickScale of ["normal", "large", "mini"] as const) {
        for (const brickPlates of [1, 36]) {
          expectWhole({ brickType, brickScale, brickLength: 1, brickWidth: 1, brickPlates, brickPlay: 0.5 }, `${brickType} ${brickScale} ${brickPlates}`);
        }
      }
    }
    const started = Date.now();
    const plate = brickManifold(runtime, { brickLength: 48, brickWidth: 48, brickPlates: 1, brickHollow: false });
    expect(plate.status()).toBe("NoError");
    expect(Date.now() - started).toBeLessThan(20000);
  }, 60000);

  it("warns about an arch too short and a low pin-hole brick", () => {
    expect(brickWarnings({ brickType: "arch", brickLength: 2 })).toContain("archTooShort");
    expect(brickWarnings({ brickType: "pinHole", brickPlates: 1 })).toContain("pinHoleTooLow");
    expect(brickWarnings({})).toEqual([]);
  });

  it("puts the one middle stud on the flat top of every type, never over a slope or a cut-away corner", () => {
    for (const brickType of TYPES) {
      for (const [brickLength, brickWidth] of [[1, 1], [2, 2], [3, 3], [4, 2], [2, 4], [4, 4]]) {
        for (const brickArm of [1, 2]) {
          expectWhole({ brickType, brickLength, brickWidth, brickArm, brickStuds: "center" }, `${brickType} ${brickLength}x${brickWidth} arm ${brickArm}`);
        }
      }
    }
    // The slope's stud sits on its flat back row, the corner's where the arms meet; without a flat row there is none.
    const slope = brickSettings({ brickType: "slope", brickLength: 2, brickWidth: 3, brickStuds: "center" });
    expect(brickStudCentres(slope)).toEqual([{ x: 0, z: -8 }]);
    expect(brickStudCentres(brickSettings({ brickType: "slope", brickWidth: 1, brickStuds: "center" }))).toEqual([]);
    expect(brickStudCentres(brickSettings({ brickType: "ridge", brickWidth: 2, brickStuds: "center" }))).toEqual([]);
    expect(brickStudCentres(brickSettings({ brickType: "corner", brickLength: 4, brickWidth: 4, brickArm: 1, brickStuds: "center" }))).toEqual([{ x: -12, z: -12 }]);
  });

  it("gives a ridge one stud wide no flat middle row, so it stays within its box", () => {
    for (const brickPlates of [1, 3, 6]) expectWhole({ brickType: "ridge", brickWidth: 1, brickPlates }, `ridge 1 wide ${brickPlates}`);
    const angle = brickSlopeAngle(brickSettings({ brickType: "ridge", brickWidth: 1 }));
    expect(angle).toBeGreaterThan(0);
    expect(angle).toBeLessThan(90);
    expect(brickStudCentres(brickSettings({ brickType: "ridge", brickWidth: 1 }))).toEqual([]);
  });

  it("keeps the middle of the underside in place when a setting changes the box, also turned, tilted and stretched", () => {
    const foot = (s: WorkplaneShape) => transformMesh({ name: "p", vertices: [[0, 0, 0]], faces: [] }, s).vertices[0];
    const stretched = shape({ x: 10, z: 5, elevation: 3, rotation: 90, rotationX: 30, rotationZ: 15 } as never);
    stretched.width *= 2;
    stretched.size = stretched.width;
    const patch = brickSettingsPatch(stretched, { brickLength: 6, brickPlates: 1 });
    const after = { ...stretched, ...patch } as WorkplaneShape;
    expect(after.brickLength).toBe(6);
    // The old box stretched the part to twice its length; the new one keeps that.
    expect(after.width).toBeCloseTo(2 * brickNaturalSize({ brickLength: 6 }).width, 6);
    expect(after.height).toBeCloseTo(brickNaturalSize({ brickPlates: 1 }).height, 6);
    foot(after).forEach((value, i) => expect(value).toBeCloseTo(foot(stretched)[i], 6));
    // Out of range comes back within its limits.
    expect(brickSettingsPatch(shape(), { brickLength: 99, brickPlay: 2 })).toMatchObject({ brickLength: BRICK_LIMITS.brickLength.max, brickPlay: BRICK_LIMITS.brickPlay.max });
  });

  it("is told apart by every setting, saved and refused with nonsense", async () => {
    expect(workplaneShapesEqual(shape(), shape())).toBe(true);
    // The question mark opens the bricks' section of the shapes chapter.
    expect(guideHref("de", guideChapterForShape(shape()), guideSectionForShape(shape()))).toBe("/anleitung/formen.html#bausteine");
    for (const change of [{ brickType: "pinHole" }, { brickHollow: false }, { brickPlay: 0.1 }, { brickScale: "mini" }, { brickStuds: "center" }, { brickLength: 6 }, { brickWidth: 1 }, { brickPlates: 1 }] as BrickFields[]) {
      const other = { ...shape(), ...change } as WorkplaneShape;
      expect(workplaneShapesEqual(shape(), other), JSON.stringify(change)).toBe(false);
    }
    expect(workplaneShapesEqual(shape({ brickType: "corner", brickLength: 4, brickWidth: 4 }), shape({ brickType: "corner", brickLength: 4, brickWidth: 4, brickArm: 2 }))).toBe(false);
    const pack = (shapes: WorkplaneShape[]) => exportLylProject({
      projectId: "p", projectName: "Bricks", createdAt: 1, modifiedAt: 2, shapes,
      history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = await importLylProject(await pack([shape({ brickType: "corner", brickLength: 4, brickWidth: 3, brickArm: 2, brickStuds: "center", brickHollow: false, brickScale: "large", brickPlay: -0.1, brickPlates: 6 })]));
    expect(restored.shapes[0]).toMatchObject({ kind: "brick", brickType: "corner", brickLength: 4, brickWidth: 3, brickArm: 2, brickStuds: "center", brickHollow: false, brickScale: "large", brickPlay: -0.1, brickPlates: 6 });
    await expect(pack([{ ...shape(), brickPlay: 1 } as WorkplaneShape]).then(importLylProject)).rejects.toThrow(/brickPlay/);
    await expect(pack([{ ...shape(), brickType: "figure" } as never]).then(importLylProject)).rejects.toThrow(/brickType/);
    await expect(pack([{ ...shape(), brickHollow: "yes" } as never]).then(importLylProject)).rejects.toThrow(/brickHollow/);
    await expect(pack([{ ...shape(), brickLength: 0 } as WorkplaneShape]).then(importLylProject)).rejects.toThrow(/brickLength/);
  });

  it("makes axles fit cross holes and pins fit pin holes at every play, gears mesh on the grid, and the motion parts have no studs", () => {
    // A negative play makes them grip (a press fit), as it makes studs grip tighter.
    for (const brickPlay of [0, 0.25, 0.5]) {
      for (const brickScale of ["normal", "large", "mini"] as const) {
        const m = brickMeasures(brickSettings({ brickPlay, brickScale }));
        expect(m.axleSpan, `axle ${brickPlay} ${brickScale}`).toBeLessThan(m.crossSpan);
        expect(m.axleArm, `arm ${brickPlay} ${brickScale}`).toBeLessThan(m.crossArm);
        expect(m.pinShaft, `pin ${brickPlay} ${brickScale}`).toBeLessThan(m.hole);
        expect(m.collar, `collar ${brickPlay} ${brickScale}`).toBeLessThan(m.holeSeat);
        // Two bricks side by side leave their two seats for the collar.
        expect(m.collarHeight, `collar height ${brickPlay} ${brickScale}`).toBeLessThan(2 * m.holeSeatDepth);
      }
    }
    // 8 teeth per stud of size: the pitch circles of two gears add up to their studs' distance on the grid.
    for (const [a, b] of [[2, 2], [2, 4], [3, 3], [3, 5]]) {
      const ga = brickGearPlan(brickSettings({ brickType: "gear", brickLength: a }), brickMeasures(brickSettings({})));
      const gb = brickGearPlan(brickSettings({ brickType: "gear", brickLength: b }), brickMeasures(brickSettings({})));
      expect(ga.teeth).toBe(8 * a);
      expect(ga.pitchRadius + gb.pitchRadius).toBeCloseTo(((a + b) / 2) * 8, 9);
    }
    expect(brickSettings({ brickType: "gear", brickLength: 20, brickWidth: 3 })).toMatchObject({ brickLength: 6, brickWidth: 6 });
    // With 8 teeth the cross hole's corners would cut through the root circle: 16 teeth at least.
    expect(brickSettings({ brickType: "gear", brickLength: 1 })).toMatchObject({ brickLength: 2, brickWidth: 2 });
    expect(brickSettings({ brickType: "pin", brickLength: 9, brickWidth: 3 })).toMatchObject({ brickLength: 4, brickWidth: 1 });
    expect(brickSettings({ brickType: "axle", brickLength: 12, brickWidth: 3 })).toMatchObject({ brickLength: 12, brickWidth: 1 });
    for (const brickType of ["axle", "pin", "gear", "wheel", "fence"] as const) expect(brickStudCentres(brickSettings({ brickType })), brickType).toEqual([]);
    expect(brickNaturalSize({ brickType: "axle", brickLength: 4 })).toEqual({ width: 31.8, depth: 4.8, height: 4.8 });
    expect(brickNaturalSize({ brickType: "pin", brickLength: 2 })).toMatchObject({ width: 6, depth: 6, height: 15.8 });
  });

  it("opens a window one plate up and a door from the floor, and gives a fence two gaps per stud", () => {
    const m = brickMeasures(brickSettings({}));
    expect(brickFrameOpening(brickSettings({ brickType: "window", brickLength: 4, brickWidth: 1, brickPlates: 9 }), m)).toEqual({ x0: -8, x1: 8, y0: 3.2, y1: 9 * 3.2 - 3.2 });
    expect(brickFrameOpening(brickSettings({ brickType: "door", brickLength: 4, brickWidth: 1, brickPlates: 18 }), m)).toMatchObject({ y0: -1 });
    expect(brickFrameOpening(brickSettings({ brickType: "window", brickLength: 2, brickPlates: 9 }), m)).toBeNull();
    expect(brickFrameOpening(brickSettings({ brickType: "window", brickLength: 4, brickPlates: 2 }), m)).toBeNull();
    expect(brickFrameOpening(brickSettings({ brickType: "door", brickLength: 4, brickPlates: 1 }), m)).toBeNull();
    expect(brickWarnings({ brickType: "window", brickLength: 2 })).toContain("openingTooSmall");
    expect(brickWarnings({ brickType: "door", brickLength: 4, brickPlates: 18 })).not.toContain("openingTooSmall");
    const fence = brickFencePlan(brickSettings({ brickType: "fence", brickLength: 4, brickWidth: 1, brickPlates: 3 }), m)!;
    expect(fence.gaps).toHaveLength(8);
    // A picket between the gaps, a whole one at each end.
    expect(fence.gaps[1][0] - fence.gaps[0][1]).toBeCloseTo(1.6, 9);
    expect(fence.gaps[0][0] + 16).toBeCloseTo(1.6, 9);
    expect(brickFencePlan(brickSettings({ brickType: "fence", brickPlates: 1 }), m)).toBeNull();
    expect(brickWarnings({ brickType: "fence", brickPlates: 1 })).toContain("openingTooSmall");
  });

  it("gives a hinge knuckles a second plate, turned round, fits between, with room round the pin", () => {
    for (const brickLength of [1, 2, 3, 4, 7]) {
      for (const brickScale of ["normal", "large", "mini"] as const) {
        const settings = brickSettings({ brickType: "hinge", brickLength, brickScale });
        const m = brickMeasures(settings);
        const plan = brickHingePlan(settings, m)!;
        const turned = plan.knuckles.map(([a, b]) => [-b, -a]);
        const label = `${brickLength} ${brickScale}`;
        expect(plan.knuckles, label).toHaveLength(brickLength);
        for (const [a, b] of plan.knuckles) {
          for (const [c, d] of turned) expect(Math.min(b, d) - Math.max(a, c), label).toBeLessThanOrEqual(-m.knuckleGap + 1e-9);
        }
        expect(plan.hole, label).toBeLessThan(plan.radius * 2 - 1.2 * m.scale);
      }
    }
    // Two plates on one axis, the second turned round: they share no material, and each is one body.
    for (const fields of [{ brickLength: 2, brickWidth: 1 }, { brickLength: 4, brickWidth: 2, brickPlay: 0.3 }, { brickLength: 3, brickWidth: 1, brickScale: "mini" as const }]) {
      const settings = brickSettings({ brickType: "hinge", brickPlates: 1, ...fields });
      const plan = brickHingePlan(settings, brickMeasures(settings))!;
      expectWhole(settings, JSON.stringify(fields));
      const first = brickManifold(runtime, settings);
      // The kernel's plan has y = -z of the part; the axis lies at y = -(axisZ - shift).
      const second = first.rotate([0, 0, 180]).translate([0, -2 * (plan.axisZ - plan.shift), 0]);
      expect(first.intersect(second).volume(), JSON.stringify(fields)).toBeLessThan(1e-6);
      expect(first.add(second).decompose().length, JSON.stringify(fields)).toBe(2);
    }
    const size = brickNaturalSize({ brickType: "hinge", brickLength: 2, brickWidth: 1, brickPlates: 1 });
    expect(size.width).toBeCloseTo(15.8, 9);
    expect(size.depth).toBeCloseTo(7.8 + 4.8, 9);
    expect(size.height).toBeCloseTo(5, 9);
  });

  it("takes a size asked for through MCP together with a setting as it is asked, and fits the box without one", () => {
    const stretched = { ...shape({ x: 4 } as never), depth: 40, height: 30 } as WorkplaneShape;
    // A size and a setting: the setting is taken (within its limits), the box and the place stay as asked.
    expect(brickUpdatePatch(stretched, { size: 50, brickLength: 6 })).toEqual({ size: 50, ...brickSettings({ ...stretched, brickLength: 6 }) });
    const wide = brickUpdatePatch(stretched, { width: 120, brickLength: 99 });
    expect(wide).toMatchObject({ width: 120, brickLength: BRICK_LIMITS.brickLength.max });
    expect(wide).not.toHaveProperty("depth");
    expect(wide).not.toHaveProperty("height");
    expect(wide).not.toHaveProperty("x");
    // A setting alone: the box follows it.
    expect(brickUpdatePatch(shape(), { brickPlates: 1 })).toMatchObject({ brickPlates: 1, height: brickNaturalSize({ brickPlates: 1 }).height, x: 0, z: 0, elevation: 0 });
  });
});
