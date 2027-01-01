import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { pathPoints, segmentLength, type JigsawPoint } from "@/lib/jigsawCurves";
import {
  jigsawRandom,
  layoutJigsaw,
  MAX_JIGSAW_PLAY,
  MAX_JIGSAW_TAB_SIZE,
  MIN_JIGSAW_PIECE,
  MIN_JIGSAW_PLAY,
  MIN_JIGSAW_TAB_SIZE,
  smallestJigsawHead,
  type JigsawLayout,
  type JigsawLayoutOptions,
} from "@/lib/jigsawLayout";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

const BASE: JigsawLayoutOptions = { columns: 5, rows: 4, play: 0.2, tabSize: 0.3, tabShape: "round", irregular: 0.5, seed: 1 };

const rectangle = (width: number, height: number, x = 0, y = 0): JigsawPoint[] => [[x, y], [x + width, y], [x + width, y + height], [x, y + height]];
const circle = (radius: number, x = 0, y = 0): JigsawPoint[] => Array.from({ length: 96 }, (_, i) => [x + radius * Math.cos((Math.PI * i) / 48), y + radius * Math.sin((Math.PI * i) / 48)]);
const heart = (size: number): JigsawPoint[] => Array.from({ length: 160 }, (_, i): JigsawPoint => {
  const t = (-Math.PI * i) / 80;
  return [(size / 2) * Math.sin(t) ** 3, (size / 32) * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))];
});
const star = (outer: number, inner: number, points: number): JigsawPoint[] => Array.from({ length: 2 * points }, (_, i) => {
  const angle = Math.PI / 2 + (Math.PI * i) / points;
  const r = i % 2 ? inner : outer;
  return [r * Math.cos(angle), r * Math.sin(angle)];
});
const blob = (radius: number, random: () => number): JigsawPoint[] => {
  const waves = Array.from({ length: 6 }, (_, i) => [(random() * 0.32) / (i + 1) ** 0.7, random() * 6.28]);
  return Array.from({ length: 140 }, (_, i): JigsawPoint => {
    const angle = (Math.PI * i) / 70;
    const r = radius * Math.max(0.15, waves.reduce((sum, [size, at], j) => sum + size * Math.sin((j + 2) * angle + at), 1));
    return [1.3 * r * Math.cos(angle), r * Math.sin(angle)];
  });
};

type Section = InstanceType<ManifoldToplevel["CrossSection"]>;
function withOutline<T>(polygons: JigsawPoint[][], use: (outline: Section) => T): T {
  const outline = runtime.CrossSection.ofPolygons(polygons, "NonZero");
  try {
    return use(outline);
  } finally {
    outline.delete();
  }
}
const laid = (polygons: JigsawPoint[][], options: Partial<JigsawLayoutOptions> = {}) => withOutline(polygons, (outline) => layoutJigsaw(runtime, outline, { ...BASE, ...options }));
function made(polygons: JigsawPoint[][], options: Partial<JigsawLayoutOptions> = {}): JigsawLayout {
  const layout = laid(polygons, options);
  if ("error" in layout) throw new Error(layout.error);
  return layout;
}
const cutLength = (layout: JigsawLayout) => layout.cuts.reduce((sum, cut) => sum + cut.slice(1).reduce((length, p, i) => length + Math.hypot(p[0] - cut[i][0], p[1] - cut[i][1]), 0), 0);
const areaOf = (layout: JigsawLayout) => layout.pieces.reduce((sum, piece) => sum + piece.area, 0);

/**
 * What every puzzle must hold, whatever its outline: the pieces and the gaps between them make up the body, no gap is
 * narrower than the play, no piece is a sliver, and every piece hangs on to another by a tab.
 */
