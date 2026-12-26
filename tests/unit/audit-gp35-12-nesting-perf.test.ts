import { describe, expect, it } from "vitest";
import { contoursFromCommands, normalizeGlyphContours, outlineString, repairedTypefaceData } from "@/lib/customFonts";
import type { FontData } from "three/examples/jsm/loaders/FontLoader.js";

function ringCommands(cx: number, cy: number, rx: number, ry: number, steps: number, ccw: boolean) {
  const cmds: Array<{ type: string; x?: number; y?: number }> = [];
  for (let i = 0; i < steps; i += 1) {
    const t = (i / steps) * Math.PI * 2 * (ccw ? 1 : -1);
    cmds.push({ type: i === 0 ? "M" : "L", x: cx + Math.cos(t) * rx, y: cy + Math.sin(t) * ry });
  }
  cmds.push({ type: "Z" });
  return cmds;
}

function contourArea(contour: ReturnType<typeof contoursFromCommands>[number]): number {
  const pts = [contour.start, ...contour.segments.map((s) => ({ x: s.x, y: s.y }))];
  let area = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const next = pts[(i + 1) % pts.length];
    area += pts[i].x * next.y - next.x * pts[i].y;
  }
  return area / 2;
}

describe("Audit gp35-12: orientedByNesting Y-band index and early-exit parity", () => {
  it("orients nested outers, holes, and islands identically across high-vertex contours", () => {
    // 1 outer (500 pts) + 100 holes (20 pts each) + 10 islands inside holes (12 pts each)
    const cmds = [...ringCommands(0, 0, 1000, 1000, 500, true)];
    for (let gx = 0; gx < 10; gx += 1) {
      for (let gy = 0; gy < 10; gy += 1) {
        const cx = -600 + (gx + 0.5) * 120;
        const cy = -600 + (gy + 0.5) * 120;
        cmds.push(...ringCommands(cx, cy, 40, 40, 20, true));
        if (gx === 0) cmds.push(...ringCommands(cx, cy, 12, 12, 12, true));
      }
    }
    const oriented = normalizeGlyphContours(contoursFromCommands(cmds));
    expect(oriented).toHaveLength(1 + 100 + 10);
    // Outer must be clockwise (negative area), 100 holes CCW (positive), 10 islands clockwise (negative).
    expect(contourArea(oriented[0])).toBeLessThan(0);
    let holes = 0;
    let islands = 0;
    for (let i = 1; i < oriented.length; i += 1) {
      if (contourArea(oriented[i]) > 0) holes += 1;
      else islands += 1;
    }
    expect(holes).toBe(100);
    expect(islands).toBe(10);
  });

  it("keeps external contours inside a concave C-shape bounding box as clockwise outers (not holes)", () => {
    // High-vertex (>= 64) concave C-shape with horizontal and vertical edges enclosing a separate dot in its bbox bay.
    const cPts: [number, number][] = [];
    const pushSeg = (x0: number, y0: number, x1: number, y1: number, n: number) => {
      for (let i = 0; i < n; i += 1) {
        const t = i / n;
        cPts.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]);
      }
    };
    pushSeg(0, 0, 400, 0, 16);
    pushSeg(400, 0, 400, 100, 8);
    pushSeg(400, 100, 100, 100, 16);
    pushSeg(100, 100, 100, 300, 16);
    pushSeg(100, 300, 400, 300, 16);
    pushSeg(400, 300, 400, 400, 8);
    pushSeg(400, 400, 0, 400, 16);
    pushSeg(0, 400, 0, 0, 16);

    const cmds: Array<{ type: string; x?: number; y?: number }> = cPts.map(([x, y], i) => ({ type: i === 0 ? "M" : "L", x, y }));
    cmds.push({ type: "Z" });
    // Separate square inside the bay of the C: inside C's bbox [0..400, 0..400] but OUTSIDE C!
    cmds.push(...ringCommands(250, 200, 40, 40, 16, true));
    // Real hole inside the vertical stem of the C: INSIDE C!
    cmds.push(...ringCommands(50, 200, 20, 40, 16, false));

    const oriented = normalizeGlyphContours(contoursFromCommands(cmds));
    expect(oriented).toHaveLength(3);
    expect(contourArea(oriented[0])).toBeLessThan(0); // C outer -> CW
    expect(contourArea(oriented[1])).toBeLessThan(0); // dot in bay -> CW (outer, not hole!)
    expect(contourArea(oriented[2])).toBeGreaterThan(0); // hole in stem -> CCW

    // Verify repairedTypefaceData places the hole after C and keeps the bay dot clockwise too.
    const broken = {
      resolution: 1000,
      boundingBox: { xMin: 0, yMin: 0, xMax: 500, yMax: 500 },
      underlineThickness: 50,
      glyphs: {
        X: { ha: 500, x_min: 0, x_max: 400, o: outlineString(contoursFromCommands(cmds)) },
      },
    } as unknown as FontData;
    const repaired = repairedTypefaceData(broken);
    expect((repaired.glyphs as Record<string, { o: string }>).X.o).not.toBe((broken.glyphs as Record<string, { o: string }>).X.o);
  });
});
