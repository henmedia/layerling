// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { shapeMeshFootprint } from "@/components/SketchWorkspace";
import { revolveProfileFitsAxis } from "@/lib/cadSketchRevolve";
import { sketchProfileFromDxf } from "@/lib/dxfImport";
import { sketchProfileLeftOfAxis } from "@/lib/editorSketchCad";
import { sketchBodyAnchor } from "@/lib/sketchPlacement";
import { svgPageOfDrawing } from "@/lib/svgImport";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

// Antigravity round 34, fork E: sketch references, revolve, anchors and imports.

const body = (overrides: Partial<WorkplaneShape>): WorkplaneShape => ({
  id: "b", name: "Body", kind: "tube", color: "#2563eb", x: 0, z: 0, elevation: 0, rotation: 0,
  width: 20, depth: 20, height: 10, size: 20, ...overrides,
});

describe("a profiled tube under a sketch (4.4)", () => {
  it("shows a hexagonal tube by its own outline, a round one by its circle", () => {
    expect(shapeMeshFootprint(body({ bentTubeProfile: "round" }))).toBeNull();
    const hex = shapeMeshFootprint(body({ bentTubeProfile: "hexagon", width: 20 / Math.cos(Math.PI / 6) }));
    expect(hex?.outlineD).toBeTruthy();
    expect(hex?.world).toBe(true);
  });
});

describe("revolve (28)", () => {
  const halfCircle = (): SketchProfile => ({
    points: [
      { id: "a", x: 0, z: 0, handleOut: { x: -40 / 3, z: 0 } },
      { id: "b", x: 0, z: 20, handleIn: { x: -40 / 3, z: 20 } },
    ],
    segments: [
      { id: "c", kind: "bezier", startId: "a", endId: "b" },
      { id: "l", kind: "line", startId: "b", endId: "a" },
    ],
  });

  it("takes a curve bulging left of the axis as standing left of it", () => {
    expect(revolveProfileFitsAxis(halfCircle())).toBe(true);
    // Straight lines on the axis alone still do not.
    expect(revolveProfileFitsAxis({ ...halfCircle(), segments: halfCircle().segments.map((segment) => ({ ...segment, kind: "line" as const })) })).toBe(false);
  });

  it("moves a profile left of the axis by its outline, not by a construction line beside it", () => {
    const profile: SketchProfile = {
      points: [
        { id: "p0", x: -20, z: 0 }, { id: "p1", x: 0, z: 0 }, { id: "p2", x: 0, z: 10 }, { id: "p3", x: -20, z: 10 },
        { id: "c0", x: 10, z: 0 }, { id: "c1", x: 10, z: 10 },
      ],
      segments: [
        { id: "s0", startId: "p0", endId: "p1" }, { id: "s1", startId: "p1", endId: "p2" },
        { id: "s2", startId: "p2", endId: "p3" }, { id: "s3", startId: "p3", endId: "p0" },
        { id: "k", startId: "c0", endId: "c1", construction: true },
      ],
    };
    expect(sketchProfileLeftOfAxis(profile)).toBe(profile);
    // Moved right by 5 mm, it comes back by 5 mm, the construction line with it.
    const moved = { ...profile, points: profile.points.map((point) => ({ ...point, x: point.x + 5 })) };
    const back = sketchProfileLeftOfAxis(moved);
    expect(back.points.find((point) => point.id === "p1")?.x).toBeCloseTo(0, 9);
    expect(back.points.find((point) => point.id === "c0")?.x).toBeCloseTo(10, 9);
  });

  it("counts a curve bulging right of its ends", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: -10, z: 0, handleOut: { x: 10, z: 0 } },
        { id: "b", x: -10, z: 20, handleIn: { x: 10, z: 20 } },
      ],
      segments: [{ id: "c", kind: "bezier", startId: "a", endId: "b" }, { id: "l", startId: "b", endId: "a" }],
    };
    const moved = sketchProfileLeftOfAxis(profile);
    // The curve reaches -10 + 0.75 * 20 = 5 mm: it moves left by about that much (16 steps a curve).
    expect(moved.points[0].x).toBeCloseTo(-15, 1);
  });
});

