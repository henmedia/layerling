import { describe, expect, it } from "vitest";
import { drawingToPdf, drawingToSvg, generateDrawing } from "@/lib/drawingExport";
import { sheetTextWidth } from "@/lib/drawingDimensions";
import type { DrawingMesh } from "@/lib/drawingProjection";

function boxMesh(w: number, h: number, d: number): DrawingMesh {
  const x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2, z0 = -d / 2, z1 = d / 2;
  return {
    vertices: [
      [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
      [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
    ],
    faces: [
      [0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7],
      [0, 1, 5], [0, 5, 4], [3, 7, 6], [3, 6, 2],
      [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5],
    ],
  };
}

describe("Audit gp35-76: technical drawing width label sits in the middle of its dimension line", () => {
  it("centers the overall width label on its dimension line with anchor=middle in SVG and PDF", () => {
    const drawing = generateDrawing([boxMesh(40, 20, 12)], "Bracket");
    const svg = drawingToSvg(drawing);
    const pdf = new TextDecoder("latin1").decode(drawingToPdf(drawing));

    // Views F (40 wide), T (40 wide), R (12 wide) each have a horizontal dimension line below the view.
    for (const labelText of ["40.00", "12.00"]) {
      const widthTexts = drawing.primitives.filter(
        (p): p is Extract<typeof p, { kind: "text" }> => p.kind === "text" && p.text === labelText,
      );
      expect(widthTexts.length, `label ${labelText}`).toBeGreaterThan(0);

      for (const label of widthTexts) {
        const expectedW = Number(labelText);
        // Find the horizontal dimension line directly below the label (at y = label.at[1] + 1.5).
        const dimLine = drawing.primitives.find(
          (p): p is Extract<typeof p, { kind: "line" }> =>
            p.kind === "line"
            && Math.abs(p.a[1] - (label.at[1] + 1.5)) < 0.05
            && Math.abs(p.b[1] - (label.at[1] + 1.5)) < 0.05
            && Math.abs(Math.abs(p.b[0] - p.a[0]) - expectedW) < 0.05,
        );
        if (!dimLine) continue; // height label of another view
        const midpoint = (dimLine.a[0] + dimLine.b[0]) / 2;
        expect(label.anchor, `width label ${labelText} anchor`).toBe("middle");
        expect(label.at[0], `width label ${labelText} x`).toBeCloseTo(midpoint, 4);

        const fmt = (n: number) => String(Number(n.toFixed(5)));
        // SVG keeps text-anchor="middle" at the exact midpoint.
        expect(svg).toContain(`x="${fmt(midpoint)}" y="${fmt(label.at[1])}" text-anchor="middle"`);

        // PDF offsets by half the measured Helvetica width from the midpoint.
        const pt = 72 / 25.4;
        const pdfX = fmt((midpoint - (sheetTextWidth(labelText) * label.size) / 2) * pt);
        expect(pdf).toContain(`1 0 0 1 ${pdfX} `);
      }
    }
  });
});
