import { describe, expect, it } from "vitest";
import { createHeadGeometry, headLoftStations, headSection } from "@/lib/headShape";

/* The blank head (Discussion #2744): its section runs on without a corner, whatever the settings, and its mesh has no degenerate triangles. */

const GRID = {
  jaw: [0.3, 0.45, 0.72, 1],
  crown: [0.2, 0.45, 0.7],
  neck: [0.2, 0.62, 1],
  top: [0, 0.5, 0.9],
};

describe("headSection", () => {
  it("has no corner at the joins of its three curves, from a narrow jaw to a straight helmet", () => {
    for (const jaw of GRID.jaw) for (const crown of GRID.crown) for (const neck of GRID.neck) for (const top of GRID.top) {
      const { curves } = headSection(150, 230, crown, jaw, neck, top);
      for (let index = 0; index + 1 < curves.length; index += 1) {
        const into = { x: curves[index].to.x - curves[index].control.x, z: curves[index].to.z - curves[index].control.z };
        const out = { x: curves[index + 1].control.x - curves[index + 1].from.x, z: curves[index + 1].control.z - curves[index + 1].from.z };
        const angle = Math.acos(Math.min(1, Math.max(-1, (into.x * out.x + into.z * out.z) / (Math.hypot(into.x, into.z) * Math.hypot(out.x, out.z)))));
        expect(angle, `jaw ${jaw}, crown ${crown}, neck ${neck}, top ${top}, join ${index}`).toBeLessThan(1e-6);
      }
    }
  });

  it("keeps every control point inside the box, also at tiny sizes", () => {
    for (const width of [0.001, 1, 150]) {
      const { curves, radius, height } = headSection(width, width * 1.5, 0.45, 0.3, 0.2, 0);
      for (const curve of curves) for (const point of [curve.from, curve.control, curve.to]) {
        expect(point.x).toBeGreaterThanOrEqual(0);
        expect(point.x).toBeLessThanOrEqual(radius + 1e-12);
        expect(point.z).toBeGreaterThanOrEqual(-1e-12);
        expect(point.z).toBeLessThanOrEqual(height + 1e-12);
      }
    }
  });
});

describe("headLoftStations", () => {
  it("rise from the neck to the crown and never narrow to nothing", () => {
    const stations = headLoftStations(150, 230, 0.45, 0.72, 0.62, 0);
    expect(stations[0].y).toBeCloseTo(0, 9);
    expect(stations[stations.length - 1].y).toBeCloseTo(230, 9);
    for (let index = 1; index < stations.length; index += 1) expect(stations[index].y).toBeGreaterThan(stations[index - 1].y);
    expect(Math.min(...stations.map((station) => station.r))).toBeGreaterThan(0);
  });
});

describe("createHeadGeometry", () => {
  it("draws no degenerate triangle, with a round dome or a flat top", () => {
    for (const top of [0, 0.5]) {
      const geometry = createHeadGeometry(150, 230, 190, 0.45, 0.72, 0.62, top, 48);
      const position = geometry.getAttribute("position");
      for (let index = 0; index + 2 < position.count; index += 3) {
        const [a, b, c] = [0, 1, 2].map((offset) => [position.getX(index + offset), position.getY(index + offset), position.getZ(index + offset)]);
        const area = Math.hypot(
          (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
          (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
          (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
        ) / 2;
        expect(area, `top ${top}, triangle ${index / 3}`).toBeGreaterThan(1e-9);
      }
    }
  });
});