function faultsOf(polygons: JigsawPoint[][], options: JigsawLayoutOptions): string[] {
  return withOutline(polygons, (outline) => {
    const layout = layoutJigsaw(runtime, outline, options);
    if ("error" in layout) return layout.error === "failed" ? ["failed"] : [];
    const faults: string[] = [];
    const bodies = outline.decompose();
    const gaps = cutLength(layout) * options.play;
    if (Math.abs(outline.area() - areaOf(layout) - gaps) > Math.max(0.5, 0.02 * gaps + 0.3 * layout.cuts.length * options.play ** 2)) faults.push("area");
    const cell = layout.cell.width * layout.cell.height;
    if (layout.pieces.filter((piece) => piece.area < 0.29 * cell).length > bodies.length - 1) faults.push("sliver");
    if (layout.pieces.filter((piece) => piece.tabs === 0).length > (bodies.length > 1 ? bodies.length : 0)) faults.push("loose");
    const regions = layout.regions.map((region) => runtime.CrossSection.ofPolygons(region.loops.map((loop) => pathPoints(loop).slice(1))));
    // Every piece grown by half the play still touches no other.
    const grown = regions.map((region) => region.offset(options.play / 2 - 0.003, "Round", 2, 64));
    const together = runtime.CrossSection.union(grown);
    if (grown.reduce((sum, region) => sum + region.area(), 0) - together.area() > 0.01) faults.push("gap");
    [...regions, ...grown, together, ...bodies].forEach((section) => section.delete());
    return faults;
  });
}

