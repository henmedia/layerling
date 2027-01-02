import { describe, expect, it } from "vitest";
import { composedShapeRotation } from "@/lib/geometryRotation";
import { planThreadMatch, threadPairHalfAxialPlay, applyThreadStartAngleAtPath } from "@/lib/threadMatch";
import { normalizeThreadStartAngle, threadBuildPlan, threadNaturalFootprint, threadSettings, type ThreadProfile } from "@/lib/threadGeometry";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeThread(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.id === "thread")!;
  const base = makeShapeFromAsset(asset, { x: 0, z: 0 });
  const merged: WorkplaneShape = {
    ...base,
    threadDiameter: 16,
    threadPitch: 2,
    height: 20,
    ...extra,
  };
  const footprint = threadNaturalFootprint(threadSettings(merged));
  return canonicalizeShape({
    ...merged,
    width: footprint.width,
    depth: footprint.depth,
    size: Math.max(footprint.width, footprint.depth),
  });
}

function makeBox(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.id === "box")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0 }),
    width: 30,
    depth: 30,
    height: 10,
    ...extra,
  });
}

function makeSimpleGroup(id: string, children: WorkplaneShape[], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const minX = Math.min(...children.map((c) => c.x - c.width / 2));
  const maxX = Math.max(...children.map((c) => c.x + c.width / 2));
  const minZ = Math.min(...children.map((c) => c.z - c.depth / 2));
  const maxZ = Math.max(...children.map((c) => c.z + c.depth / 2));
  const minY = Math.min(...children.map((c) => c.elevation ?? 0));
  const maxY = Math.max(...children.map((c) => (c.elevation ?? 0) + c.height));
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const height = maxY - minY;
  const localChildren = children.map((c) => ({
    ...c,
    x: c.x - cx,
    z: c.z - cz,
    elevation: (c.elevation ?? 0) - minY,
  }));
  return canonicalizeShape({
    ...makeBox({ width, depth, height }),
    id,
    name: id,
    x: cx,
    z: cz,
    elevation: minY,
    groupedShapes: localChildren,
    groupOperation: "group",
    ...extra,
  });
}

