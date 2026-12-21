import { describe, expect, it } from "vitest";
import { createThreadGeometry, THREAD_SIZES, threadHeadDiameter, threadHeadFollowsStandard, threadHeadHeightAfter, threadNaturalHeight, threadSettings, threadSizeById } from "@/lib/threadGeometry";
import { NUT_POCKET_SIZE_ORDER, nutPocketFields } from "@/lib/nutPocketSizes";

const screw = (id: string, threadHeadHeight?: number) => {
  const size = threadSizeById(id)!;
  return threadSettings({ threadRole: "screw", threadHead: "countersunk", threadDiameter: size.diameter, threadPitch: size.pitch, threadHeadHeight });
};

describe("nut heights to ISO 4032, countersunk heads to DIN 7991", () => {
  it("gives new nuts the standard height", () => {
    const heights = { M3: 2.4, M4: 3.2, M5: 4.7, M6: 5.2, M8: 6.8, M10: 8.4, M12: 10.8 };
    for (const [id, height] of Object.entries(heights)) {
      const size = threadSizeById(id)!;
      expect(threadNaturalHeight(threadSettings({ threadRole: "nut", threadDiameter: size.diameter, threadPitch: size.pitch })), id).toBe(height);
    }
  });

  it("gives new countersunk heads the standard diameter up to M20; M22 and M24, 60 degree heads in the standard, stay twice the thread", () => {
    const heads = { M3: 6, M4: 8, M5: 10, M6: 12, M8: 16, M10: 20, M12: 24, M14: 27, M16: 30, M18: 33, M20: 36, M22: 44, M24: 48 };
    for (const [id, head] of Object.entries(heads)) expect(threadHeadDiameter(screw(id)), id).toBeCloseTo(head, 9);
  });

  it("leaves the head and the nut of a stored design as they are", () => {
    // M16 as inserted before: the head 32 mm wide, 8 mm high.
    const stored = screw("M16", 8);
    expect(stored.headHeight).toBe(8);
    expect(threadHeadDiameter(stored)).toBe(32);
    // An M6 nut as inserted before, 5 mm high: the body is as high as stored.
    const geometry = createThreadGeometry({ threadRole: "nut", threadDiameter: 6, threadPitch: 1, width: 11.547, depth: 10, height: 5 });
    geometry.computeBoundingBox();
    expect(geometry.boundingBox!.max.y - geometry.boundingBox!.min.y).toBeCloseTo(5, 3);
    geometry.dispose();
  });

  it("changes a stored head only with its role, shape or size, not with any other setting", () => {
    const stored = screw("M16", 8);
    expect(threadHeadHeightAfter(stored, { ...stored, hand: "left", boltClearance: 0.2 } as typeof stored)).toBe(8);
    expect(threadHeadHeightAfter(stored, { ...stored, diameter: 20, pitch: 2.5 })).toBe(8 /* (36 - 20) / 2 */);
    expect(threadHeadHeightAfter(stored, { ...stored, diameter: 14, pitch: 2 })).toBe(6.5);
    // Set by hand: kept through a change of size too.
    expect(threadHeadHeightAfter({ ...stored, headHeight: 6 }, { ...stored, headHeight: 6, diameter: 14, pitch: 2 })).toBe(6);
  });

  it("lets a head of the former standard measure follow another size, one set by hand not", () => {
    expect(threadHeadFollowsStandard(screw("M16"))).toBe(true);
    expect(threadHeadFollowsStandard(screw("M16", 8))).toBe(true);
    expect(threadHeadFollowsStandard(screw("M16", 6))).toBe(false);
    expect(threadHeadFollowsStandard(screw("M6", 2))).toBe(false);
    // Every standard size's own head counts as standard.
    for (const size of THREAD_SIZES) expect(threadHeadFollowsStandard(screw(size.id)), size.id).toBe(true);
  });
});
