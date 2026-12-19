import { describe, expect, it } from "vitest";
import { orderedCadSketchPaths } from "@/lib/sketchCadProfile";
import { sketchProfileWithoutPoint } from "@/lib/sketchPointRemoval";
import { sketchPrimitiveGeometry } from "@/lib/sketchPrimitives";
import type { SketchProfile } from "@/types/layerling";

const K = 0.5522847498307936;

function makeIdGen(tag: string) {
  let n = 0;
  return (prefix: string) => `${tag}-${prefix}-${++n}`;
}

describe("Audit gp19-13: sketchPointRemoval curved outlines and S-curve inflection", () => {
  it("keeps halfCircle closed when deleting its apex", () => {
    const hc = sketchPrimitiveGeometry("halfCircle", { x: 0, z: 0 }, makeIdGen("hc"), 40);
    const next = sketchProfileWithoutPoint(hc, hc.points[1].id);
    expect(next.segments).toHaveLength(2);
    expect(orderedCadSketchPaths(next).filter((path) => path.closed)).toHaveLength(1);
  });

  it("keeps pieSlice closed as a circular segment when deleting its corner", () => {
    const ps = sketchPrimitiveGeometry("pieSlice", { x: 0, z: 0 }, makeIdGen("ps"), 40);
    const next = sketchProfileWithoutPoint(ps, ps.points[2].id);
    expect(next.segments).toHaveLength(2);
    expect(orderedCadSketchPaths(next).filter((path) => path.closed)).toHaveLength(1);
  });

  it("keeps a 3-point circle closed as a 2-point circle when deleting another point", () => {
    const c4 = sketchPrimitiveGeometry("circle", { x: 0, z: 0 }, makeIdGen("c"), 40);
    const c3 = sketchProfileWithoutPoint(c4, c4.points[0].id);
    const c2 = sketchProfileWithoutPoint(c3, c4.points[2].id);
    expect(c2.segments).toHaveLength(2);
    expect(orderedCadSketchPaths(c2).filter((path) => path.closed)).toHaveLength(1);
  });

  it("still drops a duplicate straight line when deleting a corner of a triangle", () => {
    const tri = sketchPrimitiveGeometry("triangle", { x: 0, z: 0 }, makeIdGen("t"), 20);
    const next = sketchProfileWithoutPoint(tri, tri.points[0].id);
    expect(next.segments).toHaveLength(1);
    expect(orderedCadSketchPaths(next).filter((path) => path.closed)).toHaveLength(0);
  });

  it("does not duplicate an existing curve in the same direction", () => {
    const leaf: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, handleOut: { x: 0, z: 10 }, handleIn: { x: 0, z: -10 } },
        { id: "m", x: 10, z: 10, handleIn: { x: 5, z: 10 }, handleOut: { x: 15, z: 10 } },
        { id: "b", x: 20, z: 0, handleIn: { x: 20, z: 10 }, handleOut: { x: 20, z: -10 } },
      ],
      segments: [
        { id: "ab", startId: "a", endId: "b", kind: "bezier" },
        { id: "am", startId: "a", endId: "m", kind: "bezier" },
        { id: "mb", startId: "m", endId: "b", kind: "bezier" },
      ],
    };
    const next = sketchProfileWithoutPoint(leaf, "m");
    expect(next.segments).toHaveLength(1);
    expect(next.segments[0].id).toBe("ab");
  });

  it("does not blow up handles when deleting the inflection point of an S-curve", () => {
    const sCurve: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, handleOut: { x: K * 10, z: 0 } },
        { id: "m", x: 10, z: 10, handleIn: { x: 10, z: 10 - K * 10 }, handleOut: { x: 10, z: 10 + K * 10 } },
        { id: "b", x: 20, z: 20, handleIn: { x: 20 - K * 10, z: 20 } },
      ],
      segments: [
        { id: "s1", startId: "a", endId: "m", kind: "bezier" },
        { id: "s2", startId: "m", endId: "b", kind: "bezier" },
      ],
    };
    const next = sketchProfileWithoutPoint(sCurve, "m");
    const a = next.points.find((point) => point.id === "a")!;
    const b = next.points.find((point) => point.id === "b")!;
    expect(a.handleOut).toEqual({ x: K * 10, z: 0 });
    expect(b.handleIn).toEqual({ x: 20 - K * 10, z: 20 });
  });
});
