import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { BRICK_LIBRARY_ENTRIES, BRICK_LIMITS, BRICK_TYPES, brickAxleHoleSpots, brickBarPlan, brickGridX, brickGridZ, brickGutterGroove, brickStepHeights, brickHingePlan, brickFencePlan, brickFrameOpening, brickGearPlan, brickEntrySettings, brickMeasures, brickNaturalSize, brickSettings, brickSlopeAngle, brickStudCentres, brickWarnings, normalizeBrickNumber, brickPinHoles } from "@/lib/brick";
import { brickManifold, brickTriangles } from "@/lib/brickGeometry";
import { BRICK_EXACT_MAX_PIECES, brickPieceCount } from "@/lib/brickSolid";
import { brickCreatePatch, brickSettingsPatch, brickUpdatePatch } from "@/lib/brickEdit";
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

/** Whether the body (the kernel's frame: z up, y = -z of the part) has material at a point. */
function materialAt(body: ReturnType<typeof brickManifold>, x: number, y: number, z: number) {
  return body.intersect(runtime.Manifold.cube([0.1, 0.1, 0.1], true).translate([x, y, z])).volume() > 1e-6;
}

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
   }, 60000);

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
    // An unrelated setting keeps a legacy stretched brick's size; a size change snaps it to whole studs and plates.
    const unrelated = { ...stretched, ...brickSettingsPatch(stretched, { brickHollow: false }) } as WorkplaneShape;
    expect(unrelated.width).toBeCloseTo(stretched.width, 6);
    foot(unrelated).forEach((value, i) => expect(value).toBeCloseTo(foot(stretched)[i], 6));
    const patch = brickSettingsPatch(stretched, { brickLength: 6, brickPlates: 1 });
    const after = { ...stretched, ...patch } as WorkplaneShape;
    expect(after.brickLength).toBe(6);
    expect(after.width).toBeCloseTo(brickNaturalSize({ brickLength: 6 }).width, 6);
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

  it("gives a brick with axle holes a cross hole down through solid tubes, so an axle cannot turn in it", () => {
    const settings = brickSettings({ brickType: "axleHole", brickLength: 2, brickWidth: 2, brickPlates: 3 });
    const m = brickMeasures(settings);
    expect(brickAxleHoleSpots(settings)).toEqual([[1, 1]]);
    expect(brickAxleHoleSpots(brickSettings({ brickType: "axleHole", brickLength: 4, brickWidth: 1 }))).toEqual([]);
    expect(brickWarnings({ brickType: "axleHole", brickLength: 4, brickWidth: 1 })).toContain("axleHoleTooSmall");
    const body = brickManifold(runtime, settings);
    const x = brickGridX(settings, m, 1);
    const y = -brickGridZ(settings, m, 1);
    // Along the hole's arm there is room top to bottom; between two arms, where a round bore would be open, the tube is
    // solid, also under the top.
    for (const z of [0.5, 4, 9.2]) {
      expect(materialAt(body, x + 2, y, z), `arm at ${z}`).toBe(false);
      expect(materialAt(body, x + 1.6, y + 1.6, z), `between arms at ${z}`).toBe(true);
    }
    // The axle's cross fits the hole at every play.
    for (const brickPlay of [0, 0.2, 0.5]) {
      const fit = brickMeasures({ brickScale: "normal", brickPlay });
      expect(fit.crossSpan).toBeGreaterThan(fit.axleSpan);
      expect(fit.crossArm).toBeGreaterThan(fit.axleArm);
    }
  });

  it("gives a beam a pin hole with seats at every stud and the height of its width, and a crank its axle hole and handle", () => {
    const beam = brickSettings({ brickType: "beam", brickLength: 5, brickWidth: 3, brickPlates: 6 });
    expect(beam.brickWidth).toBe(1);
    const m = brickMeasures(beam);
    expect(brickNaturalSize(beam)).toMatchObject({ width: 39.8, depth: 7.8, height: 7.8 });
    // A pin two studs long holds two beams lying on each other.
    expect(brickNaturalSize({ brickType: "pin", brickLength: 2 }).height).toBeGreaterThan(2 * brickNaturalSize(beam).height);
    const plan = brickBarPlan(beam, m)!;
    expect(plan.centres).toEqual([-16, -8, 0, 8, 16]);
    const body = brickManifold(runtime, beam);
    for (const x of plan.centres) {
      expect(materialAt(body, x, 0, 3.9), `hole at ${x}`).toBe(false);
      expect(materialAt(body, x + m.hole / 2 + 0.2, 0, 3.9), `wall at ${x}`).toBe(true);
      // The seat at each face is wider than the hole.
      expect(materialAt(body, x + m.hole / 2 + 0.2, 0, 0.4), `seat at ${x}`).toBe(false);
    }
    const crank = brickSettings({ brickType: "crank", brickLength: 1, brickPlates: 2 });
    expect(crank.brickLength).toBe(2);
    expect(brickNaturalSize(crank)).toMatchObject({ width: 15.8, depth: 7.8 });
    expect(brickNaturalSize(crank).height).toBeCloseTo(6.4 + 8, 9);
    const arm = brickManifold(runtime, crank);
    expect(materialAt(arm, -4 + 2, 0, 3), "cross hole's arm").toBe(false);
    expect(materialAt(arm, -4 + 1.6, 1.6, 3), "between the cross hole's arms").toBe(true);
    expect(materialAt(arm, 4, 0, 6.4 + 7.5), "handle").toBe(true);
    expect(materialAt(arm, -4, 0, 6.4 + 1), "nothing over the axle").toBe(false);
  });

  it("gives a gutter an open channel along it and steps a lower row for each step, both hollow underneath", () => {
    const gutter = brickSettings({ brickType: "gutter", brickLength: 4, brickWidth: 1, brickPlates: 2 });
    const m = brickMeasures(gutter);
    const groove = brickGutterGroove(gutter, m)!;
    expect(groove.radius).toBeCloseTo(4 - 0.1 - 1.2, 9);
    expect(brickGutterGroove(brickSettings({ brickType: "gutter", brickPlates: 1 }), m)).toBeNull();
    expect(brickWarnings({ brickType: "gutter", brickPlates: 1 })).toContain("openingTooSmall");
    expect(brickStudCentres(gutter)).toEqual([]);
    const channel = brickManifold(runtime, gutter);
    for (const x of [-15.5, 0, 15.5]) {
      expect(materialAt(channel, x, 0, 6.4 - groove.radius + 0.3), `channel at ${x}`).toBe(false);
      expect(materialAt(channel, x, 0, 6.4 - groove.radius - 0.3), `floor at ${x}`).toBe(true);
    }
    // Hollow under each stud's place (the thin pins stand between them).
    for (const x of [-12, -4, 4, 12]) expect(materialAt(channel, x, 0, 1), `hollow at ${x}`).toBe(false);
    const steps = brickSettings({ brickType: "steps", brickLength: 2, brickWidth: 1, brickPlates: 9 });
    expect(steps.brickWidth).toBe(2);
    const three = brickSettings({ brickType: "steps", brickLength: 2, brickWidth: 3, brickPlates: 9 });
    expect(brickStepHeights(three, m)!.map((h) => Math.round(h * 10) / 10)).toEqual([28.8, 19.2, 9.6]);
    expect(brickStudCentres(three)).toEqual([]);
    const stair = brickManifold(runtime, three);
    // Row by row from the back (kernel y = 8) to the front (y = -8): solid just under its step, open just over it.
    for (const [row, top] of [[8, 28.8], [0, 19.2], [-8, 9.6]]) {
      expect(materialAt(stair, 0, row, top - 0.3), `step at ${row}`).toBe(true);
      if (top < 28.8) expect(materialAt(stair, 0, row, top + 0.3), `over the step at ${row}`).toBe(false);
    }
    expect(materialAt(stair, 0, -8, 1), "hollow under the front step").toBe(false);
  });

  it("takes a size asked for through MCP as the nearest whole studs and plates, never stretching the part", () => {
    const stretched = { ...shape({ x: 4 } as never), depth: 40, height: 30 } as WorkplaneShape;
    const unstretched = (patch: Partial<WorkplaneShape>) => {
      const own = brickNaturalSize(patch as BrickFields);
      expect(patch.width).toBeCloseTo(own.width, 6);
      expect(patch.depth).toBeCloseTo(own.depth, 6);
      expect(patch.height).toBeCloseTo(own.height, 6);
    };
    // A width with a setting: the width wins for the length, the setting is kept for the rest.
    const wide = brickUpdatePatch(stretched, { width: 50, brickPlates: 1 });
    expect(wide).toMatchObject({ brickLength: 6, brickWidth: 2, brickPlates: 1 });
    unstretched(wide);
    // Past the limits: the most studs there are.
    expect(brickUpdatePatch(stretched, { width: 1200, brickLength: 99 })).toMatchObject({ brickLength: BRICK_LIMITS.brickLength.max });
    // A height alone: whole plates; the size of the footprint: both sides in proportion.
    expect(brickUpdatePatch(shape(), { height: 20 })).toMatchObject({ brickPlates: 6 });
    const footprint = brickUpdatePatch(shape(), { size: 48 });
    expect(footprint).toMatchObject({ brickLength: 6, brickWidth: 3 });
    unstretched(footprint);
    // A place asked for stays as asked; without one the middle of the underside stays where it was.
    expect(brickUpdatePatch(shape(), { width: 40, x: 12 })).toMatchObject({ x: 12 });
    expect(brickUpdatePatch(shape(), { width: 40 })).toMatchObject({ x: 0, z: 0, elevation: 0 });
    // A setting alone: the box follows it.
    expect(brickUpdatePatch(shape(), { brickPlates: 1 })).toMatchObject({ brickPlates: 1, height: brickNaturalSize({ brickPlates: 1 }).height, x: 0, z: 0, elevation: 0 });
  });

  it("makes a brick asked for at a size through MCP in whole studs and plates", () => {
    const made = brickCreatePatch(shape(), { width: 24, depth: 24, height: 24 });
    expect(made).toMatchObject({ brickLength: 3, brickWidth: 3 });
    expect(made.height).toBeCloseTo(brickNaturalSize(made as BrickFields).height, 6);
    expect(brickCreatePatch(shape({ brickType: "round" }), { width: 40 })).toMatchObject({ brickLength: 5, brickWidth: 5 });
    // Without a size, the settings' own box.
    expect(brickCreatePatch(shape({ brickLength: 6 }), {})).toMatchObject({ brickLength: 6, width: brickNaturalSize({ brickLength: 6 }).width });
  });
});

