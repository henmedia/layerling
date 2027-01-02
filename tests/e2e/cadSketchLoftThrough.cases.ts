// The tests of cadSketchLoftThrough.part1.e2e.ts to part3.e2e.ts, which share them out via partOfTests.ts.
import { beforeAll, describe, expect } from "vitest";
import { itOfPart } from "../unit/partOfTests";
const it = itOfPart([1, 13, 26]);
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { buildSketchLoftSolid, SKETCH_LOFT_HOLES, type SketchLoftPlace, type SketchLoftSection } from "@/lib/cadSketchLoft";
import type { SketchPoint, SketchProfile, SketchSegment, SketchStroke } from "@/types/layerling";

/*
 * A loft through more than two sketches (Discussions #1073, #3164) against the real kernel. A valid solid is not
 * enough: the kernel can let a section slide round and answer with a valid body of a quarter of the size. So every
 * body is cut at each sketch's height and has to show that sketch there, in area and in extent.
 */

const K = 0.5522847498;
type XZ = [number, number];

function outline(corners: XZ[], ring = "p"): SketchProfile {
  return {
    points: corners.map(([x, z], index): SketchPoint => ({ id: `${ring}${index}`, x, z, mode: "corner" })),
    segments: corners.map((_, index): SketchSegment => ({ id: `${ring}s${index}`, kind: "line", startId: `${ring}${index}`, endId: `${ring}${(index + 1) % corners.length}` })),
  };
}

const rectangle = (width: number, depth: number, ring = "r") => outline([[-width / 2, -depth / 2], [width / 2, -depth / 2], [width / 2, depth / 2], [-width / 2, depth / 2]], ring);

function ellipse(rx: number, rz: number, ring = "c"): SketchProfile {
  const at: XZ[] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  return {
    points: at.map(([x, z], index): SketchPoint => ({
      id: `${ring}${index}`, x: x * rx, z: z * rz, mode: "smooth",
      handleIn: { x: (x + z * K) * rx, z: (z - x * K) * rz },
      handleOut: { x: (x - z * K) * rx, z: (z + x * K) * rz },
    })),
    segments: at.map((_, index): SketchSegment => ({ id: `${ring}s${index}`, kind: "bezier", startId: `${ring}${index}`, endId: `${ring}${(index + 1) % 4}` })),
  };
}
const circle = (radius: number, ring = "c") => ellipse(radius, radius, ring);
const moved = (profile: SketchProfile, by: number): SketchProfile => {
  const shift = <P extends { x: number; z: number }>(point: P): P => ({ ...point, x: point.x + by });
  return { ...profile, points: profile.points.map((point) => ({ ...shift(point), ...(point.handleIn ? { handleIn: shift(point.handleIn) } : {}), ...(point.handleOut ? { handleOut: shift(point.handleOut) } : {}) })) };
};

/** A rectangle with round corners, as four lines and four quarter circles. */
function rounded(width: number, depth: number, radius: number): SketchProfile {
  const points: SketchPoint[] = [];
  const segments: SketchSegment[] = [];
  const corners: Array<[number, number, number]> = [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]];
  corners.forEach(([sx, sz, start], index) => {
    const [cx, cz] = [sx * (width / 2 - radius), sz * (depth / 2 - radius)];
    const spot = (angle: number) => ({ x: cx + radius * Math.cos((angle * Math.PI) / 180), z: cz + radius * Math.sin((angle * Math.PI) / 180) });
    const along = (angle: number, by: number) => ({ x: -Math.sin((angle * Math.PI) / 180) * by * radius * K, z: Math.cos((angle * Math.PI) / 180) * by * radius * K });
    const [a, b] = [spot(start), spot(start + 90)];
    const [out, back] = [along(start, 1), along(start + 90, -1)];
    points.push({ id: `a${index}`, ...a, mode: "corner", handleOut: { x: a.x + out.x, z: a.z + out.z } }, { id: `b${index}`, ...b, mode: "corner", handleIn: { x: b.x + back.x, z: b.z + back.z } });
    segments.push({ id: `arc${index}`, kind: "bezier", startId: `a${index}`, endId: `b${index}` }, { id: `line${index}`, kind: "line", startId: `b${index}`, endId: `a${(index + 1) % 4}` });
  });
  return { points, segments };
}

function joined(...profiles: SketchProfile[]): SketchProfile {
  return { points: profiles.flatMap((profile) => profile.points), segments: profiles.flatMap((profile) => profile.segments) };
}
const reversed = (corners: XZ[]) => [...corners].reverse();

