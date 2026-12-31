import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ADAPTER_LIMITS } from "@/lib/adapterOptions";
import { BLEND_RADIUS } from "@/lib/blendLimits";
import { CLEARANCE_THRESHOLD_LIMITS } from "@/lib/clearanceCheck";
import { FACE_TOOL_MAX_DEPTH, FACE_TOOL_MAX_INSET, FACE_TOOL_MAX_RADIUS, FACE_TOOL_MIN_DEPTH } from "@/lib/faceTool";
import { HOLE_PATTERN_MAX_EDGE_BORDER, HOLE_PATTERN_MAX_HOLE_ANGLE, HOLE_PATTERN_MAX_HOLE_TILT, HOLE_PATTERN_MAX_MARGIN, HOLE_PATTERN_MAX_SIZE, HOLE_PATTERN_MIN_SIZE, normalizeHoleAngle, normalizeHoleTilt } from "@/lib/holePattern";
import { LAYER_CHECK_LIMITS } from "@/lib/layerCheck";
import { MAX_MAGNET_POCKET_CHAMFER, MAX_MAGNET_POCKET_DIAMETER, MAX_MAGNET_POCKET_GAP, MAX_MAGNET_POCKET_HEIGHT, MIN_MAGNET_POCKET_DIAMETER, MIN_MAGNET_POCKET_GAP, MIN_MAGNET_POCKET_HEIGHT } from "@/lib/magnetPocket";
import { MODEL_SCALE_RATIO_MAX, MODEL_SCALE_RATIO_MIN, modelScalePercent } from "@/lib/modelScale";
import { MOLD_LIMITS, normalizeMoldOptions } from "@/lib/moldTool";
import { PRINT_CHECK_NOZZLE_LIMITS } from "@/lib/printCheck";
import { MAX_PRINTER_PLAY, MIN_PRINTER_PLAY, normalizePrinterPlay } from "@/lib/printerPlay";
import { SCALE_PERCENT_MAX, SCALE_PERCENT_MIN } from "@/lib/scaleByPercent";
import { STENCIL_TOOL_MAX_COUNT, STENCIL_TOOL_MAX_WIDTH, STENCIL_TOOL_MIN_HEIGHT, STENCIL_TOOL_MIN_WIDTH } from "@/lib/stencilBridgeTool";
import { turningKnobPlan } from "@/lib/turningKnob";
import { TURNING_KNOB_MAX_POCKET_DEPTH } from "@/lib/turningKnobSettings";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { shapeSettingSchema, tools } from "../../scripts/layerling-mcp-tools.mjs";

const REPO_ROOT = path.resolve(__dirname, "../..");

function toolProp(toolName: string, propName: string) {
  const tool = tools.find((entry: { name: string }) => entry.name === toolName);
  expect(tool, `missing MCP tool ${toolName}`).toBeDefined();
  const prop = tool.inputSchema?.properties?.[propName];
  expect(prop, `missing property ${toolName}.${propName}`).toBeDefined();
  return prop as { minimum?: number; maximum?: number; enum?: unknown[]; description?: string };
}

