import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { buildSectorOutline, createSectorGeometry, maxSectorEndRadius, normalizeSectorEndRadius, normalizeSectorInnerDiameter, normalizeSectorSides, sectorSettings } from "@/lib/sectorGeometry";

/** Welds the positions and checks every edge is shared by exactly two triangles, once each way. */
function closedness(geometry: THREE.BufferGeometry) {
  const pos = geometry.getAttribute("position");
  const key = (i: number) => `${pos.getX(i).toFixed(5)},${pos.getY(i).toFixed(5)},${pos.getZ(i).toFixed(5)}`;
  const index = geometry.getIndex();
  const count = index ? index.count : pos.count;
  const at = (i: number) => (index ? index.getX(i) : i);
  const edges = new Map<string, number>();
  let volume = 0;
  for (let t = 0; t < count; t += 3) {
    const ids = [at(t), at(t + 1), at(t + 2)];
    const keys = ids.map(key);
    for (let k = 0; k < 3; k += 1) {
      const a = keys[k];
      const b = keys[(k + 1) % 3];
      edges.set(`${a}|${b}`, (edges.get(`${a}|${b}`) ?? 0) + 1);
    }
    const [p, q, r] = ids.map((i) => new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)));
    volume += p.dot(q.clone().cross(r)) / 6;
  }
  let open = 0;
  edges.forEach((n, edge) => {
    const [a, b] = edge.split("|");
    if (n !== 1 || edges.get(`${b}|${a}`) !== 1) open += 1;
  });
  return { open, volume };
}

describe("sector shape", () => {
  const cases: Array<[string, number, number, number, number]> = [
    // name, angle, inner diameter, end radius, expected volume at diameter 40, height 5
    ["full disc", 360, 0, 0, Math.PI * 20 * 20 * 5],
    ["full ring", 360, 20, 0, Math.PI * (20 * 20 - 10 * 10) * 5],
    ["quarter pie", 90, 0, 0, (Math.PI * 20 * 20 * 5) / 4],
    ["half ring", 180, 20, 0, (Math.PI * (20 * 20 - 10 * 10) * 5) / 2],
    ["ring segment, ends half round", 120, 20, 5, 0],
    ["pie, rounded corners", 200, 0, 3, 0],
  ];
  it.each(cases)("%s is closed and faces outward", (_name, angle, inner, end, expected) => {
    const geometry = createSectorGeometry({ width: 40, depth: 40, height: 5, sectorAngle: angle, sectorInnerDiameter: inner, sectorEndRadius: end });
    const { open, volume } = closedness(geometry);
    expect(open).toBe(0);
    expect(volume).toBeGreaterThan(0);
    if (expected > 0) expect(volume).toBeCloseTo(expected, -1);
  });

  it("rounds the ends of a ring segment into half circles at the largest end radius", () => {
    // Wall 5 mm: the ends become half circles of 2.5 mm, so the piece is a curved slot.
    const max = maxSectorEndRadius(40, 30, 90);
    expect(max).toBeCloseTo(2.5, 2);
    const geometry = createSectorGeometry({ width: 40, depth: 40, height: 5, sectorAngle: 90, sectorInnerDiameter: 30, sectorEndRadius: max });
    const { open, volume } = closedness(geometry);
    expect(open).toBe(0);
    // Middle arc of the slot (radius 17.5, a quarter turn) times the wall, minus the corners rounded off.
    const sharp = (Math.PI * (20 * 20 - 15 * 15) * 5) / 4;
    expect(volume).toBeLessThan(sharp);
    expect(volume).toBeGreaterThan(sharp - 2 * 2.5 * 2.5 * 5);
  });

  it("starts at twelve o'clock and runs clockwise seen from above", () => {
    const { outer } = buildSectorOutline(40, 0, 90, 0);
    // The quarter lies between twelve and three o'clock: right of the middle and towards the back (negative y).
    outer.forEach((p) => {
      expect(p.x).toBeGreaterThanOrEqual(-1e-6);
      expect(p.y).toBeLessThanOrEqual(1e-6);
    });
  });

  it("keeps the bore and the ends' rounding inside what fits", () => {
    expect(normalizeSectorInnerDiameter(100, 40)).toBeCloseTo(39.8, 5);
    expect(normalizeSectorEndRadius(50, 40, 20, 120)).toBeLessThanOrEqual(5);
    expect(maxSectorEndRadius(40, 0, 360)).toBe(0);
  });
});

