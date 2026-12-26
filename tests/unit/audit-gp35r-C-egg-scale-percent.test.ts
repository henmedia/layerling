import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { measuredShapesExtent } from "@/components/workplane/ViewportOverlays";
import { restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { restoreGroupedChildren } from "@/lib/editorBooleans";
import { eggFootprint, eggPlan, eggSize, MIN_EGG_HALVES_HEIGHT, type EggParts } from "@/lib/eggPlan";
import { scaleShapesByPercentKeepingZones } from "@/lib/keepShapeZone";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const noLimit = () => 10_000;

function makeEgg(over: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    ...makeShapeFromAsset(shapeDefaultsAsset("egg")!, { x: 0, z: 0, elevation: 0 }),
    id: "egg-1",
    ...over,
  } as WorkplaneShape);
}

function makeBox(id: string, x: number, z: number, size = 20, elevation = 0): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x, z, elevation }),
    id,
    width: size,
    depth: size,
    height: size,
    size,
  } as WorkplaneShape);
}

function applyPercent(shapes: WorkplaneShape[], percent: number, mode: "together" | "each", maxSize = noLimit) {
  const bottomOf = (list: readonly WorkplaneShape[]) =>
    measuredShapesExtent(list, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3()).min.y;
  const result = scaleShapesByPercentKeepingZones(shapes, percent, mode, maxSize, shapes, bottomOf);
  if (!result.ok) throw new Error(result.reason);
  const byId = new Map(result.patches.map((entry) => [entry.id, entry.patch]));
  return shapes.map((shape) => {
    const patch = byId.get(shape.id);
    return patch ? canonicalizeShape({ ...shape, ...patch } as WorkplaneShape) : shape;
  });
}

function assertPrintableJoint(shape: WorkplaneShape, label: string) {
  const plan = eggPlan(shape);
  const joint = plan.joint!;
  expect(joint, label).not.toBeNull();
  const neckWall = joint.outer - joint.gap - joint.depth - joint.bore;
  const minNeckWall = shape.eggParts === "screw" ? 1.2 : 1.6;
  expect(neckWall, `${label} neckWall`).toBeGreaterThanOrEqual(minNeckWall - 1e-6);
  expect(joint.bore, `${label} bore`).toBeGreaterThan(1);
  expect(joint.pitch, `${label} pitch`).toBeLessThanOrEqual(joint.pitchLimit + 1e-9);
  expect(joint.gap, `${label} gap`).toBeLessThanOrEqual(joint.gapLimit + 1e-9);
  if (shape.eggParts === "screw") {
    expect(joint.depth, `${label} thread depth`).toBeGreaterThan(0.2);
    expect(joint.neck - joint.tip - (joint.mouth - joint.outer) / 0.7, `${label} straight`).toBeGreaterThan(1.1);
  }
  if (shape.eggParts === "click") {
    expect(joint.bead!.size - joint.gap, `${label} bead bite`).toBeGreaterThan(0.04);
  }
}

