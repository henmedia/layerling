import { describe, expect, it } from "vitest";
import { createFlatSpringGeometry, flatSpringProfileLoops, flatSpringSettings } from "@/lib/flatSpringGeometry";
import { profileLoopBounds, validateCadProfile } from "@/lib/cadProfileSolid";
import type { CadModifierProfileLoop } from "@/lib/cadModifierTypes";
import type { FlatSpringEnds, FlatSpringPattern } from "@/types/layerling";

/*
 * A flat spring (#1076) drawn into a box that holds no band at all: pulled short by its handles, or made 4 mm long
 * through the MCP. Band and turns were brought down to the thinnest band and one turn, and the outline was built all
 * the same: a zigzag's peaks ran off to millions of kilometres or to no number at all, the eye's hole got a negative
 * radius, and the outline stood out of the box. Now the band is laid out in the smallest box of the same proportions
 * that holds it and brought down to the box asked for.
 */

type Point = { x: number; z: number };

function sampled(loop: CadModifierProfileLoop): Point[] {
  const points: Point[] = [{ x: loop.x, z: loop.z }];
  loop.segments.forEach((segment) => {
    if (segment.kind === "arc") {
      for (let step = 1; step <= 24; step += 1) {
        const angle = segment.start + ((segment.end - segment.start) * step) / 24;
        points.push({ x: segment.cx + segment.rx * Math.cos(angle), z: segment.cz + segment.rz * Math.sin(angle) });
      }
    } else {
      points.push({ x: segment.x, z: segment.z });
    }
  });
  return points;
}

/** Whether two edges of the polygon cross anywhere but at shared corners. */
function selfCrosses(points: Point[]) {
  const edges = points.slice(0, -1).map((point, index) => [point, points[index + 1]] as const);
  const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);
  const scale = Math.max(...points.map((point) => Math.max(Math.abs(point.x), Math.abs(point.z)))) ** 2 * 1e-9;
  for (let i = 0; i < edges.length; i += 1) {
    for (let j = i + 2; j < edges.length; j += 1) {
      if (i === 0 && j === edges.length - 1) continue;
      const [a, b] = edges[i];
      const [c, d] = edges[j];
      const d1 = cross(c, d, a);
      const d2 = cross(c, d, b);
      const d3 = cross(a, b, c);
      const d4 = cross(a, b, d);
      if (((d1 > scale && d2 < -scale) || (d1 < -scale && d2 > scale)) && ((d3 > scale && d4 < -scale) || (d3 < -scale && d4 > scale))) return true;
    }
  }
  return false;
}

const numbers = (loop: CadModifierProfileLoop) => [loop.x, loop.z, ...loop.segments.flatMap((segment) => segment.kind === "arc" ? [segment.x, segment.z, segment.cx, segment.cz, segment.rx, segment.rz] : [segment.x, segment.z])];

const PATTERNS: FlatSpringPattern[] = ["round", "zigzag", "square"];
const ENDS: FlatSpringEnds[] = ["eye", "tab", "none"];
// Width and depth: too short for a zigzag's lead-ins, exactly as long as its eyes, too shallow for an eye's hole, small all round.
const BOXES: Array<[number, number]> = [[4.2, 10], [4, 10], [60, 0.5], [3, 3], [1, 30], [0.2, 0.2], [2.5, 1.1]];

describe("a flat spring in a box too small for any band", () => {
  for (const pattern of PATTERNS) {
    for (const ends of ENDS) {
      it.each(BOXES)(`${pattern} with ${ends} ends in %f x %f: one clean outline inside the box`, (width, depth) => {
        const options = { width, depth, height: 4, springTurns: 4, springWire: 2, springPattern: pattern, springEnds: ends };
        const loops = flatSpringProfileLoops(options);
        expect(loops.length).toBe(ends === "eye" ? 3 : 1);
        for (const loop of loops) {
          expect(numbers(loop).every(Number.isFinite)).toBe(true);
          for (const segment of loop.segments) if (segment.kind === "arc") expect(segment.rx).toBeGreaterThan(0);
        }
        validateCadProfile({ kind: "extrusion", loops, height: 4 });
        const [minX, minZ, maxX, maxZ] = profileLoopBounds(loops[0]);
        const slack = Math.max(width, depth) * 1e-6;
        expect(Math.abs(minX + width / 2)).toBeLessThan(slack);
        expect(Math.abs(maxX - width / 2)).toBeLessThan(slack);
        // A single turn reaches one long side; the band's own half stays on the other.
        expect(Math.abs(maxZ - depth / 2)).toBeLessThan(slack * 10);
        expect(minZ).toBeGreaterThan(-depth / 2 - slack);
        expect(selfCrosses(sampled(loops[0]))).toBe(false);
        // The eyes' holes lie inside the outline.
        for (const hole of loops.slice(1)) {
          const [left, low, right, high] = profileLoopBounds(hole);
          expect(left).toBeGreaterThan(minX);
          expect(right).toBeLessThan(maxX);
          expect(low).toBeGreaterThan(-depth / 2);
          expect(high).toBeLessThan(depth / 2);
        }
        const position = createFlatSpringGeometry(options).getAttribute("position").array as Float32Array;
        expect(position.length).toBeGreaterThan(0);
        for (let at = 0; at < position.length; at += 3) {
          expect(Math.abs(position[at])).toBeLessThanOrEqual(width / 2 + slack);
          expect(Math.abs(position[at + 2])).toBeLessThanOrEqual(depth / 2 + slack * 10);
        }
      });
    }
  }

  it("still tells the thinnest band and one turn for such a box", () => {
    expect(flatSpringSettings({ springTurns: 4, springWire: 2, springPattern: "zigzag", springEnds: "eye" }, 4, 10)).toEqual({ pattern: "zigzag", ends: "eye", wire: 0.4, turns: 1 });
  });

  it("leaves a spring that fits its box as it was: nothing brought down", () => {
    const [outline] = flatSpringProfileLoops({ width: 60, depth: 16, height: 4, springTurns: 4, springWire: 2, springPattern: "zigzag", springEnds: "none" });
    // The cut end: at the box's end, half the band to the side of the centre line.
    expect(outline.x).toBe(-30);
    expect(outline.z).toBe(1);
    const [eyes, first, second] = flatSpringProfileLoops({ width: 60, depth: 16, height: 4, springTurns: 4, springWire: 2, springPattern: "round", springEnds: "eye" });
    expect(profileLoopBounds(eyes)[0]).toBeCloseTo(-30, 9);
    // The eye: one and three quarter bands, its hole one band less, about its centre.
    for (const [hole, centre] of [[first, -26.5], [second, 26.5]] as const) {
      const arc = hole.segments.find((segment) => segment.kind === "arc");
      expect(arc && arc.kind === "arc" ? [arc.rx, arc.cx, arc.cz] : null).toEqual([1.5, centre, 0]);
    }
  });
});
