import { describe, expect, it } from "vitest";
import {
  createThreadGeometry,
  threadBuildPlan,
  threadChamferLimits,
  threadClearanceLimit,
  threadCollarDiameterLimits,
  threadFootprintPatch,
  threadHeadChamferLimits,
  threadNaturalFootprint,
  threadNaturalHeight,
  threadSettings,
  threadSizeSettings,
  threadSizeSpec,
  THREAD_SIZE_GROUPS,
  type ThreadShapeFields,
} from "@/lib/threadGeometry";

/*
 * A nut's bore is cut wider by its play, and the limits of its chamfers, its collar and its outer chamfer did not count
 * it: with a play above about half a millimetre the bore's mouth came out past the flats, past the collar or past the
 * outer chamfer's face, and the end faces between them turned over. The limits now take the play; a nut with a play up
 * to 0.4 mm (0.4 is what a new one has) keeps every value it was stored with. Besides: a long tapered hole with a
 * chamfer ran its wall past the axis, and a tapped hole's frame counted the top chamfer only.
 */

const METRIC = THREAD_SIZE_GROUPS[0].sizes;

function options(fields: ThreadShapeFields, height?: number) {
  const settings = threadSettings(fields);
  const footprint = threadNaturalFootprint(settings);
  return { ...fields, width: footprint.width, depth: footprint.depth, height: height ?? threadNaturalHeight(settings) };
}

/** Triangles of the flat end faces (bottom, top, the step to the collar) that look into the body. */
function turnedEndFaces(fields: ThreadShapeFields) {
  const plan = threadBuildPlan(options(fields));
  const p = createThreadGeometry(options(fields)).getAttribute("position").array as Float32Array;
  const levels = new Map<number, number>([[0, -1], [Math.fround(plan.height), 1], [Math.fround(plan.bodyHeight), 1]]);
  let turned = 0;
  for (let at = 0; at < p.length; at += 9) {
    if (p[at + 1] !== p[at + 4] || p[at + 4] !== p[at + 7] || !levels.has(p[at + 1])) continue;
    const up = (p[at + 5] - p[at + 2]) * (p[at + 6] - p[at]) - (p[at + 3] - p[at]) * (p[at + 8] - p[at + 2]);
    if (Math.abs(up) > 1e-9 && Math.sign(up) !== levels.get(p[at + 1])) turned += 1;
  }
  return turned;
}

/** Wall triangles of a hole's cutting body that look towards the axis: a wall that has crossed it. */
function wallsThroughAxis(fields: ThreadShapeFields, height: number) {
  const p = createThreadGeometry(options(fields, height)).getAttribute("position").array as Float32Array;
  let through = 0;
  for (let at = 0; at < p.length; at += 9) {
    const ux = p[at + 3] - p[at], uy = p[at + 4] - p[at + 1], uz = p[at + 5] - p[at + 2];
    const vx = p[at + 6] - p[at], vy = p[at + 7] - p[at + 1], vz = p[at + 8] - p[at + 2];
    const nx = uy * vz - uz * vy;
    const nz = ux * vy - uy * vx;
    const cx = (p[at] + p[at + 3] + p[at + 6]) / 3;
    const cz = (p[at + 2] + p[at + 5] + p[at + 8]) / 3;
    if (Math.hypot(nx, nz) > 1e-7 && nx * cx + nz * cz < -1e-7) through += 1;
  }
  return through;
}

function nut(size: { diameter: number; pitch: number }, extra: ThreadShapeFields): ThreadShapeFields {
  return { threadRole: "nut", threadDiameter: size.diameter, threadPitch: size.pitch, threadQuality: 24, ...extra };
}

