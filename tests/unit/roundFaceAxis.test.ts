import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { concentricMotion } from "@/lib/mateFaces";
import { roundFaceNear, roundFaceTriangles } from "@/lib/roundFaceAxis";
import { createRoundedBoxGeometry } from "@/lib/roundedBoxGeometry";
import { createSlotGeometry } from "@/lib/slotGeometry";

type Profile = [radius: number, along: number][];

/**
 * World-space triangles of a body turned about an axis: each step of the
 * profile (radius, height along the axis) becomes a ring of `sides` quads.
 */
function lathe(profile: Profile, sides: number, centre: THREE.Vector3, axis: THREE.Vector3) {
  const up = axis.clone().normalize();
  const u = new THREE.Vector3().crossVectors(up, Math.abs(up.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
  const v = new THREE.Vector3().crossVectors(up, u);
  const at = (radius: number, along: number, step: number) => {
    const angle = (step / sides) * Math.PI * 2;
    return centre.clone()
      .addScaledVector(u, Math.cos(angle) * radius)
      .addScaledVector(v, Math.sin(angle) * radius)
      .addScaledVector(up, along);
  };
  const positions: number[] = [];
  const rings: number[] = [];
  for (let ring = 0; ring + 1 < profile.length; ring += 1) {
    rings.push(positions.length / 9);
    const [r0, a0] = profile[ring];
    const [r1, a1] = profile[ring + 1];
    for (let step = 0; step < sides; step += 1) {
      const p00 = at(r0, a0, step);
      const p01 = at(r0, a0, step + 1);
      const p10 = at(r1, a1, step);
      const p11 = at(r1, a1, step + 1);
      positions.push(...p00.toArray(), ...p01.toArray(), ...p11.toArray());
      positions.push(...p00.toArray(), ...p11.toArray(), ...p10.toArray());
    }
  }
  return { positions: new Float64Array(positions), rings };
}

const expectSameLine = (direction: { x: number; y: number; z: number }, axis: THREE.Vector3) => {
  expect(Math.abs(new THREE.Vector3(direction.x, direction.y, direction.z).dot(axis.clone().normalize()))).toBeCloseTo(1, 6);
};

describe("finding the axis of a round face", () => {
  it("reads axis, centre and radius of a hole far from the origin and tilted", () => {
    const axis = new THREE.Vector3(0.3, 1, -0.2).normalize();
    const centre = new THREE.Vector3(120, 40, -75);
    const { positions } = lathe([[2.5, 0], [2.5, 8]], 48, centre, axis);
    const found = roundFaceTriangles(positions, 7);
    expect(found).not.toBeNull();
    expect(found!.triangles).toHaveLength(96);
    expectSameLine(found!.axis.direction, axis);
    expect(found!.axis.radius).toBeCloseTo(2.5, 6);
    // Half way along the wall, on the axis.
    const middle = centre.clone().addScaledVector(axis, 4);
    expect(found!.axis.point.x).toBeCloseTo(middle.x, 5);
    expect(found!.axis.point.y).toBeCloseTo(middle.y, 5);
    expect(found!.axis.point.z).toBeCloseTo(middle.z, 5);
  });

  it("stops at a chamfer and a flat rim and still finds the axis", () => {
    const axis = new THREE.Vector3(0, 1, 0);
    // Hole wall 0..6, a 45° chamfer up to 7, then the flat top out to radius 10.
    const { positions, rings } = lathe([[3, 0], [3, 6], [4, 7], [10, 7]], 32, new THREE.Vector3(5, 0, 5), axis);
    const found = roundFaceTriangles(positions, 3);
    expect(found).not.toBeNull();
    expect(found!.triangles.every((triangle) => triangle < rings[1])).toBe(true);
    expect(found!.triangles).toHaveLength(64);
    expect(found!.axis.radius).toBeCloseTo(3, 6);
    expect(found!.axis.point.x).toBeCloseTo(5, 6);
    expect(found!.axis.point.z).toBeCloseTo(5, 6);
    expect(found!.axis.point.y).toBeCloseTo(3, 6);
  });

  it("works on a coarse hole of eight sides", () => {
    const axis = new THREE.Vector3(1, 0, 0);
    const { positions } = lathe([[4, 0], [4, 2]], 8, new THREE.Vector3(0, 10, 0), axis);
    const found = roundFaceTriangles(positions, 0);
    expect(found).not.toBeNull();
    expectSameLine(found!.axis.direction, axis);
    expect(found!.axis.point.y).toBeCloseTo(10, 6);
  });

  it("refuses a flat face", () => {
    const { positions } = lathe([[0, 5], [10, 5]], 32, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
    expect(roundFaceTriangles(positions, 4)).toBeNull();
  });

  it("refuses a cone, whose normals do not stand square to one axis", () => {
    const { positions } = lathe([[2, 0], [8, 6]], 32, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
    expect(roundFaceTriangles(positions, 4)).toBeNull();
  });

  // Strips along z over a profile in x and y, the outward side up.
  const strips = (profile: [x: number, y: number][], length: number) => new Float64Array(profile.slice(1).flatMap(([x1, y1], index) => {
    const [x0, y0] = profile[index];
    return [x0, y0, 0, x0, y0, length, x1, y1, length, x0, y0, 0, x1, y1, length, x1, y1, 0];
  }));

  it("refuses a flat floor with small tilted faces at its rim (Issue #2060)", () => {
    // A floor of many facets with a 30-degree flank at one edge: the circle through it has a huge radius, and one
    // percent of that is far more than the flank is high.
    const floor: [number, number][] = Array.from({ length: 41 }, (_, step) => [step * 2 - 40, 0]);
    const positions = strips([[-41, 0.577], ...floor, [41, 0.577]], 80);
    for (let triangle = 0; triangle < positions.length / 9; triangle += 1) expect(roundFaceTriangles(positions, triangle)).toBeNull();
  });

  it("still reads a shallow arc of a large radius, with corners rounded to a hundredth of its depth", () => {
    // Radius 500, 12 degrees of it: 2.7 mm deep.
    const arc = Array.from({ length: 25 }, (_, step): [number, number] => {
      const angle = (((step / 24) * 12 - 6) * Math.PI) / 180;
      return [Math.sin(angle) * 500, Math.cos(angle) * 500 - 500 + (step % 2 ? 0.02 : -0.02)];
    });
    const found = roundFaceTriangles(strips(arc, 30), 20);
    expect(found).not.toBeNull();
    expect(found!.axis.radius).toBeGreaterThan(480);
    expect(found!.axis.radius).toBeLessThan(520);
    expect(found!.triangles).toHaveLength(48);
  });

  it("finds a hole's wall from a point on its axis, past the closer faces of a thin plate", () => {
    // A hole of radius 6 through a 1 mm plate: the flat faces lie 0.5 mm from the point, the wall 6 mm.
    const { positions } = lathe([[20, 0], [6, 0], [6, 1], [20, 1]], 40, new THREE.Vector3(30, 0, 30), new THREE.Vector3(0, 1, 0));
    const vertices: number[][] = [];
    const faces: number[][] = [];
    for (let offset = 0; offset < positions.length; offset += 9) {
      const first = vertices.length;
      for (let corner = 0; corner < 9; corner += 3) vertices.push([positions[offset + corner], positions[offset + corner + 1], positions[offset + corner + 2]]);
      faces.push([first, first + 1, first + 2]);
    }
    const axis = roundFaceNear({ vertices, faces }, { x: 30, y: 0.5, z: 30 });
    expect(axis).not.toBeNull();
    expect(axis!.radius).toBeCloseTo(6, 6);
    expect(axis!.point.x).toBeCloseTo(30, 6);
    expect(axis!.point.z).toBeCloseTo(30, 6);
    // A point out on the flat plate belongs to no round face, even with the hole a few millimetres off.
    expect(roundFaceNear({ vertices, faces }, { x: 47, y: 1, z: 30 })).toBeNull();
  });
});

describe("the round end of a capsule (Discussion #2497)", () => {
  /** World-space triangles of a capsule, turned about the upright axis and moved. */
  const capsule = (width: number, depth: number, turn: number, at: THREE.Vector3, slotEndRatio?: number) => {
    const geometry = createSlotGeometry({ width, depth, height: 10, sides: 48, slotEndRatio }).toNonIndexed();
    geometry.applyMatrix4(new THREE.Matrix4().makeRotationY(turn).setPosition(at));
    return geometry.getAttribute("position").array as Float32Array;
  };
  /** The upright wall triangle whose middle lies nearest a point, at half height. */
  const wallNear = (positions: ArrayLike<number>, x: number, z: number) => {
    let best = -1;
    let bestDistance = Infinity;
    for (let triangle = 0; triangle < positions.length / 9; triangle += 1) {
      const o = triangle * 9;
      const ys = [positions[o + 1], positions[o + 4], positions[o + 7]];
      if (Math.max(...ys) - Math.min(...ys) < 1) continue;
      const distance = Math.hypot((positions[o] + positions[o + 3] + positions[o + 6]) / 3 - x, (positions[o + 2] + positions[o + 5] + positions[o + 8]) / 3 - z);
      if (distance < bestDistance) { best = triangle; bestDistance = distance; }
    }
    return best;
  };

  it("finds the axis of each end, not of the straight sides beside it", () => {
    const positions = capsule(40, 20, 0, new THREE.Vector3());
    const right = roundFaceTriangles(positions, wallNear(positions, 20, 0));
    expect(right).not.toBeNull();
    expectSameLine(right!.axis.direction, new THREE.Vector3(0, 1, 0));
    expect(right!.axis.radius).toBeCloseTo(10, 3);
    expect(right!.axis.point.x).toBeCloseTo(10, 3);
    expect(right!.axis.point.z).toBeCloseTo(0, 3);
    const left = roundFaceTriangles(positions, wallNear(positions, -20, 0));
    expect(left!.axis.point.x).toBeCloseTo(-10, 3);
    // A straight side is no round face.
    expect(roundFaceTriangles(positions, wallNear(positions, 0, 10))).toBeNull();
  });

  it("finds the end of a turned capsule far from the origin, and both ends of one with unequal ends", () => {
    const turn = 0.6;
    const at = new THREE.Vector3(30, 0, -12);
    const positions = capsule(40, 20, turn, at);
    const end = new THREE.Vector3(10, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn).add(at);
    const tip = new THREE.Vector3(20, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn).add(at);
    const found = roundFaceTriangles(positions, wallNear(positions, tip.x, tip.z));
    expect(found!.axis.point.x).toBeCloseTo(end.x, 3);
    expect(found!.axis.point.z).toBeCloseTo(end.z, 3);
    expect(found!.axis.radius).toBeCloseTo(10, 3);

    const tapered = capsule(40, 20, 0, new THREE.Vector3(), 0.5);
    const ends = [roundFaceTriangles(tapered, wallNear(tapered, 20, 0)), roundFaceTriangles(tapered, wallNear(tapered, -20, 0))];
    expect(ends.every(Boolean)).toBe(true);
    const radii = ends.map((entry) => entry!.axis.radius).sort((a, b) => a - b);
    expect(radii[1] / radii[0]).toBeCloseTo(2, 1);
  });

  it("finds both ends of coarse capsules, whose straight sides are only a few facets wide (Antigravity on #2497)", () => {
    for (const [sides, width] of [[8, 40], [12, 35], [16, 30], [32, 24]] as const) {
      const coarse = createSlotGeometry({ width, depth: 20, height: 10, sides }).toNonIndexed().getAttribute("position").array as Float32Array;
      for (const end of [1, -1]) {
        const found = roundFaceTriangles(coarse, wallNear(coarse, end * width / 2, 0));
        expect(found, `sides ${sides}, width ${width}, end ${end}`).not.toBeNull();
        expect(found!.axis.point.x).toBeCloseTo(end * (width / 2 - 10), 3);
        expect(found!.axis.point.z).toBeCloseTo(0, 3);
      }
    }
    const tapered = createSlotGeometry({ width: 40, depth: 20, height: 10, sides: 8, slotEndRatio: 0.75 }).toNonIndexed().getAttribute("position").array as Float32Array;
    expect(roundFaceTriangles(tapered, wallNear(tapered, 20, 0))).not.toBeNull();
    expect(roundFaceTriangles(tapered, wallNear(tapered, -20, 0))).not.toBeNull();
  });

  it("finds the corners of a box with large rounded corners and the ends of capsules with short straight sides (Antigravity on #2497)", () => {
    for (const [size, radius] of [[20, 8.8], [20, 9.4], [40, 18], [100, 44], [100, 47]] as const) {
      const box = createRoundedBoxGeometry({ width: size, depth: size, height: 10, cornerFillet: radius, topBottomFillet: 0 }).toNonIndexed().getAttribute("position").array as Float32Array;
      const centre = size / 2 - radius;
      const found = roundFaceTriangles(box, wallNear(box, centre + radius * Math.SQRT1_2, centre + radius * Math.SQRT1_2));
      expect(found, `box ${size}, radius ${radius}`).not.toBeNull();
      expect(found!.axis.point.x).toBeCloseTo(centre, 2);
      expect(found!.axis.point.z).toBeCloseTo(centre, 2);
    }
    for (const [sides, depth, straight] of [[undefined, 100, 2.5], [undefined, 100, 3], [12, 20, 2], [16, 20, 3], [24, 20, 2]] as const) {
      const width = depth + straight;
      const slot = createSlotGeometry({ width, depth, height: 10, sides }).toNonIndexed().getAttribute("position").array as Float32Array;
      const found = roundFaceTriangles(slot, wallNear(slot, width / 2, 0));
      expect(found, `sides ${sides}, depth ${depth}, straight ${straight}`).not.toBeNull();
      expect(found!.axis.point.x).toBeCloseTo(straight / 2, 2);
    }
  });

  it("leaves a narrow flat face that runs on from a round end out of it (Antigravity on #2497)", () => {
    for (const length of [0.4, 0.6, 0.8]) {
      // Half a circle of radius 10 in 24 sides, a flat face of the given length on as a tangent, then a long side bent
      // by a degree, which the round face is grown into, and a box around.
      const outline: [number, number][] = [
        ...arc(0, 0, 10, -90, 90, 24), [-length, 10], [-length - 30, 10 - 30 * Math.tan(Math.PI / 180)], [-length - 30, -20], [0, -20], [0, -10],
      ];
      outline.push(outline[0]);
      const positions = strips(outline, 10);
      const found = roundFaceTriangles(positions, sideTriangle(12));
      expect(found, `length ${length}`).not.toBeNull();
      expect(found!.axis.radius).toBeCloseTo(10, 3);
      expect(found!.triangles).not.toContain(sideTriangle(24));
    }
  });

  /** Corners of an outline in x and y, closed: an arc of `steps` sides about a centre from one angle to another, in degrees. */
  const arc = (cx: number, cy: number, radius: number, from: number, to: number, steps: number): [number, number][] =>
    Array.from({ length: steps + 1 }, (_, step) => {
      const angle = ((from + ((to - from) * step) / steps) * Math.PI) / 180;
      return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
    });
  /** Strips along z over a closed profile in x and y, two triangles for each side. */
  const strips = (profile: [x: number, y: number][], length: number) => new Float64Array(profile.slice(1).flatMap(([x1, y1], index) => {
    const [x0, y0] = profile[index];
    return [x0, y0, 0, x0, y0, length, x1, y1, length, x0, y0, 0, x1, y1, length, x1, y1, 0];
  }));
  /** The strip triangles' index of the side from corner `index` of a profile to the next. */
  const sideTriangle = (index: number) => index * 2;

  it("finds a rounded corner of a box, also with three facets", () => {
    // Two facets are not enough: they are two strips beside a flat face, as a double chamfer is (Discussion #2338).
    for (const steps of [3, 6]) {
      const outline: [number, number][] = [
        ...arc(2, 2, 3, 0, 90, steps), ...arc(-2, 2, 3, 90, 180, steps), ...arc(-2, -2, 3, 180, 270, steps), ...arc(2, -2, 3, 270, 360, steps),
      ];
      outline.push(outline[0]);
      const positions = strips(outline, 10);
      const found = roundFaceTriangles(positions, sideTriangle(Math.floor(steps / 2)));
      expect(found, `steps ${steps}`).not.toBeNull();
      expect(found!.axis.point.x).toBeCloseTo(2, 3);
      expect(found!.axis.point.y).toBeCloseTo(2, 3);
      expect(found!.axis.radius).toBeCloseTo(3, 3);
      // A flat side of it is no round face.
      expect(roundFaceTriangles(positions, sideTriangle(steps))).toBeNull();
    }
  });

  it("tells apart two rounded corners that face the same way (Antigravity on #2497)", () => {
    // A step: corner A at the lower right, an inner fillet, corner B at the upper right, both turning from 0 to 90 degrees.
    const outline: [number, number][] = [
      [0, 0], [40, 0], ...arc(36, 16, 4, 0, 90, 6), ...arc(24, 24, 4, 270, 180, 6), ...arc(16, 36, 4, 0, 90, 6), [0, 40], [0, 0],
    ];
    const positions = strips(outline, 10);
    const cornerA = roundFaceTriangles(positions, sideTriangle(2 + 2));
    expect(cornerA).not.toBeNull();
    expect(cornerA!.axis.point.x).toBeCloseTo(36, 3);
    expect(cornerA!.axis.point.y).toBeCloseTo(16, 3);
    const cornerB = roundFaceTriangles(positions, sideTriangle(2 + 7 + 7 + 2));
    expect(cornerB!.axis.point.x).toBeCloseTo(16, 3);
    expect(cornerB!.axis.point.y).toBeCloseTo(36, 3);
  });

  it("finds a round end with narrow facets where it meets the straight sides", () => {
    // The end turns 3, 29, 29, 29, 29, 29, 29 and 3 degrees, as a tessellation may cut it.
    const turns = [3, 29, 29, 29, 29, 29, 29, 3];
    const end: [number, number][] = [[10, -10]];
    let angle = -90;
    for (const turn of turns) {
      angle += turn;
      end.push([10 + 10 * Math.cos((angle * Math.PI) / 180), 10 * Math.sin((angle * Math.PI) / 180)]);
    }
    const outline: [number, number][] = [[-10, -10], ...end, [-10, 10], [-10, -10]];
    const positions = strips(outline, 10);
    for (let side = 1; side <= turns.length; side += 1) {
      const found = roundFaceTriangles(positions, sideTriangle(side));
      expect(found, `side ${side}`).not.toBeNull();
      expect(found!.axis.point.x).toBeCloseTo(10, 3);
      expect(found!.axis.point.y).toBeCloseTo(0, 3);
    }
  });

  it("finds no round face on an ellipse or a box with chamfered edges (Antigravity on #2497)", () => {
    const walls = (geometry: THREE.BufferGeometry) => {
      const positions = geometry.toNonIndexed().getAttribute("position").array as Float32Array;
      const sides: number[] = [];
      for (let triangle = 0; triangle < positions.length / 9; triangle += 1) {
        const o = triangle * 9;
        const ys = [positions[o + 1], positions[o + 4], positions[o + 7]];
        if (Math.max(...ys) - Math.min(...ys) > 1) sides.push(triangle);
      }
      return { positions, sides };
    };
    // Stretched cylinders only: a squashed prism of six or seven sides is taken for round as it was before the round part
    // was looked for, by the whole face, not by a part of it.
    for (const [segments, stretch] of [[32, 1.5], [48, 1.5], [64, 2], [20, 2], [24, 2], [32, 2.5], [48, 3], [64, 4], [80, 1.8], [96, 1.5], [96, 4], [128, 3.5]] as const) {
      const { positions, sides } = walls(new THREE.CylinderGeometry(10, 10, 10, segments).rotateY(Math.PI / 6).scale(stretch, 1, 1));
      const hits = sides.filter((triangle) => roundFaceTriangles(positions, triangle));
      expect(hits, `${segments} sides stretched ${stretch}`).toEqual([]);
    }
    // Even chamfers only, the second number along the short side: uneven ones are taken for round as they were before the
    // round part was looked for, by the whole face, not by a part of it.
    for (const [c, d] of [[2.5, 2.5], [2.8, 2.8], [3, 3], [3.2, 3.2], [3.5, 3.5]]) {
      const outline: [number, number][] = [[-20 + c, -5], [20 - c, -5], [20, -5 + d], [20, 5 - d], [20 - c, 5], [-20 + c, 5], [-20, 5 - d], [-20, -5 + d], [-20 + c, -5]];
      const positions = strips(outline, 10);
      for (let side = 0; side < 8; side += 1) expect(roundFaceTriangles(positions, sideTriangle(side)), `chamfer ${c} x ${d}, side ${side}`).toBeNull();
    }
  });

  it("finds a fine round end whose first facets turn less than a degree from the straight side", () => {
    for (const sides of [256, 360]) {
      const fine = createSlotGeometry({ width: 40, depth: 20, height: 10, sides }).toNonIndexed().getAttribute("position").array as Float32Array;
      let missed = 0;
      for (let triangle = 0; triangle < fine.length / 9; triangle += 1) {
        const o = triangle * 9;
        const ys = [fine[o + 1], fine[o + 4], fine[o + 7]];
        const x = (fine[o] + fine[o + 3] + fine[o + 6]) / 3;
        // The facets next to the straight sides, where they were missed; all of them takes too long.
        if (Math.max(...ys) - Math.min(...ys) < 1 || Math.abs(x) < 10.05 || Math.abs(x) > 11) continue;
        const found = roundFaceTriangles(fine, triangle);
        if (!found || Math.abs(Math.abs(found.axis.point.x) - 10) > 1e-3) missed += 1;
      }
      expect(missed, `sides ${sides}`).toBe(0);
    }
    // Facets of uneven width, as a tessellation cuts them, also where a notch splits one next to the straight side.
    for (const turns of [[1, 178 / 6, 178 / 6, 178 / 6, 178 / 6, 178 / 6, 178 / 6, 1], [0.5, 0.5, 0.5, 0.5, 29, 29, 29, 29, 29, 29, 2, 2], [31, 10, 10, 29, 29, 29, 29, 13], [20, 5, 5, 30, 30, 30, 30, 15, 15]]) {
      const end: [number, number][] = [[10, -10]];
      let angle = -90;
      for (const turn of turns) {
        angle += turn;
        end.push([10 + 10 * Math.cos((angle * Math.PI) / 180), 10 * Math.sin((angle * Math.PI) / 180)]);
      }
      const positions = strips([[-10, -10], ...end, [-10, 10], [-10, -10]], 10);
      for (let side = 1; side <= turns.length; side += 1) {
        const found = roundFaceTriangles(positions, sideTriangle(side));
        expect(found, `turns ${turns.join(",")}, side ${side}`).not.toBeNull();
        expect(found!.axis.point.x).toBeCloseTo(10, 3);
      }
    }
  });

  it("finds a rounded corner of uneven facets between two straight sides", () => {
    const corner: [number, number][] = [[10, 0]];
    let angle = 0;
    for (const turn of [32, 8, 25, 25]) {
      angle += turn;
      corner.push([10 * Math.cos((angle * Math.PI) / 180), 10 * Math.sin((angle * Math.PI) / 180)]);
    }
    const positions = strips([[10, -20], ...corner, [-20, 10]], 10);
    for (let side = 1; side <= 4; side += 1) {
      const found = roundFaceTriangles(positions, sideTriangle(side));
      expect(found, `side ${side}`).not.toBeNull();
      expect(found!.axis.point.x).toBeCloseTo(0, 3);
      expect(found!.axis.point.y).toBeCloseTo(0, 3);
    }
  });

  it("finds a capsule's end by a point, as the MCP action names it", () => {
    const positions = capsule(40, 20, 0, new THREE.Vector3());
    const vertices: number[][] = [];
    const faces: number[][] = [];
    for (let index = 0; index < positions.length; index += 3) {
      vertices.push([positions[index], positions[index + 1], positions[index + 2]]);
      if (index % 9 === 0) faces.push([index / 3, index / 3 + 1, index / 3 + 2]);
    }
    const found = roundFaceNear({ vertices, faces }, { x: 19.9, y: 5, z: 0 });
    expect(found?.point.x).toBeCloseTo(10, 3);
  });
});

describe("putting two round faces on one axis", () => {
  it("slides a pin straight across onto the hole's axis and keeps its height", () => {
    const motion = concentricMotion(
      { point: { x: 2, y: 7, z: -3 }, direction: { x: 0, y: 1, z: 0 } },
      { point: { x: 10, y: 0, z: 4 }, direction: { x: 0, y: -1, z: 0 } },
    );
    expect(motion.rotation).toBeNull();
    expect(motion.translation.x).toBeCloseTo(8);
    expect(motion.translation.y).toBeCloseTo(0);
    expect(motion.translation.z).toBeCloseTo(7);
  });

  it("turns a lying pin upright about its own axis point, then lands it on the axis", () => {
    const source = { point: { x: 0, y: 2, z: 0 }, direction: { x: 1, y: 0, z: 0 } };
    const target = { point: { x: 5, y: 0, z: 5 }, direction: { x: 0, y: 1, z: 0 } };
    const motion = concentricMotion(source, target);
    expect(motion.rotation).not.toBeNull();
    const turned = new THREE.Vector3(1, 0, 0).applyQuaternion(motion.rotation!);
    expect(Math.abs(turned.y)).toBeCloseTo(1);
    const landed = new THREE.Vector3(0, 2, 0).add(motion.translation);
    expect(landed.x).toBeCloseTo(5);
    expect(landed.z).toBeCloseTo(5);
    expect(landed.y).toBeCloseTo(2);
  });
});
