import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import { buildSweptSketchSolid } from "@/lib/cadSketchSweep";
import { sweepSketchProfile } from "@/lib/sweepSketch";
import type { SketchPoint, SketchProfile } from "@/types/layerling";

/*
 * A sketch swept along its construction line (#400), against the real kernel: the closed outlines
 * are the cross-section, drawn as seen along the path, the construction chain is the path.
 */

type Pt = [number, number];

let counter = 0;

/** A closed outline of straight lines. */
function outline(coordinates: Pt[]) {
  const points: SketchPoint[] = coordinates.map(([x, z], index) => ({ id: `o${counter}-${index}`, x, z }));
  counter += 1;
  return {
    points,
    segments: points.map((point, index) => ({ id: `${point.id}-s`, kind: "line" as const, startId: point.id, endId: points[(index + 1) % points.length].id })),
  };
}

/** A chain of construction lines through these points; closed joins the last one to the first. */
function path(coordinates: Pt[], closed = false) {
  const points: SketchPoint[] = coordinates.map(([x, z], index) => ({ id: `c${counter}-${index}`, x, z }));
  counter += 1;
  const count = closed ? points.length : points.length - 1;
  return {
    points,
    segments: Array.from({ length: count }, (_, index) => ({
      id: `${points[index].id}-s`,
      kind: "line" as const,
      construction: true,
      startId: points[index].id,
      endId: points[(index + 1) % points.length].id,
    })),
  };
}

function sketch(...parts: Array<{ points: SketchPoint[]; segments: SketchProfile["segments"] }>): SketchProfile {
  return { points: parts.flatMap((part) => part.points), segments: parts.flatMap((part) => part.segments), images: [] };
}

