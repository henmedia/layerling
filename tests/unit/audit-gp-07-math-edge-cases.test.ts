import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { snapResizeSides, type ResizeSnapSide } from "@/components/workplane/viewportResize";
import { sectionMeasurement, snapSectionPoint } from "@/lib/sectionMeasure";
import { cornerRulerElevationArmLength } from "@/lib/rulerDimensions";
import type { SectionLoop } from "@/lib/sectionSvg";

describe("audit gp-07: snapping and measuring math edge cases", () => {
  it("snapResizeSides ignores a side with sign === 0 instead of dividing by zero", () => {
    const frame = {
      center: new THREE.Vector3(0, 0, 0),
      width: 20,
      height: 10,
      depth: 20,
      xAxis: new THREE.Vector3(1, 0, 0),
      yAxis: new THREE.Vector3(0, 1, 0),
      zAxis: new THREE.Vector3(0, 0, 1),
    };
    const side: ResizeSnapSide = {
      frameAxis: "x",
      worldAxis: "x",
      worldDirection: 1,
      targets: [{ position: 10.2, kind: "edge" as never, sourceId: "other" } as never],
      movingFrom: -10,
      movingTo: 10,
    };
    const result = snapResizeSides(
      [side],
      frame,
      { x: 0, z: 1 }, // sign for x is 0!
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-10, 0, -10),
      false,
      0,
      500,
      1,
    );
    expect(Number.isFinite(result.shift.x)).toBe(true);
    expect(Number.isFinite(result.shift.y)).toBe(true);
    expect(Number.isFinite(result.shift.z)).toBe(true);
    expect(result.shift.length()).toBe(0);
  });

  it("snapSectionPoint does not snap as perpendicular onto a zero-length degenerate segment", () => {
    const degenerateLoop: SectionLoop = {
      points: [
        { u: 10, v: 0 },
        { u: 10, v: 0 }, // zero-length segment
      ],
      closed: false,
      hole: false,
    };
    const snapped = snapSectionPoint(
      { u: 10.8, v: 0 },
      [degenerateLoop],
      1,
      { u: 0, v: 0 },
    );
    // Point is outside corner reach (0.6 * 1 = 0.6) and within radius (1), so without the guard it snapped as "perpendicular".
    expect(snapped?.kind).not.toBe("perpendicular");
  });

  it("sectionMeasurement does not classify two coincident rim points on a tiny circle as diameter", () => {
    const r = 5e-4; // 0.0005 mm: within kasaFit acceptance (>= 1e-6) but below old 1e-3 floor
    const points = Array.from({ length: 12 }, (_, i) => {
      const angle = (i / 12) * Math.PI * 2;
      return { u: Math.cos(angle) * r, v: Math.sin(angle) * r };
    });
    const loop: SectionLoop = { points, closed: true, hole: false };
    const rimPoint = points[0];
    const measurement = sectionMeasurement(rimPoint, rimPoint, [loop]);
    expect(measurement.kind).not.toBe("diameter");
  });

  it("cornerRulerElevationArmLength returns null for zero-length ray direction or normal", () => {
    const frame = {
      xAxis: { x: 1, y: 0, z: 0 },
      zAxis: { x: 0, y: 0, z: 1 },
      normal: { x: 0, y: 1, z: 0 },
    };
    expect(
      cornerRulerElevationArmLength(
        { corner: { x: 0, y: 0, z: 0 }, frame },
        { origin: { x: 0, y: 10, z: 10 }, direction: { x: 0, y: 0, z: 0 } },
      ),
    ).toBeNull();
    expect(
      cornerRulerElevationArmLength(
        { corner: { x: 0, y: 0, z: 0 }, frame: { ...frame, normal: { x: 0, y: 0, z: 0 } } },
        { origin: { x: 0, y: 10, z: 10 }, direction: { x: 0, y: 0, z: -1 } },
      ),
    ).toBeNull();
  });
});
