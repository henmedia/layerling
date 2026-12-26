import ManifoldModule from "manifold-3d";
import { describe, expect, it } from "vitest";
import { drawingToPdf, drawingToSvg, generateDrawing } from "@/lib/drawingExport";
import { sheetTextWidth } from "@/lib/drawingDimensions";
import type { DrawingMesh } from "@/lib/drawingProjection";

function boxMesh(cx: number, cy: number, cz: number, w: number, h: number, d: number): DrawingMesh {
  const x0 = cx - w / 2, x1 = cx + w / 2;
  const y0 = cy - h / 2, y1 = cy + h / 2;
  const z0 = cz - d / 2, z1 = cz + d / 2;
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

function manifoldToDrawingMesh(solid: { getMesh(): { numVert: number; numProp: number; vertProperties: Float32Array; triVerts: Uint32Array } }): DrawingMesh {
  const mesh = solid.getMesh();
  const vertices: [number, number, number][] = [];
  const faces: [number, number, number][] = [];
  for (let i = 0; i < mesh.numVert; i += 1) {
    const o = i * mesh.numProp;
    vertices.push([mesh.vertProperties[o], mesh.vertProperties[o + 1], mesh.vertProperties[o + 2]]);
  }
  for (let i = 0; i < mesh.triVerts.length; i += 3) {
    faces.push([mesh.triVerts[i], mesh.triVerts[i + 1], mesh.triVerts[i + 2]]);
  }
  return { vertices, faces };
}

type ParsedLine = { x1: number; y1: number; x2: number; y2: number; width: number; dashed: boolean };

function parseSvgLines(svg: string): ParsedLine[] {
  const lines: ParsedLine[] = [];
  for (const m of svg.matchAll(/<path d="M ([\d.-]+) ([\d.-]+) L ([\d.-]+) ([\d.-]+)"[^>]*stroke-width="([^"]+)"([^>]*)\/>/g)) {
    lines.push({ x1: Number(m[1]), y1: Number(m[2]), x2: Number(m[3]), y2: Number(m[4]), width: Number(m[5]), dashed: m[6].includes("stroke-dasharray") });
  }
  return lines;
}

