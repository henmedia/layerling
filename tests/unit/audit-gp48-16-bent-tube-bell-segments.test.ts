import { describe, expect, it } from "vitest";
import {
  bentTubeBellPlanFromSettings,
  bentTubeSegmentMinLength,
  type BentTubeSegment,
} from "@/lib/tubeBell";

function planFor(segments: readonly BentTubeSegment[], bellEnd: "start" | "end" | "both", bellDepth = 15) {
  return bentTubeBellPlanFromSettings({
    profile: "round",
    innerProfile: "round",
    size: 20,
    wall: 2,
    segments,
    lidPlay: null,
    bellEnd,
    bellDepth,
    bellClearance: 0.25,
  });
}

describe("Audit gp48-16: BentTubeSegmentsCard min length guards inner straight segments", () => {
  it("guards an inner start-run segment (0..firstBendIdx) so shrinking it cannot drop below minStartLength", () => {
    const segments: BentTubeSegment[] = [
      { length: 10, bendAngle: 0, bendRadius: 25, roll: 0 },
      { length: 15, bendAngle: 90, bendRadius: 25, roll: 0 },
      { length: 30, bendAngle: 0, bendRadius: 25, roll: 0 },
    ];
    const plan = planFor(segments, "start", 15);
    expect(plan.active).toBe(true);

    // Without guarding segment 1, setting its length to 0 collapses the 15 mm bell depth down to ~5 mm (or kills the bell if seg 0 is shorter).
    const squashed = planFor(segments.map((s, i) => (i === 1 ? { ...s, length: 0 } : s)), "start", 15);
    expect(squashed.depth).toBeLessThan(10);
    const killed = planFor([{ ...segments[0], length: 4 }, { ...segments[1], length: 0 }, segments[2]], "start", 15);
    expect(killed.active).toBe(false);

    const min1 = bentTubeSegmentMinLength(segments, plan, 1);
    expect(min1).toBeGreaterThan(8);
    const kept = planFor(segments.map((s, i) => (i === 1 ? { ...s, length: min1 } : s)), "start", 15);
    expect(kept.active).toBe(true);
    expect(kept.depth).toBeCloseTo(15, 2);

    // Segment 2 is after the bend, so a start-only bell does not constrain it.
    expect(bentTubeSegmentMinLength(segments, plan, 2)).toBe(0);
  });

  it("guards an inner end-run segment (lastBendIdx+1..end) for an end bell", () => {
    const segments: BentTubeSegment[] = [
      { length: 30, bendAngle: 90, bendRadius: 25, roll: 0 },
      { length: 15, bendAngle: 0, bendRadius: 25, roll: 0 },
      { length: 10, bendAngle: 0, bendRadius: 25, roll: 0 },
    ];
    const plan = planFor(segments, "end", 15);
    expect(plan.active).toBe(true);

    const min1 = bentTubeSegmentMinLength(segments, plan, 1);
    expect(min1).toBeGreaterThan(8);
    const kept = planFor(segments.map((s, i) => (i === 1 ? { ...s, length: min1 } : s)), "end", 15);
    expect(kept.active).toBe(true);
    expect(kept.depth).toBeCloseTo(15, 2);

    // Segment 0 is before the bend, so an end-only bell does not constrain it.
    expect(bentTubeSegmentMinLength(segments, plan, 0)).toBe(0);
  });

  it("guards the middle segment of an all-straight multi-segment tube", () => {
    const segments: BentTubeSegment[] = [
      { length: 8, bendAngle: 0, bendRadius: 25, roll: 0 },
      { length: 8, bendAngle: 0, bendRadius: 25, roll: 0 },
      { length: 8, bendAngle: 0, bendRadius: 25, roll: 0 },
    ];
    const plan = planFor(segments, "start", 15);
    expect(plan.active).toBe(true);

    const minMid = bentTubeSegmentMinLength(segments, plan, 1);
    expect(minMid).toBeGreaterThan(2);
    const kept = planFor(segments.map((s, i) => (i === 1 ? { ...s, length: minMid } : s)), "start", 15);
    expect(kept.active).toBe(true);
    expect(kept.depth).toBeCloseTo(15, 2);
  });

  it("leaves non-end-run inner segments unconstrained when a bend sits on both sides", () => {
    const segments: BentTubeSegment[] = [
      { length: 30, bendAngle: 90, bendRadius: 25, roll: 0 },
      { length: 20, bendAngle: 90, bendRadius: 25, roll: 0 },
      { length: 30, bendAngle: 0, bendRadius: 25, roll: 0 },
    ];
    const plan = planFor(segments, "both", 15);
    expect(plan.active).toBe(true);
    expect(bentTubeSegmentMinLength(segments, plan, 1)).toBe(0);
    expect(bentTubeSegmentMinLength(segments, plan, 0)).toBeGreaterThan(15);
    expect(bentTubeSegmentMinLength(segments, plan, 2)).toBeGreaterThan(15);
  });
});
