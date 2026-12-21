import { describe, expect, it } from "vitest";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { narrowCurveForShape, narrowHalfWidthAt, narrowHalfWidthAtDistance, shapeHasNarrow, shapeHasSymmetricDeform, slopeMesh } from "@/lib/slopeAlong";
import type { WorkplaneShape } from "@/types/layerling";

/** Narrow along at both ends (Discussion #2764): the middle keeps the full width, both ends narrow the same. */

type Vec3 = [number, number, number];

function shape(kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: `s-${kind}`, name: kind, kind, x: 0, z: 0, elevation: 0, size: 40, width: 30, depth: 40, height: 20, rotation: 0, color: "#888888", ...extra } as WorkplaneShape;
}

/** A closed box of 30 (x) by 40 (z) by 20, bottom on y = 0, as 12 triangles. */
function boxMesh() {
  const vertices: Vec3[] = [];
  for (const y of [0, 20]) for (const z of [-20, 20]) for (const x of [-15, 15]) vertices.push([x, y, z]);
  const quad = (a: number, b: number, c: number, d: number): Array<[number, number, number]> => [[a, b, c], [a, c, d]];
  const faces = [
    ...quad(0, 2, 3, 1), ...quad(4, 5, 7, 6),
    ...quad(0, 1, 5, 4), ...quad(2, 6, 7, 3),
    ...quad(0, 4, 6, 2), ...quad(1, 3, 7, 5),
  ];
  return { vertices, faces };
}

/** The widest |value| on `acrossAxis` of the vertices lying at `alongAxis` = at. */
function halfWidthAt(vertices: Vec3[], alongAxis: 0 | 2, at: number, acrossAxis: 0 | 2) {
  const near = vertices.filter((vertex) => Math.abs(vertex[alongAxis] - at) < 1e-6);
  return near.length ? Math.max(...near.map((vertex) => Math.abs(vertex[acrossAxis]))) : null;
}

describe("narrow along at both ends", () => {
  it("keeps the full width in the middle and narrows both ends the same, the start a share of the half", () => {
    for (const narrowCurve of [0, 0.7, -0.7]) {
      const curve = narrowCurveForShape(shape("box", { narrowEnd: 6, narrowStart: 0.5, narrowCurve, narrowBoth: true }));
      expect(curve.both).toBe(true);
      expect(curve.total).toBeCloseTo(20, 9);
      expect(curve.full).toBeCloseTo(40, 9);
      expect(curve.start).toBeCloseTo(10, 9);
      expect(narrowHalfWidthAtDistance(curve, 20)).toBeCloseTo(15, 9);
      for (const s of [10, 30]) expect(narrowHalfWidthAtDistance(curve, s)).toBeCloseTo(15, 9);
      for (const s of [0, 40]) expect(narrowHalfWidthAtDistance(curve, s)).toBeCloseTo(3, 9);
      for (let s = 0; s <= 20; s += 0.5) {
        expect(narrowHalfWidthAtDistance(curve, s)).toBeCloseTo(narrowHalfWidthAtDistance(curve, 40 - s), 9);
        expect(narrowHalfWidthAtDistance(curve, 20 + s)).toBeCloseTo(narrowHalfWidthAt(curve, s), 9);
      }
    }
  });

  it("leaves the one-ended narrowing exactly as it was", () => {
    const { vertices, faces } = boxMesh();
    for (const extra of [{ narrowEnd: 6 }, { narrowEnd: 4, narrowSide: "right" as const, narrowCurve: -0.6, narrowStart: 0.3 }]) {
      const plain = slopeMesh(vertices, faces, shape("box", extra));
      expect(slopeMesh(vertices, faces, shape("box", { ...extra, narrowBoth: false }))).toEqual(plain);
      expect(narrowCurveForShape(shape("box", extra)).both).toBeUndefined();
    }
  });

  it("narrows a box's mesh at both ends along the depth or the width", () => {
    const { vertices, faces } = boxMesh();
    const depthWise = slopeMesh(vertices, faces, shape("box", { narrowEnd: 6, narrowBoth: true, narrowSide: "front" })).vertices;
    expect(halfWidthAt(depthWise, 2, -20, 0)).toBeCloseTo(3, 6);
    expect(halfWidthAt(depthWise, 2, 20, 0)).toBeCloseTo(3, 6);
    expect(halfWidthAt(depthWise, 2, 0, 0)).toBeCloseTo(15, 6);
    // Along the width the narrowing runs across the depth (40): the ends at x = +-15, the middle at x = 0.
    const widthWise = slopeMesh(vertices, faces, shape("box", { narrowEnd: 10, narrowBoth: true, narrowSide: "left" })).vertices;
    expect(halfWidthAt(widthWise, 0, -15, 2)).toBeCloseTo(5, 6);
    expect(halfWidthAt(widthWise, 0, 15, 2)).toBeCloseTo(5, 6);
    expect(halfWidthAt(widthWise, 0, 0, 2)).toBeCloseTo(20, 6);
  });

  it("gives a box and a round roof an exact body that follows the display", () => {
    for (const extra of [{ narrowCurve: 0 }, { narrowCurve: 0.6, narrowStart: 0.4 }, { narrowCurve: -0.5, narrowSide: "left" as const }]) {
      const box = shape("box", { narrowEnd: 8, narrowBoth: true, ...extra });
      expect(shapeHasNarrow(box)).toBe(true);
      expect(shapeHasSymmetricDeform(box)).toBe(false);
      const part = cadModifierProfileForShape(box);
      expect(part?.kind).toBe("extrusion");
      const curve = narrowCurveForShape(box);
      const alongWidth = extra.narrowSide === "left";
      // Every corner of the outline lies on the display's width at its place.
      const corners = [part!.loops[0], ...part!.loops[0].segments];
      for (const corner of corners) {
        const along = alongWidth ? corner.x : corner.z;
        const across = alongWidth ? corner.z : corner.x;
        expect(Math.abs(across)).toBeCloseTo(narrowHalfWidthAtDistance(curve, along + curve.full / 2), 6);
      }
      const alongs = corners.map((corner) => (alongWidth ? corner.x : corner.z));
      expect(Math.min(...alongs)).toBeCloseTo(-curve.full / 2, 9);
      expect(Math.max(...alongs)).toBeCloseTo(curve.full / 2, 9);
    }
    const roof = shape("roundRoof", { narrowEnd: 8, narrowBoth: true, narrowStart: 0.3, narrowCurve: 0.4 });
    const loft = cadModifierProfileForShape(roof);
    expect(loft?.kind).toBe("loft");
    const sections = loft!.sections!;
    expect(sections[0].sx).toBeCloseTo(sections[sections.length - 1].sx, 9);
    expect(Math.max(...sections.map((section) => section.sx))).toBeCloseTo(1, 9);
    expect(sections.find((section) => Math.abs(section.t - 0.5) < 1e-9)?.sx).toBeCloseTo(1, 9);
    // The loft breaks where the narrowing starts on each side of the middle.
    expect(sections.filter((section) => section.corner).map((section) => section.t)).toEqual([0.5 - 0.15, 0.5 + 0.15].map((t) => expect.closeTo(t, 9)));
  });
});