describe("sector with sides (Discussion #2687)", () => {
  const hexArea = (radius: number) => ((3 * Math.sqrt(3)) / 2) * radius * radius;

  it("keeps the round piece as it was when no side count is given", () => {
    expect(buildSectorOutline(40, 20, 120, 3)).toEqual(buildSectorOutline(40, 20, 120, 3, undefined));
  });

  it("turns the circles into polygons with a corner at twelve o'clock", () => {
    const { outer, hole } = buildSectorOutline(40, 20, 360, 0, 6);
    expect(outer).toHaveLength(6);
    expect(hole).toHaveLength(6);
    expect(outer[0].x).toBeCloseTo(0, 6);
    expect(outer[0].y).toBeCloseTo(-20, 6);
    outer.forEach((p) => expect(Math.hypot(p.x, p.y)).toBeCloseTo(20, 6));
    hole!.forEach((p) => expect(Math.hypot(p.x, p.y)).toBeCloseTo(10, 6));
  });

  const cases: Array<[string, number, number, number, number, number]> = [
    // name, sides, angle, inner diameter, end radius, expected volume at diameter 40, height 5
    ["full hexagon ring", 6, 360, 20, 0, (hexArea(20) - hexArea(10)) * 5],
    ["half hexagon ring, cut at corners", 6, 180, 20, 0, ((hexArea(20) - hexArea(10)) * 5) / 2],
    ["hexagon pie cut through a side", 6, 90, 0, 0, 0],
    ["octagon ring segment, ends rounded", 8, 135, 20, 2, 0],
    ["triangle pie, rounded corners", 3, 200, 0, 3, 0],
    ["many sides, rounded ends", 64, 100, 30, 1, 0],
    ["square ring cut through sides", 4, 250, 12, 1.5, 0],
  ];
  it.each(cases)("%s is closed and faces outward", (_name, sides, angle, inner, end, expected) => {
    const geometry = createSectorGeometry({ width: 40, depth: 40, height: 5, sectorAngle: angle, sectorInnerDiameter: inner, sectorEndRadius: end, sides });
    const { open, volume } = closedness(geometry);
    expect(open).toBe(0);
    expect(volume).toBeGreaterThan(0);
    if (expected > 0) expect(volume).toBeCloseTo(expected, 3);
  });

  it("cuts a side straight where the angle ends between two corners", () => {
    // A hexagon cut at 90 degrees ends on the side from 60 to 120 degrees, at its inscribed distance there.
    const { outer } = buildSectorOutline(40, 0, 90, 0, 6);
    const end = outer.find((p) => Math.abs(p.y) < 1e-6 && p.x > 1);
    expect(end).toBeDefined();
    expect(end!.x).toBeCloseTo(20 * Math.cos(Math.PI / 6), 6);
  });

  it("rounds the ends within what every corner allows, and rounding takes material away", () => {
    const max = maxSectorEndRadius(40, 20, 135, 8);
    expect(max).toBeGreaterThan(0);
    // The outer corner may reach half the cut end (5 mm), at the octagon corner of 67.5 degrees to it.
    expect(max).toBeCloseTo(5 * Math.tan((67.5 * Math.PI) / 360) * 0.999, 6);
    expect(normalizeSectorEndRadius(50, 40, 20, 135, 8)).toBeCloseTo(max, 9);
    const sharp = closedness(createSectorGeometry({ width: 40, depth: 40, height: 5, sectorAngle: 135, sectorInnerDiameter: 20, sides: 8 })).volume;
    const rounded = closedness(createSectorGeometry({ width: 40, depth: 40, height: 5, sectorAngle: 135, sectorInnerDiameter: 20, sectorEndRadius: max, sides: 8 }));
    expect(rounded.open).toBe(0);
    expect(rounded.volume).toBeLessThan(sharp);
    expect(rounded.volume).toBeGreaterThan(sharp - 4 * max * max * 5);
    // A cut just past a corner leaves little room there, so the rounding stays small.
    expect(maxSectorEndRadius(40, 20, 61, 6)).toBeLessThan(maxSectorEndRadius(40, 20, 90, 6));
    expect(maxSectorEndRadius(40, 20, 360, 6)).toBe(0);
  });

  it("keeps the side count to whole numbers from 3 to 64, and reads it from the shape", () => {
    expect(normalizeSectorSides(undefined)).toBeUndefined();
    expect(normalizeSectorSides(2)).toBe(3);
    expect(normalizeSectorSides(6.4)).toBe(6);
    expect(normalizeSectorSides(500)).toBe(64);
    expect(sectorSettings({ width: 40, sectorAngle: 90, sectorInnerDiameter: 20, sectorEndRadius: 99, sides: 6 }).endRadius).toBeCloseTo(maxSectorEndRadius(40, 20, 90, 6), 9);
  });

  it("follows the depth like the round piece", () => {
    const geometry = createSectorGeometry({ width: 40, depth: 20, height: 5, sectorAngle: 360, sectorInnerDiameter: 20, sides: 6 });
    const { open, volume } = closedness(geometry);
    expect(open).toBe(0);
    expect(volume).toBeCloseTo(((hexArea(20) - hexArea(10)) * 5) / 2, 3);
  });

  it("keeps a side count as one's own default for the sector, whole and within 3 to 64", () => {
    expect(normalizeShapeCustomizations({ sector: { sides: 8 } }).sector?.sides).toBe(8);
    expect(normalizeShapeCustomizations({ sector: { sides: 2 } }).sector?.sides).toBe(3);
    expect(normalizeShapeCustomizations({ sector: { sides: 99 } }).sector?.sides).toBe(64);
    expect(normalizeShapeCustomizations({ sector: { sectorAngle: 90 } }).sector?.sides).toBeUndefined();
  });
});
