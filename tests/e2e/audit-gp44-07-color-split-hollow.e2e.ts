import { beforeAll, describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { splitSolidByColors, type ColorSplitMesh } from "@/lib/colorSplit";
import type { Vec3 } from "@/lib/editorMeshCore";

type Kernel = Awaited<ReturnType<typeof Module>>;
type Solid = ReturnType<Kernel["Manifold"]["cube"]>;
let kernel: Kernel;

beforeAll(async () => {
  kernel = await Module();
  kernel.setup();
});

function painted(solid: Solid, colorAt: (middle: Vec3) => string): ColorSplitMesh {
  const mesh = solid.getMesh();
  const vertices: Vec3[] = [];
  for (let at = 0; at < mesh.vertProperties.length; at += mesh.numProp) {
    vertices.push([mesh.vertProperties[at], mesh.vertProperties[at + 1], mesh.vertProperties[at + 2]]);
  }
  const faces: [number, number, number][] = [];
  const colors: string[] = [];
  for (let at = 0; at < mesh.triVerts.length; at += 3) {
    const face: [number, number, number] = [mesh.triVerts[at], mesh.triVerts[at + 1], mesh.triVerts[at + 2]];
    faces.push(face);
    const middle = [0, 1, 2].map((axis) => face.reduce((sum, corner) => sum + vertices[corner][axis], 0) / 3) as Vec3;
    colors.push(colorAt(middle));
  }
  return { vertices, faces, colors };
}

describe("Audit gp44-07: splitSolidByColors on hollow bodies (real Manifold kernel)", () => {
  it("preserves the internal cavity of a hollow body painted with spots on opposite sides or a waist band", () => {
    const created: Array<{ delete?: () => void }> = [];
    try {
      // Hollow 40x40x40 cube with a closed 24x24x24 cavity (wall 8 mm, true volume 50,176 mm³).
      const outer = kernel.Manifold.cube([40, 40, 40], true).refine(16);
      const inner = kernel.Manifold.cube([24, 24, 24], true).refine(8);
      const hollow = outer.subtract(inner);
      created.push(outer, inner, hollow);
      const origVol = hollow.volume();

      // Case 1: Two spots on opposite walls (+X and -X), depth 3 mm (cavity untouched inside base colour).
      const twoSpots = painted(hollow, ([x, y, z]) =>
        Math.abs(x) > 19.9 && Math.abs(y) < 6 && Math.abs(z) < 6 ? "#ff0000" : "#808080");
      const r1 = splitSolidByColors(kernel, twoSpots, { depth: 3 }, created);
      if ("error" in r1) throw new Error(r1.error);
      const red1 = r1.pieces.find((p) => p.color === "#ff0000")!;
      const grey1 = r1.pieces.find((p) => p.color === "#808080")!;
      expect(red1.solid.volume()).toBeGreaterThan(500);
      expect(red1.solid.volume()).toBeLessThan(2000);
      expect(grey1.solid.volume()).toBeGreaterThan(48_000);
      expect(grey1.solid.volume()).toBeLessThan(50_000);
      expect(red1.solid.volume() + grey1.solid.volume()).toBeCloseTo(origVol, 0);
      const grey1Parts = grey1.solid.decompose();
      created.push(...grey1Parts);
      expect(grey1Parts.some((c) => c.volume() < -13_000)).toBe(true);
      const ov1 = red1.solid.intersect(grey1.solid);
      created.push(ov1);
      expect(ov1.volume()).toBeLessThan(1e-3);

      // Case 2: Outer band around the waist (cavity untouched inside base colour).
      const waist = painted(hollow, ([x, y, z]) =>
        Math.abs(z) < 5 && (Math.abs(x) > 19.9 || Math.abs(y) > 19.9) ? "#ff0000" : "#808080");
      const r2 = splitSolidByColors(kernel, waist, { depth: 3 }, created);
      if ("error" in r2) throw new Error(r2.error);
      const red2 = r2.pieces.find((p) => p.color === "#ff0000")!;
      const grey2 = r2.pieces.find((p) => p.color === "#808080")!;
      expect(red2.solid.volume()).toBeGreaterThan(3_000);
      expect(red2.solid.volume()).toBeLessThan(6_000);
      expect(red2.solid.volume() + grey2.solid.volume()).toBeCloseTo(origVol, 0);
      const grey2Parts = grey2.solid.decompose();
      created.push(...grey2Parts);
      expect(grey2Parts.some((c) => c.volume() < -13_000)).toBe(true);
    } finally {
      new Set(created).forEach((x) => { try { x.delete?.(); } catch {} });
    }
  });

  it("preserves an internal cavity enclosed inside a painted colour piece", () => {
    const created: Array<{ delete?: () => void }> = [];
    try {
      // Hollow 40x40x40 cube with a 10x10x10 cavity inside the z > 2 red region (true volume 63,000 mm³).
      const outer = kernel.Manifold.cube([40, 40, 40], true).refine(16);
      const inner = kernel.Manifold.cube([10, 10, 10], true).translate([0, 0, 10]).refine(4);
      const hollow = outer.subtract(inner);
      created.push(outer, inner, hollow);
      const origVol = hollow.volume();

      const mesh = painted(hollow, ([, , z]) => (z > 2 ? "#ff0000" : "#808080"));
      const res = splitSolidByColors(kernel, mesh, { depth: 20 }, created);
      if ("error" in res) throw new Error(res.error);
      const red = res.pieces.find((p) => p.color === "#ff0000")!;
      const grey = res.pieces.find((p) => p.color === "#808080")!;
      expect(red.solid.volume() + grey.solid.volume()).toBeCloseTo(origVol, 0);
      const redParts = red.solid.decompose();
      created.push(...redParts);
      expect(redParts.some((c) => c.volume() < -900)).toBe(true);
    } finally {
      new Set(created).forEach((x) => { try { x.delete?.(); } catch {} });
    }
  });
});