describe("a sketch swept along its path, with the real OCCT kernel", () => {
  let kernel: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  // 10 wide, 6 high, drawn left of the path's start: x across, the smallest z on top.
  const section = () => outline([[-25, 0], [-15, 0], [-15, 6], [-25, 6]]);

  it("pulls the cross-section along a straight path, standing on the sketch plane", () => {
    // The path runs right from (0, 0); the section stands at its left end.
    const solid = buildSweptSketchSolid(kernel, sketch(outline([[-5, 0], [5, 0], [5, 6], [-5, 6]]), path([[-30, 0], [30, 0]])));
    expect(kernel.isValid(solid)).toBe(true);
    expect(kernel.getVolume(solid)).toBeCloseTo(10 * 6 * 60, 1);
    const bounds = kernel.getBoundingBox(solid, false);
    expect(bounds.xmax - bounds.xmin).toBeCloseTo(60, 3);
    expect(bounds.zmax - bounds.zmin).toBeCloseTo(10, 3);
    expect(bounds.ymin).toBeCloseTo(0, 3);
    expect(bounds.ymax).toBeCloseTo(6, 3);
  });

  it("puts the left or right edge of the section on the path when the sketch says so (#732)", () => {
    // The path runs right along z = 0 and the section is drawn at its start, so looking along it the sketch's right is towards +z.
    const body = (sweepAnchor?: "left" | "center" | "right") => {
      const solid = buildSweptSketchSolid(kernel, { ...sketch(outline([[-35, 0], [-25, 0], [-25, 6], [-35, 6]]), path([[-30, 0], [30, 0]])), ...(sweepAnchor ? { sweepAnchor } : {}) });
      expect(kernel.isValid(solid)).toBe(true);
      expect(kernel.getVolume(solid)).toBeCloseTo(10 * 6 * 60, 1);
      return kernel.getBoundingBox(solid, false);
    };
    const centred = body("center");
    expect(centred.zmin).toBeCloseTo(-5, 3);
    expect(centred.zmax).toBeCloseTo(5, 3);
    const left = body("left");
    expect(left.zmin).toBeCloseTo(0, 3);
    expect(left.zmax).toBeCloseTo(10, 3);
    const right = body("right");
    expect(right.zmin).toBeCloseTo(-10, 3);
    expect(right.zmax).toBeCloseTo(0, 3);
    // Left out is the middle, as before.
    expect(body().zmin).toBeCloseTo(-5, 3);
  });

  describe("a section with curved sides", () => {
    type Handle = { x: number; z: number };
    /** The 10 x 6 section left of the path's start, with handles on its points and some sides made curves. */
    const curvedSection = (handles: Record<number, { handleIn?: Handle; handleOut?: Handle }>, curves: number[], backwards: number[] = []) => {
      const drawn = outline([[-35, 0], [-25, 0], [-25, 6], [-35, 6]]);
      return {
        points: drawn.points.map((point, index) => ({ ...point, ...handles[index] })),
        segments: drawn.segments.map((segment, index) => ({
          ...segment,
          ...(curves.includes(index) ? { kind: "bezier" as const } : {}),
          ...(backwards.includes(index) ? { startId: segment.endId, endId: segment.startId } : {}),
        })),
      };
    };
    const body = (part: ReturnType<typeof curvedSection>, sweepAnchor?: "left" | "center" | "right") => {
      const solid = buildSweptSketchSolid(kernel, { ...sketch(part, path([[-30, 0], [30, 0]])), ...(sweepAnchor ? { sweepAnchor } : {}) });
      expect(kernel.isValid(solid)).toBe(true);
      return kernel.getBoundingBox(solid, false);
    };
    // The bottom side bulges 3 below the corners, the left side 3 beyond them: three quarters of the handles' 4.
    const bulging = () => curvedSection({ 2: { handleOut: { x: -27, z: 10 } }, 3: { handleIn: { x: -33, z: 10 }, handleOut: { x: -39, z: 4 } }, 0: { handleIn: { x: -39, z: 2 } } }, [2, 3]);

    it("stands on the sketch plane with the lowest point of a curve, and has the curve's edge on the path", () => {
      const left = body(bulging(), "left");
      expect(left.ymin).toBeCloseTo(0, 4);
      expect(left.ymax).toBeCloseTo(9, 4);
      expect(left.zmin).toBeCloseTo(0, 4);
      expect(left.zmax).toBeCloseTo(13, 4);
      const centred = body(bulging());
      expect(centred.ymin).toBeCloseTo(0, 4);
      expect(centred.zmin).toBeCloseTo(-6.5, 4);
      expect(centred.zmax).toBeCloseTo(6.5, 4);
      // The right side is straight: its corners are the edge, as before.
      const right = body(bulging(), "right");
      expect(right.zmin).toBeCloseTo(-13, 4);
      expect(right.zmax).toBeCloseTo(0, 4);
    });

    it("keeps the curve's edge on the path and its lowest point on the plane with an end size too (#2263)", () => {
      const solid = buildSweptSketchSolid(kernel, { ...sketch(bulging(), path([[-30, 0], [30, 0]])), sweepAnchor: "left", sweepEndSize: 50 });
      expect(kernel.isValid(solid)).toBe(true);
      const bounds = kernel.getBoundingBox(solid, false);
      expect(bounds.ymin).toBeCloseTo(0, 4);
      expect(bounds.ymax).toBeCloseTo(9, 4);
      expect(bounds.zmin).toBeCloseTo(0, 4);
      expect(bounds.zmax).toBeCloseTo(13, 4);
    });

    it("reads a curve drawn against the way round the outline with the handles of that side", () => {
      // The left side alone, stored from the first point to the last: it leaves by handleOut and arrives by handleIn.
      const part = curvedSection({ 0: { handleOut: { x: -39, z: 2 } }, 3: { handleIn: { x: -39, z: 4 } } }, [3], [3]);
      const left = body(part, "left");
      expect(left.zmin).toBeCloseTo(0, 4);
      expect(left.zmax).toBeCloseTo(13, 4);
      expect(left.ymin).toBeCloseTo(0, 4);
      expect(left.ymax).toBeCloseTo(6, 4);
    });

    it("takes a side with one handle only, or a bulge to the right, as what the body is built from", () => {
      // A curve with one handle is built as a straight line: the handle far out moves nothing.
      const oneHandle = body(curvedSection({ 3: { handleOut: { x: -60, z: 3 } } }, [3]), "left");
      expect(oneHandle.zmin).toBeCloseTo(0, 4);
      expect(oneHandle.zmax).toBeCloseTo(10, 4);
      // The right side bulging 3: the right edge is the curve's, the left one the corners'.
      const part = curvedSection({ 1: { handleOut: { x: -21, z: 2 } }, 2: { handleIn: { x: -21, z: 4 } } }, [1]);
      const right = body(part, "right");
      expect(right.zmin).toBeCloseTo(-13, 4);
      expect(right.zmax).toBeCloseTo(0, 4);
      const left = body(part, "left");
      expect(left.zmin).toBeCloseTo(0, 4);
      expect(left.zmax).toBeCloseTo(13, 4);
    });

    it("measures a round side as the circle the kernel builds, not as its Bezier curve", () => {
      // A circle of radius 10 from three arcs of 120 degrees, turned so that no arc has its outermost point in its middle.
      const radius = 10;
      const reach = (4 / 3) * Math.tan(Math.PI / 6) * radius;
      const points: SketchPoint[] = [0, 1, 2].map((index) => {
        const angle = 0.4 + (index * 2 * Math.PI) / 3;
        const x = -30 + radius * Math.cos(angle);
        const z = radius * Math.sin(angle);
        const tangent = { x: -Math.sin(angle) * reach, z: Math.cos(angle) * reach };
        return { id: `round-${index}`, x, z, handleIn: { x: x - tangent.x, z: z - tangent.z }, handleOut: { x: x + tangent.x, z: z + tangent.z } };
      });
      const round = { points, segments: points.map((point, index) => ({ id: `${point.id}-s`, kind: "bezier" as const, startId: point.id, endId: points[(index + 1) % 3].id })) };
      const left = body(round, "left");
      expect(kernel.subShapeCount(buildSweptSketchSolid(kernel, sketch(round, path([[-30, 0], [30, 0]]))), "face")).toBe(5);
      expect(left.zmin).toBeCloseTo(0, 5);
      expect(left.zmax).toBeCloseTo(20, 5);
      expect(left.ymin).toBeCloseTo(0, 5);
      expect(left.ymax).toBeCloseTo(20, 5);
    });
  });

  it("turns a corner as a mitre, and the volume is the section times the length of the path", () => {
    const solid = buildSweptSketchSolid(kernel, sketch(section(), path([[-20, 0], [20, 0], [20, 30]])));
    expect(kernel.isValid(solid)).toBe(true);
    expect(kernel.getVolume(solid)).toBeCloseTo(60 * (40 + 30), 1);
    expect(kernel.subShapeCount(solid, "face")).toBe(10);
  });

  it("starts at the end of the path the cross-section is drawn near", () => {
    // Drawn near the right end, the section is seen looking the other way: the body is the same size.
    const near = sketch(outline([[15, 0], [25, 0], [25, 6], [15, 6]]), path([[-20, 0], [20, 0], [20, 30]]));
    const solid = buildSweptSketchSolid(kernel, near);
    expect(kernel.isValid(solid)).toBe(true);
    expect(kernel.getVolume(solid)).toBeCloseTo(60 * 70, 1);
  });

  it("follows a curved path", () => {
    const profile = sketch(section(), path([[-20, 0], [20, 0]]));
    // Bend the single construction line into a curve with handles.
    const curved: SketchProfile = {
      ...profile,
      points: profile.points.map((point) => point.id.endsWith("-0") && point.id.startsWith("c") ? { ...point, handleOut: { x: 0, z: 0 } } : point.id.startsWith("c") ? { ...point, handleIn: { x: 0, z: 30 } } : point),
      segments: profile.segments.map((segment) => segment.construction ? { ...segment, kind: "bezier" as const } : segment),
    };
    const solid = buildSweptSketchSolid(kernel, curved);
    expect(kernel.isValid(solid)).toBe(true);
    expect(kernel.getVolume(solid)).toBeGreaterThan(60 * 40);
  });

  it("sweeps along a closed path, a hexagon ring", () => {
    const radius = 20;
    const hexagon: Pt[] = Array.from({ length: 6 }, (_, index) => [radius * Math.cos((index * Math.PI) / 3), radius * Math.sin((index * Math.PI) / 3)]);
    // The cross-section is drawn beside the first corner (20, 0).
    const solid = buildSweptSketchSolid(kernel, sketch(outline([[22, 0], [28, 0], [28, 6], [22, 6]]), path(hexagon, true)));
    expect(kernel.isValid(solid)).toBe(true);
    expect(kernel.getVolume(solid)).toBeCloseTo(6 * 6 * (6 * radius), 1);
  });

  it("makes a hollow section hollow", () => {
    const outer = outline([[-5, 0], [5, 0], [5, 10], [-5, 10]]);
    const hole = outline([[-3, 2], [3, 2], [3, 8], [-3, 8]]);
    const solid = buildSweptSketchSolid(kernel, sketch(outer, hole, path([[-30, 5], [30, 5]])));
    expect(kernel.isValid(solid)).toBe(true);
    expect(kernel.getVolume(solid)).toBeCloseTo((10 * 10 - 6 * 6) * 60, 1);
  });

  describe("with an end size (#2263)", () => {
    /** The volume of an even change of size along a path the section is centred on. */
    const tapered = (area: number, length: number, factor: number) => (area * length * (1 + factor + factor * factor)) / 3;
    const sized = (profile: SketchProfile, sweepEndSize: number): SketchProfile => ({ ...profile, sweepEndSize });
    const build = (profile: SketchProfile) => {
      const solid = buildSweptSketchSolid(kernel, profile);
      expect(kernel.isValid(solid)).toBe(true);
      expect(kernel.subShapeCount(solid, "solid")).toBe(1);
      return { solid, volume: kernel.getVolume(solid), bounds: kernel.getBoundingBox(solid, false) };
    };
    /** How high the body is at its end at x: the part of it within 0.01 mm of there. */
    const heightAt = (solid: ReturnType<typeof buildSweptSketchSolid>, x: number) => {
      const slab = kernel.translate(kernel.makeBox(0.01, 1000, 1000), x - 0.01, -500, -500);
      const bounds = kernel.getBoundingBox(kernel.common(solid, slab), false);
      return { bottom: bounds.ymin, top: bounds.ymax };
    };
    const tube = (endSize: number, points: Pt[], wall?: number) => sweepSketchProfile(
      { path: points.map(([x, z]) => ({ x, z })), section: { kind: "circle", width: 10, wall }, endSize },
      (prefix) => `${prefix}-${(counter += 1)}`,
    );

    it("gets smaller about the middle of the section", () => {
      const { solid, volume } = build(sized(sketch(outline([[-35, 0], [-25, 0], [-25, 6], [-35, 6]]), path([[-30, 0], [30, 0]])), 50));
      expect(volume).toBeCloseTo(tapered(60, 60, 0.5), 2);
      const end = heightAt(solid, 30);
      expect(end.bottom).toBeCloseTo(1.5, 2);
      expect(end.top).toBeCloseTo(4.5, 2);
    });

    it("stands on the sketch plane with its lowest point when it gets larger", () => {
      const { volume, bounds } = build(tube(150, [[0, 0], [60, 0]]));
      expect(volume).toBeCloseTo(tapered(Math.PI * 25, 60, 1.5), 0);
      expect(bounds.ymin).toBeCloseTo(0, 3);
      expect(bounds.ymax).toBeCloseTo(15, 3);
    });

    it.each([30, 150])("mitres the corners of straight pieces, whichever way they turn (to %i percent)", (endSize) => {
      const zigzag: Pt[] = [[0, 0], [40, 0], [40, 40], [70, 70], [120, 70]];
      const length = 40 + 40 + Math.hypot(30, 30) + 50;
      expect(build(tube(endSize, zigzag)).volume / tapered(Math.PI * 25, length, endSize / 100)).toBeCloseTo(1, 3);
      const profile = sized(sketch(outline([[-5, 0], [5, 0], [5, 6], [-5, 6]]), path(zigzag)), endSize);
      expect(build(profile).volume).toBeCloseTo(tapered(60, length, endSize / 100), 1);
    });

    it.each([10, 50, 150, 300])("joins the right corners of a section on every mitre (to %i percent)", (endSize) => {
      // Lofted through whole outlines this body came out crosswise, a fifth to two thirds of its volume, and still valid.
      const profile = sweepSketchProfile(
        { path: [{ x: 0, z: 0 }, { x: 0, z: 40 }, { x: 40, z: 40 }, { x: 40, z: 0 }], section: { kind: "rectangle", width: 10, height: 6 }, endSize },
        (prefix) => `${prefix}-${(counter += 1)}`,
      );
      expect(build(profile).volume).toBeCloseTo(tapered(60, 120, endSize / 100), 1);
    });

    it("scales the wall of a hollow section with it", () => {
      const { volume } = build(tube(40, [[0, 0], [40, 0], [40, 40]], 2));
      expect(volume / tapered(Math.PI * (25 - 9), 80, 0.4)).toBeCloseTo(1, 3);
    });

    it("keeps the edge that runs along the path on it", () => {
      const profile = sized(sketch(outline([[-35, 0], [-25, 0], [-25, 6], [-35, 6]]), path([[-30, 0], [30, 0]])), 50);
      const { bounds } = build({ ...profile, sweepAnchor: "left" });
      expect(bounds.zmin).toBeCloseTo(0, 3);
      expect(bounds.zmax).toBeCloseTo(10, 3);
    });

    it("follows a line that runs smoothly into an arc, evenly along the length", () => {
      const reach = (40 * 4 * (Math.SQRT2 - 1)) / 3;
      const profile = sketch(outline([[-35, 0], [-25, 0], [-25, 6], [-35, 6]]), path([[-30, 0], [0, 0], [40, 40]]));
      profile.segments[profile.segments.length - 1].kind = "bezier";
      const [from, to] = profile.points.slice(-2);
      from.handleOut = { x: reach, z: 0 };
      to.handleIn = { x: 40, z: 40 - reach };
      expect(build(sized(profile, 30)).volume / tapered(60, 30 + 20 * Math.PI, 0.3)).toBeCloseTo(1, 4);
    });

    it("stays exact: its edges can be filleted, also beside a mitre", () => {
      const { solid, volume } = build(sized(sketch(outline([[-5, 0], [5, 0], [5, 6], [-5, 6]]), path([[0, 0], [40, 0], [40, 30]])), 50));
      const rounded = kernel.getSubShapes(solid, "edge").filter((edge) => {
        try {
          const filleted = kernel.fillet(solid, [edge], 0.3);
          return kernel.isValid(filleted) && Math.abs(kernel.getVolume(filleted) - volume) > 1e-3;
        } catch {
          return false;
        }
      });
      expect(rounded.length).toBeGreaterThanOrEqual(12);
    });

    it("says what does not go with it, and 100 % is no end size", () => {
      const square: Pt[] = [[0, 0], [60, 0], [60, 60], [0, 60]];
      const ring = sketch(outline([[-3, 0], [3, 0], [3, 6], [-3, 6]]), path(square, true));
      expect(() => buildSweptSketchSolid(kernel, sized(ring, 50))).toThrow("sweep:end-size-closed");
      expect(kernel.isValid(buildSweptSketchSolid(kernel, sized(ring, 100)))).toBe(true);
      const bent = sketch(outline([[-35, 0], [-25, 0], [-25, 6], [-35, 6]]), path([[-30, 0], [0, 0], [40, 40]]));
      bent.segments[bent.segments.length - 1].kind = "bezier";
      const [from, to] = bent.points.slice(-2);
      from.handleOut = { x: 0, z: 20 };
      to.handleIn = { x: 20, z: 40 };
      expect(() => buildSweptSketchSolid(kernel, sized(bent, 50))).toThrow("sweep:end-size-corner");
      // The mitres at the two ends of the short piece would cross on its inner side, and a path cannot turn back on itself.
      expect(() => buildSweptSketchSolid(kernel, tube(50, [[0, 0], [40, 0], [40, 3], [0, 3]]))).toThrow("sweep:invalid");
      expect(() => buildSweptSketchSolid(kernel, tube(50, [[0, 0], [40, 0], [10, 0]]))).toThrow("sweep:invalid");
    });
  });

  it("says what is missing", () => {
    expect(() => buildSweptSketchSolid(kernel, sketch(section()))).toThrow("sweep:no-path");
    expect(() => buildSweptSketchSolid(kernel, sketch(path([[0, 0], [10, 0]])))).toThrow("sweep:no-profile");
    expect(() => buildSweptSketchSolid(kernel, sketch(section(), path([[-20, 0], [0, 0]]), path([[-20, 30], [0, 30]])))).toThrow("sweep:many-paths");
  });
});
