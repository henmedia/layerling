import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error - plain ESM JS module
import { shapeSettingSchema } from "../../scripts/layerling-mcp-tools.mjs";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { mcpShapeParams } from "@/lib/layerlingMcpProtocol";
import { mcpGridfinityLabelWedgePatch, mcpPolygonTrapezohedronPatch, mcpSkadisUpdatePatch, mcpThreadSizeParams } from "@/lib/mcpShapeSettings";
import { shelfConnectorMcpUpdatePatch, validateShelfConnectorMcpParams } from "@/lib/shelfConnector";
import { validatePipeClampMcpParams } from "@/lib/pipeClampPlan";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import type { ShapeKind, WorkplaneShape } from "@/types/layerling";

const GUIDE_ROOT = path.resolve("docs/guide");
const GUIDE_LANGS = readdirSync(GUIDE_ROOT, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name !== "images")
  .map((entry) => entry.name)
  .sort();

const assetByKind = (kind: ShapeKind) => toolbarShapeAssets.find((asset) => asset.kind === kind)!;

function mcpSettings(kind: ShapeKind, params: Record<string, unknown>) {
  const cleaned = mcpShapeParams("create_shape", params);
  const entry = normalizeShapeCustomizations({ [kind]: cleaned })[kind] ?? {};
  const { width: _w, depth: _d, height: _h, maxDimension: _m, ...settings } = entry;
  return { cleaned, settings };
}

