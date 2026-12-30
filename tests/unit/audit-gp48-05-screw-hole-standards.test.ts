import { describe, expect, it } from "vitest";
import { holePatternScrewSize } from "@/lib/holePatternShapes";
import {
  finishingWasherFields,
  finishingWasherSizeFor,
  screwHoleFields,
  screwHoleSizeFor,
} from "@/lib/screwHoleSizes";

describe("GP48-05 screw hole standards: M14 countersink (ISO 10642) and M30 counterbore (DIN 974-1)", () => {
  it("makes M14 countersinks wide enough for an ISO 10642 head (30.80 mm) and still recognizes former 28 mm holes and washers", () => {
    const fields = screwHoleFields("countersink", "M14", 0);
    expect(fields.width).toBeGreaterThan(30.8);
    expect(fields.width).toBe(31.2);

    // M14 finishing washer is now taller than M12 (9.85 mm) instead of shorter (9.75 mm).
    const m12Washer = finishingWasherFields("M12");
    const m14Washer = finishingWasherFields("M14");
    expect(m14Washer.height).toBeGreaterThan(m12Washer.height);
    expect(finishingWasherSizeFor(m14Washer)).toBe("M14");

    // Stored M14 countersinks, hole patterns, and finishing washers from earlier releases (seat 28 mm) still recognize as M14.
    for (const width of [31.2, 28]) {
      for (const kind of ["countersink", "doubleCountersink"] as const) {
        expect(
          screwHoleSizeFor(kind, { width, screwHoleShaft: fields.screwHoleShaft, screwHoleHeadDepth: 0, screwHoleAngle: 90 }),
          `${kind} ${width}`,
        ).toBe("M14");
      }
      expect(
        holePatternScrewSize({ form: "round", size: fields.screwHoleShaft, holeType: "countersink", headSize: width, headAngle: 90 }),
        `pattern ${width}`,
      ).toBe("M14");
    }
    // Former M14 finishing washer: seat 28 mm, shaft 15.5 mm -> seatDepth = 6.25, outer = 28 + 2*(14/3) = 37.33, height = 6.25 + 3.5 = 9.75
    expect(
      finishingWasherSizeFor({ width: 37.33, height: 9.75, screwHoleShaft: 15.5, screwHoleHeadDepth: 6.25, screwHoleAngle: 90 }),
    ).toBe("M14");
  });

  it("sets M30 counterbore diameter to DIN 974-1 (50 mm) and still recognizes former 48 mm counterbores and hole patterns", () => {
    const fields = screwHoleFields("counterbore", "M30", 50);
    expect(fields.width).toBe(50);
    expect(fields.screwHoleShaft).toBe(33);
    expect(fields.screwHoleHeadDepth).toBe(30.4);

    for (const width of [50, 48]) {
      expect(
        screwHoleSizeFor("counterbore", {
          width,
          screwHoleShaft: 33,
          screwHoleHeadDepth: 30.4,
          screwHoleAngle: 90,
        }),
        `counterbore ${width}`,
      ).toBe("M30");
      expect(
        holePatternScrewSize({
          form: "round",
          size: 33,
          holeType: "counterbore",
          headSize: width,
          headDepth: 30.4,
        }),
        `pattern ${width}`,
      ).toBe("M30");
    }
  });
});
