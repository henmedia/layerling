import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { currentZeroThresholdMm, setLengthUnit } from "@/lib/measurementUnits";
import { tapeAxisSpans, tapeAxisTag, tapeDeltaAxes } from "@/lib/tapeLabels";

afterEach(() => {
  setLengthUnit({ units: "Metric (Default)", scale: "1:1 (millimeters)" });
});

describe("Audit gp9-04: tape length edit delta axes use active display unit zero threshold", () => {
  it("hides sub-display-zero off-axis deltas in inches and studs when given currentZeroThresholdMm", () => {
    const spans = tapeAxisSpans([
      { x: 0, y: 0, z: 0 },
      { x: 25.4, y: 0, z: 0.1 }, // 1 in along X, 0.1 mm along Y (rounds to 0 in inches and studs)
    ]);
    // In inches (fractional): zero threshold is 0.5/64 in = 0.1984 mm > 0.1 mm.
    setLengthUnit({ units: "Imperial", scale: "1:1 (inches)", inchFormat: "fraction" });
    const inchZero = currentZeroThresholdMm(1);
    expect(tapeAxisTag(spans, 1, inchZero)).toBe("X");
    expect(tapeDeltaAxes(spans, 1, inchZero)).toEqual([]);

    // In studs at accuracy 1: zero threshold is 0.05 * 8 = 0.4 mm > 0.1 mm.
    setLengthUnit({ units: "Bricks", scale: "1:1 (studs)" });
    const studZero = currentZeroThresholdMm(1);
    expect(tapeAxisTag(spans, 1, studZero)).toBe("X");
    expect(tapeDeltaAxes(spans, 1, studZero)).toEqual([]);

    // In mm at accuracy 1: zero threshold is 0.05 mm <= 0.1 mm, so both X and Y show.
    setLengthUnit({ units: "Metric (Default)", scale: "1:1 (millimeters)" });
    const mmZero = currentZeroThresholdMm(1);
    expect(tapeAxisTag(spans, 1, mmZero)).toBe("XY");
    expect(tapeDeltaAxes(spans, 1, mmZero)).toEqual(["X", "Y"]);
  });

  it("beginTapeLengthEdit in WorkplaneViewport passes currentZeroThresholdMm to tapeDeltaAxes", () => {
    const source = fs.readFileSync(path.resolve("apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const start = source.indexOf("const beginTapeLengthEdit = useCallback");
    const end = source.indexOf("}, []);", start);
    expect(start).toBeGreaterThan(-1);
    const body = source.slice(start, end);
    expect(body).toContain("currentZeroThresholdMm(accuracy)");
    expect(body).toContain("tapeDeltaAxes(spans, accuracy,");
  });
});
