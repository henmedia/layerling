import { describe, expect, it } from "vitest";
import {
  THREAD_SIZE_GROUPS,
  THREAD_SIZES,
  createThreadGeometry,
  threadNaturalFootprint,
  threadNaturalHeight,
  threadSeriesFor,
  threadSettings,
  threadSizeById,
  threadSizeFor,
  threadSizeSettings,
  threadSizeSpec,
  threadStandardSize,
  threadUsesInchPitch,
} from "@/lib/threadGeometry";
import { threadSizeNames } from "../../scripts/layerling-mcp-tools.mjs";

describe("UNEF standard sizes", () => {
  const group = THREAD_SIZE_GROUPS.find((entry) => entry.series === "UNEF")!;

  it("contains each size once and retains the unified profile and inch pitch units", () => {
    expect(group.sizes).toHaveLength(25);
    expect(new Set(group.sizes.map((size) => size.id)).size).toBe(group.sizes.length);
    for (const size of group.sizes) {
      expect(size.system).toBe("inch");
      expect(size.profile).toBe("v");
      expect(threadUsesInchPitch(size.diameter)).toBe(true);
      expect(threadSizeById(size.id)).toBe(size);
      expect(threadSizeFor(size.diameter, size.pitch)).toBe(size);
      expect(threadSeriesFor(size)).toBe("UNEF");
      expect(threadStandardSize({ diameter: size.diameter, pitch: size.pitch, taper: false })).toBe(size);
      expect(threadSizeSettings(size, "whitworth", null).profile).toBe("v");
    }
  });

  it("matches MCP threadSizeNames exactly with THREAD_SIZES", () => {
    expect(threadSizeNames).toEqual(THREAD_SIZES.map((size) => size.id));
  });

  it("builds sensible screw, nut, and tapped-hole geometry for UNEF sizes without an inch head row", () => {
    for (const id of ['#12-32 UNEF', '9/16"-24 UNEF', '7/8"-20 UNEF', '1 11/16"-18 UNEF']) {
      const size = threadSizeById(id)!;
      expect(size).toBeTruthy();
      expect(size.headDiameter).toBeGreaterThan(size.diameter);
      expect(size.acrossFlats).toBeGreaterThan(size.diameter);
      expect(size.nutHeight).toBeGreaterThan(0);
      expect(size.socket).toBeGreaterThan(0);
      expect(size.socket).toBeLessThan(size.headDiameter);
      for (const role of ["screw", "nut", "bore"] as const) {
        const settings = threadSettings({
          threadRole: role,
          threadDiameter: size.diameter,
          threadPitch: size.pitch,
          height: role === "nut" ? size.nutHeight : Math.max(20, size.headHeight + 12),
        });
        const footprint = threadNaturalFootprint(settings);
        expect(footprint.width).toBeGreaterThan(size.diameter * 0.9);
        expect(threadNaturalHeight(settings)).toBeGreaterThan(0);
        const geo = createThreadGeometry({
          ...settings,
          height: role === "nut" ? size.nutHeight : Math.max(20, size.headHeight + 12),
        });
        expect(geo.getAttribute("position").count).toBeGreaterThan(0);
        geo.dispose();
      }
    }
  });

  it("does not turn common metric diameters into inch pitch, while 25.4 and 31.75 use inch pitch", () => {
    for (const metric of [2, 2.5, 3, 3.5, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 25, 26, 27, 28, 30, 32, 36, 38, 40, 42, 45, 48, 50]) {
      expect(threadUsesInchPitch(metric), `M${metric}`).toBe(false);
    }
    expect(threadUsesInchPitch(25.4)).toBe(true);
    expect(threadUsesInchPitch(31.75)).toBe(true);
  });

  it("recognises a saved 1/2\" 28 TPI thread as 1/2\"-28 UNEF with unchanged diameter and pitch", () => {
    const diameter = 12.7;
    const pitch = 25.4 / 28;
    const spec = threadSizeSpec(diameter, pitch);
    expect(spec.id).toBe('1/2"-28 UNEF');
    expect(spec.diameter).toBeCloseTo(12.7, 6);
    expect(spec.pitch).toBeCloseTo(25.4 / 28, 6);
  });
});
