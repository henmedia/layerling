import { describe, expect, it } from "vitest";
import {
  THREAD_SIZE_GROUPS,
  THREAD_SIZES,
  createThreadGeometry,
  defaultThreadPitch,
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
  type ThreadRole,
} from "@/lib/threadGeometry";
import { mcpThreadSizeName, mcpThreadSizeParams } from "@/lib/mcpShapeSettings";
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

function openEdgesCount(position: Float32Array) {
  const key = (at: number) => `${position[at]},${position[at + 1]},${position[at + 2]}`;
  const edges = new Map<string, number>();
  for (let at = 0; at < position.length; at += 9) {
    const corners = [key(at), key(at + 3), key(at + 6)];
    if (new Set(corners).size < 3) continue;
    for (let side = 0; side < 3; side += 1) {
      const edge = `${corners[side]}|${corners[(side + 1) % 3]}`;
      edges.set(edge, (edges.get(edge) ?? 0) + 1);
    }
  }
  return [...edges].filter(([edge, count]) => {
    const [from, to] = edge.split("|");
    return count !== (edges.get(`${to}|${from}`) ?? 0);
  }).length;
}

describe("8-UN constant-pitch 8-thread series (ASME B1.1)", () => {
  const group = THREAD_SIZE_GROUPS.find((entry) => entry.series === "8UN")!;
  const expectedIds = [
    '1 1/8"-8 UN',
    '1 1/4"-8 UN',
    '1 3/8"-8 UN',
    '1 1/2"-8 UN',
    '1 3/4"-8 UN',
    '2"-8 UN',
    '2 1/4"-8 UN',
  ];

  it("lists exactly the seven sizes above 1\" directly after UNEF, each with pitch 3.175 mm", () => {
    const order = THREAD_SIZE_GROUPS.map((entry) => entry.series);
    expect(order.indexOf("8UN")).toBe(order.indexOf("UNEF") + 1);
    expect(group.sizes.map((size) => size.id)).toEqual(expectedIds);
    expect(threadSizeById('1"-8 UN')).toBeNull();
    expect(threadSizeById('1"-8 UNC')).not.toBeNull();
    for (const size of group.sizes) {
      expect(size.system).toBe("inch");
      expect(size.profile).toBe("v");
      expect(size.pitch).toBeCloseTo(3.175, 9);
      expect(threadUsesInchPitch(size.diameter)).toBe(true);
      expect(threadSizeById(size.id)).toBe(size);
      expect(threadSizeFor(size.diameter, size.pitch)).toBe(size);
      expect(threadSeriesFor(size)).toBe("8UN");
      expect(threadStandardSize({ diameter: size.diameter, pitch: size.pitch, taper: false })).toBe(size);
      expect(threadSizeSettings(size, "whitworth", null).profile).toBe("v");
    }
  });

  it("keeps threadUsesInchPitch true for 1 3/4\", 2\" and 2 1/4\" without affecting metric diameters or defaultThreadPitch", () => {
    expect(threadUsesInchPitch(1.75 * 25.4)).toBe(true);
    expect(threadUsesInchPitch(2 * 25.4)).toBe(true);
    expect(threadUsesInchPitch(2.25 * 25.4)).toBe(true);
    for (const metric of [44, 44.5, 45, 50, 51, 57, 58]) {
      expect(threadUsesInchPitch(metric), `M${metric}`).toBe(false);
    }
    // Existing saved free threads above 1" keep their nearest SCREW_SIZES pitch (1"-8 UNC = 3.175 mm or M24 = 3 mm depending on distance).
    expect(defaultThreadPitch(38.1)).toBeCloseTo(25.4 / 8, 9);
    expect(defaultThreadPitch(50)).toBeCloseTo(25.4 / 8, 9);
  });

  it("round-trips 8-UN names through the MCP bridge and recognises saved free threads", () => {
    for (const size of group.sizes) {
      const resolved = mcpThreadSizeParams({ threadSize: size.id, threadRole: "rod" }, "whitworth");
      expect(resolved.threadDiameter).toBeCloseTo(size.diameter, 9);
      expect(resolved.threadPitch).toBeCloseTo(3.175, 9);
      expect(resolved.threadProfile).toBe("v");
      expect(mcpThreadSizeName({ kind: "thread", threadDiameter: size.diameter, threadPitch: size.pitch })).toBe(size.id);
    }
    const saved = threadSizeSpec(1.5 * 25.4, 3.175);
    expect(saved.id).toBe('1 1/2"-8 UN');
    expect(saved.diameter).toBeCloseTo(38.1, 6);
    expect(saved.pitch).toBeCloseTo(3.175, 6);
  });

  it.each(["rod", "screw", "nut", "bore"] as const)("builds a closed mesh for 1 1/2\"-8 UN as a %s", (role: ThreadRole) => {
    const size = threadSizeById('1 1/2"-8 UN')!;
    const fields = {
      threadRole: role,
      threadDiameter: size.diameter,
      threadPitch: size.pitch,
    };
    const settings = threadSettings(fields);
    const footprint = threadNaturalFootprint(settings);
    const height = role === "nut" ? size.nutHeight : Math.max(40, size.headHeight + 24);
    const geo = createThreadGeometry({
      ...fields,
      width: footprint.width,
      depth: footprint.depth,
      height,
    });
    const position = geo.getAttribute("position").array as Float32Array;
    expect(position.length).toBeGreaterThan(0);
    expect(openEdgesCount(position)).toBe(0);
    geo.dispose();
  });
});
