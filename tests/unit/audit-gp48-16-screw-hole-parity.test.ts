import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  holePatternScrewPatch,
  holePatternScrewSize,
  holePatternScrewSizes,
} from "@/lib/holePatternShapes";
import {
  INCH_COUNTERSINK_ANGLE,
  METRIC_COUNTERSINK_ANGLE,
  isCounterboreOf,
  isCountersinkOf,
  screwHoleFields,
  screwHoleSizeFor,
  screwHoleSizesFor,
  type ScrewHoleSize,
} from "@/lib/screwHoleSizes";

describe("Audit gp48-16: screwHoleSizes and holePatternShapes table parity", () => {
  it.each(["counterbore", "countersink"] as const)("exposes the exact same size list and dimensions for %s", (type) => {
    const standalone = screwHoleSizesFor(type);
    const pattern = holePatternScrewSizes(type);
    expect(pattern).toEqual(standalone);

    for (const size of standalone) {
      const fields = screwHoleFields(type, size, 0);
      const patch = holePatternScrewPatch(type, size);

      expect(patch.size).toBe(fields.screwHoleShaft);
      expect(patch.headSize).toBe(fields.width);
      if (type === "counterbore") {
        expect(patch.headDepth).toBe(fields.screwHoleHeadDepth);
        expect(patch.headAngle).toBeUndefined();
      } else {
        expect(patch.headAngle).toBe(fields.screwHoleAngle);
        expect(patch.headDepth).toBeUndefined();
      }

      // Reverse lookup agrees in both modules
      const detectedStandalone = screwHoleSizeFor(type, {
        width: fields.width,
        screwHoleShaft: fields.screwHoleShaft,
        screwHoleHeadDepth: fields.screwHoleHeadDepth ?? 0,
        screwHoleAngle: fields.screwHoleAngle ?? METRIC_COUNTERSINK_ANGLE,
      });
      const detectedPattern = holePatternScrewSize({
        form: "round",
        holeType: type,
        size: patch.size,
        headSize: patch.headSize,
        headDepth: patch.headDepth,
        headAngle: patch.headAngle,
      });
      expect(detectedStandalone).toBe(size);
      expect(detectedPattern).toBe(size);
    }
  });

  it("recognizes every former countersink and counterbore size identically in both modules", () => {
    const formerCountersinks: Array<[ScrewHoleSize, number]> = [
      ["M12", 24],
      ["M14", 28],
      ["M16", 32],
      ["M20", 40],
    ];
    for (const [size, oldWidth] of formerCountersinks) {
      const current = screwHoleFields("countersink", size, 0);
      expect(isCountersinkOf(size, oldWidth, current.width)).toBe(true);
      expect(
        screwHoleSizeFor("countersink", {
          width: oldWidth,
          screwHoleShaft: current.screwHoleShaft,
          screwHoleHeadDepth: 0,
          screwHoleAngle: METRIC_COUNTERSINK_ANGLE,
        }),
      ).toBe(size);
      expect(
        holePatternScrewSize({
          form: "round",
          holeType: "countersink",
          size: current.screwHoleShaft,
          headSize: oldWidth,
          headAngle: METRIC_COUNTERSINK_ANGLE,
        }),
      ).toBe(size);
    }

    const currentM30 = screwHoleFields("counterbore", "M30", 0);
    expect(isCounterboreOf("M30", 48, currentM30.width)).toBe(true);
    expect(
      screwHoleSizeFor("counterbore", {
        width: 48,
        screwHoleShaft: currentM30.screwHoleShaft,
        screwHoleHeadDepth: currentM30.screwHoleHeadDepth ?? 0,
        screwHoleAngle: METRIC_COUNTERSINK_ANGLE,
      }),
    ).toBe("M30");
    expect(
      holePatternScrewSize({
        form: "round",
        holeType: "counterbore",
        size: currentM30.screwHoleShaft,
        headSize: 48,
        headDepth: currentM30.screwHoleHeadDepth,
      }),
    ).toBe("M30");
  });

  it("keeps MCP screwSize enums aligned with the union of counterbore and countersink sizes", () => {
    const expected = new Set([...screwHoleSizesFor("counterbore"), ...screwHoleSizesFor("countersink")]);
    const mcpPath = path.resolve(process.cwd(), "scripts/layerling-mcp-tools.mjs");
    const mcpText = fs.readFileSync(mcpPath, "utf8");
    const matches = [...mcpText.matchAll(/screwSize:\s*\{\s*type:\s*"string",\s*enum:\s*(\[[^\]]+\])/g)];
    expect(matches.length).toBeGreaterThanOrEqual(2);
    for (const match of matches) {
      const list = JSON.parse(match[1]) as string[];
      expect(new Set(list)).toEqual(expected);
    }
    // Sanity check inch angle parity
    expect(holePatternScrewPatch("countersink", "#8").headAngle).toBe(INCH_COUNTERSINK_ANGLE);
  });
});