describe("audit gp44-06: MCP schema boundaries match runtime normalizers", () => {
  it("matches turningKnobPocketDepth and turningKnobHoleDepth schema maxima to TURNING_KNOB_MAX_POCKET_DEPTH (199.2)", () => {
    expect(shapeSettingSchema.turningKnobPocketDepth.maximum).toBe(TURNING_KNOB_MAX_POCKET_DEPTH);
    expect(shapeSettingSchema.turningKnobHoleDepth.maximum).toBe(TURNING_KNOB_MAX_POCKET_DEPTH);

    // Boundary check at min, max, above max, below min, and null.
    const above = normalizeShapeCustomizations({
      turningKnob: { turningKnobPocketDepth: 200, turningKnobHoleDepth: 200 },
    }).turningKnob!;
    expect(above.turningKnobPocketDepth).toBe(TURNING_KNOB_MAX_POCKET_DEPTH);
    expect(above.turningKnobHoleDepth).toBe(TURNING_KNOB_MAX_POCKET_DEPTH);

    const below = normalizeShapeCustomizations({
      turningKnob: { turningKnobPocketDepth: -5, turningKnobHoleDepth: -5 },
    }).turningKnob!;
    expect(below.turningKnobPocketDepth).toBe(1);
    expect(below.turningKnobHoleDepth).toBe(0);

    const plan = turningKnobPlan({
      turningKnobCenter: "hex",
      turningKnobPocketDepth: TURNING_KNOB_MAX_POCKET_DEPTH,
    });
    expect(plan.pocketDepth).toBe(TURNING_KNOB_MAX_POCKET_DEPTH);
  });

  it("matches non-shape MCP tool schemas to runtime limit constants at min, max, null, and out-of-range", () => {
    expect(toolProp("layerling_scale_objects", "percent").minimum).toBe(SCALE_PERCENT_MIN);
    expect(toolProp("layerling_scale_objects", "percent").maximum).toBe(SCALE_PERCENT_MAX);
    expect(toolProp("layerling_scale_objects", "scale").minimum).toBe(MODEL_SCALE_RATIO_MIN);
    expect(toolProp("layerling_scale_objects", "scale").maximum).toBe(MODEL_SCALE_RATIO_MAX);
    expect(Number.isNaN(modelScalePercent(0, null, { width: 10, depth: 10, height: 10 }, "height"))).toBe(true);
    expect(Number.isNaN(modelScalePercent(MODEL_SCALE_RATIO_MAX + 1, null, { width: 10, depth: 10, height: 10 }, "height"))).toBe(true);

    expect(toolProp("layerling_make_adapter", "wall").minimum).toBe(ADAPTER_LIMITS.wall.min);
    expect(toolProp("layerling_make_adapter", "wall").maximum).toBe(ADAPTER_LIMITS.wall.max);
    expect(toolProp("layerling_make_adapter", "smooth").minimum).toBe(ADAPTER_LIMITS.smooth.min);
    expect(toolProp("layerling_make_adapter", "smooth").maximum).toBe(ADAPTER_LIMITS.smooth.max);
    expect(toolProp("layerling_make_adapter", "reach").minimum).toBe(ADAPTER_LIMITS.reach.min);
    expect(toolProp("layerling_make_adapter", "reach").maximum).toBe(ADAPTER_LIMITS.reach.max);

    expect(toolProp("layerling_push_face", "inset").maximum).toBe(FACE_TOOL_MAX_INSET);
    expect(toolProp("layerling_push_face", "radius").maximum).toBe(FACE_TOOL_MAX_RADIUS);
    expect(toolProp("layerling_push_face", "depth").minimum).toBe(FACE_TOOL_MIN_DEPTH);
    expect(toolProp("layerling_push_face", "depth").maximum).toBe(FACE_TOOL_MAX_DEPTH);

    expect(toolProp("layerling_stencil_bridges", "width").minimum).toBe(STENCIL_TOOL_MIN_WIDTH);
    expect(toolProp("layerling_stencil_bridges", "width").maximum).toBe(STENCIL_TOOL_MAX_WIDTH);
    expect(toolProp("layerling_stencil_bridges", "count").maximum).toBe(STENCIL_TOOL_MAX_COUNT);
    expect(toolProp("layerling_stencil_bridges", "height").minimum).toBe(STENCIL_TOOL_MIN_HEIGHT);

    expect(toolProp("layerling_magnet_pocket", "diameter").minimum).toBe(MIN_MAGNET_POCKET_DIAMETER);
    expect(toolProp("layerling_magnet_pocket", "diameter").maximum).toBe(MAX_MAGNET_POCKET_DIAMETER);
    expect(toolProp("layerling_magnet_pocket", "height").minimum).toBe(MIN_MAGNET_POCKET_HEIGHT);
    expect(toolProp("layerling_magnet_pocket", "height").maximum).toBe(MAX_MAGNET_POCKET_HEIGHT);
    expect(toolProp("layerling_magnet_pocket", "gap").minimum).toBe(MIN_MAGNET_POCKET_GAP);
    expect(toolProp("layerling_magnet_pocket", "gap").maximum).toBe(MAX_MAGNET_POCKET_GAP);
    expect(toolProp("layerling_magnet_pocket", "chamfer").maximum).toBe(MAX_MAGNET_POCKET_CHAMFER);

    expect(toolProp("layerling_check_clearance", "threshold").minimum).toBe(CLEARANCE_THRESHOLD_LIMITS[0]);
    expect(toolProp("layerling_check_clearance", "threshold").maximum).toBe(CLEARANCE_THRESHOLD_LIMITS[1]);
    expect(toolProp("layerling_check_print", "nozzle").minimum).toBe(PRINT_CHECK_NOZZLE_LIMITS[0]);
    expect(toolProp("layerling_check_print", "nozzle").maximum).toBe(PRINT_CHECK_NOZZLE_LIMITS[1]);

    expect(toolProp("layerling_check_layers", "layerHeight").minimum).toBe(LAYER_CHECK_LIMITS.layerHeight[0]);
    expect(toolProp("layerling_check_layers", "layerHeight").maximum).toBe(LAYER_CHECK_LIMITS.layerHeight[1]);
    expect(toolProp("layerling_check_layers", "overhangHint").minimum).toBe(LAYER_CHECK_LIMITS.overhangHint[0]);
    expect(toolProp("layerling_check_layers", "overhangHint").maximum).toBe(LAYER_CHECK_LIMITS.overhangHint[1]);
    expect(toolProp("layerling_check_layers", "overhangProblem").minimum).toBe(LAYER_CHECK_LIMITS.overhangProblem[0]);
    expect(toolProp("layerling_check_layers", "overhangProblem").maximum).toBe(LAYER_CHECK_LIMITS.overhangProblem[1]);
    expect(toolProp("layerling_check_layers", "bridgeSpan").minimum).toBe(LAYER_CHECK_LIMITS.bridgeSpan[0]);
    expect(toolProp("layerling_check_layers", "bridgeSpan").maximum).toBe(LAYER_CHECK_LIMITS.bridgeSpan[1]);
    expect(toolProp("layerling_check_layers", "minWall").minimum).toBe(LAYER_CHECK_LIMITS.minWall[0]);
    expect(toolProp("layerling_check_layers", "minWall").maximum).toBe(LAYER_CHECK_LIMITS.minWall[1]);

    expect(toolProp("layerling_printer_play", "play").minimum).toBe(MIN_PRINTER_PLAY);
    expect(toolProp("layerling_printer_play", "play").maximum).toBe(MAX_PRINTER_PLAY);
    expect(normalizePrinterPlay(null)).toBeNull();
    expect(normalizePrinterPlay(-1)).toBeNull();
    expect(normalizePrinterPlay(MAX_PRINTER_PLAY + 1)).toBe(MAX_PRINTER_PLAY);

    expect(toolProp("layerling_perforate_face", "size").minimum).toBe(HOLE_PATTERN_MIN_SIZE);
    expect(toolProp("layerling_perforate_face", "size").maximum).toBe(HOLE_PATTERN_MAX_SIZE);
    expect(toolProp("layerling_perforate_face", "margin").maximum).toBe(HOLE_PATTERN_MAX_MARGIN);
    expect(toolProp("layerling_perforate_face", "border").maximum).toBe(HOLE_PATTERN_MAX_EDGE_BORDER);
    expect(toolProp("layerling_perforate_face", "holeTilt").minimum).toBe(-HOLE_PATTERN_MAX_HOLE_TILT);
    expect(toolProp("layerling_perforate_face", "holeTilt").maximum).toBe(HOLE_PATTERN_MAX_HOLE_TILT);
    expect(normalizeHoleAngle(180)).toBe(0);
    expect(normalizeHoleAngle(-90)).toBe(HOLE_PATTERN_MAX_HOLE_ANGLE);
    expect(normalizeHoleAngle(null)).toBe(0);
    expect(normalizeHoleTilt(999)).toBe(HOLE_PATTERN_MAX_HOLE_TILT);
    expect(normalizeHoleTilt(-999)).toBe(-HOLE_PATTERN_MAX_HOLE_TILT);
    expect(normalizeHoleTilt(null)).toBe(0);

    // Mold normalizer clamps at min/max and handles null gracefully.
    const moldMin = normalizeMoldOptions({ wall: -10, parting: -5, shrinkage: -2, slipSides: 0 });
    expect(moldMin.wall).toBe(MOLD_LIMITS.wall[0]);
    expect(moldMin.parting).toBe(MOLD_LIMITS.parting[0]);
    expect(moldMin.shrinkage).toBe(MOLD_LIMITS.shrinkage[0]);
    expect(moldMin.slipSides).toBe(MOLD_LIMITS.slipSides[0]);
    const moldMax = normalizeMoldOptions({ wall: 999, parting: 999, shrinkage: 999, slipSides: 99 });
    expect(moldMax.wall).toBe(MOLD_LIMITS.wall[1]);
    expect(moldMax.parting).toBe(MOLD_LIMITS.parting[1]);
    expect(moldMax.shrinkage).toBe(MOLD_LIMITS.shrinkage[1]);
    expect(moldMax.slipSides).toBe(MOLD_LIMITS.slipSides[1]);
    expect(normalizeMoldOptions(null).kind).toBe("twoPart");

    expect(BLEND_RADIUS.min).toBe(0.5);
    expect(BLEND_RADIUS.max).toBe(100);
  });

  it("keeps all three SKILL.md copies byte-identical and under 26,000 characters", () => {
    const copies = [
      "docs/skills/layerling-mcp-skill/SKILL.md",
      ".agents/skills/layerling-mcp-skill/SKILL.md",
      ".claude/skills/layerling-mcp-skill/SKILL.md",
    ].map((rel) => fs.readFileSync(path.join(REPO_ROOT, rel), "utf8"));
    expect(copies[0]).toBe(copies[1]);
    expect(copies[1]).toBe(copies[2]);
    expect(copies[0].length).toBeLessThan(26_000);
  });
});
