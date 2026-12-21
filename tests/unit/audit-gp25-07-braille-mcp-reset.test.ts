import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { brailleNaturalSize, type BrailleFields } from "@/lib/braille";
import { brailleUpdatePatch } from "@/lib/brailleEdit";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp25-07: MCP schema (scripts/layerling-mcp-tools.mjs) documents `braillePlateWidth: 0` and
 * `braillePlateDepth: 0` as resetting that axis back to automatic (grid + 2 * brailleMargin).
 * Because normalizeShapeCustomizations maps 0 -> undefined and LayerlingEditor.tsx skips undefined
 * values when copying settings into `patch`, update_object silently ignored braillePlateWidth/Depth = 0.
 */

function makeBraille(fields: BrailleFields): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "braille")!;
  const base = { ...makeShapeFromAsset(asset), ...fields } as WorkplaneShape;
  const size = brailleNaturalSize(base);
  return { ...base, width: size.width, depth: size.depth, height: size.height, size: Math.max(size.width, size.depth) };
}

describe("Audit gp25-07: MCP update_object resets braillePlateWidth/Depth on 0", () => {
  it("forwards explicit 0 for braillePlateWidth and braillePlateDepth into patch before brailleUpdatePatch", () => {
    const src = readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const anchor = src.indexOf('if (target.kind === "braille"');
    expect(anchor).toBeGreaterThan(-1);
    const call = src.indexOf("brailleUpdatePatch(target, patch)", anchor);
    expect(call).toBeGreaterThan(anchor);
    const window = src.slice(anchor, call);
    expect(window).toContain("params.braillePlateWidth === 0");
    expect(window).toContain("params.braillePlateDepth === 0");
  });

  it("resets only the axis passed as 0 (undefined in patch) while keeping the other axis and non-zero updates working", () => {
    const start = makeBraille({ brailleText: "Hi", brailleMargin: 3, braillePlateWidth: 150, braillePlateDepth: 30 });
    // Simulate LayerlingEditor update_object: normalizeShapeCustomizations strips 0 -> undefined, then explicit 0 puts undefined in patch.
    const params = { braillePlateWidth: 0 };
    const cust = normalizeShapeCustomizations({ braille: params }).braille ?? {};
    const patch: Partial<WorkplaneShape> = {};
    for (const [k, v] of Object.entries(cust)) {
      if (v !== undefined) Object.assign(patch, { [k]: v });
    }
    if (params.braillePlateWidth === 0) patch.braillePlateWidth = undefined;
    const out = brailleUpdatePatch(start, patch);
    expect(out.braillePlateWidth).toBeUndefined();
    expect(out.braillePlateDepth).toBe(30);
    expect(out.width).toBeCloseTo(22, 3);
    expect(out.depth).toBeCloseTo(30, 3);

    // Non-zero explicit update still sets the requested plate width.
    const grown = brailleUpdatePatch(start, { braillePlateWidth: 180 });
    expect(grown.braillePlateWidth).toBe(180);
    expect(grown.width).toBeCloseTo(180, 3);
    expect(grown.depth).toBeCloseTo(30, 3);
  });
});