describe("the layout of a jigsaw puzzle", () => {
  it("cuts a plate into as many pieces as asked, each held by tabs", () => {
    const layout = made([rectangle(150, 110)]);
    expect(layout.pieces).toHaveLength(20);
    expect(layout.cells).toBe(20);
    expect(layout.cell).toEqual({ width: 30, height: 27.5 });
    // A corner piece has two neighbours, one at the edge three, an inner one four.
    const tabs = (column: number, row: number) => layout.pieces.find((piece) => piece.column === column && piece.row === row)!.tabs;
    expect(tabs(0, 0)).toBe(2);
    expect(tabs(1, 0)).toBe(3);
    expect(tabs(1, 1)).toBe(4);
    // Counted row by row from the top left, as one reads.
    expect(layout.pieces.map((piece) => piece.row).slice(0, 5)).toEqual([3, 3, 3, 3, 3]);
    expect(layout.pieces.map((piece) => piece.column).slice(0, 5)).toEqual([0, 1, 2, 3, 4]);
  });

  it("gives the same puzzle for the same number and another for another", () => {
    const [one, again, other] = [1, 1, 2].map((seed) => JSON.stringify(made([rectangle(150, 110)], { seed }).cuts));
    expect(again).toBe(one);
    expect(other).not.toBe(one);
  });

  it("cuts straight and in turns without irregularity", () => {
    const layout = made([rectangle(150, 110)], { irregular: 0 });
    const inner = layout.pieces.filter((piece) => piece.column > 0 && piece.column < 4 && piece.row > 0 && piece.row < 3);
    // Two tabs out, two in: every inner piece keeps the area of its cell but for the cut.
    inner.forEach((piece) => expect(piece.area).toBeCloseTo(inner[0].area, 3));
    expect(layout.tabWidth.min).toBeCloseTo(0.3 * 27.5, 6);
    expect(layout.tabWidth.max).toBeCloseTo(0.3 * 27.5, 6);
  });

  it("holds each piece in the plane: none can be pulled out sideways", () => {
    const layout = made([rectangle(120, 90)], { columns: 4, rows: 3 });
    const sections = layout.pieces.map((piece) => runtime.CrossSection.ofPolygons(piece.polygons));
    try {
      sections.forEach((section, index) => {
        const others = runtime.CrossSection.union(sections.filter((_, other) => other !== index));
        for (let turn = 0; turn < 12; turn += 1) {
          const moved = section.translate([2.5 * Math.cos((Math.PI * turn) / 6), 2.5 * Math.sin((Math.PI * turn) / 6)]);
          const shared = moved.intersect(others);
          expect(shared.area()).toBeGreaterThan(0.05);
          moved.delete();
          shared.delete();
        }
        others.delete();
      });
    } finally {
      sections.forEach((section) => section.delete());
    }
  });

  it("joins what is too small at the edge of a heart to a neighbour", () => {
    const layout = made([heart(140)], { columns: 5, rows: 5 });
    expect(layout.pieces.length).toBeLessThan(layout.cells);
    expect(layout.pieces.length).toBeGreaterThan(14);
    expect(Math.min(...layout.pieces.map((piece) => piece.area))).toBeGreaterThan(0.3 * 28 * 28);
  });

  it("keeps a hole in the body clear of the tabs", () => {
    const hole = circle(9, 40, 40).reverse();
    const layout = made([rectangle(150, 110), hole], { columns: 6, rows: 4, seed: 3 });
    expect(layout.pieces).toHaveLength(24);
    expect(areaOf(layout)).toBeLessThan(150 * 110 - 250);
    layout.pieces.forEach((piece) => expect(piece.polygons.length).toBeLessThanOrEqual(2));
  });

  it("lets a cut line that would run along the outline move aside instead of leaving a strip", () => {
    // The inner edge of the U lies 0.3 mm beside the third line of an even grid.
    const u: JigsawPoint[] = [[0, 0], [120, 0], [120, 90], [90, 90], [90, 29.7], [30, 29.7], [30, 90], [0, 90]];
    const layout = made([u], { columns: 4, rows: 6, irregular: 0 });
    // No piece reaches a thin strip along that edge: all of them stay whole when 1 mm is taken off all round.
    layout.pieces.forEach((piece) => {
      const section = runtime.CrossSection.ofPolygons(piece.polygons);
      const thinner = section.offset(-0.5, "Miter");
      const parts = thinner.decompose();
      const back = thinner.offset(0.5, "Miter");
      expect(parts).toHaveLength(1);
      expect(section.area() - back.area()).toBeLessThan(1);
      [section, thinner, back, ...parts].forEach((value) => value.delete());
    });
  });

  for (const shift of [0, 1, 2, 3]) {
    it(`finds no fault in puzzles of any outline, size and seed (part ${shift + 1})`, () => {
      const faults: string[] = [];
      for (let index = shift; index < 100; index += 4) {
        const random = (key: number) => jigsawRandom(4711, index, key);
        let next = 100;
        const size = 60 + random(1) * 160;
        const outlines: JigsawPoint[][][] = [
          [rectangle(size, size * (0.5 + random(2)))],
          [rectangle(size, size * 0.7), circle(6 + random(2) * 10, size * 0.4, size * 0.3).reverse(), circle(3 + random(3) * 8, size * 0.75, size * 0.45).reverse()],
          [heart(size)],
          [star(size / 2, (size / 2) * (0.35 + 0.4 * random(2)), 4 + Math.floor(random(3) * 5))],
          [circle(size / 2), circle((size / 2) * (0.2 + 0.5 * random(2))).reverse()],
          [[[0, 0], [size, 0], [size, size * 0.8], [size * 0.8, size * 0.8], [size * 0.8, size * 0.2], [size * 0.2, size * 0.2], [size * 0.2, size * 0.8], [0, size * 0.8]]],
          [blob(size / 2, () => random((next += 1)))],
          [circle(size / 3), circle(size / 3, size * 0.9), rectangle(size * 0.4, size * 0.1, size * 0.25, -size * 0.05)],
        ];
        const options: JigsawLayoutOptions = {
          columns: 1 + Math.floor(random(4) * 9),
          rows: 1 + Math.floor(random(5) * 9),
          play: [MIN_JIGSAW_PLAY, 0.1, 0.2, 0.3, 0.5, MAX_JIGSAW_PLAY][Math.floor(random(6) * 6)],
          tabSize: MIN_JIGSAW_TAB_SIZE + (MAX_JIGSAW_TAB_SIZE - MIN_JIGSAW_TAB_SIZE) * random(7),
          tabShape: (["round", "wide", "angular"] as const)[Math.floor(random(8) * 3)],
          irregular: random(9) < 0.15 ? 0 : random(9) > 0.85 ? 1 : random(9),
          seed: Math.floor(random(10) * 1000),
        };
        const kind = index % outlines.length;
        faultsOf(outlines[kind], options).forEach((fault) => faults.push(`${fault}: outline ${kind}, size ${size.toFixed(1)}, ${JSON.stringify(options)}`));
      }
      expect(faults).toEqual([]);
    }, 30_000);
  }

  it("takes a piece of exactly the smallest size and refuses a smaller one", () => {
    const side = MIN_JIGSAW_PIECE;
    const small = made([rectangle(3 * side, 2 * side)], { columns: 3, rows: 2 });
    expect(small.pieces).toHaveLength(6);
    expect(small.tabWidth.min).toBeGreaterThanOrEqual(smallestJigsawHead("round", 0.2) - 1e-9);
    expect(laid([rectangle(3 * side - 0.1, 2 * side)], { columns: 3, rows: 2 })).toEqual({ error: "tooSmall" });
  });

  it("asks for larger pieces where the play would leave the tabs no hold", () => {
    const outline = [rectangle(60, 40)];
    expect("error" in laid(outline, { columns: 5, rows: 4, play: 0.2 })).toBe(false);
    expect(laid(outline, { columns: 5, rows: 4, play: MAX_JIGSAW_PLAY })).toEqual({ error: "tooSmall" });
    for (const shape of ["round", "wide", "angular"] as const) expect(smallestJigsawHead(shape, 0.5)).toBeGreaterThan(smallestJigsawHead(shape, 0.1));
  });

  it("says so when there is nothing to cut", () => {
    expect(laid([rectangle(100, 100)], { columns: 1, rows: 1 })).toEqual({ error: "onePiece" });
    // A strip in the corner of the grid's box: one piece after the small rest is joined to it.
    expect(laid([rectangle(100, 9)], { columns: 1, rows: 1 })).toEqual({ error: "onePiece" });
  });

  it("cuts a single row, and a single column", () => {
    expect(made([rectangle(100, 20)], { columns: 5, rows: 1 }).pieces).toHaveLength(5);
    expect(made([rectangle(20, 100)], { columns: 1, rows: 5 }).pieces).toHaveLength(5);
  });

  it("lays out 400 pieces in a moment", () => {
    const started = performance.now();
    expect(made([rectangle(400, 400)], { columns: 20, rows: 20 }).pieces).toHaveLength(400);
    expect(performance.now() - started).toBeLessThan(4000);
  }, 20_000);

  it("leaves a piece at least as thick between two cuts with a wide play as with a narrow one", () => {
    for (const options of [{ columns: 15, rows: 15, play: 1, tabSize: 0.35, tabShape: "wide", irregular: 1, seed: 976 }, { columns: 8, rows: 8, play: 0.5, tabSize: 0.39, tabShape: "angular", irregular: 1 }] as const) {
      const layout = made([circle(options.columns === 15 ? 121 : 50)], options);
      expect(layout.pieces.length).toBeGreaterThan(40);
      const broken = layout.pieces.filter(({ polygons }) => withOutline(polygons, (piece) => {
        // What is under 0.7 mm across goes, and a piece held together there comes apart.
        const thinner = piece.offset(-0.35, "Round", 2, 16);
        const parts = thinner.decompose();
        const count = parts.filter((part) => part.area() > 0.3).length;
        [thinner, ...parts].forEach((value) => value.delete());
        return count > 1;
      }));
      expect(broken).toHaveLength(0);
    }
  });

  it("keeps the arcs of a piece's outline half the play inside the cut", () => {
    const layout = made([rectangle(90, 60)], { columns: 3, rows: 2, play: 0.4 });
    layout.regions.forEach((region) => {
      expect(region.loops).toHaveLength(region.middle.length);
      region.loops[0].forEach((segment) => expect(segmentLength(segment)).toBeGreaterThan(0));
      const arcs = region.middle[0].filter((segment) => segment.kind === "arc");
      const moved = region.loops[0].filter((segment) => segment.kind === "arc");
      expect(moved).toHaveLength(arcs.length);
      arcs.forEach((arc, index) => {
        if (arc.kind === "arc" && moved[index].kind === "arc" && moved[index].c === arc.c) expect(Math.abs(moved[index].r - arc.r)).toBeCloseTo(0.2, 9);
      });
    });
  });
});
