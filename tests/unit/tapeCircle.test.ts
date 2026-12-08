import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  axisLockedPoint,
  tapeLengthShift,
  circleOfEdgePoints,
  closedRoundEdge,
  cornerOnRoundEdge,
  perpendicularFootOnPlane,
  perpendicularFootOnSegment,
  perpendicularPointsOnCircle,
  resizedRoundEdge,
  pointAcrossCircle,
  pointOnCircle,
  roundArcsOfEdgePath,
  roundEdgeMeasure,
} from "@/lib/tapeCircle";
import { createSlotGeometry } from "@/lib/slotGeometry";
import { fastEdgesGeometry } from "@/lib/fastEdgesGeometry";
import { chainTapeLineSegments } from "@/components/workplane/viewportTape";

/** A ring of `count` points on a circle, as a display edge has them; `closed` repeats the first point at the end. */
function ring(center: THREE.Vector3, radius: number, count: number, closed = true, normal = new THREE.Vector3(0, 1, 0), span = Math.PI * 2) {
  const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal.clone().normalize());
  const points: THREE.Vector3[] = [];
  const steps = closed ? count : count - 1;
  for (let index = 0; index <= steps; index += 1) {
    const angle = (index / steps) * span;
    points.push(new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius).applyQuaternion(quaternion).add(center));
  }
  return points;
}

describe("the circle of an edge, for the diameter of a measurement (#308)", () => {
  it("finds the centre and radius of a ring", () => {
    const center = new THREE.Vector3(12, 5, -7);
    const circle = circleOfEdgePoints(ring(center, 15, 64));
    expect(circle).not.toBeNull();
    expect(circle!.center.distanceTo(center)).toBeCloseTo(0, 6);
    expect(circle!.radius).toBeCloseTo(15, 6);
    expect(Math.abs(circle!.normal.y)).toBeCloseTo(1, 6);
  });

  it("finds it on a tilted ring and on an arc as well", () => {
    const center = new THREE.Vector3(-3, 2, 9);
    const tilted = circleOfEdgePoints(ring(center, 8, 48, true, new THREE.Vector3(1, 2, 3)));
    expect(tilted!.center.distanceTo(center)).toBeCloseTo(0, 6);
    expect(tilted!.radius).toBeCloseTo(8, 6);
    const arc = circleOfEdgePoints(ring(center, 8, 24, false, new THREE.Vector3(0, 0, 1), Math.PI * 0.8));
    expect(arc!.center.distanceTo(center)).toBeCloseTo(0, 6);
    expect(arc!.radius).toBeCloseTo(8, 6);
  });

  it("says no for a straight edge, an ellipse and a path that leaves the plane", () => {
    const line = Array.from({ length: 10 }, (_, index) => new THREE.Vector3(index, 0, 0));
    expect(circleOfEdgePoints(line)).toBeNull();
    const ellipse = ring(new THREE.Vector3(), 10, 64).map((point) => new THREE.Vector3(point.x * 1.5, point.y, point.z));
    expect(circleOfEdgePoints(ellipse)).toBeNull();
    const helix = ring(new THREE.Vector3(), 10, 64).map((point, index) => new THREE.Vector3(point.x, index * 0.2, point.z));
    expect(circleOfEdgePoints(helix)).toBeNull();
    expect(circleOfEdgePoints(ring(new THREE.Vector3(), 10, 3, false))).toBeNull();
  });

  it("gives the point across the circle, which makes the exact diameter", () => {
    const center = new THREE.Vector3(12, 5, -7);
    const circle = circleOfEdgePoints(ring(center, 15, 64))!;
    const start = new THREE.Vector3(12 + 15 * Math.cos(1), 5, -7 + 15 * Math.sin(1));
    const across = pointAcrossCircle(circle, start)!;
    expect(across.distanceTo(start)).toBeCloseTo(30, 6);
    expect(across.clone().add(start).multiplyScalar(0.5).distanceTo(center)).toBeCloseTo(0, 6);
  });

  it("puts a point from the side of the polygon onto the true circle", () => {
    const polygon = ring(new THREE.Vector3(0, 3, 0), 15, 24);
    const circle = circleOfEdgePoints(polygon)!;
    // The middle of a side lies inside the circle by the sagitta.
    const middle = polygon[0].clone().add(polygon[1]).multiplyScalar(0.5);
    expect(middle.clone().sub(circle.center).length()).toBeLessThan(15 - 0.05);
    const placed = pointOnCircle(circle, middle);
    expect(placed.clone().sub(circle.center).length()).toBeCloseTo(15, 9);
    expect(placed.y).toBeCloseTo(3, 9);
    // Two such points across each other are exactly a diameter apart.
    const across = pointAcrossCircle(circle, placed)!;
    expect(across.distanceTo(placed)).toBeCloseTo(30, 9);
  });

  it("gives nothing when the first point is not on the circle", () => {
    const circle = circleOfEdgePoints(ring(new THREE.Vector3(), 15, 64))!;
    expect(pointAcrossCircle(circle, new THREE.Vector3(3, 0, 3))).toBeNull();
  });
});

