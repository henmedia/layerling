import { describe, expect, it } from "vitest";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { threadCounterpartShape, threadMeasuredDiameters, threadMeasuredText } from "@/lib/threadCounterpart";
import { createThreadGeometry, threadNaturalFootprint, threadSettings, threadWithDiameter } from "@/lib/threadGeometry";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/* Discussion #3213: the part that screws together with a thread, and what a caliper finds on one. */

const asset = toolbarShapeAssets.find((entry) => entry.kind === "thread")!;
function thread(fields: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const shape = { ...makeShapeFromAsset(asset, { x: 30, z: 40 }), ...fields } as WorkplaneShape;
  const size = threadNaturalFootprint(threadSettings(shape));
  return { ...shape, width: size.width, depth: size.depth, size: size.width, hole: shape.threadRole === "bore" };
}

const SHARED = ["diameter", "pitch", "profile", "hand", "taper", "starts"] as const;

const CASES: [string, Partial<WorkplaneShape>][] = [
  ["an M6 rod", {}],
  ["an M6 screw", { threadRole: "screw" }],
  ["a left-hand hole of one's own size", { threadRole: "bore", threadDiameter: 95.8, threadPitch: 6.23, threadHand: "left", height: 14 }],
  ["a round nut", { threadRole: "nut", threadHead: "round", threadDiameter: 40, threadPitch: 3, height: 12 }],
  ["a tapered thread of its own profile", { threadDiameter: 30, threadPitch: 3, threadTaper: true, threadProfile: "custom", threadDepth: 1.4, threadFlankAngle: 50 }],
  ["a lead screw of four starts", { threadDiameter: 8, threadPitch: 2, threadStarts: 4, threadProfile: "trapezoidal" }],
];

describe("the matching part of a thread", () => {
  it.each(CASES)("fits %s, with the play between them", (_name, fields) => {
    const source = thread(fields);
    const made = threadCounterpartShape(source, 0.5);
    const [from, to] = [threadSettings(source), threadSettings(made)];
    for (const key of SHARED) expect(to[key], key).toEqual(from[key]);
    if (from.profile === "custom") expect([to.depth, to.flankAngle]).toEqual([from.depth, from.flankAngle]);
    const internal = from.role === "nut" || from.role === "bore";
    expect(to.role).toBe(internal ? "rod" : "nut");
    expect(made.hole ?? false).toBe(false);
    expect(made.id).not.toBe(source.id);
    const [inner, outer] = internal ? [source, made] : [made, source];
    const play = internal ? from.clearance : 0.5;
    expect(threadMeasuredDiameters(inner).outer - threadMeasuredDiameters(outer).outer).toBeCloseTo(play, 6);
    expect(threadMeasuredDiameters(inner).core - threadMeasuredDiameters(outer).core).toBeCloseTo(play, 6);
    const natural = threadNaturalFootprint(to);
    expect([made.width, made.depth]).toEqual([natural.width, natural.depth]);
  });

  it("gives a listed screw a hex nut and a size of one's own a round one no longer than the thread", () => {
    expect(threadSettings(threadCounterpartShape(thread())).head).toBe("hex");
    const ring = threadCounterpartShape(thread({ threadDiameter: 95.8, threadPitch: 6.23, height: 14 }));
    expect(threadSettings(ring).head).toBe("round");
    expect(ring.height).toBe(14);
  });

  it("gives a hole a rod of its length", () => {
    expect(threadCounterpartShape(thread({ threadRole: "bore", height: 22 })).height).toBe(22);
  });

  it("counts the play the given part already has", () => {
    expect(threadSettings(threadCounterpartShape(thread({ threadBoltClearance: 0.3 }), 0.4)).clearance).toBeCloseTo(0.1, 6);
    expect(threadSettings(threadCounterpartShape(thread({ threadRole: "nut", threadClearance: 0 }), 0.4)).boltClearance).toBeCloseTo(0.4, 6);
    expect(threadSettings(threadCounterpartShape(thread({ threadRole: "nut", threadClearance: 0.2 }), 0.4)).boltClearance).toBe(0);
  });

  it("turns the direction of a mirrored thread", () => {
    expect(threadSettings(threadCounterpartShape(thread({ mirrorX: true }))).hand).toBe("left");
    expect(threadSettings(threadCounterpartShape(thread({ mirrorX: true, mirrorZ: true }))).hand).toBe("right");
  });
});

describe("what a caliper finds on a thread", () => {
  const extent = (shape: WorkplaneShape) => {
    const geometry = createThreadGeometry(shape);
    const pos = geometry.getAttribute("position");
    let [most, least] = [0, Infinity];
    for (let i = 0; i < pos.count; i += 1) {
      const r = Math.hypot(pos.getX(i), pos.getZ(i));
      most = Math.max(most, r);
      if (r > 1e-6) least = Math.min(least, r);
    }
    return { most: most * 2, least: least * 2 };
  };

  it("is what the built hole and nut measure", () => {
    const hole = thread({ threadRole: "bore", threadDiameter: 40, threadPitch: 3, height: 20 });
    const found = threadMeasuredDiameters(hole);
    expect(extent(hole).most).toBeCloseTo(found.mouth!, 2);
    const nut = thread({ threadRole: "nut", threadDiameter: 40, threadPitch: 3, height: 20 });
    expect(extent(nut).least).toBeCloseTo(threadMeasuredDiameters(nut).core, 1);
    const rod = thread({ threadDiameter: 40, threadPitch: 3, height: 20 });
    expect(extent(rod).most).toBeCloseTo(threadMeasuredDiameters(rod).outer, 2);
  });

  it("counts the chamfer at the opening as it is cut, on a low hole and on a tapered one", () => {
    for (const fields of [
      { threadDiameter: 6, threadPitch: 1, threadChamfer: 2, height: 3 },
      { threadDiameter: 13.716, threadPitch: 1.411, threadTaper: true, threadChamfer: 1, threadChamferBottom: 0.2, height: 15 },
    ]) {
      const hole = thread({ threadRole: "bore", ...fields });
      expect(extent(hole).most).toBeCloseTo(threadMeasuredDiameters(hole).mouth!, 2);
    }
  });

  it("follows the diameter and says each width", () => {
    const hole = { ...thread({ threadRole: "bore" }), ...threadWithDiameter(thread({ threadRole: "bore" }), 97.5) } as WorkplaneShape;
    expect(threadMeasuredText(hole, DEFAULT_WORKPLANE_WORKSPACE)).toMatch(/^Measured in the hole: 97\.9 mm in the grooves, 96\.8\d* mm from tip to tip\. At the opening: 9\d\.\d+ mm\.$/);
    expect(threadMeasuredText(thread(), DEFAULT_WORKPLANE_WORKSPACE)).toMatch(/^Measured on the part: 6\.?0* mm across the thread, 4\.9\d mm in its grooves\.$/);
    expect(threadMeasuredText(thread({ threadTaper: true }), DEFAULT_WORKPLANE_WORKSPACE)).toMatch(/At the wide end\.$/);
  });
});
