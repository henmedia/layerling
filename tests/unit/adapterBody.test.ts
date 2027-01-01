import { describe, expect, it } from "vitest";
import { tools } from "../../scripts/layerling-mcp-tools.mjs";
import { pairOutlines } from "@/lib/adapterBody";
import { ADAPTER_DEFAULTS, ADAPTER_INSIDES, ADAPTER_JOINS, ADAPTER_LIMITS, ADAPTER_SIDES, adapterOptionsRefusal, normalizeAdapterOptions } from "@/lib/adapterOptions";

describe("Adapter: settings and the pairing of two outlines", () => {
  it("brings settings into range", () => {
    expect(normalizeAdapterOptions(null)).toEqual(ADAPTER_DEFAULTS);
    expect(normalizeAdapterOptions({ inside: "x", wall: -1, smooth: 400, reach: Number.NaN, keepSize: "yes", sideA: "up", sideB: "left" }))
      .toEqual({ ...ADAPTER_DEFAULTS, wall: 0.4, smooth: 100, sideB: "left" });
    expect(normalizeAdapterOptions({ joinA: "plug", joinB: "screw", joinDepth: 500, joinGap: -1, joinWall: "3" }))
      .toEqual({ ...ADAPTER_DEFAULTS, joinA: "plug", joinB: "none", joinDepth: 100, joinGap: 0 });
    expect(normalizeAdapterOptions({ keepSize: true }).keepSize).toBe(true);
    expect(normalizeAdapterOptions({ wall: 50, reach: 50 })).toMatchObject({ wall: 50, reach: 50 });
  });

  it("takes every setting up to its limits from an assistant and names what is out of range", () => {
    expect(adapterOptionsRefusal({})).toBeNull();
    for (const key of ["wall", "smooth", "reach", "joinDepth", "joinGap", "joinWall"] as const) {
      const { min, max } = ADAPTER_LIMITS[key];
      expect(adapterOptionsRefusal({ [key]: min })).toBeNull();
      expect(adapterOptionsRefusal({ [key]: max })).toBeNull();
      for (const wrong of [min - 0.01, max + 0.01, Number.NaN, "2", null]) expect(adapterOptionsRefusal({ [key]: wrong })).toContain(key);
    }
    for (const keepSize of [true, false]) expect(adapterOptionsRefusal({ keepSize })).toBeNull();
    for (const keepSize of ["true", 1, null]) expect(adapterOptionsRefusal({ keepSize })).toContain("keepSize");
    expect(adapterOptionsRefusal({ inside: "hollow" })).toContain("inside");
    expect(adapterOptionsRefusal({ sideA: "auto", sideB: "back" })).toBeNull();
    expect(adapterOptionsRefusal({ sideB: "up" })).toContain("sideB");
    expect(adapterOptionsRefusal({ joinA: "plug", joinB: "sleeve" })).toBeNull();
    expect(adapterOptionsRefusal({ joinB: "screw" })).toContain("joinB");
  });

  it("tells an assistant the same settings and limits", () => {
    const properties = tools.find((tool: { name: string }) => tool.name === "layerling_make_adapter")!.inputSchema.properties as Record<string, { type?: string; enum?: string[]; minimum?: number; maximum?: number }>;
    expect(properties.inside.enum).toEqual(ADAPTER_INSIDES);
    expect(properties.keepSize.type).toBe("boolean");
    for (const join of ["joinA", "joinB"]) expect(properties[join].enum).toEqual(ADAPTER_JOINS);
    for (const side of ["sideA", "sideB"]) expect(properties[side].enum).toEqual(["auto", ...ADAPTER_SIDES]);
    for (const key of ["wall", "smooth", "reach", "joinDepth", "joinGap", "joinWall"] as const) expect(properties[key]).toMatchObject({ minimum: ADAPTER_LIMITS[key].min, maximum: ADAPTER_LIMITS[key].max });
  });

  it("pairs a square with a circle corner by angle, and keeps every corner of both", () => {
    const square: Array<[number, number]> = [[-10, -10], [10, -10], [10, 10], [-10, 10]];
    const circle = Array.from({ length: 32 }, (_, i): [number, number] => [5 * Math.cos((i / 32) * Math.PI * 2), 5 * Math.sin((i / 32) * Math.PI * 2)]);
    const pairs = pairOutlines(square, circle);
    for (const corner of square) {
      const partner = pairs.find(([p]) => Math.hypot(p[0] - corner[0], p[1] - corner[1]) < 1e-6)![1];
      expect(Math.atan2(partner[1], partner[0])).toBeCloseTo(Math.atan2(corner[1], corner[0]), 1);
    }
    for (const point of circle) expect(pairs.some(([, q]) => Math.hypot(q[0] - point[0], q[1] - point[1]) < 1e-6)).toBe(true);
  });
});