describe("a nut's limits count its play (round 15)", () => {
  it("keeps the bore's mouth within the flats, the collar and the outer chamfer at any play", () => {
    for (const size of METRIC) {
      for (const threadClearance of [0, 0.4, 0.45, 0.65, 0.8, 1.15, 1.5]) {
        const label = `${size.id} play ${threadClearance}`;
        expect(turnedEndFaces(nut(size, { threadClearance, threadChamfer: 99 })), `${label}, chamfer`).toBe(0);
        expect(turnedEndFaces(nut(size, { threadClearance, threadHeadChamfer: 99 })), `${label}, outer chamfer`).toBe(0);
        expect(turnedEndFaces(nut(size, { threadClearance, threadCollarHeight: 2, threadCollarDiameter: 0 })), `${label}, collar`).toBe(0);
        expect(turnedEndFaces(nut(size, { threadClearance, threadChamfer: 99, threadHeadChamfer: 99, threadCollarHeight: 2, threadCollarDiameter: 0 })), `${label}, all`).toBe(0);
      }
    }
    // The cases of the report: an M2 nut's mouth stays 0.05 mm within its flats, an M3 nut's collar 0.1 mm round its mouth.
    const m2 = threadSettings(nut({ diameter: 2, pitch: 0.4 }, { threadClearance: 1.5, threadChamfer: 99 }));
    expect(m2.chamfer).toBeCloseTo(4 / 2 - (2 + 1.5) / 2 - 0.05, 9);
    const m3 = threadSettings(nut({ diameter: 3, pitch: 0.5 }, { threadClearance: 1.5, threadChamfer: 99, threadCollarHeight: 2, threadCollarDiameter: 0 }));
    expect(m3.collarDiameter).toBeGreaterThanOrEqual(3 + 1.5 + 2 * m3.chamfer + 0.1 - 1e-9);
  });

  it("leaves a nut with a play up to 0.4 mm as it was stored", () => {
    for (const size of THREAD_SIZE_GROUPS.flatMap((group) => group.sizes)) {
      const base = threadSizeSettings(size, "v", null);
      const spec = threadSizeSpec(base.diameter, base.pitch);
      for (const clearance of [0, 0.2, 0.4]) {
        const settings = threadSettings({ threadRole: "nut", threadDiameter: base.diameter, threadPitch: base.pitch, threadProfile: base.profile, threadClearance: clearance, threadCollarHeight: 2 });
        // The limits as they were before round 15.
        const room = Math.max(0, spec.acrossFlats / 2 - base.diameter / 2) * 0.7;
        expect(threadChamferLimits(settings).max, `${size.id} chamfer`).toBe(Math.max(0.05, Math.min(base.pitch * 3, room)));
        const min = base.diameter * 1.3 + 0.4;
        expect(threadCollarDiameterLimits(settings), `${size.id} collar`).toEqual({ min, max: Math.max(min, spec.acrossFlats - 0.4) });
        const inner = Math.max(base.diameter / 2 + Math.max(settings.chamfer, settings.chamferLow), settings.collarDiameter / 2);
        const toBore = Math.max(0, spec.acrossFlats / 2 - inner - 0.2);
        const toHeight = Math.max(0, spec.nutHeight * 0.35 - (spec.acrossFlats / Math.sqrt(3) - spec.acrossFlats / 2));
        expect(threadHeadChamferLimits(settings).max, `${size.id} outer chamfer`).toBe(Math.max(0, Math.min(spec.acrossFlats / 2 * 0.4, toBore, toHeight)));
      }
    }
  });

  it("keeps the limits when a nut with play is pulled smaller at its handles", () => {
    const fields = nut({ diameter: 6, pitch: 1 }, { threadClearance: 1.5, threadChamfer: 99, threadHeadChamfer: 99, threadCollarHeight: 1 });
    const natural = threadNaturalFootprint(threadSettings(fields));
    const pulled = threadFootprintPatch({ ...fields, width: natural.width * 0.7, depth: natural.depth * 0.7 });
    expect(pulled.threadDiameter).toBeCloseTo(4.2, 9);
    expect(pulled.threadChamfer).toBeGreaterThan(0);
    expect(turnedEndFaces({ ...pulled, threadQuality: 24 })).toBe(0);
  });
});

