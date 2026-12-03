import { describe, expect, it } from "vitest";
import { HOOK_CLASP_PLAY, MAX_LID_HOOK_LENGTH, MIN_LID_HOOK_LENGTH, lidHookClaspFace, lidHookClaspMeasures } from "@/lib/lidHookClasp";
import { LID_DEFAULTS, LID_LATCH_STYLES, normalizeLidOptions } from "@/lib/lidTool";

describe("a hook clasp on a lid (Discussion #2348)", () => {
  it("is a seventh kind of latch with a hook length kept to what is offered", () => {
    expect(LID_LATCH_STYLES).toContain("hook");
    expect(normalizeLidOptions({ latchStyle: "hook" }).latchStyle).toBe("hook");
    expect(LID_DEFAULTS.hookLength).toBe(16);
    expect(normalizeLidOptions({ hookLength: 99 }).hookLength).toBe(MAX_LID_HOOK_LENGTH);
    expect(normalizeLidOptions({ hookLength: 1 }).hookLength).toBe(MIN_LID_HOOK_LENGTH);
  });

  it("keeps its play round the pin and off the parts behind it, and leaves room between the lid's nose and the box's boss", () => {
    for (const rim of [1, 2, 4]) {
      for (let length = MIN_LID_HOOK_LENGTH; length <= MAX_LID_HOOK_LENGTH; length += 2) {
        const m = lidHookClaspMeasures(length, rim);
        expect(m.hole - m.pin).toBeCloseTo(HOOK_CLASP_PLAY, 9);
        expect(m.back - m.face).toBeCloseTo(HOOK_CLASP_PLAY, 9);
        expect(m.footBottom - m.restTop).toBeCloseTo(HOOK_CLASP_PLAY, 9);
        // The stud under the lid's plate, the hook's pin `length` below it, the boss well clear of the nose.
        expect(m.studZ + m.stud).toBeLessThan(-rim);
        expect(m.studZ - m.pivotZ).toBeCloseTo(length, 9);
        expect(m.pivotZ + m.bossHalf).toBeLessThan(m.noseBottom - 1);
        // The head's 45 degree face is the play off the countersink's, square to them, and stands out past the hook.
        const sink = m.front - m.countersink;
        expect(((sink - m.hole) - (m.headStart - m.pin)) / Math.SQRT2).toBeCloseTo(-HOOK_CLASP_PLAY, 9);
        expect(m.headEnd).toBeGreaterThan(m.front);
        // It lets the stud go after a short swing, and clasps sit far enough apart to swing down past each other.
        expect(m.release).toBeGreaterThan(10);
        expect(m.release).toBeLessThan(65);
        expect(m.span).toBeGreaterThan(m.tabEnd + Math.hypot(m.tabEnd, m.armTop - m.pivotZ));
      }
    }
  });

  it("has a foot that clears the rest when it swings to the left and a slot that opens past the tab", () => {
    for (let length = MIN_LID_HOOK_LENGTH; length <= MAX_LID_HOOK_LENGTH; length += 2) {
      const m = lidHookClaspMeasures(length, 2);
      const face = lidHookClaspFace(m);
      // No point of the foot left of the pin is further from it than its flat bottom is below it, and none right of it
      // is lower: swung left, the foot stays above the rest.
      const depth = m.pivotZ - m.footBottom;
      for (const [x, z] of face.foot) {
        if (x < 0) expect(Math.hypot(x, z - m.pivotZ)).toBeLessThanOrEqual(depth + 1e-9);
        else expect(z).toBeGreaterThanOrEqual(m.footBottom - 1e-9);
      }
      expect(m.ring).toBeLessThan(depth);
      // The left side of the foot falls at 45 degrees from the flat bottom.
      const [[x0, z0], , , , [x4, z4]] = face.foot;
      expect(z4 - z0).toBeCloseTo(x0 - x4, 9);
      // The slot starts round the stud and ends clear past the tab.
      expect(face.slot[0][0]).toBeCloseTo(0, 9);
      expect(face.slot[0][1]).toBeCloseTo(m.studZ, 9);
      expect(face.slot[face.slot.length - 1][0] - face.slotRadius).toBeGreaterThan(m.tabEnd);
      // The tab is above the slot everywhere: the slot's top is at most the stud's top and the play.
      for (const [, z] of face.slot) expect(z + face.slotRadius).toBeLessThanOrEqual(face.tab[0][1] + 1e-9);
    }
  });
});
