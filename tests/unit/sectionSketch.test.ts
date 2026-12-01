import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { placementWorkplaneFromSurface, placementWorkplanePoint } from "@/lib/placementWorkplane";
import { FACE_SKETCH_DEPTH, MAX_SECTION_SKETCH_SEGMENTS, outlineSketchProfile, sectionPointInFrame, sectionSketchProfile } from "@/lib/sectionSketch";
import { projectSectionPoint, sliceMeshContours, type SectionLoop, type SectionMesh } from "@/lib/sectionSvg";
import { sectionFrameFrom, sectionFrameFromWorkplane, sectionMeshInFrame, sectionPlacementWorkplane, type SectionPlaneAxis } from "@/lib/sectionView";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import type { SketchProfile } from "@/types/layerling";

/*
 * A sketch from the section view (#1022): the cut's outlines become a sketch lying on the cut, its round
 * parts as true arcs and circles.
 */

/** A three.js body as a mesh, as the export gives it: corners per triangle, not welded. */
function meshFromGeometry(geometry: THREE.BufferGeometry): SectionMesh {
  const source = geometry.index ? geometry.toNonIndexed() : geometry;
  const position = source.getAttribute("position");
  const vertices: Array<[number, number, number]> = [];
  const faces: Array<[number, number, number]> = [];
  for (let index = 0; index < position.count; index += 1) vertices.push([position.getX(index), position.getY(index), position.getZ(index)]);
  for (let index = 0; index + 2 < position.count; index += 3) faces.push([index, index + 1, index + 2]);
  return { vertices, faces };
}

/** A 20 x 20 mm plate, 10 mm thick (along z), with a bore of 8 mm in the middle. */
function plateWithBore() {
  const outline = new THREE.Shape([new THREE.Vector2(-10, -10), new THREE.Vector2(10, -10), new THREE.Vector2(10, 10), new THREE.Vector2(-10, 10)]);
  const bore = new THREE.Path();
  bore.absarc(0, 0, 4, 0, Math.PI * 2, true);
  outline.holes.push(bore);
  return meshFromGeometry(new THREE.ExtrudeGeometry(outline, { depth: 10, bevelEnabled: false, curveSegments: 32 }));
}

/** Every point of the sketch, handles included, where it lies in the world. */
function worldPoints(profile: SketchProfile, workplane: ReturnType<typeof sectionPlacementWorkplane>) {
  return profile.points.flatMap((point) => [point, point.handleIn, point.handleOut])
    .filter((point): point is { x: number; z: number } => Boolean(point))
    .map((point) => placementWorkplanePoint(workplane, point.x, point.z));
}

/** The ids of each closed outline of the sketch, following its lines. */
function outlineSegments(profile: SketchProfile) {
  const next = new Map(profile.segments.map((segment) => [segment.startId, segment]));
  const seen = new Set<string>();
  const outlines: Array<SketchProfile["segments"]> = [];
  for (const segment of profile.segments) {
    if (seen.has(segment.id)) continue;
    const ring: SketchProfile["segments"] = [];
    let current: SketchProfile["segments"][number] | undefined = segment;
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      ring.push(current);
      current = next.get(current.endId);
    }
    expect(current).toBe(segment);
    outlines.push(ring);
  }
  return outlines;
}

describe("sectionPointInFrame", () => {
  it("undoes projectSectionPoint on every axis", () => {
    const axes: SectionPlaneAxis[] = ["x", "y", "z"];
    for (const axis of axes) {
      const index = { x: 0, y: 1, z: 2 }[axis];
      const point: [number, number, number] = [3, -4, 7];
      point[index] = 2.5;
      expect(sectionPointInFrame(projectSectionPoint(point, axis), axis, 2.5)).toEqual(point.map((value) => value + 0));
    }
  });
});

