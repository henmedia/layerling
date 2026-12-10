import { describe, expect, it } from "vitest";
import { DEFAULT_WASHER_SIZE, WASHER_SIZES, WASHER_SIZE_ORDER, isTubeWasher, isWasherSize, washerSizeFor, washerTubeFields } from "@/lib/washerSizes";
import { tubeInnerDiameter } from "@/lib/tubeDiameters";
import { makeShapeFromAsset, toolbarShapeAssets, washerAsset } from "@/lib/shapeCatalog";

describe("washers to ISO 7089 (#1052)", () => {
  it("makes a tube of the size's measures", () => {
    expect(washerTubeFields("M5")).toEqual({ width: 10, depth: 10, height: 1, bevel: 2.35 });
    const tube = washerTubeFields("M8");
    expect(tubeInnerDiameter(tube.width, tube.bevel)).toBeCloseTo(8.4, 6);
  });

  it("has the M3.5 washer between M3 and M4: 8 mm across, bore 3.7 mm, 0.5 mm thick (Discussion #1908)", () => {
    expect(WASHER_SIZES["M3.5"]).toEqual({ inner: 3.7, outer: 8, thickness: 0.5 });
    expect(WASHER_SIZE_ORDER.indexOf("M3.5")).toBe(WASHER_SIZE_ORDER.indexOf("M3") + 1);
    const tube = washerTubeFields("M3.5");
    expect(tubeInnerDiameter(tube.width, tube.bevel)).toBeCloseTo(3.7, 6);
  });

  it("names the size a tube's measures are, and none for measures of its own", () => {
    for (const size of WASHER_SIZE_ORDER) {
      const tube = washerTubeFields(size);
      expect(washerSizeFor(tube.width, tubeInnerDiameter(tube.width, tube.bevel), tube.height), size).toBe(size);
    }
    expect(washerSizeFor(10, 5.3, 1.2)).toBeNull();
    expect(washerSizeFor(20, 12, 4)).toBeNull();
  });

  it("has a bore over the screw and a wall the tube can build", () => {
    for (const size of WASHER_SIZE_ORDER) {
      const { inner, outer, thickness } = WASHER_SIZES[size];
      expect(inner, size).toBeGreaterThan(Number(size.slice(1)));
      expect((outer - inner) / 2, size).toBeGreaterThanOrEqual(0.5);
      expect(thickness, size).toBeGreaterThan(0);
    }
    expect(isWasherSize("M5")).toBe(true);
    expect(isWasherSize("M7")).toBe(false);
    expect(isWasherSize(5)).toBe(false);
  });

  it("creates an M6 washer from the Washer card and distinguishes washers from plain tubes (Discussion #2556)", () => {
    expect(DEFAULT_WASHER_SIZE).toBe("M6");
    const washer = makeShapeFromAsset(washerAsset, { x: 0, z: 0, elevation: 0 });
    expect(washer.kind).toBe("tube");
    expect(washer.name).toBe("Washer");
    expect(washer.washer).toBe(true);
    expect(washer).toMatchObject(washerTubeFields("M6"));
    expect(isTubeWasher(washer)).toBe(true);
    // A washer edited by hand keeps its list.
    expect(isTubeWasher({ ...washer, height: 2.5 })).toBe(true);
    // An older saved design without the washer marker still shows the list when measures match ISO 7089.
    const legacy = { ...makeShapeFromAsset(toolbarShapeAssets.find((a) => a.kind === "tube")!), ...washerTubeFields("M5"), washer: undefined };
    expect(isTubeWasher(legacy)).toBe(true);
    // A plain tube from the library is not a washer.
    const plain = makeShapeFromAsset(toolbarShapeAssets.find((a) => a.kind === "tube")!);
    expect(plain.washer).toBeUndefined();
    expect(isTubeWasher(plain)).toBe(false);
    // A profiled tube is not a washer even if marked.
    expect(isTubeWasher({ ...washer, bentTubeProfile: "hexagon" })).toBe(false);
  });
});
