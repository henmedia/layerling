import { describe, expect, it } from "vitest";
import { mcpSpringFormPatch } from "@/lib/mcpShapeSettings";
import { DEFAULT_FLAT_SPRING_TURNS, DEFAULT_FLAT_SPRING_WIRE, FLAT_SPRING_DIMENSIONS } from "@/lib/flatSpringGeometry";
import { DEFAULT_SPRING_TURNS, DEFAULT_SPRING_WIRE } from "@/lib/springGeometry";
import { DEFAULT_SPIRAL_SPRING_INNER, DEFAULT_SPIRAL_SPRING_TURNS, DEFAULT_SPIRAL_SPRING_WIRE, spiralSpringDimensions } from "@/lib/spiralSpringGeometry";
import type { WorkplaneShape } from "@/types/layerling";

function makeSpring(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "spring-1",
    name: "Spring",
    kind: "spring",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 30,
    rotation: 0,
    color: "#3b82f6",
    ...extra,
  };
}

describe("audit gp44-09: mcpSpringFormPatch parity with ShapeInspector", () => {
  it("switches a spiral spring back to flat when springForm: 'flat' is sent alone", () => {
    const spiral = makeSpring({
      springForm: "flat",
      springPattern: "spiral",
      springWire: 2,
      springTurns: 3,
      springInner: 12,
      width: 50,
      depth: 50,
      size: 50,
      height: 5,
    });
    const params = { springForm: "flat" };
    const patch: Partial<WorkplaneShape> = { springForm: "flat" };
    const result = mcpSpringFormPatch(spiral, patch, params);
    expect(result).toEqual({
      springForm: "flat",
      springPattern: undefined,
      springWire: DEFAULT_FLAT_SPRING_WIRE,
      springTurns: DEFAULT_FLAT_SPRING_TURNS,
      width: FLAT_SPRING_DIMENSIONS.width,
      depth: FLAT_SPRING_DIMENSIONS.depth,
      size: Math.max(FLAT_SPRING_DIMENSIONS.width, FLAT_SPRING_DIMENSIONS.depth),
      height: FLAT_SPRING_DIMENSIONS.height,
    });
  });

  it("preserves explicit springPattern ('zigzag' or 'square') when switching from coil to flat", () => {
    const coil = makeSpring();
    const params = { springForm: "flat", springPattern: "zigzag" };
    const patch: Partial<WorkplaneShape> = { springForm: "flat", springPattern: "zigzag" };
    const merged = { ...patch, ...mcpSpringFormPatch(coil, patch, params) };
    expect(merged.springForm).toBe("flat");
    expect(merged.springPattern).toBe("zigzag");
    expect(merged.width).toBe(FLAT_SPRING_DIMENSIONS.width);
    expect(merged.depth).toBe(FLAT_SPRING_DIMENSIONS.depth);
    expect(merged.height).toBe(FLAT_SPRING_DIMENSIONS.height);
  });

  it("preserves explicit springPattern ('square') when switching from spiral to flat", () => {
    const spiral = makeSpring({
      springForm: "flat",
      springPattern: "spiral",
      width: 50,
      depth: 50,
      size: 50,
      height: 5,
    });
    const params = { springPattern: "square" };
    const patch: Partial<WorkplaneShape> = { springPattern: "square" };
    const merged = { ...patch, ...mcpSpringFormPatch(spiral, patch, params) };
    expect(merged.springForm).toBe("flat");
    expect(merged.springPattern).toBe("square");
    expect(merged.width).toBe(FLAT_SPRING_DIMENSIONS.width);
    expect(merged.depth).toBe(FLAT_SPRING_DIMENSIONS.depth);
  });

  it("still switches coil -> spiral and flat/spiral -> coil with natural defaults", () => {
    const coil = makeSpring();
    const toSpiral = mcpSpringFormPatch(coil, { springForm: "flat", springPattern: "spiral" }, { springForm: "flat", springPattern: "spiral" });
    const spiralBox = spiralSpringDimensions({
      springEnds: "eye",
      springWire: DEFAULT_SPIRAL_SPRING_WIRE,
      springTurns: DEFAULT_SPIRAL_SPRING_TURNS,
      springInner: DEFAULT_SPIRAL_SPRING_INNER,
    });
    expect(toSpiral).toMatchObject({
      springForm: "flat",
      springPattern: "spiral",
      width: spiralBox.width,
      depth: spiralBox.depth,
      height: spiralBox.height,
    });

    const spiral = makeSpring({ springForm: "flat", springPattern: "spiral", width: 50, depth: 50, height: 5 });
    const toCoil = mcpSpringFormPatch(spiral, { springForm: "coil" }, { springForm: "coil" });
    expect(toCoil).toEqual({
      springForm: undefined,
      springPattern: undefined,
      springWire: DEFAULT_SPRING_WIRE,
      springTurns: DEFAULT_SPRING_TURNS,
      width: 20,
      depth: 20,
      size: 20,
      height: 30,
    });
  });

  it("leaves a flat spring unchanged when switching between non-spiral flat patterns", () => {
    const flat = makeSpring({ springForm: "flat", width: 70, depth: 20, size: 70, height: 5 });
    expect(mcpSpringFormPatch(flat, { springPattern: "zigzag" }, { springPattern: "zigzag" })).toEqual({});
  });
});