describe("sectionSketchProfile", () => {
  it("lays a plate with a bore on the cut: a square of four lines and the bore as a true circle", () => {
    const axis = "z";
    const offset = 5;
    const workplane = sectionPlacementWorkplane({ axis, offset, flipped: false });
    const made = sectionSketchProfile(sliceMeshContours(plateWithBore(), axis, offset), axis, offset, null, workplane);
    expect(made.tooMany).toBe(false);
    expect(made.openLeftOut).toBe(0);
    expect(made.outlines).toBe(2);
    const profile = made.profile!;
    const outlines = outlineSegments(profile).sort((a, b) => a.length - b.length);
    expect(outlines.map((ring) => ring.length)).toEqual([4, 4]);
    const kinds = outlines.map((ring) => [...new Set(ring.map((segment) => segment.kind))].join());
    expect(kinds.sort()).toEqual(["bezier", "line"]);
    // Every point lies on the cut, and the bore's corners on its circle of 4 mm.
    for (const point of worldPoints(profile, workplane)) expect(point.z).toBeCloseTo(offset, 9);
    const bore = outlines.find((ring) => ring[0].kind === "bezier")!;
    for (const segment of bore) {
      const point = profile.points.find((candidate) => candidate.id === segment.startId)!;
      const world = placementWorkplanePoint(workplane, point.x, point.z);
      expect(Math.hypot(world.x, world.y)).toBeCloseTo(4, 3);
    }
    const square = outlines.find((ring) => ring[0].kind === "line")!;
    for (const segment of square) {
      const point = profile.points.find((candidate) => candidate.id === segment.startId)!;
      const world = placementWorkplanePoint(workplane, point.x, point.z);
      expect(Math.abs(world.x)).toBeCloseTo(10, 6);
      expect(Math.abs(world.y)).toBeCloseTo(10, 6);
    }
  });

  it("puts a cut of a turned section view where that plane lies in the world", () => {
    const frame = sectionFrameFrom({ x: 2, y: 3, z: -1 }, { x: 0.3, y: 0.2, z: 1 }, { x: 1, y: 0, z: 0 })!;
    const offset = 4;
    const workplane = sectionPlacementWorkplane({ axis: "y", offset, flipped: true, frame });
    const loops = sliceMeshContours(sectionMeshInFrame(plateWithBore(), frame), "y", offset);
    const made = sectionSketchProfile(loops, "y", offset, frame, workplane);
    expect(made.outlines).toBeGreaterThan(0);
    for (const point of worldPoints(made.profile!, workplane)) {
      const along = (point.x - frame.origin.x) * frame.yAxis.x + (point.y - frame.origin.y) * frame.yAxis.y + (point.z - frame.origin.z) * frame.yAxis.z;
      expect(along).toBeCloseTo(offset, 9);
    }
  });

  it("gives a half disc an arc and a line, with at least three steps", () => {
    const half = new THREE.Shape();
    half.moveTo(-6, 0);
    half.absarc(0, 0, 6, Math.PI, 0, true);
    half.lineTo(-6, 0);
    const mesh = meshFromGeometry(new THREE.ExtrudeGeometry(half, { depth: 8, bevelEnabled: false, curveSegments: 24 }));
    const workplane = sectionPlacementWorkplane({ axis: "z", offset: 4, flipped: false });
    const made = sectionSketchProfile(sliceMeshContours(mesh, "z", 4), "z", 4, null, workplane);
    expect(made.outlines).toBe(1);
    const [ring] = outlineSegments(made.profile!);
    expect(ring.length).toBeGreaterThanOrEqual(3);
    expect(ring.filter((segment) => segment.kind === "line")).toHaveLength(1);
    expect(ring.filter((segment) => segment.kind === "bezier").length).toBeGreaterThanOrEqual(2);
  });

  it("leaves out outlines that do not close", () => {
    const open: SectionLoop = { points: [{ u: 0, v: 0 }, { u: 5, v: 0 }, { u: 5, v: 5 }], closed: false };
    const made = sectionSketchProfile([open], "y", 0, null, sectionPlacementWorkplane({ axis: "y", offset: 0, flipped: false }));
    expect(made).toEqual({ profile: null, outlines: 0, openLeftOut: 1, tooMany: false });
  });

  it("refuses a cut with more lines than a sketch takes", () => {
    const squares: SectionLoop[] = Array.from({ length: MAX_SECTION_SKETCH_SEGMENTS / 4 + 1 }, (_, index) => ({
      closed: true,
      points: [{ u: index * 3, v: 0 }, { u: index * 3 + 1, v: 0 }, { u: index * 3 + 1, v: 1 }, { u: index * 3, v: 1 }],
    }));
    const made = sectionSketchProfile(squares, "y", 0, null, sectionPlacementWorkplane({ axis: "y", offset: 0, flipped: false }));
    expect(made.tooMany).toBe(true);
    expect(made.profile).toBeNull();
  });
});

