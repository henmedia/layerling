import { describe, expect, it } from "vitest";
import { alignPointOnAxis, constrainToAngle, constrainToAngleWithAlignment, sketchLineAngle, sketchPolarPoint, splitTypedLine } from "@/lib/sketchPolar";

describe("sketch lines by length and angle (#194)", () => {
  it("counts the angle counterclockwise from the right, with up on the screen as 90°", () => {
    expect(sketchLineAngle({ x: 0, z: 0 }, { x: 10, z: 0 })).toBe(0);
    expect(sketchLineAngle({ x: 0, z: 0 }, { x: 0, z: -10 })).toBe(90);
    expect(sketchLineAngle({ x: 0, z: 0 }, { x: -10, z: 0 })).toBe(180);
    expect(sketchLineAngle({ x: 0, z: 0 }, { x: 0, z: 10 })).toBe(270);
    expect(sketchLineAngle({ x: 5, z: 5 }, { x: 15, z: -5 })).toBe(45);
  });

  it("places a point by length and angle", () => {
    expect(sketchPolarPoint({ x: 10, z: 10 }, 50, 0)).toEqual({ x: 60, z: 10 });
    expect(sketchPolarPoint({ x: 0, z: 0 }, 20, 90)).toEqual({ x: 0, z: -20 });
    const slanted = sketchPolarPoint({ x: 0, z: 0 }, 50, 30);
    expect(slanted.x).toBeCloseTo(43.30127, 4);
    expect(slanted.z).toBeCloseTo(-25, 6);
    expect(Math.hypot(slanted.x, slanted.z)).toBeCloseTo(50, 5);
  });

  it("snaps Shift-drawn lines to 15° steps, horizontal and vertical included", () => {
    expect(constrainToAngle({ x: 0, z: 0 }, { x: 30, z: 2 })).toEqual({ x: 30, z: 0 });
    expect(constrainToAngle({ x: 0, z: 0 }, { x: 1, z: -40 })).toEqual({ x: 0, z: -40 });
    const near45 = constrainToAngle({ x: 0, z: 0 }, { x: 20, z: -21 });
    expect(sketchLineAngle({ x: 0, z: 0 }, near45)).toBe(45);
    const near30 = constrainToAngle({ x: 0, z: 0 }, { x: 40, z: -22 });
    expect(sketchLineAngle({ x: 0, z: 0 }, near30)).toBe(30);
  });

  it("rounds the snapped length to the grid step", () => {
    const point = constrainToAngle({ x: 0, z: 0 }, { x: 35.2, z: -20.7 }, 15, 1);
    expect(sketchLineAngle({ x: 0, z: 0 }, point)).toBe(30);
    expect(Math.hypot(point.x, point.z)).toBeCloseTo(41, 5);
  });

  it("splits a typed 50<30 into length and angle", () => {
    expect(splitTypedLine("50<30")).toEqual({ length: "50", angle: "30" });
    expect(splitTypedLine("12,5")).toEqual({ length: "12,5", angle: null });
    expect(splitTypedLine("40+10<-15")).toEqual({ length: "40+10", angle: "-15" });
  });
});

