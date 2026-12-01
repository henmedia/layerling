import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createGearGeometry, rackLength } from "@/lib/gearGeometry";

/*
 * The foot and the top of a straight rack with round teeth. Where a tooth's arc runs into a gap's, three points of the
 * outline lie in line to within a ten-millionth of a millimetre. The ends were filled on the exact points and the mesh
 * stores them in single precision: a triangle that was flat but upright before the rounding lay turned over after it,
 * on nearly every such rack, and showed as a hairline once the normals were creased. The ends are filled on the
 * points as they are stored.
 */

type Rack = { profile: "round" | "involute"; teeth: number; module: number; depth: number; height: number; backlash?: number };

function rack({ profile, teeth, module, depth, height, backlash }: Rack) {
  return createGearGeometry({ width: rackLength(module, teeth), depth, height, teeth, gearType: "rack", gearProfile: profile, gearBacklash: backlash ?? 0 });
}

/** The triangles lying in the foot or the top, and how many of them look into the body or have no area. */
function ends(geometry: THREE.BufferGeometry, height: number) {
  const position = geometry.getAttribute("position").array as Float32Array;
  const top = Math.fround(height);
  let count = 0;
  let turned = 0;
  let empty = 0;
  for (let at = 0; at < position.length; at += 9) {
    const y = position[at + 1];
    if ((y !== 0 && y !== top) || position[at + 4] !== y || position[at + 7] !== y) continue;
    count += 1;
    // The y of (b - a) x (c - a): up on the top, down on the foot.
    const up = (position[at + 5] - position[at + 2]) * (position[at + 6] - position[at]) - (position[at + 3] - position[at]) * (position[at + 8] - position[at + 2]);
    if (up === 0) empty += 1;
    else if (up > 0 !== (y === top)) turned += 1;
  }
  return { count, turned, empty };
}

/** Every edge once each way, on the corners welded where their numbers are the same; and the volume. */
function closed(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position").array as Float32Array;
  const ids = new Map<string, number>();
  const corners: number[] = [];
  for (let at = 0; at < position.length; at += 3) {
    const key = `${position[at]},${position[at + 1]},${position[at + 2]}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = ids.size;
      ids.set(key, id);
    }
    corners.push(id);
  }
  const edges = new Map<string, number>();
  for (let at = 0; at < corners.length; at += 3) {
    for (const [from, to] of [[corners[at], corners[at + 1]], [corners[at + 1], corners[at + 2]], [corners[at + 2], corners[at]]]) edges.set(`${from}>${to}`, (edges.get(`${from}>${to}`) ?? 0) + 1);
  }
  let open = 0;
  for (const [key, times] of edges) {
    const [from, to] = key.split(">");
    if (times !== 1 || edges.get(`${to}>${from}`) !== 1) open += 1;
  }
  let volume = 0;
  const point = (at: number) => new THREE.Vector3(position[at], position[at + 1], position[at + 2]);
  for (let at = 0; at < position.length; at += 9) volume += point(at).dot(point(at + 3).cross(point(at + 6))) / 6;
  return { open, volume, triangles: position.length / 9 };
}

const ROUND: Rack[] = [
  { profile: "round", teeth: 12, module: 1.5, depth: 6, height: 8 },
  { profile: "round", teeth: 10, module: 1, depth: 5, height: 4 },
  { profile: "round", teeth: 20, module: 2, depth: 10, height: 12, backlash: 0.2 },
  { profile: "round", teeth: 6, module: 3, depth: 12, height: 20 },
  { profile: "round", teeth: 40, module: 0.8, depth: 4, height: 6 },
  { profile: "round", teeth: 31, module: 2.37, depth: 9.3, height: 15.5, backlash: 0.11 },
];

describe("the ends of a straight rack with round teeth", () => {
  it.each(ROUND)("$teeth teeth of module $module: no triangle of the foot or the top looks into the body", (measures) => {
    const geometry = rack(measures);
    const { count, turned, empty } = ends(geometry, measures.height);
    expect(count).toBeGreaterThan(0);
    expect(turned).toBe(0);
    expect(empty).toBe(0);
  });

  it("stays the closed body it was, with as many triangles", () => {
    for (const measures of ROUND) {
      const { open, volume, triangles } = closed(rack(measures));
      expect(open).toBe(0);
      // An outline of n points: 2n triangles of wall, n - 2 in each end.
      const points = (triangles + 4) / 4;
      expect(Number.isInteger(points)).toBe(true);
      expect(volume).toBeGreaterThan(0);
      // Half the bar at least, the whole box at most.
      const box = rackLength(measures.module, measures.teeth) * measures.depth * measures.height;
      expect(volume).toBeGreaterThan(box * 0.5);
      expect(volume).toBeLessThan(box);
    }
  });

  it("leaves a rack with straight flanks as it was", () => {
    const geometry = rack({ profile: "involute", teeth: 12, module: 1.5, depth: 6, height: 8 });
    expect(ends(geometry, 8)).toEqual({ count: 2 * (4 * 12 + 4 - 2), turned: 0, empty: 0 });
    expect(closed(geometry).open).toBe(0);
  });
});