describe("sketch from face (#2127)", () => {
  it("lays the outline and the bore of a clicked face onto that face, the bore as a true circle", () => {
    // The plate's top face lies at z = 10 and faces +z; the workplane a click on it gives.
    const workplane = placementWorkplaneFromSurface({ x: 3, y: -2, z: 10 }, { x: 0, y: 0, z: 1 }, { x: 1, y: 0, z: 0 }, false, true);
    const frame = sectionFrameFromWorkplane(workplane);
    expect(frame).not.toBeNull();
    const offset = -FACE_SKETCH_DEPTH;
    const loops = sliceMeshContours(sectionMeshInFrame(plateWithBore(), frame), "y", offset);
    const made = sectionSketchProfile(loops, "y", offset, frame, workplane);
    expect(made.outlines).toBe(2);
    expect(made.openLeftOut).toBe(0);
    const profile = made.profile!;
    const points = worldPoints(profile, workplane);
    // Every point lies on the face itself, not on the cut a hair below it.
    for (const point of points) expect(point.z).toBeCloseTo(10, 6);
    const corners = profile.points.map((point) => placementWorkplanePoint(workplane, point.x, point.z));
    expect(Math.min(...corners.map((point) => point.x))).toBeCloseTo(-10, 2);
    expect(Math.max(...corners.map((point) => point.y))).toBeCloseTo(10, 2);
    // The bore: every point of its outline 4 mm from the middle, on curves, not on a polygon's many lines.
    const outlines = outlineSegments(profile);
    const byId = new Map(profile.points.map((point) => [point.id, placementWorkplanePoint(workplane, point.x, point.z)]));
    const bore = outlines.find((ring) => ring.every((segment) => Math.hypot(byId.get(segment.startId)!.x, byId.get(segment.startId)!.y) < 5));
    expect(bore).toBeDefined();
    expect(bore!.length).toBeLessThanOrEqual(8);
    for (const segment of bore!) expect(Math.hypot(byId.get(segment.startId)!.x, byId.get(segment.startId)!.y)).toBeCloseTo(4, 2);
  });
});

