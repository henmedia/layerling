// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { importedShapeFromSvg } from "@/lib/svgImport";
import { MAX_SVG_SKETCH_SEGMENTS, sketchImportFromSvg, SvgSketchImportError } from "@/lib/svgSketch";
import { cadSketchRegions, orderedCadSketchPaths } from "@/lib/sketchCadProfile";
import { sketchConstructionToggle, withSegmentsConstruction } from "@/lib/sketchConstruction";
import { sweepPlan } from "@/lib/cadSketchSweep";
import type { SketchProfile } from "@/types/layerling";

function svg(body: string, attrs = `viewBox="0 0 200 200"`) {
  return `<svg xmlns="http://www.w3.org/2000/svg" ${attrs}>${body}</svg>`;
}

describe("Sketch SVG import (Discussion #2650)", () => {
  it("imports open strokes-only SVG (<path>, <polyline>, <line>) as open chains while 3D import still refuses them", () => {
    const openCurve = svg(`<path d="M 10 20 C 40 0 80 60 110 20" fill="none" stroke="#000" stroke-width="2" />`);
    expect(() => importedShapeFromSvg("open.svg", openCurve)).toThrow(/open strokes/i);

    const imported = sketchImportFromSvg(openCurve);
    expect(imported.segments).toHaveLength(1);
    expect(imported.segments[0].kind).toBe("bezier");
    expect(imported.segments[0].construction).toBeUndefined();
    const paths = orderedCadSketchPaths(imported);
    expect(paths).toHaveLength(1);
    expect(paths[0].closed).toBe(false);

    const poly = sketchImportFromSvg(svg(`<polyline points="0,0 30,0 30,40" fill="none" stroke="black" />`));
    const polyPaths = orderedCadSketchPaths(poly);
    expect(polyPaths).toHaveLength(1);
    expect(polyPaths[0].closed).toBe(false);
    expect(polyPaths[0].steps).toHaveLength(2);

    const line = sketchImportFromSvg(svg(`<line x1="0" y1="0" x2="60" y2="0" stroke="black" />`));
    const linePaths = orderedCadSketchPaths(line);
    expect(linePaths).toHaveLength(1);
    expect(linePaths[0].closed).toBe(false);
    expect(Math.hypot(line.points[1].x - line.points[0].x, line.points[1].z - line.points[0].z)).toBeCloseTo(60, 4);
  });

  it("imports a closed outline at the file's mm size, centred at the origin and right-side-up", () => {
    const source = svg(`<path d="M 0 0 L 80 0 L 80 10 L 10 10 L 10 50 L 0 50 Z" />`, `width="80mm" height="50mm" viewBox="0 0 80 50"`);
    const imported = sketchImportFromSvg(source);
    expect(cadSketchRegions(imported)).toHaveLength(1);
    const xs = imported.points.map((p) => p.x);
    const zs = imported.points.map((p) => p.z);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(80, 3);
    expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(50, 3);
    expect((Math.max(...xs) + Math.min(...xs)) / 2).toBeCloseTo(0, 3);
    expect((Math.max(...zs) + Math.min(...zs)) / 2).toBeCloseTo(0, 3);
    // Top bar (svg y=0) sits at negative z (top of sketch)
    expect(imported.points.find((p) => p.x > 35)!.z).toBeLessThan(0);
  });

  it("drops zero-length and sub-0.01 mm slivers and joins touching pieces into one chain", () => {
    // Subpath with a 0.004 mm sliver and a 0.005 mm gap between two touching <path> elements
    const source = svg(`
      <path d="M 0 0 L 40 0 L 40.004 0 L 40.004 0 L 80 0" fill="none" stroke="black" />
      <path d="M 80.005 0 L 80.005 50" fill="none" stroke="black" />
    `);
    const imported = sketchImportFromSvg(source);
    const paths = orderedCadSketchPaths(imported);
    expect(paths).toHaveLength(1);
    expect(paths[0].closed).toBe(false);
    // No sub-0.01 mm segment remains
    for (const step of paths[0].steps) {
      expect(Math.hypot(step.to.x - step.from.x, step.to.z - step.from.z)).toBeGreaterThanOrEqual(0.01);
    }
  });

  it("marks all segments as construction lines when requested and passes sweepPlan as a single path", () => {
    const pathSvg = svg(`<path d="M 0 0 C 20 0 40 30 60 30 C 80 30 100 0 120 0" fill="none" stroke="black" />`);
    let idSeq = 0;
    const makeId = (prefix: string) => `${prefix}-${++idSeq}`;
    const importedPath = sketchImportFromSvg(pathSvg, { construction: true, makeId });
    expect(importedPath.segments.length).toBeGreaterThanOrEqual(2);
    expect(importedPath.segments.every((s) => s.construction === true)).toBe(true);

    // Add a closed rectangle cross-section at the start of the path
    const start = importedPath.points[0];
    const rectPoints = [
      { id: "r0", x: start.x - 5, z: start.z - 10, mode: "corner" as const },
      { id: "r1", x: start.x + 5, z: start.z - 10, mode: "corner" as const },
      { id: "r2", x: start.x + 5, z: start.z, mode: "corner" as const },
      { id: "r3", x: start.x - 5, z: start.z, mode: "corner" as const },
    ];
    const rectSegments = [
      { id: "rs0", startId: "r0", endId: "r1", kind: "line" as const },
      { id: "rs1", startId: "r1", endId: "r2", kind: "line" as const },
      { id: "rs2", startId: "r2", endId: "r3", kind: "line" as const },
      { id: "rs3", startId: "r3", endId: "r0", kind: "line" as const },
    ];
    const combined: SketchProfile = {
      points: [...importedPath.points, ...rectPoints],
      segments: [...importedPath.segments, ...rectSegments],
    };
    const planned = sweepPlan(combined);
    expect("plan" in planned).toBe(true);
  });

  it("reports the exact number of separate paths when sweepPlan finds many-paths", () => {
    const profile: SketchProfile = {
      points: [
        { id: "r0", x: 0, z: 0 }, { id: "r1", x: 10, z: 0 }, { id: "r2", x: 10, z: 10 }, { id: "r3", x: 0, z: 10 },
        { id: "a0", x: 0, z: 20 }, { id: "a1", x: 20, z: 20 },
        { id: "b0", x: 0, z: 40 }, { id: "b1", x: 20, z: 40 },
        { id: "c0", x: 0, z: 60 }, { id: "c1", x: 20, z: 60 },
      ],
      segments: [
        { id: "rs0", startId: "r0", endId: "r1", kind: "line" },
        { id: "rs1", startId: "r1", endId: "r2", kind: "line" },
        { id: "rs2", startId: "r2", endId: "r3", kind: "line" },
        { id: "rs3", startId: "r3", endId: "r0", kind: "line" },
        { id: "pa", startId: "a0", endId: "a1", kind: "line", construction: true },
        { id: "pb", startId: "b0", endId: "b1", kind: "line", construction: true },
        { id: "pc", startId: "c0", endId: "c1", kind: "line", construction: true },
      ],
    };
    const planned = sweepPlan(profile);
    expect(planned).toEqual({ problem: "many-paths", pathCount: 3 });
  });

  it("refuses invalid, empty, or overly complex SVGs with typed error codes", () => {
    expect(() => sketchImportFromSvg("not xml at all")).toThrow(SvgSketchImportError);
    try {
      sketchImportFromSvg("not xml at all");
    } catch (error) {
      expect((error as SvgSketchImportError).code).toBe("invalid");
    }

    try {
      sketchImportFromSvg(svg(`<g />`));
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(SvgSketchImportError);
      expect((error as SvgSketchImportError).code).toBe("empty");
    }

    // Over MAX_SVG_SKETCH_SEGMENTS segments in one path
    const manyLines = Array.from({ length: MAX_SVG_SKETCH_SEGMENTS + 2 }, (_, i) => `L ${i + 1} ${i % 2}`).join(" ");
    try {
      sketchImportFromSvg(svg(`<path d="M 0 0 ${manyLines}" fill="none" stroke="black" />`));
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(SvgSketchImportError);
      expect((error as SvgSketchImportError).code).toBe("too-complex");
    }
  });

  it("toggles construction state cleanly for multi-selections (mixed -> all construction, all construction -> all solid)", () => {
    expect(sketchConstructionToggle([{ construction: false }, { construction: false }])).toEqual({
      allConstruction: false,
      nextConstruction: true,
    });
    expect(sketchConstructionToggle([{ construction: true }, { construction: false }])).toEqual({
      allConstruction: false,
      nextConstruction: true,
    });
    expect(sketchConstructionToggle([{ construction: true }, { construction: true }])).toEqual({
      allConstruction: true,
      nextConstruction: false,
    });

    const profile: SketchProfile = {
      points: [{ id: "p0", x: 0, z: 0 }, { id: "p1", x: 10, z: 0 }, { id: "p2", x: 20, z: 0 }],
      segments: [
        { id: "s0", startId: "p0", endId: "p1", kind: "line" },
        { id: "s1", startId: "p1", endId: "p2", kind: "line", construction: true },
      ],
    };
    const allConstr = withSegmentsConstruction(profile, new Set(["s0", "s1"]), true);
    expect(allConstr.segments.every((s) => s.construction === true)).toBe(true);
    const allSolid = withSegmentsConstruction(allConstr, new Set(["s0", "s1"]), false);
    expect(allSolid.segments.every((s) => !s.construction)).toBe(true);
  });

  // A hull running from its straight side into the bow at a kink of a few degrees: the whole long handle turned, up to 2 mm off.
  const HULL = "M 0 0 L 100 0 C 160 8 200 25 220 40 C 200 55 160 72 100 80 L 0 80 Z";
  const cubic = (a: number, b: number, c: number, d: number, t: number) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;
  /** Points along a sketch's segments, in its own coordinates. */
  const along = (profile: SketchProfile) => {
    const byId = new Map(profile.points.map((point) => [point.id, point]));
    return profile.segments.flatMap(({ startId, endId, kind }) => {
      const from = byId.get(startId)!;
      const to = byId.get(endId)!;
      const out = kind === "bezier" ? from.handleOut! : from;
      const into = kind === "bezier" ? to.handleIn! : to;
      return Array.from({ length: 3000 }, (_, step) => ({ x: cubic(from.x, out.x, into.x, to.x, step / 3000), z: cubic(from.z, out.z, into.z, to.z, step / 3000) }));
    });
  };

  it("smooths a slight kink at a long curve close to the join only, so the outline stays the drawing's", () => {
    const imported = sketchImportFromSvg(svg(`<path d="${HULL}" />`, `width="220mm" height="80mm" viewBox="0 0 220 80"`));
    const points = along(imported);
    let furthest = 0;
    for (let step = 0; step <= 400; step += 1) {
      const t = step / 400;
      const drawn = { x: cubic(100, 160, 200, 220, t) - 110, z: cubic(0, 8, 25, 40, t) - 40 };
      furthest = Math.max(furthest, Math.min(...points.map((point) => Math.hypot(point.x - drawn.x, point.z - drawn.z))));
    }
    // Turning the whole handle moved it by more than 1 mm here.
    expect(furthest).toBeLessThan(0.1);
    // The join itself runs on smoothly: the curve leaves in the direction of the straight side.
    const join = imported.points.find((point) => Math.abs(point.x + 10) < 1e-6 && point.z < 0)!;
    expect(join.handleOut!.z).toBeCloseTo(join.z, 9);
    expect(join.handleOut!.x).toBeGreaterThan(join.x);
    expect(cadSketchRegions(imported)).toHaveLength(1);
  });

  it("adds no points where a join is smooth, a real corner, or its handles are short", () => {
    const smooth = sketchImportFromSvg(svg(`<circle cx="50" cy="50" r="40" />`));
    expect(smooth.segments).toHaveLength(4);
    const corner = sketchImportFromSvg(svg(`<path d="M 0 0 L 100 0 C 160 30 200 45 220 60 L 0 60 Z" />`));
    expect(corner.segments).toHaveLength(4);
    const short = sketchImportFromSvg(svg(`<path d="M 0 0 L 10 0 C 10.5 0.05 11 0.5 11 1 L 11 10 L 0 10 Z" />`));
    expect(short.segments).toHaveLength(5);
  });
});