describe("Shift ray alignment guides (#2526)", () => {
  it("snaps a 45° ray to the exact crossing with a target x or z, even off the grid", () => {
    const origin = { x: 0, z: 0 };
    const snapX = constrainToAngleWithAlignment(origin, { x: 15.2, z: -15.3 }, [{ x: 15.4, z: 40 }], 1, 15, 1);
    expect(snapX).toEqual({ x: 15.4, z: -15.4 });
    expect(sketchLineAngle(origin, snapX)).toBe(45);

    const snapZ = constrainToAngleWithAlignment(origin, { x: 15.2, z: -15.3 }, [{ x: -30, z: -15.6 }], 1, 15, 1);
    expect(snapZ).toEqual({ x: 15.6, z: -15.6 });
    expect(sketchLineAngle(origin, snapZ)).toBe(45);
  });

  it("snaps a 15° ray to a target x or z and stays on the 15° ray", () => {
    const origin = { x: 0, z: 0 };
    // Point near t = 40 along 15°: (38.637, -10.353)
    const snapX = constrainToAngleWithAlignment(origin, { x: 38.6, z: -10.4 }, [{ x: 39.1, z: 20 }], 1, 15, 1);
    expect(snapX.x).toBe(39.1);
    expect(snapX.z).toBeCloseTo(-39.1 * Math.tan((15 * Math.PI) / 180), 5);
    expect(sketchLineAngle(origin, snapX)).toBeCloseTo(15, 5);

    const snapZ = constrainToAngleWithAlignment(origin, { x: 38.6, z: -10.4 }, [{ x: 0, z: -10.5 }], 1, 15, 1);
    expect(snapZ.z).toBe(-10.5);
    expect(snapZ.x).toBeCloseTo(10.5 / Math.tan((15 * Math.PI) / 180), 5);
    expect(sketchLineAngle(origin, snapZ)).toBeCloseTo(15, 5);
  });

  it("snaps along the free axis on 0° and 90° rays", () => {
    const origin = { x: 5, z: -10 };
    const horizontal = constrainToAngleWithAlignment(origin, { x: 24.8, z: -9.5 }, [{ x: 25.3, z: 30 }], 1, 15, 1);
    expect(horizontal).toEqual({ x: 25.3, z: -10 });

    const vertical = constrainToAngleWithAlignment(origin, { x: 5.4, z: -34.7 }, [{ x: -20, z: -35.2 }], 1, 15, 1);
    expect(vertical).toEqual({ x: 5, z: -35.2 });
  });

  it("falls back to the grid-snapped angle when no target is in reach or reach is 0 (Alt)", () => {
    const origin = { x: 0, z: 0 };
    const far = constrainToAngleWithAlignment(origin, { x: 20, z: -20.5 }, [{ x: 40, z: -40 }], 1, 15, 1);
    expect(far).toEqual(constrainToAngle(origin, { x: 20, z: -20.5 }, 15, 1));

    const alt = constrainToAngleWithAlignment(origin, { x: 15.2, z: -15.3 }, [{ x: 15.4, z: 40 }], 0, 15, 1);
    expect(alt).toEqual(constrainToAngle(origin, { x: 15.2, z: -15.3 }, 15, 1));
  });

  it("picks the nearest crossing along the ray when two targets are in reach", () => {
    const origin = { x: 0, z: 0 };
    // Along 45°, pointer is at (20, -20) (t ≈ 28.284).
    // Target A gives x = 20.6 (t ≈ 29.133, dist ≈ 0.849).
    // Target B gives z = -20.2 (t ≈ 28.567, dist ≈ 0.283) -> closer.
    const snapped = constrainToAngleWithAlignment(
      origin,
      { x: 20, z: -20 },
      [{ x: 20.6, z: 100 }, { x: -100, z: -20.2 }],
      1.5,
      15,
      1,
    );
    expect(snapped).toEqual({ x: 20.2, z: -20.2 });
  });

  it("ignores crossings behind or at the origin", () => {
    const origin = { x: 10, z: 10 };
    // Point slightly ahead along 0° (t = 0.4). Target at x = 9.8 is behind origin (t = -0.2),
    // and target at x = 10 is at origin (t = 0); both must be ignored.
    const snapped = constrainToAngleWithAlignment(
      origin,
      { x: 10.4, z: 10 },
      [{ x: 9.8, z: 30 }, { x: 10, z: 30 }],
      1,
      15,
      1,
    );
    expect(snapped).toEqual(constrainToAngle(origin, { x: 10.4, z: 10 }, 15, 1));
  });

  it("aligns a Shift-dragged point along its free axis", () => {
    const origin = { x: 10, z: 20 };
    const horiz = alignPointOnAxis(origin, { x: 25, z: 22 }, { x: 25.2, z: 21.8 }, [{ x: 25.4, z: -15 }], 1);
    expect(horiz).toEqual({ x: 25.4, z: 20 });

    const vert = alignPointOnAxis(origin, { x: 11, z: -5 }, { x: 10.9, z: -4.7 }, [{ x: 50, z: -5.3 }], 1);
    expect(vert).toEqual({ x: 10, z: -5.3 });

    const alt = alignPointOnAxis(origin, { x: 25, z: 22 }, { x: 25.2, z: 21.8 }, [{ x: 25.4, z: -15 }], 0);
    expect(alt).toEqual({ x: 25, z: 20 });

    const behind = alignPointOnAxis(origin, { x: 11, z: 20 }, { x: 10.4, z: 20 }, [{ x: 9.8, z: 50 }], 1);
    expect(behind).toEqual({ x: 11, z: 20 });
  });

  it("limits a Shift-drawn ray to bounds along the ray while keeping the 15° angle exact", () => {
    const origin = { x: 10, z: -20 };
    const bounds = { halfWidth: 100, halfDepth: 80 };

    // 30° ray reaches x = 100 before z = -80: tMax = 90 / cos(30°) ≈ 103.923048
    const hitRight = constrainToAngleWithAlignment(origin, { x: 260, z: -164 }, [], 1, 15, 1, bounds);
    expect(hitRight.x).toBe(100);
    expect(hitRight.z).toBeCloseTo(-20 - 90 * Math.tan((30 * Math.PI) / 180), 5);
    expect(Math.abs(hitRight.z)).toBeLessThanOrEqual(bounds.halfDepth);
    expect(sketchLineAngle(origin, hitRight)).toBeCloseTo(30, 5);

    // 60° ray reaches z = -80 before x = 100: tMax = 60 / sin(60°) ≈ 69.282032
    const hitTop = constrainToAngleWithAlignment(origin, { x: 110, z: -193 }, [], 1, 15, 1, bounds);
    expect(hitTop.z).toBe(-80);
    expect(hitTop.x).toBeCloseTo(10 + 60 / Math.tan((60 * Math.PI) / 180), 5);
    expect(Math.abs(hitTop.x)).toBeLessThanOrEqual(bounds.halfWidth);
    expect(sketchLineAngle(origin, hitTop)).toBeCloseTo(60, 5);
  });

  it("ignores aligned crossings outside bounds and keeps crossings on the boundary", () => {
    const origin = { x: 0, z: 0 };
    const bounds = { halfWidth: 100, halfDepth: 100 };

    // Along 30°, z = -60 crosses at x = 60 / tan(30°) ≈ 103.92 > 100 -> must be rejected and clamped to x = 100.
    const outsideCrossing = constrainToAngleWithAlignment(
      origin,
      { x: 104, z: -60 },
      [{ x: -20, z: -60 }],
      2,
      15,
      1,
      bounds,
    );
    expect(outsideCrossing.x).toBe(100);
    expect(outsideCrossing.z).toBeCloseTo(-100 * Math.tan((30 * Math.PI) / 180), 5);
    expect(sketchLineAngle(origin, outsideCrossing)).toBeCloseTo(30, 5);

    // Target exactly on the boundary x = 100 stays snap-eligible.
    const boundaryCrossing = constrainToAngleWithAlignment(
      origin,
      { x: 99.6, z: -57.5 },
      [{ x: 100, z: 40 }],
      2,
      15,
      1,
      bounds,
    );
    expect(boundaryCrossing.x).toBe(100);
    expect(sketchLineAngle(origin, boundaryCrossing)).toBeCloseTo(30, 5);
  });

  it("limits Shift-dragged points and their alignment targets to bounds", () => {
    const origin = { x: 20, z: 10 };
    const bounds = { halfWidth: 100, halfDepth: 80 };

    // Free drag beyond halfWidth clamps to halfWidth on the free axis.
    const clampedFree = alignPointOnAxis(origin, { x: 140, z: 12 }, { x: 140, z: 12 }, [], 1, bounds);
    expect(clampedFree).toEqual({ x: 100, z: 10 });

    // Target beyond halfWidth is ignored even if within alignReach of rawPoint.
    const ignoredOutside = alignPointOnAxis(
      origin,
      { x: 100, z: 10 },
      { x: 104.5, z: 10 },
      [{ x: 105, z: -30 }],
      2,
      bounds,
    );
    expect(ignoredOutside).toEqual({ x: 100, z: 10 });

    // Target beyond -halfDepth is ignored when dragging vertically.
    const ignoredTop = alignPointOnAxis(
      origin,
      { x: 20, z: -80 },
      { x: 20, z: -84.5 },
      [{ x: -50, z: -85 }],
      2,
      bounds,
    );
    expect(ignoredTop).toEqual({ x: 20, z: -80 });
  });
});
