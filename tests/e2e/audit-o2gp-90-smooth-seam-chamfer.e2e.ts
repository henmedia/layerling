import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { cadTreatmentInvertsFace } from "@/lib/cadInvertedFaces";

/*
 * The check for a flat face turned inside out (#3017) refused sound chamfers: a seam where a rounding runs into its flat
 * side counted as chamfered when it was picked with all edges, or runs on smoothly from a picked edge. The kernel passes
 * such an edge over, so the chamfer of the rim may end as near to it as it likes.
 */

const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");

describe("a chamfer beside a seam between a rounding and its flat side", () => {
  it("is taken where the kernel leaves the seam alone", async () => {
    const cad = await OcctKernel.init({ wasm });
    const ends = (edge: ShapeHandle) => {
      const { first, last } = cad.curveParameters(edge);
      return [cad.curvePointAtParam(edge, first), cad.curvePointAtParam(edge, last)];
    };
    /** A bar with round ends, `length` between their middles. */
    const bar = (width: number, length: number, height: number, z = 0) => {
      let body = cad.translate(cad.makeBox(width, length, height), -width / 2, -length / 2, z);
      for (const y of [-length / 2, length / 2]) body = cad.fuse(body, cad.translate(cad.makeCylinder(width / 2, height), 0, y, z));
      return body;
    };
    const solidOf = (shape: ShapeHandle) => cad.getSubShapes(cad.unifySameDomain(shape), "solid")[0];
    const chamfer = (body: ShapeHandle, edges: ShapeHandle[], amount: number) => {
      const result = cad.chamfer(body, edges, amount);
      expect(cad.isValid(result)).toBe(true);
      return { taken: cad.getVolume(body) - cad.getVolume(result), inverted: cadTreatmentInvertsFace(cad, body, edges, result, { kind: "chamfer", amount, chamferAngle: 45 }) };
    };

    // All edges, the four seams with them: the same body as with the two rims alone.
    const whole = solidOf(bar(9.7, 4.5, 7.3));
    const edges = cad.getSubShapes(whole, "edge");
    const rims = edges.filter((edge) => Math.abs(ends(edge)[0].z - ends(edge)[1].z) < 1e-6);
    expect([edges.length, rims.length]).toEqual([12, 8]);
    const all = chamfer(whole, edges, 2.92);
    const rimsOnly = chamfer(whole, rims, 2.92);
    expect(all.taken).toBeCloseTo(rimsOnly.taken, 6);
    expect(rimsOnly.inverted).toBe(false);
    expect(all.inverted).toBe(false);

    // Sharp edges alone picked: the foot's upright edge runs on into the seam of the bar standing on it.
    const pillar = solidOf(cad.fuse(cad.translate(cad.makeBox(10, 1.5, 6), -5, -0.75, 0), bar(10, 1.5, 6, 6)));
    const pillarEdges = cad.getSubShapes(pillar, "edge");
    const top = pillarEdges.filter((edge) => ends(edge).every((point) => Math.abs(point.z - 12) < 1e-6));
    const foot = pillarEdges.filter((edge) => ends(edge).every((point) => Math.abs(point.x - 5) < 1e-6 && Math.abs(point.y - 0.75) < 1e-6 && point.z < 6.001));
    expect([top.length, foot.length]).toEqual([4, 1]);
    const both = chamfer(pillar, [...top, ...foot], 1);
    expect(both.taken).toBeCloseTo(chamfer(pillar, top, 1).taken + chamfer(pillar, foot, 1).taken, 6);
    expect(both.inverted).toBe(false);

    // Too wide for the top it is refused as before, the seams picked or not.
    const low = solidOf(bar(6.2, 11.4, 20));
    const upper = cad.getSubShapes(low, "edge").filter((edge) => ends(edge).some((point) => point.z > 19.9));
    expect(upper.length).toBe(8);
    expect(chamfer(low, upper, 4.5).inverted).toBe(true);
  }, 110_000);

  it("is taken beside a rounded inner corner, whose arc turns back at the picked edge", async () => {
    const cad = await OcctKernel.init({ wasm });
    // A step in a block, its inner corner rounded 0.87 mm; the step's end and the block's wall lie in one plane.
    const cross = cad.fuse(cad.translate(cad.makeBox(24, 8, 5.8), -12, -4, 0), cad.translate(cad.makeBox(8, 24, 5.8), -8, -6.6, 0));
    const body = cad.getSubShapes(cad.unifySameDomain(cross), "solid")[0];
    const lying = (shape: ShapeHandle, inside: (x: number, y: number, z: number) => boolean) => cad.getSubShapes(shape, "edge").filter((edge) => {
      const { first, last } = cad.curveParameters(edge);
      return [first, (first + last) / 2, last].every((param) => {
        const { x, y, z } = cad.curvePointAtParam(edge, param);
        return inside(x, y, z);
      });
    });
    const near = (one: number, other: number) => Math.abs(one - other) < 1e-6;
    const step = lying(body, (x, y, z) => near(x, -8) && y < -3.9 && near(z, 0));
    expect(step.length).toBe(1);
    const rounded = cad.getSubShapes(cad.fillet(body, step, 0.87), "solid")[0];
    const under = lying(rounded, (_x, _y, z) => near(z, 0));
    const result = cad.fillet(rounded, under, 0.58);
    expect(cad.isValid(result)).toBe(true);
    const box = cad.getBoundingBox(result);
    expect(box.zmin).toBeGreaterThan(-1e-3);
    expect(cad.getVolume(result)).toBeLessThan(cad.getVolume(rounded));
    expect(cadTreatmentInvertsFace(cad, rounded, under, result, { kind: "fillet", amount: 0.58 })).toBe(false);
  }, 110_000);
});
