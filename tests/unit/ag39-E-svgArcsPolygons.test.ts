// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { importedShapeFromSvgWithReport, parseSvgForImport, svgPathArcsAsCurves } from "@/lib/svgImport";

/*
 * Antigravity round 39, point 13: a polygon or polyline without points made SVGLoader throw a TypeError (also in a
 * hidden group or a clip path), and an arc with sweep-flag 0 under a skewing transform was not turned with it.
 */

const wrap = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${body}</svg>`;

function points(svg: string) {
  const parsed = parseSvgForImport(svg);
  return parsed.paths.flatMap((path) => path.subPaths.flatMap((sub) => sub.getPoints(64)));
}

function box(pts: { x: number; y: number }[]) {
  return {
    minX: Math.min(...pts.map((p) => p.x)), maxX: Math.max(...pts.map((p) => p.x)),
    minY: Math.min(...pts.map((p) => p.y)), maxY: Math.max(...pts.map((p) => p.y)),
  };
}

describe("SVG polygons without points", () => {
  for (const empty of ['<polygon/>', '<polygon points=""/>', '<polyline/>', '<polyline points=" "/>', '<g display="none"><polygon/></g>', '<clipPath id="c"><polyline points=""/></clipPath>']) {
    it(`reads ${empty} as nothing`, () => {
      expect(() => parseSvgForImport(wrap(`${empty}<rect x="10" y="10" width="50" height="40"/>`))).not.toThrow();
      expect(box(points(wrap(`${empty}<rect x="10" y="10" width="50" height="40"/>`)))).toEqual({ minX: 10, maxX: 60, minY: 10, maxY: 50 });
    });
  }

  it("keeps a polygon that has points", () => {
    expect(box(points(wrap('<polygon points="0,0 40,0 40,30"/>')))).toEqual({ minX: 0, maxX: 40, minY: 0, maxY: 30 });
  });
});

describe("SVG arcs under a skewing transform", () => {
  // A quarter disc round (20,0) from (40,0) to (20,20), its arc drawn one way and then the other: the two flags of an
  // arc and its reverse differ, and both must cover the same place under any transform.
  const there = (sweep: 0 | 1, transform: string) => `<path transform="${transform}" d="M 20 0 L 40 0 A 20 20 0 0 ${sweep} 20 20 Z"/>`;
  const back = (sweep: 0 | 1, transform: string) => `<path transform="${transform}" d="M 20 0 L 20 20 A 20 20 0 0 ${sweep} 40 0 Z"/>`;
  for (const transform of ["scale(2,1) rotate(35)", "skewX(30)", "matrix(1 0.4 0.2 1 5 5)", "translate(50 50)", "rotate(20)"]) {
    for (const sweep of [0, 1] as const) {
      it(`turns an arc drawn either way alike under ${transform} (sweep ${sweep} there)`, () => {
        const one = box(points(wrap(there(sweep, transform))));
        const other = box(points(wrap(back(sweep === 1 ? 0 : 1, transform))));
        for (const key of ["minX", "maxX", "minY", "maxY"] as const) expect(other[key]).toBeCloseTo(one[key], 1);
      });
    }
  }
});

describe("arcs written as curves", () => {
  it("leaves the other commands as they were and keeps relative ones relative", () => {
    expect(svgPathArcsAsCurves("M10 10 l5 5 h3 v-2 z")).toBe("M 10 10 l 5 5 h 3 v -2 z");
    expect(svgPathArcsAsCurves("M0 0 10 0 20 5")).toBe("M 0 0 L 10 0 L 20 5");
  });

  it("puts every curve point on the circle and ends where the arc ends", () => {
    // Two arcs in one command, the second relative, with flags written together.
    const curved = svgPathArcsAsCurves("M 40 0 a20 20 0 01 -20 20 a 20 20 0 0 1 -20 -20")!;
    const numbers = curved.match(/-?\d+(?:\.\d+)?(?:e-?\d+)?/g)!.map(Number);
    expect(numbers.slice(-2).map((v) => Math.round(v * 1e6) / 1e6)).toEqual([0, 0]);
    const curves = curved.split("C").slice(1).map((part) => part.trim().split(/\s+/).map(Number));
    expect(curves.length).toBe(2);
    for (const [, , , , x, y] of curves) expect(Math.hypot(x - 20, y)).toBeCloseTo(20, 9);
    // The middle of each quarter: within 0.03 % of the radius, as cubic arcs are.
    let from = [40, 0];
    for (const [c1x, c1y, c2x, c2y, x, y] of curves) {
      const mx = (from[0] + 3 * c1x + 3 * c2x + x) / 8, my = (from[1] + 3 * c1y + 3 * c2y + y) / 8;
      expect(Math.abs(Math.hypot(mx - 20, my) - 20)).toBeLessThan(0.006);
      from = [x, y];
    }
  });

  it("gives a smooth curve after an arc the current point for its first control point", () => {
    expect(svgPathArcsAsCurves("M 0 0 A 5 5 0 0 1 10 0 s 5 5 10 0")).toMatch(/ c 0 0 5 5 10 0$/);
  });

  it("does not read what is no path data", () => {
    expect(svgPathArcsAsCurves("M 0 0 A 5 5 0 2 1 10 0")).toBeNull();
  });
});

describe("an SVG without xmlns (Antigravity round 39, point 25)", () => {
  const bare = (body: string) => `<svg viewBox="0 0 200 200">${body}</svg>`;
  it("reads inline styles: display none hides, fill none leaves an outline unfilled", () => {
    const hidden = '<rect x="100" y="100" width="50" height="50" style="display:none"/><rect x="0" y="0" width="20" height="20"/>';
    const size = (svg: string) => {
      const { shape } = importedShapeFromSvgWithReport("drawing.svg", svg);
      return [shape.width, shape.depth].map((v) => Math.round((v ?? 0) * 1000) / 1000);
    };
    expect(size(bare(hidden))).toEqual(size(wrap(hidden)));
    const outline = '<rect x="0" y="0" width="20" height="20" style="fill:none;stroke:#000;stroke-width:2"/><rect x="5" y="5" width="2" height="2"/>';
    expect(size(bare(outline))).toEqual(size(wrap(outline)));
  });

  it("reads an inline colour", () => {
    const red = '<rect x="0" y="0" width="20" height="20" style="fill:#ff0000"/>';
    const colour = (svg: string) => parseSvgForImport(svg).paths[0].color.getHexString();
    expect(colour(bare(red))).toBe(colour(wrap(red)));
    expect(colour(bare(red))).toBe("ff0000");
  });
});