const at = (y: number, extra: Partial<SketchLoftPlace> = {}): SketchLoftPlace => ({ centerX: 0, centerZ: 0, x: 0, z: 0, y, rotation: 0, ...extra });
const section = (profile: SketchProfile, y: number, extra: Partial<SketchLoftPlace> = {}, stroke?: SketchStroke): SketchLoftSection => ({ profile, place: at(y, extra), ...(stroke ? { stroke } : {}) });

const KEEL_V: XZ[] = [[-4, 0], [4, 0], [0, 12]];
const RIB_U: XZ[] = [[-10, 0], [10, 0], [8, 11], [-8, 11]];
const TRANSOM: XZ[] = [[-9, 0], [9, 0], [8, 7], [-8, 7]];
const ELL: XZ[] = [[-10, -10], [10, -10], [10, 0], [0, 0], [0, 10], [-10, 10]];
const small = (corners: XZ[], by: number): XZ[] => corners.map(([x, z]) => [x * by, z * by]);

describe("a loft through more than two sketches with the real OCCT kernel", () => {
  let kernel: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  /** The body between two heights close together: its area there and its extent. */
  function slice(solid: ShapeHandle, y: number) {
    const thin = 0.0004;
    const slab = kernel.common(solid, kernel.makeBoxFromCorners({ x: -500, y: y - thin / 2, z: -500 }, { x: 500, y: y + thin / 2, z: 500 }));
    return { area: kernel.getVolume(slab) / thin, box: kernel.getBoundingBox(slab, true) };
  }

  /** The area and the extent of a section by itself, where it stands. */
  function alone(part: SketchLoftSection) {
    const flat = buildSketchLoftSolid(kernel, [{ ...part, place: { ...part.place, y: 0 } }, { ...part, place: { ...part.place, y: 1 } }]);
    return { area: kernel.getVolume(flat), box: kernel.getBoundingBox(flat, true) };
  }

  function check(sections: SketchLoftSection[], smooth: boolean) {
    const solid = buildSketchLoftSolid(kernel, sections, smooth);
    expect(kernel.isValid(solid)).toBe(true);
    expect(kernel.isSolid(solid)).toBe(true);
    const box = kernel.getBoundingBox(solid, true);
    expect(box.ymin).toBeCloseTo(sections[0].place.y, 3);
    expect(box.ymax).toBeCloseTo(sections[sections.length - 1].place.y, 3);
    sections.forEach((part, index) => {
      const drawn = alone(part);
      // The first and last are looked at just inside the body.
      const inward = index === 0 ? 0.0004 : index === sections.length - 1 ? -0.0004 : 0;
      const cut = slice(solid, part.place.y + inward);
      expect(Math.abs(cut.area / drawn.area - 1), `area at section ${index}: ${cut.area} for ${drawn.area}`).toBeLessThan(0.004);
      for (const side of ["xmin", "xmax", "zmin", "zmax"] as const) expect(Math.abs(cut.box[side] - drawn.box[side]), `${side} at section ${index}`).toBeLessThan(0.05);
    });
  }

  const cases: Array<[string, () => SketchLoftSection[]]> = [
    ["a circle, a square and a circle", () => [section(circle(10), 0), section(rectangle(24, 24), 20), section(circle(8), 45)]],
    ["the ribs of a boat: a V, a U and a transom", () => [section(outline(KEEL_V), 0), section(outline(RIB_U), 40), section(outline(TRANSOM), 80)]],
    ["an outline with a corner that goes in", () => [section(outline(ELL), 0), section(outline(small(ELL, 1.6)), 15), section(outline(small(ELL, 0.7)), 40)]],
    ["outlines with different numbers of corners", () => [section(outline([[-10, -8], [10, -8], [0, 10]]), 0), section(rectangle(20, 14), 12), section(outline(Array.from({ length: 7 }, (_, i): XZ => [9 * Math.cos((i * 2 * Math.PI) / 7), 9 * Math.sin((i * 2 * Math.PI) / 7)])), 30)]],
    ["a section turned by 90 degrees", () => [section(rectangle(30, 14), 0), section(rectangle(14, 30), 20, { rotation: 90 }), section(rectangle(24, 12), 40)]],
    ["a section turned by 180 degrees and one mirrored", () => [section(outline(ELL), 0), section(outline(ELL.map(([x, z]): XZ => [-x, -z])), 15, { rotation: 180 }), section(outline(ELL.map(([x, z]): XZ => [-x, z])), 30, { mirrorX: true })]],
    ["a section drawn the other way round", () => [section(outline(RIB_U), 0), section(outline(reversed(RIB_U)), 20), section(outline(TRANSOM), 40)]],
    ["a waist, at very uneven heights", () => [section(circle(20), 0), section(circle(6), 2), section(circle(18), 60), section(circle(4), 63)]],
    ["rounded rectangles of other proportions and rounds", () => [section(rounded(40, 20, 3), 0), section(rounded(20, 30, 5), 25), section(rounded(30, 14, 2), 50)]],
    ["sections shifted sideways", () => [section(circle(8), 0), section(ellipse(12, 6), 20, { x: 10, z: -4 }), section(rectangle(10, 10), 40, { x: 25, z: 6 })]],
    ["rings", () => [section(joined(circle(12), circle(9, "i")), 0), section(joined(rectangle(30, 26), rectangle(24, 20, "i")), 20), section(joined(circle(10), circle(8, "i")), 40)]],
    ["lines with a width", () => {
      const stroke: SketchStroke = { width: 2, align: "outside", join: "round" };
      return [section(rectangle(20, 20), 0, {}, stroke), section(circle(14), 15, {}, stroke), section(rounded(20, 12, 3), 40, {}, stroke)];
    }],
    ["twelve sections", () => Array.from({ length: 12 }, (_, i) => {
      const size = 0.5 + Math.sin((Math.PI * (i + 1)) / 13);
      return section(i % 3 === 0 ? ellipse(10 * size, 7 * size) : i % 3 === 1 ? rounded(20 * size, 14 * size, 3 * size) : outline(small(RIB_U, size)), i * 10);
    })],
  ];

  for (const smooth of [false, true]) for (const [name, sections] of cases) {
    it(`${smooth ? "smooth" : "straight"}: ${name}`, () => {
      check(sections(), smooth);
    });
  }

  it("straight: holds what the frustums between the sketches hold", () => {
    const solid = buildSketchLoftSolid(kernel, [section(rectangle(20, 20), 0), section(rectangle(10, 10), 10), section(rectangle(30, 30), 40)]);
    expect(kernel.getVolume(solid)).toBeCloseTo((10 / 3) * (400 + 100 + 200) + (30 / 3) * (100 + 900 + 300), 2);
  });

  it("smooth: does not swing out past the sketches it runs between", () => {
    const solid = buildSketchLoftSolid(kernel, [section(circle(10), 0), section(circle(10), 20), section(circle(4), 25), section(circle(10), 40)], true);
    const box = kernel.getBoundingBox(solid, true);
    expect(box.xmax).toBeLessThan(10.001);
    expect(slice(solid, 10).area / (Math.PI * 100)).toBeCloseTo(1, 2);
    expect(slice(solid, 25).area / (Math.PI * 16)).toBeCloseTo(1, 1);
  });

  it("smooth: a hull stays the same on both sides", () => {
    const solid = buildSketchLoftSolid(kernel, [section(outline(KEEL_V), 0), section(outline(RIB_U), 40), section(outline(TRANSOM), 80)], true);
    for (const y of [10, 20, 30, 55, 70]) {
      const { box } = slice(solid, y);
      expect(box.xmin + box.xmax, `at ${y}`).toBeCloseTo(0, 2);
    }
    expect(kernel.getCenterOfMass(solid).x).toBeCloseTo(0, 2);
  });

  it("smooth: one gap a thousand times narrower than the next", () => {
    for (const gap of [0.011, 0.05, 0.1]) {
      const solid = buildSketchLoftSolid(kernel, [section(circle(15), 0), section(circle(8), gap), section(circle(20), 100)], true);
      expect(slice(solid, 50).area, `gap ${gap}`).toBeGreaterThan(Math.PI * 8.5 ** 2);
      expect(kernel.getVolume(solid), `gap ${gap}`).toBeGreaterThan(41000);
      expect(kernel.getVolume(solid), `gap ${gap}`).toBeLessThan(42300);
    }
  });

  it("leads two holes past each other, not through each other", () => {
    const plate = (left: number, a: number, right: number, b: number) => joined(rectangle(40, 40), moved(circle(a, "i"), left), moved(circle(b, "j"), right));
    const solid = buildSketchLoftSolid(kernel, [section(plate(0, 2.2, 10, 2), 0), section(plate(6, 2, -8, 2.2), 20), section(plate(0, 2.2, 10, 2), 40)]);
    expect(slice(solid, 25 / 3).area).toBeCloseTo(1600 - Math.PI * (2.2 ** 2 + 2 ** 2), 0);
  });

  it("refuses sketches whose holes do not match, whichever one it is", () => {
    const ring = joined(circle(12), circle(9, "i"));
    for (const smooth of [false, true]) expect(() => buildSketchLoftSolid(kernel, [section(ring, 0), section(ring, 10), section(circle(8), 20)], smooth)).toThrow(SKETCH_LOFT_HOLES);
  });
});
