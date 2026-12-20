import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import * as measurementUnits from "@/lib/measurementUnits";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

const METRIC_MM: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:1 (millimeters)", accuracy: 2 };
const METRIC_CM: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:10 (centimeters)", accuracy: 2 };
const IMPERIAL_IN_FRAC: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", inchFormat: "fractional", accuracy: 2 };
const IMPERIAL_IN_DEC: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", inchFormat: "decimal", accuracy: 2 };
const BRICKS_STUD: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Bricks", scale: "1:1 (studs)", accuracy: 2 };

describe("audit gp19-41: section measure panel uses explicit workspace unit during render", () => {
  afterEach(() => {
    measurementUnits.setLengthUnit(METRIC_MM);
  });

  it("currentZeroThresholdMm accepts an explicit workspace override instead of relying on stale module-global lengthUnit", () => {
    measurementUnits.setLengthUnit(METRIC_MM);
    const threshold = measurementUnits.currentZeroThresholdMm as (accuracy: number, workspace?: typeof METRIC_MM) => number;
    expect(threshold(1, IMPERIAL_IN_FRAC)).toBeCloseTo((0.5 / 64) * 25.4, 6);
    expect(threshold(1, IMPERIAL_IN_DEC)).toBeCloseTo(0.05 * 25.4, 6);
    expect(threshold(1, BRICKS_STUD)).toBeCloseTo(0.05 * 8, 6);
    expect(threshold(1, METRIC_CM)).toBeCloseTo(0.05 * 10, 6);
    // Default (omitted workspace) keeps using module-global unit.
    expect(threshold(1)).toBeCloseTo(0.05, 6);
  });

  it("WorkplaneViewport section readout and sectionMeasureDeltas pass workspace explicitly", () => {
    const source = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const fnStart = source.indexOf("function sectionMeasureDeltas(");
    expect(fnStart).toBeGreaterThan(-1);
    const fnBody = source.slice(fnStart, source.indexOf("\n}", fnStart) + 2);
    expect(fnBody).toContain("currentZeroThresholdMm(accuracy, workspace)");
    expect(fnBody).toContain("formatLengthMm(Math.abs(value), accuracy, workspace)");

    const readoutStart = source.indexOf('className="section-measure-readout"');
    expect(readoutStart).toBeGreaterThan(-1);
    const readout = source.slice(readoutStart, source.indexOf("</div>", readoutStart));
    expect(readout).toContain("formatLengthMm(sectionMeasureResult.distance, workspace.accuracy, workspace)");
    expect(readout).not.toContain("formatMeasure(sectionMeasureResult.distance");
    expect(readout).toContain("sectionMeasureDeltas(sectionMeasureResult, sectionSettings.axis, workspace.accuracy, Boolean(sectionSettings.frame), workspace)");
  });
});
