import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as protocol from "@/lib/layerlingMcpProtocol";

const editorSource = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function actionBlock(action: string): string {
  const start = editorSource.indexOf(`if (command.action === "${action}")`);
  expect(start, `action ${action} must exist`).toBeGreaterThan(-1);
  const next = editorSource.indexOf("if (command.action ===", start + 10);
  return editorSource.slice(start, next > -1 ? next : undefined);
}

describe("Audit gp19-08: MCP parameter validation helpers and hollow/offset/edge handlers", () => {
  it("exports mcpCheckEnum and mcpCheckPositiveNumbers and rejects bad inputs cleanly", () => {
    const checkEnum = (protocol as Record<string, unknown>).mcpCheckEnum as
      | ((value: unknown, allowed: readonly string[], name: string, options?: { caseInsensitive?: boolean }) => void)
      | undefined;
    const checkPositive = (protocol as Record<string, unknown>).mcpCheckPositiveNumbers as
      | ((params: Record<string, unknown>, keys: readonly string[], options?: { allowZero?: boolean }) => void)
      | undefined;

    expect(typeof checkEnum).toBe("function");
    expect(typeof checkPositive).toBe("function");

    expect(() => checkEnum!(undefined, ["round", "sharp"], "edges")).not.toThrow();
    expect(() => checkEnum!(null, ["round", "sharp"], "edges")).not.toThrow();
    expect(() => checkEnum!("round", ["round", "sharp"], "edges")).not.toThrow();
    expect(() => checkEnum!("bogus", ["round", "sharp"], "edges")).toThrow(/edges must be/);
    expect(() => checkEnum!(123, ["round", "sharp"], "edges")).toThrow(/edges must be/);
    expect(() => checkEnum!("screwin", ["plug", "screwIn"], "type", { caseInsensitive: true })).not.toThrow();

    expect(() => checkPositive!({ thickness: 2, floor: undefined, stack: null }, ["thickness", "floor", "stack"])).not.toThrow();
    expect(() => checkPositive!({ thickness: 0 }, ["thickness"])).toThrow(/thickness must be greater than 0/);
    expect(() => checkPositive!({ thickness: -2 }, ["thickness"])).toThrow(/thickness must be greater than 0/);
    expect(() => checkPositive!({ thickness: "two" }, ["thickness"])).toThrow(/thickness must be a finite number/);
    expect(() => checkPositive!({ stack: 0 }, ["stack"], { allowZero: true })).not.toThrow();
    expect(() => checkPositive!({ stack: -1 }, ["stack"], { allowZero: true })).toThrow(/stack must be 0 or greater/);
  });

  it("validates hollow_object numeric and enum parameters before hollowing", () => {
    const block = actionBlock("hollow_object");
    expect(block).toContain("mcpCheckFiniteNumbers(params,");
    expect(block).toContain("mcpCheckPositiveNumbers(params,");
    expect(block).toContain('mcpCheckEnum(params.edges, ["round", "sharp"], "edges")');
    expect(block).toContain("openings must be");
  });

  it("validates offset_object distance and edges before offsetting", () => {
    const block = actionBlock("offset_object");
    expect(block).toContain('mcpCheckPositiveNumbers(params, ["distance"])');
    expect(block).toContain('mcpCheckEnum(params.edges, ["round", "sharp"], "edges")');
  });

  it("validates edgeTreatedShape kind, quality, amount, and numeric options", () => {
    const start = editorSource.indexOf("const edgeTreatedShape = useCallback");
    expect(start).toBeGreaterThan(-1);
    const end = editorSource.indexOf("const applyCadModifierForMcp = useCallback", start);
    const block = editorSource.slice(start, end);
    expect(block).toContain('mcpCheckEnum(params.kind, ["fillet", "chamfer", "chamfillet"], "kind")');
    expect(block).toContain('mcpCheckEnum(params.quality, ["draft", "standard", "fine"], "quality")');
    expect(block).toContain("mcpCheckFiniteNumbers(params,");
    expect(block).toContain('amount must be a non-zero finite number or "largest"');
  });

  it("validates make_lid type and numeric parameters before creating or updating a lid", () => {
    const block = actionBlock("make_lid");
    expect(block).toContain('mcpCheckEnum(params.type, LID_TYPES, "type", { caseInsensitive: true })');
    expect(block).toContain("mcpCheckFiniteNumbers(params,");
    expect(block).toContain('mcpCheckPositiveNumbers(params, ["thickness", "depth", "wall"])');
    expect(block).toContain('mcpCheckPositiveNumbers(params, ["gap"], { allowZero: true })');
  });

  it("validates split_objects position and rotation numbers before splitting", () => {
    const block = actionBlock("split_objects");
    expect(block).toContain('mcpCheckFiniteNumbers(params, ["position", "rotationX", "rotationY", "rotationZ"])');
  });

  it("validates array_objects mode, direction, fitAxis, counts, and numeric spacings", () => {
    const block = actionBlock("array_objects");
    expect(block).toContain('mcpCheckEnum(params.mode, ["row", "circle", "grid"], "mode")');
    expect(block).toContain('mcpCheckEnum(params.direction, ["x", "y", "z"], "direction")');
    expect(block).toContain('mcpCheckEnum(params.fitAxis, ["x", "y"], "fitAxis")');
    expect(block).toContain("mcpCheckFiniteNumbers(params,");
    expect(block).toContain("must be at least 1");
  });

  it("validates check_layers and set_section_view numeric parameters", () => {
    const layersBlock = actionBlock("check_layers");
    expect(layersBlock).toContain('mcpCheckPositiveNumbers(params, ["layerHeight", "nozzle", "bridgeSpan", "minWall"])');
    expect(layersBlock).toContain('mcpCheckFiniteNumbers(params, ["overhangHint", "overhangProblem"])');

    const sectionBlock = actionBlock("set_section_view");
    expect(sectionBlock).toContain('mcpCheckFiniteNumbers(params, ["offset"])');
  });
});
