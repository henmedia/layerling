import { describe, expect, it } from "vitest";
import { loftMeasures, normalizeLoftMiddles } from "@/lib/loftGeometry";
import { mcpLoftCreatePatch } from "@/lib/mcpShapeSettings";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";

const loftAsset = toolbarShapeAssets.find((asset) => asset.kind === "loft")!;

function buildMcpLoft(params: Record<string, unknown>) {
  const x = typeof params.x === "number" ? params.x : 0;
  const z = typeof params.z === "number" ? params.z : 0;
  const elevation = typeof params.elevation === "number" ? params.elevation : 0;
  const customization = normalizeShapeCustomizations({ loft: params }).loft ?? {};
  const shape = makeShapeFromAsset(loftAsset, { x, z, elevation }, {
    ...customization,
    ...(typeof params.width === "number" ? { width: params.width } : {}),
    ...(typeof params.depth === "number" ? { depth: params.depth } : {}),
    ...(typeof params.height === "number" ? { height: params.height } : {}),
  });
  const change = {
    ...(typeof params.loftBottomLip === "number" ? { bottomLip: params.loftBottomLip } : {}),
    ...(typeof params.loftTopLip === "number" ? { topLip: params.loftTopLip } : {}),
    ...(typeof params.loftTiltX === "number" ? { tiltX: params.loftTiltX } : {}),
    ...(Array.isArray(params.loftSections) ? { middles: normalizeLoftMiddles(params.loftSections) } : {}),
    ...(params.loftThrough === "straight" || params.loftThrough === "smooth" ? { through: params.loftThrough } : {}),
  };
  return { ...shape, ...mcpLoftCreatePatch(shape, change, params) };
}

describe("audit gp2-03: MCP create_shape loft placement, tilt frame and lip limits", () => {
  it("preserves requested x/z/elevation when creating a loft with asymmetric middle sections", () => {
    const created = buildMcpLoft({
      x: 50,
      z: -30,
      elevation: 12,
      loftSections: [{ at: 0.5, outline: "round", width: 30, depth: 30, offsetX: 24, offsetZ: -10 }],
      loftThrough: "straight",
    });

    expect(created.x).toBe(50);
    expect(created.z).toBe(-30);
    expect(created.elevation).toBe(12);
    expect(created.loftThrough).toBe("straight");
    expect(created.loftSections).toHaveLength(1);
    expect(created.width).toBeCloseTo(59, 6);
  });

  it("fits the bounding frame to the actual height on tilted lofts instead of stretching end sizes", () => {
    const created = buildMcpLoft({
      height: 10,
      loftBottomWidth: 30,
      loftBottomDepth: 30,
      loftTopWidth: 16,
      loftTopDepth: 16,
      loftTiltX: 40,
    });

    const effective = loftMeasures(created);
    expect(effective.bottomWidth).toBeCloseTo(30, 5);
    expect(effective.topWidth).toBeCloseTo(16, 5);
  });

  it("clamps bottomLip and topLip against height on create_shape just like update_object", () => {
    const created = buildMcpLoft({
      height: 20,
      loftBottomLip: 15,
      loftTopLip: 15,
    });

    expect((created.loftBottomLip ?? 0) + (created.loftTopLip ?? 0)).toBeLessThan(20);
    expect(created.loftBottomLip).toBeGreaterThan(0);
    expect(created.loftTopLip).toBeGreaterThan(0);
  });

  it("still honors explicit width and depth overrides on create_shape", () => {
    const created = buildMcpLoft({
      width: 60,
      depth: 45,
      height: 25,
    });

    expect(created.width).toBe(60);
    expect(created.depth).toBe(45);
    expect(loftMeasures(created).bottomWidth).toBeCloseTo(60, 5);
    expect(loftMeasures(created).bottomDepth).toBeCloseTo(45, 5);
  });
});