describe("perpendicular snapping and axis locking for the tape measure (#589)", () => {
  it("finds the perpendicular foot on an opposing edge segment", () => {
    const from = new THREE.Vector3(4, 3, -5);
    const a = new THREE.Vector3(0, 3, 10);
    const b = new THREE.Vector3(20, 3, 10);
    const foot = perpendicularFootOnSegment(from, a, b);
    expect(foot).not.toBeNull();
    expect(foot!.point.x).toBeCloseTo(4, 9);
    expect(foot!.point.y).toBeCloseTo(3, 9);
    expect(foot!.point.z).toBeCloseTo(10, 9);
    expect(foot!.amount).toBeCloseTo(0.2, 9);
    // The measurement line meets the edge at a right angle.
    expect(foot!.point.clone().sub(from).dot(b.clone().sub(a))).toBeCloseTo(0, 9);
  });

  it("returns null when the perpendicular foot falls outside the segment or on the start point itself", () => {
    const a = new THREE.Vector3(0, 0, 10);
    const b = new THREE.Vector3(20, 0, 10);
    expect(perpendicularFootOnSegment(new THREE.Vector3(-2, 0, 0), a, b)).toBeNull();
    expect(perpendicularFootOnSegment(new THREE.Vector3(25, 0, 0), a, b)).toBeNull();
    expect(perpendicularFootOnSegment(new THREE.Vector3(8, 0, 10), a, b)).toBeNull();
  });

  it("finds the perpendicular foot on an opposing face plane, including tilted faces", () => {
    const from = new THREE.Vector3(2, 7, -4);
    const foot = perpendicularFootOnPlane(from, new THREE.Vector3(15, 0, 99), new THREE.Vector3(1, 0, 0));
    expect(foot).not.toBeNull();
    expect(foot!.x).toBeCloseTo(15, 9);
    expect(foot!.y).toBeCloseTo(7, 9);
    expect(foot!.z).toBeCloseTo(-4, 9);
    expect(foot!.distanceTo(from)).toBeCloseTo(13, 9);

    // A start point that already lies in the plane has no perpendicular line to it.
    expect(perpendicularFootOnPlane(new THREE.Vector3(15, 7, -4), new THREE.Vector3(15, 0, 0), new THREE.Vector3(1, 0, 0))).toBeNull();
  });

  it("finds the radial near and far points on a circular edge from an outside or offset point", () => {
    const circle = circleOfEdgePoints(ring(new THREE.Vector3(0, 0, 0), 10, 64))!;
    // From an outer wall at x = 25, the radial points on the hole rim are at x = 10 and x = -10.
    const points = perpendicularPointsOnCircle(circle, new THREE.Vector3(25, 0, 0));
    expect(points).toHaveLength(2);
    expect(points[0].distanceTo(new THREE.Vector3(10, 0, 0))).toBeCloseTo(0, 6);
    expect(points[1].distanceTo(new THREE.Vector3(-10, 0, 0))).toBeCloseTo(0, 6);
    // From a point on the upper rim of a hole to the lower rim directly below it, only the point directly below is kept.
    const bottomCircle = circleOfEdgePoints(ring(new THREE.Vector3(0, 0, 0), 10, 64))!;
    const fromTopRim = new THREE.Vector3(10, 12, 0);
    const bottomPoints = perpendicularPointsOnCircle(bottomCircle, fromTopRim);
    expect(bottomPoints[0].distanceTo(new THREE.Vector3(10, 0, 0))).toBeCloseTo(0, 6);
  });

  it("locks a measurement along a face or the workplane to the dominant axis when Shift is held", () => {
    const from = new THREE.Vector3(10, 2, 3);
    const verticalWallNormal = new THREE.Vector3(1, 0, 0);
    const upWall = axisLockedPoint(from, new THREE.Vector3(10, 18, 5.4), verticalWallNormal);
    expect(upWall.x).toBeCloseTo(10, 9);
    expect(upWall.y).toBeCloseTo(18, 9);
    expect(upWall.z).toBeCloseTo(3, 9);

    const acrossWall = axisLockedPoint(from, new THREE.Vector3(10, 2.8, 25), verticalWallNormal);
    expect(acrossWall.x).toBeCloseTo(10, 9);
    expect(acrossWall.y).toBeCloseTo(2, 9);
    expect(acrossWall.z).toBeCloseTo(25, 9);
  });
});