describe("GP43-05: guide, SKILL.md, and MCP descriptions", () => {
  it("links every language's FAQ Logos answer to /logos.html?lang=<lang>", () => {
    const wrong: string[] = [];
    for (const lang of GUIDE_LANGS) {
      const faq = readFileSync(path.join(GUIDE_ROOT, lang, "18-faq.md"), "utf8");
      const matches = [...faq.matchAll(/\/logos\.html\?lang=([a-zA-Z-]+)/g)].map((m) => m[1]);
      if (matches.length === 0 || matches.some((code) => code !== lang)) {
        wrong.push(`${lang}: [${matches.join(", ")}]`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("lists shelfConnector in all three identical SKILL.md copies under 26,000 characters", () => {
    const copies = [
      ".agents/skills/layerling-mcp-skill/SKILL.md",
      ".claude/skills/layerling-mcp-skill/SKILL.md",
      "docs/skills/layerling-mcp-skill/SKILL.md",
    ].map((file) => readFileSync(file, "utf8").replace(/\r\n/g, "\n"));
    expect(copies[1]).toBe(copies[0]);
    expect(copies[2]).toBe(copies[0]);
    expect(copies[0].length).toBeLessThan(26_000);
    expect(copies[0]).toContain("`shelfConnector`");
  });

  it("documents Gridfinity label font, colour, size and corner settings for trays and wall labels", () => {
    const schema = shapeSettingSchema as Record<string, { description: string }>;
    for (const key of ["gridfinityLabelFont", "gridfinityLabelColor", "gridfinityLabelTextSize"]) {
      expect(schema[key].description).toMatch(/^Gridfinity bin or tray only:/);
      expect(schema[key].description).toMatch(/wall labels/i);
    }
    for (const key of ["gridfinityLabelCorner", "gridfinityLabelCornerSize"]) {
      expect(schema[key].description).toMatch(/^Gridfinity bin or tray only:/);
    }
  });

  it("creates, updates, and summarizes 1.218.0 MCP shape fields with limits and null handling", () => {
    // Shelf connector
    const scParams = { kind: "shelfConnector", shelfConnectorType: "corner3d", shelfConnectorPerArm: true, shelfConnectorBoardBottom: 12, shelfConnectorBoardSide: 16 };
    const scC = mcpSettings("shelfConnector", scParams);
    validateShelfConnectorMcpParams(scC.cleaned);
    const sc = makeShapeFromAsset(assetByKind("shelfConnector"), { x: 0, z: 0, elevation: 0 }, scC.settings);
    expect(mcpShapeSummary(sc).settings?.shelfConnectorBoardBottom).toBe(12);
    const scUpdCleaned = mcpShapeParams("update_object", { shelfConnectorType: null, shelfConnectorArmLength: 45 });
    const scUpdSettings = normalizeShapeCustomizations({ shelfConnector: scUpdCleaned }).shelfConnector ?? {};
    const scUpdated = { ...sc, ...shelfConnectorMcpUpdatePatch(sc, scUpdSettings, scUpdCleaned) } as WorkplaneShape;
    expect(mcpShapeSummary(scUpdated).settings?.shelfConnectorArmLength).toBe(45);

    // Trapezohedron flats
    const trapC = mcpSettings("trapezohedron", { trapezohedronTopFlat: 40, trapezohedronBottomFlat: 60 });
    const trap = makeShapeFromAsset(assetByKind("trapezohedron"), { x: 0, z: 0, elevation: 0 }, trapC.settings);
    expect(mcpShapeSummary(trap).settings?.trapezohedronTopFlat).toBe(40);
    const trapUpdCleaned = mcpShapeParams("update_object", { trapezohedronTopFlat: 150, trapezohedronBottomFlat: null });
    const trapUpdSettings = normalizeShapeCustomizations({ trapezohedron: trapUpdCleaned }).trapezohedron ?? {};
    const trapUpdated = { ...trap, ...trapUpdSettings, ...mcpPolygonTrapezohedronPatch(trap, trapUpdSettings, trapUpdCleaned) } as WorkplaneShape;
    expect(mcpShapeSummary(trapUpdated).settings?.trapezohedronTopFlat).toBe(100);
    expect(mcpShapeSummary(trapUpdated).settings?.trapezohedronBottomFlat).toBe(60);

    // Gridfinity outside label length/width on bin & tray
    const gfC = mcpSettings("gridfinity", { gridfinityType: "bin", gridfinityLabelOutsideFront: "wedge", gridfinityLabelOutsideLengthFront: 40, gridfinityLabelOutsideWidthFront: 12 });
    const gf = makeShapeFromAsset(assetByKind("gridfinity"), { x: 0, z: 0, elevation: 0 }, gfC.settings);
    expect(mcpShapeSummary(gf).settings?.gridfinityLabelOutsideLengthFront).toBe(40);
    expect(mcpShapeSummary(gf).settings?.gridfinityLabelOutsideWidthFront).toBe(12);
    const gfUpdCleaned = mcpShapeParams("update_object", { gridfinityLabelOutsideWidthFront: 8 });
    const gfUpdSettings = normalizeShapeCustomizations({ gridfinity: gfUpdCleaned }).gridfinity ?? {};
    const gfPatch = mcpGridfinityLabelWedgePatch(gf, gfUpdSettings, gfUpdCleaned);
    expect(gfPatch.gridfinityLabelOutsideWidthFront).toBe(8);
    expect(gfPatch.depth).toBeLessThan(gf.depth!);

    // Skadis hook count
    const skC = mcpSettings("skadis", { skadisPart: "bin", skadisHookCount: 2 });
    const sk = makeShapeFromAsset(assetByKind("skadis"), { x: 0, z: 0, elevation: 0 }, { ...skC.settings, width: 120 });
    expect(mcpShapeSummary(sk).settings?.skadisHookCount).toBe(2);
    const skPatch0 = mcpSkadisUpdatePatch(sk, {}, mcpShapeParams("update_object", { skadisHookCount: 0 }));
    expect(skPatch0.skadisHookCount).toBeUndefined();

    // Pipe clamp ear length
    const pcC = mcpSettings("pipeClamp", { pipeClampEarLength: 25 });
    validatePipeClampMcpParams(pcC.cleaned);
    const pc = makeShapeFromAsset(assetByKind("pipeClamp"), { x: 0, z: 0, elevation: 0 }, pcC.settings);
    expect(mcpShapeSummary(pc).settings?.pipeClampEarLength).toBe(25);
    expect(() => validatePipeClampMcpParams({ pipeClampEarLength: 101 })).toThrow();

    // UNEF thread sizes
    expect(mcpThreadSizeParams({ threadSize: "#12-32 UNEF" }, "v").threadDiameter).toBeCloseTo(0.216 * 25.4, 3);
    expect(mcpThreadSizeParams({ threadSize: '1 11/16"-18 UNEF' }, "v").threadDiameter).toBeCloseTo(1.6875 * 25.4, 3);
  });
});