describe("Audit gp35r-C: split egg scales its own width and height by percent while box follows", () => {
  it.each(["slip", "click", "screw"] as const)(
    "scales eggWidth and eggHeight exactly by percent on %s halves, keeping fit play in mm and joint printable",
    (eggParts) => {
      const start = makeEgg({
        eggParts,
        eggWidth: 45,
        eggHeight: 60,
        eggWidest: 0.55,
        eggNeck: 8,
        eggWall: 2,
        eggGap: eggParts === "slip" ? 0.12 : 0.22,
        eggPitch: 3,
      });
      const startOwn = eggSize(start);
      for (const percent of [50, 75, 150, 200]) {
        const factor = percent / 100;
        const [scaled] = applyPercent([start], percent, "together");
        const own = eggSize(scaled);
        expect(own.width, `${eggParts} ${percent}% width`).toBeCloseTo(startOwn.width * factor, 5);
        expect(own.height, `${eggParts} ${percent}% height`).toBeCloseTo(startOwn.height * factor, 5);
        expect(own.height / own.width, `${eggParts} ${percent}% ratio`).toBeCloseTo(startOwn.height / startOwn.width, 6);
        expect({ width: scaled.width, depth: scaled.depth, height: scaled.height }).toEqual(eggFootprint(scaled));
        // Fit play stays in mm, never scaled.
        expect(scaled.eggGap, `${eggParts} ${percent}% gap`).toBe(start.eggGap);
        expect(scaled.eggNeck, `${eggParts} ${percent}% neck`).toBe(start.eggNeck);
        expect(scaled.eggWall, `${eggParts} ${percent}% wall`).toBe(start.eggWall);
        expect(scaled.eggPitch, `${eggParts} ${percent}% pitch`).toBe(start.eggPitch);
        expect(scaled.elevation ?? 0, `${eggParts} ${percent}% elevation`).toBeCloseTo(0, 4);
        assertPrintableJoint(scaled, `${eggParts} ${percent}%`);
      }

      // Shrinking past the halves minimum clamps proportionally instead of distorting aspect ratio.
      const [shrunk] = applyPercent([start], 30, "together");
      const shrunkOwn = eggSize(shrunk);
      expect(shrunkOwn.height).toBeCloseTo(MIN_EGG_HALVES_HEIGHT, 5);
      expect(shrunkOwn.height / shrunkOwn.width).toBeCloseTo(startOwn.height / startOwn.width, 6);
      expect(shrunk.eggGap).toBe(start.eggGap);
      assertPrintableJoint(shrunk, `${eggParts} 30% clamped`);
    },
  );

  it("keeps proportions on 120 seeded random slip/click/screw eggs scaled by percent", () => {
    let state = 35022026;
    const rand = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 0x100000000;
    };
    const kinds: EggParts[] = ["slip", "click", "screw"];
    let maxRatioError = 0;
    for (let i = 0; i < 120; i += 1) {
      const eggParts = kinds[i % 3]!;
      const eggWidth = 25 + rand() * 90;
      const eggHeight = 35 + rand() * 120;
      const eggWidest = 0.3 + rand() * 0.3;
      const eggNeck = 4 + rand() * 20;
      const eggGap = 0.08 + rand() * 0.3;
      const eggWall = 1.2 + rand() * 3.5;
      const eggPitch = 1.8 + rand() * 3.5;
      const percent = [50, 75, 130, 200][i % 4]!;
      const start = makeEgg({ eggParts, eggWidth, eggHeight, eggWidest, eggNeck, eggGap, eggWall, eggPitch });
      const startOwn = eggSize(start);
      const [scaled] = applyPercent([start], percent, "together");
      const scaledOwn = eggSize(scaled);
      const err = Math.abs((scaledOwn.height / scaledOwn.width) / (startOwn.height / startOwn.width) - 1);
      maxRatioError = Math.max(maxRatioError, err);
      expect(scaled.eggGap).toBe(start.eggGap);
      assertPrintableJoint(scaled, `seed ${i}`);
    }
    expect(maxRatioError).toBeLessThan(1e-5);
  });

  it("scales split eggs accurately in multi-selection (together and each), inside groups, and on edge-treatment restore", () => {
    const egg = makeEgg({ id: "egg-m", eggParts: "screw", eggWidest: 0.55, eggNeck: 8, eggGap: 0.25, x: -60, z: 0, elevation: 10 });
    const companion = makeBox("box-m", 60, 0, 20, 0);

    // Multi-selection: together
    const [eggTogether, boxTogether] = applyPercent([egg, companion], 200, "together");
    expect(eggSize(eggTogether)).toEqual({ width: 90, height: 120 });
    expect(eggTogether.eggGap).toBe(0.25);
    expect(eggTogether.elevation ?? 0).toBeCloseTo(20, 3);
    expect(boxTogether.elevation ?? 0).toBeCloseTo(0, 3);
    expect(boxTogether.width).toBeCloseTo(40, 4);

    // Multi-selection: each
    const [eggEach, boxEach] = applyPercent([egg, companion], 200, "each");
    expect(eggSize(eggEach)).toEqual({ width: 90, height: 120 });
    expect(eggEach.x).toBeCloseTo(-60, 4);
    expect(eggEach.elevation ?? 0).toBeCloseTo(10, 3);
    expect(boxEach.x).toBeCloseTo(60, 4);

    // Group member: closed group scaled uniformly by percent, then ungrouped via restoreGroupedChildren.
    const localEgg: WorkplaneShape = { ...egg, id: "child-egg", x: 0, z: 0, elevation: 0 };
    const group: WorkplaneShape = {
      id: "grp-1",
      name: "Group",
      kind: "box",
      color: "#cccccc",
      x: 0,
      z: 0,
      elevation: 0,
      width: shapeWidth(localEgg),
      depth: shapeDepth(localEgg),
      height: localEgg.height,
      size: Math.max(shapeWidth(localEgg), shapeDepth(localEgg)),
      rotation: 0,
      groupOperation: "bundle",
      groupedBaseWidth: shapeWidth(localEgg),
      groupedBaseDepth: shapeDepth(localEgg),
      groupedBaseHeight: localEgg.height,
      groupedShapes: [localEgg],
    } as WorkplaneShape;
    const scaledGroupResult = scaleShapesByPercent([group], 200, "together", noLimit);
    expect(scaledGroupResult.ok).toBe(true);
    if (!scaledGroupResult.ok) throw new Error(scaledGroupResult.reason);
    const scaledGroup = canonicalizeShape({ ...group, ...scaledGroupResult.patches[0]!.patch } as WorkplaneShape);
    const [restoredMember] = restoreGroupedChildren(scaledGroup);
    expect(eggSize(restoredMember)).toEqual({ width: 90, height: 120 });
    expect(restoredMember.eggGap).toBe(0.25);
    assertPrintableJoint(restoredMember, "ungrouped member");

    // Edge-treatment undo after uniform scaling keeps egg proportions.
    const before = makeEgg({ id: "egg-h", eggParts: "click", eggWidest: 0.55, eggNeck: 8, eggGap: 0.2 });
    const entry = {
      id: "et-1",
      before,
      appliedFrame: {
        x: before.x,
        z: before.z,
        elevation: before.elevation ?? 0,
        width: shapeWidth(before),
        depth: shapeDepth(before),
        height: before.height,
        rotation: 0,
        rotationX: 0,
        rotationZ: 0,
      },
    };
    const treated: WorkplaneShape = {
      ...before,
      cadBrep: "stub",
      width: shapeWidth(before) * 2,
      depth: shapeDepth(before) * 2,
      height: before.height * 2,
      size: Math.max(shapeWidth(before), shapeDepth(before)) * 2,
      edgeTreatmentHistory: [entry],
    } as WorkplaneShape;
    const undone = canonicalizeShape(restoreShapeBeforeEdgeTreatment(treated, entry));
    expect(eggSize(undone)).toEqual({ width: 90, height: 120 });
    expect(undone.eggGap).toBe(0.2);
    assertPrintableJoint(undone, "restored after edge treatment");
  });

  it("checks maxSize against actual egg box so split eggs near maxSize are not falsely rejected", () => {
    const big = makeEgg({ eggParts: "screw", eggWidth: 100, eggHeight: 120 });
    // Old box width 206 * 4.9 = 1009.4 > 1000, but actual new box width is 2 * 490 + 6 = 986 <= 1000.
    const ok = scaleShapesByPercent([big], 490, "together", () => 1000);
    expect(ok.ok).toBe(true);
    const tooBig = scaleShapesByPercent([big], 600, "together", () => 1000);
    expect(tooBig).toMatchObject({ ok: false, reason: "tooLarge" });
  });
});