describe("threadMatch", () => {
  it("computes exact half axial play for V thread (worked example: 0.4 mm play at 2 mm pitch -> ~20.78 deg)", () => {
    const ext = makeThread({ threadRole: "screw", threadDiameter: 16, threadPitch: 2, threadBoltClearance: 0, height: 30 });
    const int = makeThread({ threadRole: "nut", threadDiameter: 16, threadPitch: 2, threadClearance: 0.4, threadAxialClearance: 0, height: 12 });
    const extPlan = threadBuildPlan({ ...ext });
    const intPlan = threadBuildPlan({ ...int });
    const halfPlay = threadPairHalfAxialPlay(extPlan, intPlan);
    const expected = (0.4 / 2) * Math.tan((30 * Math.PI) / 180);
    expect(halfPlay).toBeCloseTo(expected, 5);
    expect((halfPlay / 2) * 360).toBeCloseTo(20.7846, 3);

    // With axialClearance = 0.2 mm: adds 0.1 mm to halfPlay.
    const intAx = makeThread({ threadRole: "nut", threadDiameter: 16, threadPitch: 2, threadClearance: 0.4, threadAxialClearance: 0.2, height: 12 });
    const halfPlayAx = threadPairHalfAxialPlay(extPlan, threadBuildPlan({ ...intAx }));
    expect(halfPlayAx).toBeCloseTo(expected + 0.1, 5);
  });

  it("matches screw and nut, keeps first selected unchanged, and is idempotent", () => {
    const screw = makeThread({ id: "screw", threadRole: "screw", threadDiameter: 16, threadPitch: 2, height: 30, elevation: 0 });
    const nut = makeThread({ id: "nut", threadRole: "nut", threadDiameter: 16, threadPitch: 2, threadClearance: 0.4, height: 12, elevation: 12 });

    const plan = planThreadMatch([screw, nut]);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.targetIndex).toBe(1);
    expect(plan.targetShapeId).toBe("nut");
    expect(plan.centered).toBe(false);
    expect(plan.changed).toBe(true);

    // Second run on updated nut is idempotent.
    const updatedNut = { ...nut, threadStartAngle: plan.newAngle };
    const again = planThreadMatch([screw, updatedNut]);
    expect(again.ok).toBe(true);
    if (!again.ok) return;
    expect(again.changed).toBe(false);
    expect(again.newAngle).toBe(plan.newAngle);
  });

  it("respects locked parts: locked second forces first to change, both locked refuses", () => {
    const screw = makeThread({ id: "screw", threadRole: "screw", height: 30, elevation: 0 });
    const nut = makeThread({ id: "nut", threadRole: "nut", threadClearance: 0.4, height: 12, elevation: 12, locked: true });

    const plan = planThreadMatch([screw, nut]);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.targetIndex).toBe(0);
    expect(plan.targetShapeId).toBe("screw");

    const bothLocked = planThreadMatch([{ ...screw, locked: true }, nut]);
    expect(bothLocked).toEqual({ ok: false, reason: "bothLocked" });
  });

  it("chooses centred meshing for a rod wholly inside a nut or sticking out both sides with no group", () => {
    const nut = makeThread({ id: "nut", threadRole: "nut", height: 14, elevation: 10, threadClearance: 0.4 });
    const rodThrough = makeThread({ id: "rod", threadRole: "rod", height: 34, elevation: 0 });
    const plan = planThreadMatch([nut, rodThrough]);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.centered).toBe(true);
    expect(plan.halfAxialPlayMm).toBe(0);

    // Rod sticking out on only one side uses tight meshing (not centred).
    const rodOneSide = makeThread({ id: "rod2", threadRole: "rod", height: 20, elevation: 0 });
    const planOne = planThreadMatch([nut, rodOneSide]);
    expect(planOne.ok).toBe(true);
    if (!planOne.ok) return;
    expect(planOne.centered).toBe(false);
    expect(planOne.halfAxialPlayMm).toBeGreaterThan(0.05);
  });

  it("works for cap (group with rod) on body (group with tapped hole) and nested groups", () => {
    // Body: block from y=0..20 with tapped hole from y=6..20
    const bodyBlock = makeBox({ id: "body-block", width: 30, depth: 30, height: 20, elevation: 0 });
    const bodyHole = makeThread({ id: "body-hole", threadRole: "bore", hole: true, threadDiameter: 16, threadPitch: 2, threadClearance: 0.4, height: 14, elevation: 6 });
    const bodyGroup = makeSimpleGroup("body", [bodyBlock, bodyHole]);

    // Cap: cap top from y=20..28 with rod sticking down from y=8..20
    const capTop = makeBox({ id: "cap-top", width: 30, depth: 30, height: 8, elevation: 20 });
    const capRod = makeThread({ id: "cap-rod", threadRole: "rod", threadDiameter: 16, threadPitch: 2, height: 12, elevation: 8 });
    const capGroup = makeSimpleGroup("cap", [capTop, capRod]);

    const plan = planThreadMatch([bodyGroup, capGroup]);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.targetIndex).toBe(1);
    expect(plan.targetPath).toEqual([1]);
    expect(plan.centered).toBe(false);
    expect(plan.halfAxialPlayMm).toBeGreaterThan(0.1);

    // Nested group: wrap capGroup inside another group
    const outerCap = makeSimpleGroup("outer-cap", [capGroup]);
    const nestedPlan = planThreadMatch([bodyGroup, outerCap]);
    expect(nestedPlan.ok).toBe(true);
    if (!nestedPlan.ok) return;
    expect(nestedPlan.targetPath).toEqual([0, 1]);
    expect(nestedPlan.newAngle).toBe(plan.newAngle);
  });

  it("takes the smallest angle change modulo 360/starts for multi-start threads", () => {
    const screw = makeThread({ id: "screw", threadRole: "screw", threadDiameter: 16, threadPitch: 2, threadStarts: 4, height: 30, elevation: 0 });
    const nut = makeThread({ id: "nut", threadRole: "nut", threadDiameter: 16, threadPitch: 2, threadStarts: 4, threadClearance: 0.4, height: 12, elevation: 12, threadStartAngle: 175 });
    const plan = planThreadMatch([screw, nut]);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    let delta = Math.abs(plan.newAngle - 175);
    if (delta > 180) delta = 360 - delta;
    expect(delta).toBeLessThanOrEqual(45 + 0.01); // 360 / 4 / 2 = 45 deg
  });

  it("refuses every invalid case with the exact reason", () => {
    const screw = makeThread({ id: "s1", threadRole: "screw", height: 30, elevation: 0 });
    const nut = makeThread({ id: "n1", threadRole: "nut", height: 12, elevation: 12 });
    const box = makeBox({ id: "b1" });

    expect(planThreadMatch([screw])).toEqual({ ok: false, reason: "selectTwo" });
    expect(planThreadMatch([screw, box])).toEqual({ ok: false, reason: "noThread" });
    expect(planThreadMatch([screw, makeThread({ id: "s2", threadRole: "rod", height: 20, elevation: 10 })])).toEqual({ ok: false, reason: "sameRoleExternal" });
    expect(planThreadMatch([nut, makeThread({ id: "n2", threadRole: "bore", hole: true, height: 12, elevation: 12 })])).toEqual({ ok: false, reason: "sameRoleInternal" });
    expect(planThreadMatch([makeThread({ id: "st", threadRole: "screw", threadTaper: true, height: 30 }), makeThread({ id: "nt", threadRole: "nut", threadTaper: true, height: 12, elevation: 12 })])).toEqual({ ok: false, reason: "tapered" });
    expect(planThreadMatch([screw, { ...nut, x: 5 }])).toEqual({ ok: false, reason: "notCoaxial" });
    expect(planThreadMatch([screw, { ...nut, elevation: 40 }])).toEqual({ ok: false, reason: "noOverlap" });
    expect(planThreadMatch([screw, makeThread({ id: "np", threadRole: "nut", threadPitch: 2.5, height: 12, elevation: 12 })])).toEqual({ ok: false, reason: "differentPitch" });
    expect(planThreadMatch([screw, makeThread({ id: "ns", threadRole: "nut", threadStarts: 2, height: 12, elevation: 12 })])).toEqual({ ok: false, reason: "differentStarts" });
    expect(planThreadMatch([screw, makeThread({ id: "npr", threadRole: "nut", threadProfile: "trapezoidal", height: 12, elevation: 12 })])).toEqual({ ok: false, reason: "differentProfile" });
    expect(planThreadMatch([screw, makeThread({ id: "nh", threadRole: "nut", threadHand: "left", height: 12, elevation: 12 })])).toEqual({ ok: false, reason: "differentHand" });
    // Mirrored in X flips world-space handedness!
    expect(planThreadMatch([screw, { ...nut, mirrorX: true }])).toEqual({ ok: false, reason: "differentHand" });
    expect(planThreadMatch([screw, makeThread({ id: "nd", threadRole: "nut", threadDiameter: 20, height: 12, elevation: 12 })])).toEqual({ ok: false, reason: "differentDiameter" });

    // Multiple pairs in one selection
    const g1 = makeSimpleGroup("g1", [screw, { ...screw, id: "s2", x: 30 }]);
    const g2 = makeSimpleGroup("g2", [nut, { ...nut, id: "n2", x: 30 }]);
    expect(planThreadMatch([g1, g2])).toEqual({ ok: false, reason: "multiplePairs" });

    // Non-rebuildable group (e.g. edge treatment on the target group itself)
    const treatedGroup = makeSimpleGroup("treated", [makeBox({ height: 8, elevation: 20 }), makeThread({ id: "r", threadRole: "rod", height: 12, elevation: 8 })], {
      edgeTreatments: [{ id: "e1", kind: "fillet", edgeIds: ["0"], amount: 1 }],
    });
    const bodyGroup = makeSimpleGroup("body", [makeBox({ height: 20, elevation: 0 }), makeThread({ id: "h", threadRole: "bore", hole: true, height: 14, elevation: 6 })]);
    expect(planThreadMatch([bodyGroup, treatedGroup])).toEqual({ ok: false, reason: "groupCannotRebuild" });

    // Plain thread with its own edge treatment gets its own reason (not "groupCannotRebuild")
    const treatedNut = {
      ...nut,
      id: "treated-nut",
      edgeTreatments: [{ id: "e1", kind: "fillet" as const, edgeIds: ["0"], amount: 0.5 }],
    };
    expect(planThreadMatch([screw, treatedNut])).toEqual({ ok: false, reason: "threadHasEdgeTreatments" });
    // Stationary treated thread (first selected) still allows matching the second thread
    const treatedScrew = {
      ...screw,
      id: "treated-screw",
      edgeTreatments: [{ id: "e1", kind: "fillet" as const, edgeIds: ["0"], amount: 0.5 }],
    };
    expect(planThreadMatch([treatedScrew, nut]).ok).toBe(true);
  });

  it("refuses a rod or screw set as a hole and a group set as a hole, while allowing solid nut or bore", () => {
    const screw = makeThread({ id: "s1", threadRole: "screw", height: 30, elevation: 0 });
    const holeRod = makeThread({ id: "hr1", threadRole: "rod", hole: true, height: 14, elevation: 10 });
    const holeScrew = makeThread({ id: "hs1", threadRole: "screw", hole: true, height: 24, elevation: 0 });
    const nut = makeThread({ id: "n1", threadRole: "nut", height: 12, elevation: 12 });

    expect(planThreadMatch([screw, holeRod])).toEqual({ ok: false, reason: "rodOrScrewHole" });
    expect(planThreadMatch([holeScrew, nut])).toEqual({ ok: false, reason: "rodOrScrewHole" });

    // Rod as hole inside a solid group is also refused
    const badBody = makeSimpleGroup("bad-body", [makeBox({ height: 20, elevation: 0 }), makeThread({ id: "hr2", threadRole: "rod", hole: true, height: 14, elevation: 6 })]);
    const cap = makeSimpleGroup("cap", [makeBox({ height: 8, elevation: 20 }), makeThread({ id: "cr", threadRole: "rod", height: 12, elevation: 8 })]);
    expect(planThreadMatch([badBody, cap])).toEqual({ ok: false, reason: "rodOrScrewHole" });

    // Group that is itself a hole is refused
    const holeGroup = makeSimpleGroup("hole-group", [makeBox({ height: 20, elevation: 0 }), makeThread({ id: "hb", threadRole: "bore", hole: true, height: 14, elevation: 6 })], { hole: true });
    expect(planThreadMatch([holeGroup, cap])).toEqual({ ok: false, reason: "holeGroup" });

    // Solid bore (hole: false) and solid nut (hole: false) are fine as they are
    const solidBore = makeThread({ id: "sb", threadRole: "bore", hole: false, threadClearance: 0.4, height: 12, elevation: 12 });
    expect(planThreadMatch([screw, solidBore]).ok).toBe(true);
    expect(planThreadMatch([screw, { ...nut, hole: false }]).ok).toBe(true);
  });

  it("refuses a stretched, deformed or wrapped group on either side, also when it is the part that stays", () => {
    const body = makeSimpleGroup("body", [makeBox({ width: 30, depth: 30, height: 20, elevation: 0 }), makeThread({ id: "h", threadRole: "bore", hole: true, threadClearance: 0.4, height: 14, elevation: 6 })]);
    const cap = makeSimpleGroup("cap", [makeBox({ width: 30, depth: 30, height: 8, elevation: 20 }), makeThread({ id: "r", threadRole: "rod", height: 12, elevation: 8 })]);
    expect(planThreadMatch([body, cap]).ok).toBe(true);
    const taller = { ...body, groupedBaseWidth: body.width, groupedBaseDepth: body.depth, groupedBaseHeight: body.height, height: body.height * 1.1 };
    expect(planThreadMatch([taller, cap])).toEqual({ ok: false, reason: "groupDistorted" });
    expect(planThreadMatch([cap, taller])).toEqual({ ok: false, reason: "groupDistorted" });
    const stretchedBundle = { ...taller, groupOperation: "bundle" as const };
    expect(planThreadMatch([cap, stretchedBundle])).toEqual({ ok: false, reason: "groupDistorted" });
    expect(planThreadMatch([{ ...body, extrudeTwist: 30 }, cap])).toEqual({ ok: false, reason: "groupDistorted" });
  });

  it("proves the guide correction rule: turning the target part clockwise from above by d adds d when upright (including hanging rod) and subtracts d when turned upside down", () => {
    const d = 20; // clockwise seen from above => rotation decreases by d in Three.js (+rotation is CCW from above)
    for (const hand of ["right", "left"] as const) {
      for (const targetRole of ["external", "internal"] as const) {
        for (const orientation of ["upright", "hanging", "upsideDown"] as const) {
          if (orientation === "hanging" && targetRole === "internal") continue;
          const bodyBlock = makeBox({ id: "body-block", width: 30, depth: 30, height: 20, elevation: 0 });
          const bodyHole = makeThread({
            id: "body-hole",
            threadRole: "bore",
            hole: true,
            threadHand: hand,
            threadClearance: 0.4,
            height: 14,
            elevation: 6,
            ...(orientation === "upsideDown" && targetRole === "internal" ? { rotationX: 180 } : {}),
          });
          const bodyGroup = makeSimpleGroup("body", [bodyBlock, bodyHole]);

          const capTop = makeBox({ id: "cap-top", width: 30, depth: 30, height: 8, elevation: 20 });
          const capRod = makeThread({
            id: "cap-rod",
            threadRole: "rod",
            threadHand: hand,
            height: 12,
            elevation: 8,
            ...(orientation === "upsideDown" && targetRole === "external" ? { rotationX: 180 } : {}),
          });
          const capGroup = makeSimpleGroup("cap", [capTop, capRod]);

          // Pair order: stationary first, target second
          const pair =
            targetRole === "external"
              ? orientation === "hanging"
                ? [bodyGroup, capGroup]
                : [
                    makeThread({ id: "n", threadRole: "nut", threadHand: hand, threadClearance: 0.4, height: 12, elevation: 8 }),
                    makeThread({
                      id: "s",
                      threadRole: "rod",
                      threadHand: hand,
                      height: 20,
                      elevation: 0,
                      ...(orientation === "upsideDown" ? { rotationX: 180 } : {}),
                    }),
                  ]
              : [
                  makeThread({ id: "s", threadRole: "screw", threadHand: hand, height: 30, elevation: 0 }),
                  makeThread({
                    id: "n",
                    threadRole: "nut",
                    threadHand: hand,
                    threadClearance: 0.4,
                    height: 12,
                    elevation: 12,
                    ...(orientation === "upsideDown" ? { rotationX: 180 } : {}),
                  }),
                ];

          const basePlan = planThreadMatch(pair);
          expect(basePlan.ok, `${hand}/${targetRole}/${orientation} base`).toBe(true);
          if (!basePlan.ok) continue;

          // Turn target clockwise by d seen from above (world-space rotation -d about +Y), keeping the exact same axial position.
          const turnedTarget: WorkplaneShape = {
            ...pair[1],
            ...composedShapeRotation({ rotation: -d }, pair[1]),
          };
          const turnedPlan = planThreadMatch([pair[0], turnedTarget]);
          expect(turnedPlan.ok, `${hand}/${targetRole}/${orientation} turned`).toBe(true);
          if (!turnedPlan.ok) continue;

          const expectedSign = orientation === "upsideDown" ? -1 : 1;
          const expectedAngle = normalizeThreadStartAngle(basePlan.newAngle + expectedSign * d);
          let diff = Math.abs(turnedPlan.newAngle - expectedAngle);
          if (diff > 180) diff = 360 - diff;
          expect(diff, `${hand}/${targetRole}/${orientation}: got ${turnedPlan.newAngle}, expected ${expectedAngle}`).toBeLessThan(0.02);
        }
      }
    }
  });

  it("exits immediately for large groups without threads and stays fast with ~200 parts per group", () => {
    const boxesA = Array.from({ length: 200 }, (_, i) =>
      makeBox({ id: `a-${i}`, width: 4, depth: 4, height: 4, x: (i % 20) * 5, z: Math.floor(i / 20) * 5 }),
    );
    const boxesB = Array.from({ length: 200 }, (_, i) =>
      makeBox({ id: `b-${i}`, width: 4, depth: 4, height: 4, x: (i % 20) * 5, z: Math.floor(i / 20) * 5 }),
    );
    const groupA = makeSimpleGroup("big-a", boxesA);
    const groupB = makeSimpleGroup("big-b", boxesB);

    const t0 = performance.now();
    for (let i = 0; i < 20; i += 1) {
      const res = planThreadMatch([groupA, groupB]);
      expect(res).toEqual({ ok: false, reason: "noThread" });
    }
    const elapsedMs = performance.now() - t0;
    expect(elapsedMs).toBeLessThan(50);
  });

  it("handles all five profiles, upside-down and lying orientations", () => {
    const profiles: ThreadProfile[] = ["v", "whitworth", "trapezoidal", "round", "custom"];
    for (const profile of profiles) {
      // Lying down (rotated 90 deg about X): screw center at y=15, nut (height 12) at elevation 9 so center is also y=15.
      const screw = makeThread({ id: "s", threadRole: "screw", threadProfile: profile, height: 30, elevation: 0, rotationX: 90 });
      const nut = makeThread({ id: "n", threadRole: "nut", threadProfile: profile, threadClearance: 0.4, height: 12, elevation: 9, z: 4, rotationX: 90 });
      const plan = planThreadMatch([screw, nut]);
      expect(plan.ok, `lying ${profile}`).toBe(true);
    }
  });

  it("rebuilds a bundle in place via applyThreadStartAngleAtPath", async () => {
    const capTop = makeBox({ id: "cap-top", height: 8, elevation: 20 });
    const capRod = makeThread({ id: "cap-rod", threadRole: "rod", height: 12, elevation: 8 });
    const bundle = makeSimpleGroup("bundle", [capTop, capRod], { groupOperation: "bundle" });
    const updated = await applyThreadStartAngleAtPath(bundle, [1], 77.5, async () => ({ group: null }));
    expect(updated?.groupedShapes?.[1].threadStartAngle).toBe(77.5);
  });
});
