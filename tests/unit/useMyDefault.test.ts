import { describe, expect, it } from "vitest";
import { DEFAULT_WORKPLANE_WORKSPACE, workspaceWithSavedDefault } from "@/lib/workplaneSettings";

// #754: "Use my default" puts the saved look on a design a file brought with its own.
describe("using the saved default on an open design", () => {
  const mine = { ...DEFAULT_WORKPLANE_WORKSPACE, gridColor: "#3366ff", background: "#102030", showShadows: false };
  const fromFile = { ...DEFAULT_WORKPLANE_WORKSPACE, width: 600, depth: 400, sizePreset: "Custom", gridColor: "#d9a441", gridBlockSize: 20, gridBlockPreset: "Custom" };

  it("takes the colours and the rest, but keeps the plate of the design", () => {
    const next = workspaceWithSavedDefault(fromFile, mine);
    expect(next.gridColor).toBe("#3366ff");
    expect(next.background).toBe("#102030");
    expect(next.showShadows).toBe(false);
    expect(next.width).toBe(600);
    expect(next.depth).toBe(400);
    expect(next.sizePreset).toBe("Custom");
  });

  // #850: the printer the user prints on comes along, with its plate.
  it("takes the printer of the saved default with its plate", () => {
    const printing = { ...mine, printer: "snapmaker-u1", sizePreset: "Custom", width: 270, depth: 270 };
    const next = workspaceWithSavedDefault(fromFile, printing);
    expect(next.printer).toBe("snapmaker-u1");
    expect(next.width).toBe(270);
    expect(next.depth).toBe(270);
  });

  it("keeps the printer of the design when the saved default has none", () => {
    const next = workspaceWithSavedDefault({ ...fromFile, printer: "prusa-mk4" }, mine);
    expect(next.printer).toBe("prusa-mk4");
    expect(next.width).toBe(600);
  });

  it("takes the grid spacing of the saved default when the units are the same", () => {
    expect(workspaceWithSavedDefault(fromFile, mine).gridBlockSize).toBe(mine.gridBlockSize);
  });

  // Discussion #2541: accuracy comes along when the units match, and stays with the design when they differ.
  it("takes accuracy and custom snap grids when the units are the same, keeping units, inch format and scale", () => {
    const detailed = {
      ...mine,
      accuracy: 3 as const,
      inchFormat: "decimal" as const,
      scale: "1:100 (meters)",
      customSnapGrids: [{ name: "Peg", size: 7.5 }],
    };
    const metricDesign = {
      ...fromFile,
      accuracy: 1 as const,
      inchFormat: "fraction" as const,
      scale: "1:10 (centimeters)",
    };
    const next = workspaceWithSavedDefault(metricDesign, detailed);
    expect(next.accuracy).toBe(3);
    expect(next.customSnapGrids).toEqual([{ name: "Peg", size: 7.5 }]);
    expect(next.units).toBe(metricDesign.units);
    expect(next.inchFormat).toBe("fraction");
    expect(next.scale).toBe("1:10 (centimeters)");
  });

  it("keeps the design's grid spacing, accuracy, units, inch format and scale when the saved default counts in other units", () => {
    const imperial = { ...mine, units: "Imperial", inchFormat: "decimal" as const, scale: "1:12 (feet)", accuracy: 3 as const, gridBlockSize: 25.4, gridBlockPreset: "1 in" };
    const metricDesign = { ...fromFile, accuracy: 1 as const, scale: "1:10 (centimeters)" };
    const next = workspaceWithSavedDefault(metricDesign, imperial);
    expect(next.units).toBe(metricDesign.units);
    expect(next.inchFormat).toBe(metricDesign.inchFormat);
    expect(next.scale).toBe("1:10 (centimeters)");
    expect(next.accuracy).toBe(1);
    expect(next.gridBlockSize).toBe(20);
    expect(next.gridBlockPreset).toBe("Custom");
    expect(next.gridColor).toBe("#3366ff");
  });
});