describe("a typed tape length (#823, #963)", () => {
  // The edge of a box at x = 40, the left edge of a hole at x = 60: 20 mm apart.
  const edge = new THREE.Vector3(40, 0, 10);
  const hole = new THREE.Vector3(60, 0, 10);

  it("moves the body at the second point closer or further along the line", () => {
    expect(tapeLengthShift(edge, hole, 5, true)!.distanceTo(new THREE.Vector3(-15, 0, 0))).toBeLessThan(1e-9);
    expect(tapeLengthShift(edge, hole, 30, true)!.distanceTo(new THREE.Vector3(10, 0, 0))).toBeLessThan(1e-9);
  });

  it("takes it past the first point for a negative length, into the box", () => {
    const shift = tapeLengthShift(edge, hole, -5, true)!;
    expect(hole.clone().add(shift).distanceTo(new THREE.Vector3(35, 0, 10))).toBeLessThan(1e-9);
  });

  it("moves the body at the first point the other way when that one moves", () => {
    const shift = tapeLengthShift(edge, hole, -5, false)!;
    expect(edge.clone().add(shift).distanceTo(new THREE.Vector3(65, 0, 10))).toBeLessThan(1e-9);
  });

  it("gives no direction for two points on top of each other", () => {
    expect(tapeLengthShift(edge, edge.clone(), 5, true)).toBeNull();
  });
});

// A click on a whole round edge gives its diameter, on an arc its radius (asked for in the Facebook group).
describe("roundEdgeMeasure", () => {
  const ring = (radius: number, sides: number, closed: boolean, upTo = Math.PI * 2) => {
    const count = closed ? sides + 1 : sides;
    return Array.from({ length: count }, (_, index) => {
      const angle = (upTo * (index % sides)) / sides;
      return new THREE.Vector3(3 + radius * Math.cos(angle), 7, -2 + radius * Math.sin(angle));
    });
  };

  it("measures a full circle as its diameter, closed or one side short", () => {
    for (const closed of [true, false]) {
      const measure = roundEdgeMeasure(ring(6, 48, closed))!;
      expect(measure.full).toBe(true);
      expect(measure.diameter).toBeCloseTo(12, 6);
      expect(measure.radius).toBeCloseTo(6, 6);
      expect(measure.length).toBeCloseTo(48 * 2 * 6 * Math.sin(Math.PI / 48), 6);
    }
  });

  it("measures an arc as its radius", () => {
    const quarter = Array.from({ length: 13 }, (_, index) => {
      const angle = (Math.PI / 2) * (index / 12);
      return new THREE.Vector3(4 * Math.cos(angle), 0, 4 * Math.sin(angle));
    });
    const measure = roundEdgeMeasure(quarter)!;
    expect(measure.full).toBe(false);
    expect(measure.radius).toBeCloseTo(4, 6);
  });

  it("has nothing to say about a straight edge", () => {
    expect(roundEdgeMeasure([0, 1, 2, 3, 4].map((x) => new THREE.Vector3(x, 0, 0)))).toBeNull();
  });
});

