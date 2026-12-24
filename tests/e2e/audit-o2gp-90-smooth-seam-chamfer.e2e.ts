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
});
