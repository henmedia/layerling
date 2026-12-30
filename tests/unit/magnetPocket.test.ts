import { describe, expect, it } from "vitest";
import { changeMagnetPocketSpec, CUSTOM_MAGNET_SIZE, MAGNET_POCKET_DEFAULTS, MAGNET_POCKET_SIZES, MAGNET_POCKET_START_GAPS, magnetPocketMeasures, magnetPocketSummary, magnetSizeFromId, magnetSizeId, magnetSizeName, normalizeMagnetPocketSpec } from "@/lib/magnetPocket";
import { connectorFootprint, normalizeSplitConnectorOptions, SPLIT_CONNECTOR_KINDS } from "@/lib/splitConnectors";

describe("magnet pockets", () => {
  it("are as wide as the magnet with the gap, 0.2 mm deeper, with a well half as wide and 1 mm deep", () => {
    const pocket = magnetPocketMeasures({ diameter: 3, height: 2, gap: 0.1, well: true });
    expect(pocket.pocketDiameter).toBeCloseTo(3.2, 6);
    expect(pocket.pocketDepth).toBeCloseTo(2.2, 6);
    expect(pocket.wellDiameter).toBeCloseTo(1.5, 6);
    expect(pocket.wellDepth).toBe(1);
    expect(pocket.totalDepth).toBeCloseTo(3.2, 6);
    expect(pocket.wall).toBe(1);
  });

  it("keep a ledge for the magnet round the well, and give a magnet too small for one no well", () => {
    for (const size of MAGNET_POCKET_SIZES) {
      const pocket = magnetPocketMeasures({ ...size, gap: 0.1, well: true });
      expect(pocket.wellDiameter).toBeGreaterThan(0);
      expect(pocket.pocketDiameter - pocket.wellDiameter).toBeGreaterThanOrEqual(1 - 1e-9);
    }
    expect(magnetPocketMeasures({ diameter: 1, height: 1, gap: 0, well: true }).wellDepth).toBe(0);
    expect(magnetPocketMeasures({ diameter: 6, height: 2, gap: 0.1, well: false })).toMatchObject({ wellDiameter: 0, wellDepth: 0, totalDepth: 2.2 });
  });

  it("hold every value within its limits and read typed numbers", () => {
    expect(normalizeMagnetPocketSpec({})).toEqual(MAGNET_POCKET_DEFAULTS);
    expect(normalizeMagnetPocketSpec({ diameter: "4,5", height: 50, gap: -1, well: false })).toEqual({ shape: "round", diameter: 4.5, height: 10, gap: -0.3, well: false, chamfer: 0 });
    expect(normalizeMagnetPocketSpec({ diameter: "x" }).diameter).toBe(MAGNET_POCKET_DEFAULTS.diameter);
  });

  it("are round unless a six-sided one is asked for, which is as wide across its flat sides", () => {
    expect(normalizeMagnetPocketSpec({ shape: "hex" }).shape).toBe("hex");
    expect(normalizeMagnetPocketSpec({ shape: " HEX " }).shape).toBe("hex");
    for (const shape of ["square", 6, null, undefined]) expect(normalizeMagnetPocketSpec({ shape }).shape).toBe("round");
    const round = magnetPocketMeasures(normalizeMagnetPocketSpec({ gap: 0.1 }));
    const hex = magnetPocketMeasures(normalizeMagnetPocketSpec({ gap: 0.1, shape: "hex" }));
    expect(round.pocketWidest).toBeCloseTo(6.2, 6);
    expect(hex.pocketDiameter).toBeCloseTo(6.2, 6);
    expect(hex.pocketWidest).toBeCloseTo(7.159, 3);
    expect({ ...hex, shape: "round", pocketWidest: round.pocketWidest }).toEqual(round);
    expect(magnetPocketSummary(hex)).toBe("Six-sided pocket, 6.2 mm across the flat sides, 7.16 mm across the corners, 2.2 mm deep, glue well Ø 3 mm, 1 mm deep");
  });

  it("name the sizes and find a listed one again", () => {
    expect(magnetSizeName({ diameter: 6, height: 2 })).toBe("6 × 2");
    expect(magnetSizeId({ diameter: 3, height: 1 })).toBe("3x1");
    expect(magnetSizeId({ diameter: 7, height: 2 })).toBe(CUSTOM_MAGNET_SIZE);
    expect(magnetSizeFromId("10x3")).toEqual({ diameter: 10, height: 3 });
    expect(magnetSizeFromId("custom")).toBeNull();
  });

  it("are a connector of the split tool, spread by the pocket's width", () => {
    expect(SPLIT_CONNECTOR_KINDS).toContain("magnets");
    const options = normalizeSplitConnectorOptions({ kind: "magnets", magnetDiameter: 8, magnetHeight: 3, clearance: 0.15, magnetWell: false });
    expect(options).toMatchObject({ kind: "magnets", magnetDiameter: 8, magnetHeight: 3, magnetWell: false });
    expect(connectorFootprint(options)).toBeCloseTo(8.3, 6);
    expect(connectorFootprint({ ...options, kind: "dowels" })).toBe(options.diameter);
    expect(normalizeSplitConnectorOptions({ kind: "magnets", magnetDiameter: 99, magnetHeight: 0 })).toMatchObject({ magnetDiameter: 30, magnetHeight: 0.5 });
  });

  it("takes room below 0 for a press fit, and holds it and the chamfer within their limits (Discussion #2963)", () => {
    expect(normalizeMagnetPocketSpec({ gap: "-0,05" }).gap).toBe(-0.05);
    expect(normalizeMagnetPocketSpec({ gap: -0.3 }).gap).toBe(-0.3);
    expect(normalizeMagnetPocketSpec({ gap: -1 }).gap).toBe(-0.3);
    expect(Object.is(normalizeMagnetPocketSpec({ gap: -0 }).gap, 0)).toBe(true);
    expect(normalizeMagnetPocketSpec({ chamfer: -1 }).chamfer).toBe(0);
    expect(normalizeMagnetPocketSpec({ chamfer: 1 }).chamfer).toBe(1);
    expect(normalizeMagnetPocketSpec({ chamfer: 9 }).chamfer).toBe(1);
    // The best fit of the test prints: a 5.9 mm magnet in a hexagon 5.8 mm across.
    expect(magnetPocketMeasures(normalizeMagnetPocketSpec({ shape: "hex", diameter: 5.9, gap: -0.05 })).pocketDiameter).toBeCloseTo(5.8, 9);
    // The smallest magnet still has a pocket, only without a glue well.
    expect(magnetPocketMeasures(normalizeMagnetPocketSpec({ diameter: 1, gap: -0.3 }))).toMatchObject({ pocketDiameter: 0.4, wellDepth: 0 });
  });

  it("keeps half the pocket straight below the chamfer", () => {
    const low = magnetPocketMeasures(normalizeMagnetPocketSpec({ height: 0.5, chamfer: 1 }));
    expect(low.chamfer).toBeCloseTo(0.35, 9);
    expect(magnetPocketMeasures(normalizeMagnetPocketSpec({ height: 2, chamfer: 1 })).chamfer).toBe(1);
    expect(magnetPocketMeasures(normalizeMagnetPocketSpec({})).chamfer).toBe(0);
  });

  it("start with room for a round one and with a press fit for a six-sided one (Discussion #2963)", () => {
    expect(normalizeMagnetPocketSpec({ shape: "round" }).gap).toBe(0.1);
    expect(normalizeMagnetPocketSpec({ shape: "hex" }).gap).toBe(-0.05);
    expect(normalizeMagnetPocketSpec({ shape: "hex", gap: null }).gap).toBe(-0.05);
    expect(normalizeMagnetPocketSpec({ shape: "hex", gap: 0 }).gap).toBe(0);
  });

  it("take each shape's own room along when the shape is changed in the window", () => {
    let state = { spec: MAGNET_POCKET_DEFAULTS, gaps: MAGNET_POCKET_START_GAPS };
    const change = (patch: Partial<typeof state.spec>) => { state = changeMagnetPocketSpec(state.spec, { ...state.spec, ...patch }, state.gaps); };
    change({ shape: "hex" });
    expect(state.spec).toEqual({ ...MAGNET_POCKET_DEFAULTS, shape: "hex", gap: -0.05 });
    change({ gap: -0.1 });
    change({ diameter: 8, well: false });
    change({ shape: "round" });
    expect(state.spec).toMatchObject({ shape: "round", gap: 0.1, diameter: 8, well: false });
    change({ gap: 0.2 });
    change({ shape: "hex" });
    expect(state.spec.gap).toBe(-0.1);
    change({ shape: "round" });
    expect(state.spec.gap).toBe(0.2);
    expect(MAGNET_POCKET_START_GAPS).toEqual({ round: 0.1, hex: -0.05 });
  });
});
