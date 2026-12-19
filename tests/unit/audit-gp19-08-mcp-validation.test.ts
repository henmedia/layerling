import { describe, expect, it } from "vitest";
import { LID_TYPES } from "@/lib/lidTool";
import {
  mcpCheckEnum,
  mcpCheckFiniteNumbers,
  mcpCheckPositiveNumbers,
  mcpValidateCheckLayersParams,
  mcpValidateMakeLidParams,
} from "@/lib/layerlingMcpProtocol";

describe("Audit gp19-08: MCP parameter validation helpers", () => {
  it("mcpCheckEnum accepts omitted or valid values and rejects unknown enums", () => {
    expect(() => mcpCheckEnum(undefined, ["round", "sharp"], "edges")).not.toThrow();
    expect(() => mcpCheckEnum(null, ["round", "sharp"], "edges")).not.toThrow();
    expect(() => mcpCheckEnum("round", ["round", "sharp"], "edges")).not.toThrow();
    expect(() => mcpCheckEnum("bogus", ["round", "sharp"], "edges")).toThrow(/edges must be round or sharp/);
    expect(() => mcpCheckEnum(123, ["round", "sharp"], "edges")).toThrow(/edges must be round or sharp/);
    expect(() => mcpCheckEnum("screwin", LID_TYPES, "type", { caseInsensitive: true })).not.toThrow();
    expect(() => mcpCheckEnum("bogus", LID_TYPES, "type", { caseInsensitive: true })).toThrow(/type must be one of/);
  });

  it("mcpCheckPositiveNumbers and mcpCheckFiniteNumbers reject strings by default and enforce bounds", () => {
    expect(() => mcpCheckPositiveNumbers({ thickness: 2, floor: undefined, stack: null }, ["thickness", "floor", "stack"])).not.toThrow();
    expect(() => mcpCheckPositiveNumbers({ thickness: 0 }, ["thickness"])).toThrow(/thickness must be greater than 0/);
    expect(() => mcpCheckPositiveNumbers({ thickness: -2 }, ["thickness"])).toThrow(/thickness must be greater than 0/);
    expect(() => mcpCheckPositiveNumbers({ thickness: "3" }, ["thickness"])).toThrow(/thickness must be a finite number/);
    expect(() => mcpCheckPositiveNumbers({ thickness: "two" }, ["thickness"])).toThrow(/thickness must be a finite number/);
    expect(() => mcpCheckPositiveNumbers({ stack: 0, shelf: 0 }, ["stack", "shelf"], { allowZero: true })).not.toThrow();
    expect(() => mcpCheckPositiveNumbers({ stack: -1 }, ["stack"], { allowZero: true })).toThrow(/stack must be 0 or greater/);
    expect(() => mcpCheckFiniteNumbers({ offset: 0, position: -12.5 }, ["offset", "position"])).not.toThrow();
    expect(() => mcpCheckFiniteNumbers({ offset: "5" }, ["offset"])).toThrow(/offset must be a finite number/);
    expect(() => mcpCheckFiniteNumbers({ offset: Number.NaN }, ["offset"])).toThrow(/offset must be a finite number/);
  });

  it("mcpValidateCheckLayersParams allows minWall: 0 and rejects invalid check_layers inputs", () => {
    expect(() => mcpValidateCheckLayersParams({ minWall: 0 })).not.toThrow();
    expect(() => mcpValidateCheckLayersParams({
      layerHeight: 0.2,
      nozzle: 0.4,
      bridgeSpan: 10,
      minWall: 0.8,
      overhangHint: 45,
      overhangProblem: 60,
    })).not.toThrow();

    expect(() => mcpValidateCheckLayersParams({ minWall: -0.1 })).toThrow(/minWall must be 0 or greater/);
    expect(() => mcpValidateCheckLayersParams({ layerHeight: 0 })).toThrow(/layerHeight must be greater than 0/);
    expect(() => mcpValidateCheckLayersParams({ nozzle: 0 })).toThrow(/nozzle must be greater than 0/);
    expect(() => mcpValidateCheckLayersParams({ bridgeSpan: 0 })).toThrow(/bridgeSpan must be greater than 0/);
    expect(() => mcpValidateCheckLayersParams({ minWall: "0" })).toThrow(/minWall must be a finite number/);
    expect(() => mcpValidateCheckLayersParams({ layerHeight: "0.2" })).toThrow(/layerHeight must be a finite number/);
    expect(() => mcpValidateCheckLayersParams({ overhangHint: "bad" })).toThrow(/overhangHint must be a finite number/);
  });

  it("mcpValidateMakeLidParams accepts numeric strings like normalizeLidOptions and rejects non-numeric or out-of-range values", () => {
    expect(() => mcpValidateMakeLidParams({
      type: "screwin",
      thickness: "3",
      depth: "4.5",
      wall: "1.6",
      gap: "0",
      magnetDiameter: "8",
      magnetGap: "0",
      hingeKnuckles: "0",
      labelSpacing: "-10",
    }, LID_TYPES)).not.toThrow();

    expect(() => mcpValidateMakeLidParams({ thickness: "0" }, LID_TYPES)).toThrow(/thickness must be greater than 0/);
    expect(() => mcpValidateMakeLidParams({ thickness: "-1" }, LID_TYPES)).toThrow(/thickness must be greater than 0/);
    expect(() => mcpValidateMakeLidParams({ depth: "0" }, LID_TYPES)).toThrow(/depth must be greater than 0/);
    expect(() => mcpValidateMakeLidParams({ wall: "0" }, LID_TYPES)).toThrow(/wall must be greater than 0/);
    expect(() => mcpValidateMakeLidParams({ gap: "-0.1" }, LID_TYPES)).toThrow(/gap must be 0 or greater/);

    expect(() => mcpValidateMakeLidParams({ thickness: "bad" }, LID_TYPES)).toThrow(/thickness must be a finite number/);
    expect(() => mcpValidateMakeLidParams({ thickness: "" }, LID_TYPES)).toThrow(/thickness must be a finite number/);
    expect(() => mcpValidateMakeLidParams({ thickness: "   " }, LID_TYPES)).toThrow(/thickness must be a finite number/);
    expect(() => mcpValidateMakeLidParams({ magnetDiameter: "NaN" }, LID_TYPES)).toThrow(/magnetDiameter must be a finite number/);
    expect(() => mcpValidateMakeLidParams({ magnetDiameter: "Infinity" }, LID_TYPES)).toThrow(/magnetDiameter must be a finite number/);
    expect(() => mcpValidateMakeLidParams({ thickness: true }, LID_TYPES)).toThrow(/thickness must be a finite number/);
    expect(() => mcpValidateMakeLidParams({ type: "bogus" }, LID_TYPES)).toThrow(/type must be one of/);
  });
});