describe("pin holes of a pin-hole brick (review of #2863)", () => {
  const holes = (plates: number, play = 0) => {
    const settings = brickSettings({ brickType: "pinHole", brickLength: 4, brickWidth: 2, brickPlates: plates, brickPlay: play });
    return brickPinHoles(settings, brickMeasures(settings));
  };
  it("puts the holes of a three-plate brick at the usual 5.8 mm", () => {
    expect(holes(3).centre).toBeCloseTo(5.8, 6);
    expect(holes(3).xs.length).toBe(3);
  });
  it("leaves a two-plate brick without holes, as the wider collar seat would break through the walls", () => {
    expect(holes(2).xs).toEqual([]);
    expect(holes(2, 0.5).xs).toEqual([]);
  });
});

describe("exact body of a motion part (review of #2865)", () => {
  it("counts no tubes or pins for a wheel, an axle or a gear, so a long one still builds exactly", () => {
    for (const brickType of ["wheel", "axle", "gear"] as const) {
      expect(brickPieceCount({ brickType, brickLength: 48, brickHollow: true }), brickType).toBeLessThanOrEqual(BRICK_EXACT_MAX_PIECES);
      expect(brickPieceCount({ brickType, brickLength: 48, brickHollow: true }), brickType).toBe(brickPieceCount({ brickType, brickLength: 48, brickHollow: false }));
    }
  });
});
