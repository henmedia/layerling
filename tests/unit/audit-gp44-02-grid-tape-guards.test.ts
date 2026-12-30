import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { matchTapeEdges } from "@/lib/tapeFollow";
import { inchGridPresetMm, workplaneGridLayout } from "@/lib/workplaneGrid";

describe("workplaneGrid and tapeFollow malformed-input guards", () => {
  it("rejects zero-denominator inch grid presets and non-finite gridBlockSize", () => {
    expect(inchGridPresetMm("1/0 in")).toBeNull();
    expect(inchGridPresetMm("0/0 in")).toBeNull();
    expect(inchGridPresetMm("1/4 in")).toBeCloseTo(6.35, 6);
    expect(inchGridPresetMm("1 in")).toBeCloseTo(25.4, 6);

    const layout = workplaneGridLayout({ gridBlockSize: Number.NaN });
    expect(Number.isFinite(layout.step)).toBe(true);
    expect(layout.step).toBeGreaterThanOrEqual(1);
    expect(workplaneGridLayout({ gridBlockSize: 5 })).toEqual({ step: 5, majorInterval: 5 });
  });

  it("returns null instead of crashing when matchTapeEdges().edge receives an empty point list", () => {
    const square = (w: number, h: number) => [
      [new THREE.Vector3(0, 0, 0), new THREE.Vector3(w, 0, 0)],
      [new THREE.Vector3(w, 0, 0), new THREE.Vector3(w, h, 0)],
      [new THREE.Vector3(w, h, 0), new THREE.Vector3(0, h, 0)],
      [new THREE.Vector3(0, h, 0), new THREE.Vector3(0, 0, 0)],
    ];
    const match = matchTapeEdges(square(10, 10), square(20, 30))!;
    expect(match).not.toBeNull();
    expect(match.edge([])).toBeNull();
    expect(match.edge([new THREE.Vector3(0, 0, 0)])).toBeNull();
    const matched = match.edge([new THREE.Vector3(0, 0, 0), new THREE.Vector3(10, 0, 0)])!;
    expect(matched).toHaveLength(2);
    expect(matched[1].x).toBeCloseTo(20, 6);
  });
});