describe("a corner on a cylinder's rim gives way to the rim (Making Layers, 1.142.0)", () => {
  // The top rim of a cylinder with 100 sides, 20 mm across: each of its side lines ends on one of the rim's points.
  const rim = ring(new THREE.Vector3(0, 20, 0), 10, 100);

  it("knows the rim as a closed round edge and the end of a side line as lying on it", () => {
    const edge = closedRoundEdge(rim);
    expect(edge).not.toBeNull();
    const sideLineEnd = rim[37].clone();
    expect(cornerOnRoundEdge(sideLineEnd, edge!)).toBe(true);
  });

  it("keeps a real corner apart: off the rim, or on an arc that is not a whole circle", () => {
    const edge = closedRoundEdge(rim)!;
    expect(cornerOnRoundEdge(new THREE.Vector3(10, 0, 0), edge)).toBe(false);
    expect(cornerOnRoundEdge(new THREE.Vector3(10.2, 20, 0), edge)).toBe(false);
    const arc = ring(new THREE.Vector3(0, 0, 0), 5, 20, false, new THREE.Vector3(0, 1, 0), Math.PI / 2);
    expect(closedRoundEdge(arc)).toBeNull();
    // A straight edge, as a box has them (the tape splits edges at corners, so a box's outline never comes as one).
    expect(closedRoundEdge([new THREE.Vector3(0, 0, 0), new THREE.Vector3(5, 0, 0), new THREE.Vector3(10, 0, 0), new THREE.Vector3(15, 0, 0), new THREE.Vector3(20, 0, 0)])).toBeNull();
  });
});

describe("a measured round edge whose body made it wider or narrower (Discussion #2213)", () => {
  const middle = new THREE.Vector3(10, 3, -5);
  const old = ring(middle, 2, 48);

  it("finds the circle round the same middle in the same plane, not the hole's other rim or the next hole", () => {
    const wider = ring(middle, 2.1, 40);
    const paths = [ring(middle.clone().setY(0), 2.1, 40), ring(middle.clone().setX(20), 2.1, 40), wider];
    expect(resizedRoundEdge(old, paths)?.points).toBe(wider);
    // The only circle there counts however much it grew: the hole's diameter can be dragged far.
    expect(resizedRoundEdge(old, [ring(middle, 6, 64)])?.circle.radius).toBeCloseTo(6);
  });

  it("takes the clearly nearer of two rims round one middle, and none when it cannot tell", () => {
    const bore = ring(middle, 2.2, 48);
    expect(resizedRoundEdge(old, [ring(middle, 8, 64), bore])?.points).toBe(bore);
    expect(resizedRoundEdge(old, [ring(middle, 1.7, 48), ring(middle, 2.35, 48)])).toBeNull();
    expect(resizedRoundEdge(old, [ring(middle, 6, 64), ring(middle, 11, 64)])).toBeNull();
  });

  it("gives up when the hole moved, tipped or is gone, and for an arc", () => {
    expect(resizedRoundEdge(old, [ring(middle.clone().setX(10.5), 2.1, 48)])).toBeNull();
    expect(resizedRoundEdge(old, [ring(middle, 2.1, 48, true, new THREE.Vector3(1, 1, 0))])).toBeNull();
    expect(resizedRoundEdge(old, [])).toBeNull();
    expect(resizedRoundEdge(ring(middle, 2, 24, false, new THREE.Vector3(0, 1, 0), Math.PI), [ring(middle, 2.1, 48)])).toBeNull();
  });
});

