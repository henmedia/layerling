import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");

function actionBlock(action: string): string {
  const marker = `if (command.action === "${action}")`;
  const start = editorSource.indexOf(marker);
  if (start < 0) throw new Error(`Missing handler for ${action}`);
  const next = editorSource.indexOf('\n      if (command.action === "', start + marker.length);
  return editorSource.slice(start, next > 0 ? next : start + 4000);
}

describe("audit gp19-22: MCP history-view allowlist and handler argument validation", () => {
  it("allows list_guide_lines while history view is open", () => {
    const start = editorSource.indexOf("const HISTORY_VIEW_MCP_ACTIONS = new Set([");
    const end = editorSource.indexOf("]);", start);
    const allowlist = editorSource.slice(start, end);
    expect(allowlist).toContain('"list_guide_lines"');
  });

  it("validates list_objects sort, move_object before, and import_mesh dimensions/positions", () => {
    const list = actionBlock("list_objects");
    expect(list).toContain("sort must be added or name");

    const move = actionBlock("move_object");
    expect(move).toContain("before must be an object id");

    const imp = actionBlock("import_mesh");
    expect(imp).toContain('mcpCheckFiniteNumbers(params, ["width", "depth", "height", "x", "z", "elevation", "rotation", "rotationX", "rotationZ"])');
    expect(imp).toContain("must be 0 or greater");
  });

  it("validates select_objects set names, plate type/range, and explicit ids", () => {
    const sel = actionBlock("select_objects");
    expect(sel).toContain('for (const key of ["removeSet", "set", "saveAs"] as const)');
    expect(sel).toContain("must be a non-empty name");
    // The names are checked before removeSet deletes anything.
    expect(sel.indexOf("must be a non-empty name")).toBeLessThan(sel.indexOf("selectionSets.remove("));
    expect(sel).toContain("Number.isInteger(params.plate)");
    expect(sel).toContain("mcpObjectIds(");
  });

  it("validates scale_objects, perforate_face, show_overhangs, export_section_svg, sketch_from_*, export_drawing, and export_mesh plate", () => {
    const scale = actionBlock("scale_objects");
    expect(scale).toContain('mode must be "together" or "each"');
    expect(scale).toContain('mcpCheckFiniteNumbers(params, ["percent", "scale", "realSize"])');

    const perf = actionBlock("perforate_face");
    expect(perf).toContain('mcpCheckFiniteNumbers(params, ["size", "height", "depth", "spacing", "rowSpacing", "margin"');
    expect(perf).toContain("must be greater than 0");

    const ov = actionBlock("show_overhangs");
    expect(ov).toContain('mcpCheckFiniteNumbers(params, ["angle"])');

    const secSvg = actionBlock("export_section_svg");
    expect(secSvg).toContain('mcpCheckFiniteNumbers(params, ["offset"])');

    const skSec = actionBlock("sketch_from_section");
    expect(skSec).toContain('mcpCheckFiniteNumbers(params, ["offset", "height"])');

    const skFace = actionBlock("sketch_from_face");
    expect(skFace).toContain('mcpCheckFiniteNumbers(params, ["height"])');

    const skOut = actionBlock("sketch_from_outline");
    expect(skOut).toContain('mcpCheckFiniteNumbers(params, ["height"])');

    const draw = actionBlock("export_drawing");
    expect(draw).toContain("DRAWING_PRINT_PAPERS.includes");

    const exp = actionBlock("export_mesh");
    expect(exp).toContain('typeof params.plate !== "number"');

    const mag = actionBlock("magnet_pocket");
    expect(mag).toContain("params[field] <= 0");
    // Room below 0 is a press fit (Discussion #2963): held to its lower limit, not to 0.
    expect(mag).toContain("params.gap < MIN_MAGNET_POCKET_GAP");
    expect(mag).toContain("params.chamfer < 0");
  });
});