describe("a tapped hole (round 15)", () => {
  it("never runs a long tapered wall past the axis", () => {
    const npt = THREAD_SIZE_GROUPS.find((group) => group.series === "NPT")!.sizes[0];
    const base = threadSizeSettings(npt, "v", null);
    const fields: ThreadShapeFields = { threadRole: "bore", threadDiameter: base.diameter, threadPitch: base.pitch, threadProfile: base.profile, threadTaper: true, threadQuality: 24 };
    expect(threadSettings(fields).chamfer).toBeGreaterThan(0);
    // 1 in 16: 150 mm down, the core of a 1/16" NPT thread has shrunk to nothing.
    expect(wallsThroughAxis(fields, 60)).toBe(0);
    expect(wallsThroughAxis(fields, 150)).toBe(0);
    expect(wallsThroughAxis(fields, 300)).toBe(0);
  });

  it("has a frame round the wider of its two mouths, and a hole stored with the narrower frame keeps its thread", () => {
    const fields: ThreadShapeFields = { threadRole: "bore", threadDiameter: 6, threadPitch: 1, threadClearance: 0, threadChamfer: 0.1, threadChamferBottom: 0.9 };
    const settings = threadSettings(fields);
    expect(threadNaturalFootprint(settings).width).toBeCloseTo(6 + 2 * 0.9, 9);
    // As stored before: the frame round the top mouth only.
    const former = 6 + 2 * 0.1;
    const patch = threadFootprintPatch({ ...fields, width: former, depth: former });
    expect(patch.threadDiameter).toBe(6);
    expect(patch.threadPitch).toBe(1);
    expect(patch.threadChamferBottom).toBe(0.9);
    expect(patch.width).toBeCloseTo(7.8, 9);
    const plan = threadBuildPlan({ ...fields, width: former, depth: former, height: 18 });
    expect([plan.scaleX, plan.scaleZ]).toEqual([1, 1]);
    // A pull at the handles is still one.
    const pulled = threadFootprintPatch({ ...fields, width: 7.8 * 1.5, depth: 7.8 * 1.5 });
    expect(pulled.threadDiameter).toBeCloseTo(9, 9);
    expect(threadBuildPlan({ ...fields, width: 7.8 * 1.5, depth: 7.8, height: 18 }).scaleX).toBeCloseTo(1.5, 9);
    // The top chamfer the wider one: nothing changes.
    const even: ThreadShapeFields = { ...fields, threadChamfer: 0.9, threadChamferBottom: 0.1 };
    expect(threadNaturalFootprint(threadSettings(even)).width).toBeCloseTo(7.8, 9);
  });

  // A free size below 2.5 mm is narrower across its flats than its thread plus the full play of 1.5 mm.
  it("keeps the bore of a small nut inside its flats, whatever play is asked for", () => {
    for (const head of ["hex", "square", "flange"] as const) {
      for (const diameter of [1, 1.2, 1.4, 1.6, 1.8, 2.2]) {
        const fields = { threadRole: "nut", threadHead: head, threadDiameter: diameter, threadClearance: 1.5 } as ThreadShapeFields;
        const settings = threadSettings(fields);
        const flats = threadSizeSpec(settings.diameter, settings.pitch).acrossFlats;
        expect(settings.clearance).toBeCloseTo(flats - diameter - 0.1, 9);
        expect(threadClearanceLimit(settings)).toBe(settings.clearance);
        expect(turnedEndFaces(fields)).toBe(0);
        expect(turnedEndFaces({ ...fields, threadChamfer: 0 })).toBe(0);
      }
    }
    // No size has less room than the play a new nut gets, and from 2.5 mm on, a star knob nut and a hole keep the full play.
    const limits = new Map<number, number>();
    for (const size of THREAD_SIZE_GROUPS.flatMap((group) => group.sizes)) {
      const base = threadSizeSettings(size, "v", null);
      const nut = threadSettings({ threadRole: "nut", threadDiameter: base.diameter, threadPitch: base.pitch, threadProfile: base.profile });
      expect(nut.diameter).toBeCloseTo(base.diameter, 9);
      limits.set(nut.diameter, threadClearanceLimit(nut));
      expect(threadClearanceLimit(nut)).toBeGreaterThanOrEqual(0.4);
      if (nut.diameter >= 2.5) expect(threadClearanceLimit(nut)).toBe(1.5);
    }
    expect(limits.size).toBeGreaterThan(20);
    expect(threadSettings({ threadRole: "nut", threadHead: "knob", threadDiameter: 1, threadClearance: 1.5 } as ThreadShapeFields).clearance).toBe(1.5);
    expect(threadSettings({ threadRole: "bore", threadDiameter: 1, threadClearance: 1.5 } as ThreadShapeFields).clearance).toBe(1.5);
  });
});
