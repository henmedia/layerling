import { describe, expect, it } from "vitest";
import { projectExportFileName } from "@/lib/exportNames";
import { drawingToPdf, drawingToSvg, generateDrawing } from "@/lib/drawingExport";
import type { DrawingMesh } from "@/lib/drawingProjection";

const BOX_MESH: DrawingMesh = {
  vertices: [
    [-10, 0, -10], [10, 0, -10], [10, 0, 10], [-10, 0, 10],
    [-10, 10, -10], [10, 10, -10], [10, 10, 10], [-10, 10, 10],
  ],
  faces: [
    [0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7],
    [0, 1, 5], [0, 5, 4], [2, 3, 7], [2, 7, 6],
    [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5],
  ],
};

function hasLoneSurrogate(text: string) {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = text.charCodeAt(i + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return true;
      i += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}

describe("audit gp-12: exportNames & drawingExport surrogate/Windows safety", () => {
  it("does not split UTF-16 surrogate pairs or leave trailing dots/spaces in projectExportFileName", () => {
    const withEmojiAtBoundary = `${"a".repeat(119)}🔧tail`;
    const fileName = projectExportFileName(withEmojiAtBoundary, "stl");
    expect(hasLoneSurrogate(fileName)).toBe(false);
    expect(fileName).toBe(`${"a".repeat(119)}.stl`);

    const withTrailingDotAndSpace = `${"a".repeat(118)} .more`;
    const trimmed = projectExportFileName(withTrailingDotAndSpace, "3mf");
    expect(trimmed).toBe(`${"a".repeat(118)}.3mf`);
  });

  it("does not split surrogate pairs when truncating drawing caption or title block", () => {
    const title33 = `${"a".repeat(32)}🔧${"b".repeat(10)}`;
    const title61 = `${"a".repeat(60)}🔧${"b".repeat(10)}`;
    for (const title of [title33, title61]) {
      const drawing = generateDrawing([BOX_MESH], title);
      const svg = drawingToSvg(drawing);
      expect(hasLoneSurrogate(svg)).toBe(false);
      const pdf = drawingToPdf(drawing);
      expect(pdf.byteLength).toBeGreaterThan(100);
    }
  });
});
