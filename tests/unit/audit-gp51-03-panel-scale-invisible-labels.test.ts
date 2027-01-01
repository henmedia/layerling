import { beforeAll, describe, expect, it } from "vitest";
import { panelScaleLayout, panelScaleWords } from "@/lib/panelScale";
import { createPanelScaleGeometry } from "@/lib/panelScaleGeometry";
import { measurePanelScaleLabel, panelScaleResolvedLayout } from "@/lib/panelScaleText";
import { loadTextFonts } from "@/lib/textFonts";

describe("panel scale labels with invisible Unicode direction marks (GP51-03)", () => {
  beforeAll(async () => {
    await loadTextFonts();
  });

  it("treats entries containing only direction or zero-width marks as empty", () => {
    expect(panelScaleWords("\u200F, \u200E, \u200B")).toEqual([]);
    expect(panelScaleWords("AUX, CD, \u200F")).toEqual(["AUX", "CD"]);
    expect(panelScaleWords("\u200F, AUX, \u200B, CD")).toEqual(["", "AUX", "", "CD"]);
    // Arabic word keeping an internal joiner still stays a word.
    expect(panelScaleWords("صوت، \u200F، راديو")).toEqual(["صوت", "", "راديو"]);
  });

  it("returns zero bounds for labels that emit no glyphs once fonts are loaded", () => {
    expect(measurePanelScaleLabel("\u200F", 4.5)).toEqual({ width: 0, height: 0 });
    expect(measurePanelScaleLabel("   ", 4.5)).toEqual({ width: 0, height: 0 });
    const layout = panelScaleLayout({ panelScaleLabels: "A, B" }, 0.6, () => ({ width: 0, height: 0 }));
    expect(layout.labels).toEqual([]);
  });

  it("keeps mesh bounds equal to layout bounds when labels include invisible marks", () => {
    for (const panelScaleLabels of ["\u200F, \u200E, \u200B", "\u200F, AUX, \u200B, CD", "صوت، راديو، \u200F"]) {
      const fields = { panelScaleLabels, panelScaleArc: false };
      const layout = panelScaleResolvedLayout(fields, 0.6);
      const geo = createPanelScaleGeometry({ ...fields, width: layout.width, depth: layout.depth, height: layout.height });
      geo.computeBoundingBox();
      const box = geo.boundingBox!;
      expect(Math.abs((box.max.x - box.min.x) - layout.width)).toBeLessThan(0.05);
      expect(Math.abs((box.max.z - box.min.z) - layout.depth)).toBeLessThan(0.05);
      geo.dispose();
    }
  });
});