describe("the anchor of a sketch body without its exact frame (28.3)", () => {
  it("leaves construction lines out and counts curves", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, handleOut: { x: 0, z: -20 } }, { id: "b", x: 20, z: 0, handleIn: { x: 20, z: -20 } },
        { id: "c", x: 20, z: 10 }, { id: "d", x: 0, z: 10 },
        { id: "k0", x: 100, z: 0 }, { id: "k1", x: 100, z: 50 },
      ],
      segments: [
        { id: "s0", kind: "bezier", startId: "a", endId: "b" }, { id: "s1", startId: "b", endId: "c" },
        { id: "s2", startId: "c", endId: "d" }, { id: "s3", startId: "d", endId: "a" },
        { id: "k", startId: "k0", endId: "k1", construction: true },
      ],
    };
    const anchor = sketchBodyAnchor(body({ kind: "mesh", sketchProfile: profile }));
    expect(anchor.x).toBeCloseTo(10, 6);
    // The curve reaches 15 mm up (0.75 * -20), the bottom is at 10.
    expect(anchor.z).toBeCloseTo((-15 + 10) / 2, 1);
  });

  it("keeps the middle of a straight outline", () => {
    const profile: SketchProfile = {
      points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 30, z: 0 }, { id: "c", x: 30, z: 10 }],
      segments: [{ id: "s0", startId: "a", endId: "b" }, { id: "s1", startId: "b", endId: "c" }, { id: "s2", startId: "c", endId: "a" }],
    };
    expect(sketchBodyAnchor(body({ kind: "mesh", sketchProfile: profile }))).toEqual({ x: 15, z: 5 });
  });
});

describe("the page of an SVG drawing (30.1)", () => {
  it("is not read from stroke-width", () => {
    expect(svgPageOfDrawing('<svg xmlns="http://www.w3.org/2000/svg" stroke-width="1.5" width="200" height="100"><path d="M0 0 L 10 0 L 10 10 Z"/></svg>'))
      .toEqual({ x: 0, y: 0, width: 200, height: 100 });
    expect(svgPageOfDrawing('<svg stroke-width="1.5"\nwidth="200px" height="100"></svg>')).toEqual({ x: 0, y: 0, width: 200, height: 100 });
  });
});

describe("closed DXF splines (30.2)", () => {
  const dxf = (entity: string[]) => ["0", "SECTION", "2", "ENTITIES", ...entity, "0", "ENDSEC", "0", "EOF"].join("\n");

  it("closes a closed spline given by fit points that does not repeat its start", () => {
    const fits = [[0, 0], [20, 0], [20, 20], [0, 20]].flatMap(([x, y]) => ["11", String(x), "21", String(y)]);
    const result = sketchProfileFromDxf(dxf(["0", "SPLINE", "8", "0", "70", "1", "71", "3", ...fits]));
    expect(result.outlines).toBe(1);
    expect(result.openLeftOut).toBe(0);
  });

  it("closes a closed spline whose control points do not come back to the start", () => {
    const knots = [0, 0, 0, 0, 1, 2, 2, 2, 2].flatMap((value) => ["40", String(value)]);
    const controls = [[0, 0], [10, -5], [20, 0], [20, 20], [0, 20]].flatMap(([x, y]) => ["10", String(x), "20", String(y)]);
    const result = sketchProfileFromDxf(dxf(["0", "SPLINE", "8", "0", "70", "1", "71", "3", ...knots, ...controls]));
    expect(result.outlines).toBe(1);
  });

  it("reads an open fit-point spline as before", () => {
    const fits = [[0, 0], [20, 0], [20, 20], [0, 20]].flatMap(([x, y]) => ["11", String(x), "21", String(y)]);
    // Open, it is no outline: the file holds none.
    expect(() => sketchProfileFromDxf(dxf(["0", "SPLINE", "8", "0", "70", "0", "71", "3", ...fits]))).toThrow(/no closed outline/);
  });
});
