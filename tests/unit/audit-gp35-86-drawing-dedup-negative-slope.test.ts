import ManifoldModule from "manifold-3d";
import { describe, expect, it } from "vitest";
import { drawingToSvg, generateDrawing } from "@/lib/drawingExport";
import type { DrawingMesh } from "@/lib/drawingProjection";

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

function rotatedBoxMesh(cx: number, cy: number, cz: number, w: number, h: number, d: number, yawDeg: number): DrawingMesh {
  const x0 = cx - w / 2, x1 = cx + w / 2;
  const y0 = cy - h / 2, y1 = cy + h / 2;
  const z0 = cz - d / 2, z1 = cz + d / 2;
  const rad = (yawDeg * Math.PI) / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  const rot = ([x, y, z]: [number, number, number]): [number, number, number] => [x * cos + z * sin, y, -x * sin + z * cos];
  return {
    vertices: [
      rot([x0, y0, z0]), rot([x1, y0, z0]), rot([x1, y1, z0]), rot([x0, y1, z0]),
      rot([x0, y0, z1]), rot([x1, y0, z1]), rot([x1, y1, z1]), rot([x0, y1, z1]),
    ],
    faces: [
      [0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7],
      [0, 1, 5], [0, 5, 4], [3, 7, 6], [3, 6, 2],
      [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5],
    ],
  };
}

describe("Audit gp35-86: deduplicateDrawingLines handles negative-slope and wrap-boundary edges", () => {
  it("deduplicates overlapping collinear edges on rotated stepped solids (negative and positive slopes)", async () => {
    const drawing = generateDrawing([
      rotatedBoxMesh(0, 10, 0, 40, 20, 20, 35),
      rotatedBoxMesh(-10, 25, 0, 20, 10, 20, 35),
    ], "Rotated stepped block");
    const viewLines = parseSvgLines(drawingToSvg(drawing)).filter((l) => l.width === 0.25 || (l.width === 0.13 && l.dashed));
    expect(viewLines.length).toBeGreaterThan(0);
    expect(countOverlappingCollinearPairs(viewLines)).toBe(0);

    const runtime = await ManifoldModule();
    runtime.setup();
    const blank = runtime.Manifold.cube([40, 20, 20], true);
    const cut = runtime.Manifold.cube([20, 10, 10], true).translate([10, 5, -5]);
    const notched = blank.subtract(cut).rotate([0, 40, 0]);
    try {
      const notchedDrawing = generateDrawing([manifoldToDrawingMesh(notched)], "Rotated notched block");
      const notchedLines = parseSvgLines(drawingToSvg(notchedDrawing)).filter((l) => l.width === 0.25 || (l.width === 0.13 && l.dashed));
      expect(countOverlappingCollinearPairs(notchedLines)).toBe(0);
      expect(notchedLines.some((l) => l.dashed)).toBe(true);
    } finally {
      [blank, cut, notched].forEach((s) => s.delete());
    }
  });

  it("deduplicates collinear edges right across the 0 / pi angle wrap boundary", () => {
    // -0.002 deg gives uy ~ -3.5e-5, which hits aBin === maxABin when canonicalized to [0, pi).
    const drawing = generateDrawing([
      rotatedBoxMesh(0, 10, 0, 40, 20, 20, -0.002),
      rotatedBoxMesh(-10, 25, 0, 20, 10, 20, -0.002),
    ], "Wrap-boundary stepped block");
    const viewLines = parseSvgLines(drawingToSvg(drawing)).filter((l) => l.width === 0.25 || (l.width === 0.13 && l.dashed));
    expect(viewLines.length).toBeGreaterThan(0);
    expect(countOverlappingCollinearPairs(viewLines)).toBe(0);
  });
});