describe("an outline of arcs only", () => {
  type Flat = [number, number];

  function arc(cx: number, cy: number, radius: number, from: number, sweep: number, steps = 24): Flat[] {
    return Array.from({ length: steps }, (_, step) => {
      const angle = from + (sweep * step) / steps;
      return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
    });
  }

  /** A Reuleaux triangle round the origin, its corners 10 mm from it: three arcs of 60 degrees, counter-clockwise. */
  function reuleaux(): Flat[] {
    const corners = [0, 1, 2].map((k): Flat => [10 * Math.cos(Math.PI / 2 + (k * 2 * Math.PI) / 3), 10 * Math.sin(Math.PI / 2 + (k * 2 * Math.PI) / 3)]);
    return corners.flatMap(([cx, cy], k) => {
      const [ax, ay] = corners[(k + 1) % 3];
      return arc(cx, cy, 10 * Math.sqrt(3), Math.atan2(ay - cy, ax - cx), Math.PI / 3);
    });
  }
  const REULEAUX_AREA = ((Math.PI - Math.sqrt(3)) / 2) * 300;

  /** Two circles of 10 mm, 12 mm apart, meet in a lens between (0, -8) and (0, 8). */
  function lens(): Flat[] {
    const half = Math.atan2(8, 6);
    return [...arc(-6, 0, 10, -half, 2 * half), ...arc(6, 0, 10, Math.PI - half, 2 * half)];
  }
  const LENS_AREA = 2 * (100 * Math.atan2(8, 6) - 48);

  /** An ellipse of 30 x 16 mm: a run of arcs, none of them a line. */
  function oval(): Flat[] {
    return Array.from({ length: 240 }, (_, step): Flat => [15 * Math.cos((step / 240) * Math.PI * 2), 8 * Math.sin((step / 240) * Math.PI * 2)]);
  }

  /** The area the sketch's first outline runs round, signed, and the longest step of its curves taken in 32 steps each. */
  function ringArea(profile: SketchProfile) {
    const byId = new Map(profile.points.map((point) => [point.id, point]));
    const [ring] = outlineSegments(profile);
    const polygon = ring.flatMap((segment) => {
      const from = byId.get(segment.startId)!;
      const to = byId.get(segment.endId)!;
      const first = segment.kind === "bezier" ? from.handleOut! : from;
      const second = segment.kind === "bezier" ? to.handleIn! : to;
      return Array.from({ length: 32 }, (_, step) => {
        const t = step / 32;
        const i = 1 - t;
        return {
          x: i ** 3 * from.x + 3 * i ** 2 * t * first.x + 3 * i * t ** 2 * second.x + t ** 3 * to.x,
          z: i ** 3 * from.z + 3 * i ** 2 * t * first.z + 3 * i * t ** 2 * second.z + t ** 3 * to.z,
        };
      });
    });
    return polygon.reduce((sum, point, index) => {
      const next = polygon[(index + 1) % polygon.length];
      return sum + point.x * next.z - next.x * point.z;
    }, 0) / 2;
  }

  it("runs round a Reuleaux triangle the same, clockwise or counter-clockwise, wherever the outline starts", () => {
    const loop = reuleaux();
    for (const points of [loop, [...loop].reverse()]) {
      for (const shift of [0, 7, 24, 40]) {
        const made = outlineSketchProfile([[...points.slice(shift), ...points.slice(0, shift)]]);
        expect(made.outlines).toBe(1);
        const profile = made.profile!;
        expect(profile.segments).toHaveLength(3);
        expect(profile.segments.every((segment) => segment.kind === "bezier")).toBe(true);
        expect(cadSketchRegions(profile)).toHaveLength(1);
        // Taken the wrong way round, the first arc left the outline crossing itself: half the area.
        expect(Math.abs(ringArea(profile))).toBeCloseTo(REULEAUX_AREA, 0);
      }
    }
  });

  it("keeps a lens of two arcs and an oval of many, both ways round", () => {
    for (const [loop, area] of [[lens(), LENS_AREA], [oval(), Math.PI * 15 * 8]] as const) {
      for (const points of [loop, [...loop].reverse()]) {
        for (const shift of [0, 34, 170]) {
          const turned = [...points.slice(shift % points.length), ...points.slice(0, shift % points.length)];
          const profile = outlineSketchProfile([turned]).profile!;
          expect(cadSketchRegions(profile)).toHaveLength(1);
          expect(Math.abs(ringArea(profile)) / area).toBeCloseTo(1, 2);
        }
      }
    }
  });

  it("cuts a plate with a Reuleaux hole, seen from either side of the cut", () => {
    const outline = new THREE.Shape([new THREE.Vector2(-30, -30), new THREE.Vector2(30, -30), new THREE.Vector2(30, 30), new THREE.Vector2(-30, 30)]);
    outline.holes.push(new THREE.Path(reuleaux().map(([x, y]) => new THREE.Vector2(x, y))));
    const mesh = meshFromGeometry(new THREE.ExtrudeGeometry(outline, { depth: 10, bevelEnabled: false }));
    const loops = sliceMeshContours(mesh, "z", 5);
    expect(loops).toHaveLength(2);
    const hole = loops.find((loop) => loop.points.length > 4)!;
    for (const flipped of [false, true]) {
      const workplane = sectionPlacementWorkplane({ axis: "z", offset: 5, flipped });
      const made = sectionSketchProfile([hole], "z", 5, null, workplane);
      expect(made.outlines).toBe(1);
      expect(made.profile!.segments).toHaveLength(3);
      expect(Math.abs(ringArea(made.profile!))).toBeCloseTo(REULEAUX_AREA, 0);
      const regions = cadSketchRegions(sectionSketchProfile(loops, "z", 5, null, workplane).profile!);
      expect(regions).toHaveLength(1);
      expect(regions[0].holes).toHaveLength(1);
    }
  });
});