describe("the round stretches of an edge, for Point to point (Discussion #2497)", () => {
  /** The outline of a capsule seen from above, at height 10: two half circles joined by straight sides, closed. */
  const capsuleOutline = (half: number, radius: number, steps: number, smallRadius = radius) => {
    const points: THREE.Vector3[] = [new THREE.Vector3(-half, 10, -smallRadius)];
    for (let step = 0; step <= steps; step += 1) {
      const angle = -Math.PI / 2 + (step / steps) * Math.PI;
      points.push(new THREE.Vector3(half + Math.cos(angle) * radius, 10, Math.sin(angle) * radius));
    }
    for (let step = 0; step <= steps; step += 1) {
      const angle = Math.PI / 2 + (step / steps) * Math.PI;
      points.push(new THREE.Vector3(-half + Math.cos(angle) * smallRadius, 10, Math.sin(angle) * smallRadius));
    }
    return points;
  };

  it("finds the middle of each end of a capsule", () => {
    const arcs = roundArcsOfEdgePath(capsuleOutline(10, 10, 24));
    expect(arcs).toHaveLength(2);
    const centres = arcs.map((arc) => arc.center.x).sort((a, b) => a - b);
    expect(centres[0]).toBeCloseTo(-10, 4);
    expect(centres[1]).toBeCloseTo(10, 4);
    arcs.forEach((arc) => {
      expect(arc.center.y).toBeCloseTo(10, 4);
      expect(arc.center.z).toBeCloseTo(0, 4);
      expect(arc.radius).toBeCloseTo(10, 4);
    });
  });

  it("finds both ends where they are of unequal size", () => {
    const arcs = roundArcsOfEdgePath(capsuleOutline(10, 10, 24, 4));
    expect(arcs.map((arc) => Math.round(arc.radius * 1000) / 1000).sort((a, b) => a - b)).toEqual([4, 10]);
  });

  it("finds no arc in a rectangle or a hexagon, whose corners lie on a circle too", () => {
    const rectangle = [[-5, -3], [5, -3], [5, 3], [-5, 3], [-5, -3]].map(([x, z]) => new THREE.Vector3(x, 0, z));
    expect(roundArcsOfEdgePath(rectangle)).toEqual([]);
    expect(roundArcsOfEdgePath(ring(new THREE.Vector3(), 5, 6))).toEqual([]);
    expect(roundArcsOfEdgePath([new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(2, 0, 0), new THREE.Vector3(3, 0, 0)])).toEqual([]);
  });

  it("finds each end once, wherever a closed outline begins (Antigravity on #2497)", () => {
    for (const steps of [4, 6, 12]) {
      const ring = capsuleOutline(10, 10, steps);
      for (let start = 0; start < ring.length; start += 1) {
        const turned = [...ring.slice(start), ...ring.slice(0, start)];
        turned.push(turned[0].clone());
        const centres = roundArcsOfEdgePath(turned).map((arc) => Math.round(arc.center.x)).sort((a, b) => a - b);
        expect(centres, `steps ${steps}, start ${start}`).toEqual([-10, 10]);
      }
    }
  });

  it("finds the ends of coarse capsules from their drawn edges", () => {
    for (const sides of [8, 10, 12, 16, 18, 24, 48]) {
      const geometry = createSlotGeometry({ width: 40, depth: 20, height: 10, sides });
      const edges = fastEdgesGeometry(geometry, 25).getAttribute("position");
      const segments: Array<[THREE.Vector3, THREE.Vector3]> = [];
      for (let index = 0; index + 1 < edges.count; index += 2) {
        segments.push([new THREE.Vector3().fromBufferAttribute(edges, index), new THREE.Vector3().fromBufferAttribute(edges, index + 1)]);
      }
      const arcs = chainTapeLineSegments(segments, 47).flatMap((path) => (roundEdgeMeasure(path)?.full ? [] : roundArcsOfEdgePath(path)));
      // Two ends, at the top and at the bottom.
      expect(arcs, `sides ${sides}`).toHaveLength(4);
      arcs.forEach((arc) => {
        expect(Math.abs(arc.center.x)).toBeCloseTo(10, 3);
        expect(arc.center.z).toBeCloseTo(0, 3);
      });
    }
  });

  it("finds a tilted arc far from the origin", () => {
    const normal = new THREE.Vector3(0.3, 1, 0.4).normalize();
    const centre = new THREE.Vector3(120, 30, -80);
    const arcs = roundArcsOfEdgePath(ring(centre, 6, 9, false, normal, Math.PI / 2));
    expect(arcs).toHaveLength(1);
    expect(arcs[0].center.distanceTo(centre)).toBeLessThan(1e-4);
  });
});