function parseSvgTexts(svg: string) {
  const texts: Array<{ x: number; y: number; anchor: string; size: number; text: string }> = [];
  for (const m of svg.matchAll(/<text x="([\d.-]+)" y="([\d.-]+)"(?: text-anchor="([^"]+)")?[^>]*font-size="([^"]+)"[^>]*>([^<]*)<\/text>/g)) {
    texts.push({ x: Number(m[1]), y: Number(m[2]), anchor: m[3] ?? "start", size: Number(m[4]), text: m[5] });
  }
  return texts;
}

function countOverlappingCollinearPairs(lines: readonly ParsedLine[]) {
  let overlaps = 0;
  for (let i = 0; i < lines.length; i += 1) {
    const l1 = lines[i];
    const dx1 = l1.x2 - l1.x1, dy1 = l1.y2 - l1.y1;
    const len1 = Math.hypot(dx1, dy1);
    if (len1 < 1e-4) continue;
    const ux1 = dx1 / len1, uy1 = dy1 / len1;
    for (let j = i + 1; j < lines.length; j += 1) {
      const l2 = lines[j];
      const dx2 = l2.x2 - l2.x1, dy2 = l2.y2 - l2.y1;
      const len2 = Math.hypot(dx2, dy2);
      if (len2 < 1e-4) continue;
      if (Math.abs(ux1 * (dy2 / len2) - uy1 * (dx2 / len2)) > 1e-4) continue;
      if (Math.abs((l2.x1 - l1.x1) * uy1 - (l2.y1 - l1.y1) * ux1) > 1e-3) continue;
      const t2a = (l2.x1 - l1.x1) * ux1 + (l2.y1 - l1.y1) * uy1;
      const t2b = (l2.x2 - l1.x1) * ux1 + (l2.y2 - l1.y1) * uy1;
      if (Math.min(len1, Math.max(t2a, t2b)) - Math.max(0, Math.min(t2a, t2b)) > 0.01) overlaps += 1;
    }
  }
  return overlaps;
}

describe("Audit gp35-74: technical drawing has no duplicate collinear lines or overlapping bore labels", () => {
  it("emits no overlapping visible or hidden collinear view lines for stepped and notched solids", async () => {
    const stepDrawing = generateDrawing([boxMesh(0, 10, 0, 40, 20, 20), boxMesh(-10, 25, 0, 20, 10, 20)], "Stepped block");
    const stepLines = parseSvgLines(drawingToSvg(stepDrawing)).filter((l) => l.width === 0.25 || (l.width === 0.13 && l.dashed));
    expect(countOverlappingCollinearPairs(stepLines)).toBe(0);

    const runtime = await ManifoldModule();
    runtime.setup();
    const blank = runtime.Manifold.cube([40, 20, 20], true);
    const cut = runtime.Manifold.cube([20, 10, 10], true).translate([10, 5, -5]);
    const notched = blank.subtract(cut);
    try {
      const drawing = generateDrawing([manifoldToDrawingMesh(notched)], "Notched block");
      const viewLines = parseSvgLines(drawingToSvg(drawing)).filter((l) => l.width === 0.25 || (l.width === 0.13 && l.dashed));
      expect(countOverlappingCollinearPairs(viewLines)).toBe(0);
      // Hidden step lines that are NOT behind a visible edge stay present.
      expect(viewLines.some((l) => l.dashed)).toBe(true);
    } finally {
      [blank, cut, notched].forEach((s) => s.delete());
    }
  });

  it("places concentric counterbore and close bore labels without overlapping text boxes and keeps PDF valid", async () => {
    const runtime = await ManifoldModule();
    runtime.setup();
    const plate = runtime.Manifold.cube([60, 15, 40], true);
    // Counterbore along Y (top view): through-hole Ø 6 + counterbore Ø 10, plus two close holes nearby
    const h1 = runtime.Manifold.cylinder(20, 3, 3, 32, true).rotate([90, 0, 0]).translate([-12, 0, 0]);
    const h2 = runtime.Manifold.cylinder(8, 5, 5, 32, true).rotate([90, 0, 0]).translate([-12, 6, 0]);
    const h3 = runtime.Manifold.cylinder(20, 3, 3, 32, true).rotate([90, 0, 0]).translate([10, 0, 0]);
    const h4 = runtime.Manifold.cylinder(20, 3, 3, 32, true).rotate([90, 0, 0]).translate([18, 0, 0]);
    const part = plate.subtract(h1).subtract(h2).subtract(h3).subtract(h4);
    try {
      const drawing = generateDrawing([manifoldToDrawingMesh(part)], "Counterbore Plate");
      const topBores = drawing.views.find((v) => v.id === "T")!.holes;
      expect(topBores.length).toBeGreaterThanOrEqual(4);
      const svg = drawingToSvg(drawing);
      const texts = parseSvgTexts(svg);
      const boxes = texts.map((entry) => {
        const w = sheetTextWidth(entry.text) * entry.size;
        const x0 = entry.anchor === "middle" ? entry.x - w / 2 : entry.x;
        return { text: entry.text, x0, x1: x0 + w, y0: entry.y - entry.size, y1: entry.y };
      });
      for (let i = 0; i < boxes.length; i += 1) {
        for (let j = i + 1; j < boxes.length; j += 1) {
          const a = boxes[i], b = boxes[j];
          const overlap = a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
          expect(overlap, `"${a.text}" overlaps "${b.text}"`).toBe(false);
        }
      }
      // Every bore label stays inside the sheet frame.
      for (const box of boxes) {
        expect(box.x0).toBeGreaterThanOrEqual(20);
        expect(box.x1).toBeLessThanOrEqual(drawing.width - 10);
      }
      // Concentric crosshairs are not duplicated on top of each other (dash "3 1 0.4 1" marks centerlines).
      const centerLines = [...svg.matchAll(/<path d="M ([\d.-]+) ([\d.-]+) L ([\d.-]+) ([\d.-]+)"[^>]*stroke-dasharray="3 1 0\.4 1"\/>/g)]
        .filter((m) => Math.abs(Number(m[1]) - Number(m[3])) < 1e-3);
      // 3 distinct bore centers in Top view (1 concentric pair + 2 single bores).
      expect(centerLines.length).toBe(3);
      // PDF remains valid with byte-exact xref.
      const pdf = new TextDecoder("latin1").decode(drawingToPdf(drawing));
      const xref = Number(pdf.match(/startxref\n(\d+)/)![1]);
      expect(pdf.slice(xref, xref + 4)).toBe("xref");
    } finally {
      [plate, h1, h2, h3, h4, part].forEach((s) => s.delete());
    }
  });
});
