import { describe, expect, it } from "vitest";
import { importedMeshWorldPositions, meshForShape } from "@/lib/editorMeshCore";
import { weldFlatOnGrid, weldOnGrid } from "@/lib/gridWeld";
import { forgetSimplifySources, simplifyKeptSource, simplifyTrianglePositions } from "@/lib/meshSimplify";
import { bodyOverhang, overhangCover, overhangFigures, plateEdgeOverhang } from "@/lib/overhangFigures";
import { printCheckOpenMeshes } from "@/lib/printCheck";
import type { WorkplaneShape } from "@/types/layerling";

/** A ball as a triangle soup, `rings` bands from pole to pole; without its last `open` triangles it is open there. */
function ballSoup(rings: number, radius = 10, open = 0) {
  const point = (i: number, j: number) => {
    const theta = Math.PI * i / rings, phi = 2 * Math.PI * (j % (rings * 2)) / (rings * 2);
    return [radius * Math.sin(theta) * Math.cos(phi), radius + radius * Math.cos(theta), radius * Math.sin(theta) * Math.sin(phi)];
  };
  const soup: number[] = [];
  for (let i = 0; i < rings; i += 1) {
    for (let j = 0; j < rings * 2; j += 1) {
      const a = point(i, j), b = point(i + 1, j), c = point(i + 1, j + 1), d = point(i, j + 1);
      if (i > 0) soup.push(...a, ...d, ...b);
      if (i < rings - 1) soup.push(...d, ...c, ...b);
    }
  }
  return soup.slice(0, soup.length - open * 9);
}

function meshShape(id: string, positions: number[], patch: Partial<WorkplaneShape> = {}) {
  return {
    id, name: id, kind: "mesh", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0, size: 20, width: 20, depth: 20, height: 20,
    importedMesh: { positions, baseWidth: 20, baseDepth: 20, baseHeight: 20, triangleCount: positions.length / 9, sourceFormat: "stl" },
    ...patch,
  } as unknown as WorkplaneShape;
}

describe("an imported mesh read where its numbers lie", () => {
  const placed: Partial<WorkplaneShape> = { x: 12.5, z: -7.25, elevation: 3, rotation: 33, rotationX: 20, rotationZ: -75, width: 31, depth: 17, height: 26 };

  it("gives the very corners meshForShape gives, also turned, stretched and mirrored", () => {
    for (const patch of [{}, placed, { ...placed, mirrorX: true }, { ...placed, mirrorY: true, mirrorZ: true }] as Array<Partial<WorkplaneShape>>) {
      const shape = meshShape("ball", ballSoup(8), patch);
      const flat = importedMeshWorldPositions(shape)!;
      expect(Array.from(flat)).toEqual(meshForShape(shape).vertices.flat());
    }
  });

  it("leaves a tapered or twisted mesh to meshForShape", () => {
    expect(importedMeshWorldPositions(meshShape("ball", ballSoup(6), { taperTopScale: 0.5 }))).toBeNull();
    expect(importedMeshWorldPositions(meshShape("ball", ballSoup(6), { extrudeTwist: 40 } as Partial<WorkplaneShape>))).toBeNull();
    expect(importedMeshWorldPositions({ id: "b", kind: "box" } as unknown as WorkplaneShape)).toBeNull();
  });

  it("welds a flat list as it welds corners", () => {
    const soup = ballSoup(10);
    const corners = Array.from({ length: soup.length / 3 }, (_, index) => soup.slice(index * 3, index * 3 + 3));
    const flat = weldFlatOnGrid(soup, 1e-4), listed = weldOnGrid(corners, 1e-4);
    expect(flat.count).toBe(listed.count);
    expect(Array.from(flat.ids)).toEqual(Array.from(listed.ids));
    expect(flat.first).toEqual(listed.first);
  });

  it("counts the open edges of a mirrored, turned import, and finds the same box as before", () => {
    const shape = meshShape("open", ballSoup(8, 10, 3), { ...placed, mirrorX: true });
    const [found] = printCheckOpenMeshes([shape]);
    expect(found.openEdges).toBeGreaterThan(0);
    const vertices = meshForShape(shape).vertices;
    for (let axis = 0; axis < 3; axis += 1) {
      expect(found.box.min[axis]).toBe(Math.min(...vertices.map((vertex) => vertex[axis])));
      expect(found.box.max[axis]).toBe(Math.max(...vertices.map((vertex) => vertex[axis])));
    }
    // A tapered one goes the long way and counts the same edges: the taper moves corners, it joins none.
    const tapered = printCheckOpenMeshes([meshShape("open", ballSoup(8, 10, 3), { taperTopScale: 0.8 })]);
    expect(tapered[0].openEdges).toBe(printCheckOpenMeshes([meshShape("open", ballSoup(8, 10, 3))])[0].openEdges);
    expect(printCheckOpenMeshes([meshShape("closed", ballSoup(8), placed)])).toEqual([]);
  });
});

describe("the overhang of bodies whose meshes the cover has read", () => {
  it("reads the same with the cover's meshes as with meshes of its own", () => {
    const shapes = [meshShape("a", ballSoup(10), { x: 0 }), meshShape("b", ballSoup(10), { x: 12, elevation: 4 })];
    const cover = overhangCover(shapes);
    for (const shape of shapes) {
      // Without `byKey` the body is meshed anew, as it was before.
      expect(bodyOverhang(shape, 45, Infinity, cover)).toEqual(bodyOverhang(shape, 45, Infinity, { parts: cover.parts }));
    }
    expect(overhangFigures(shapes, 45).areaMm2).toBeGreaterThan(0);
  });

  it("reads the body before an edge treatment anew when it or the angle changes", () => {
    const flatBox = (id: string) => ({ id, name: id, kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0, size: 20, width: 20, depth: 20, height: 20 }) as unknown as WorkplaneShape;
    const ball = meshShape("ball", ballSoup(12));
    const box = flatBox("box");
    const first = plateEdgeOverhang(box, ball, 45);
    expect(first).not.toBeNull();
    expect(plateEdgeOverhang(box, ball, 45)).toEqual(first);
    // The ball before as after: it hangs over as much, so the treatment added nothing.
    expect(plateEdgeOverhang(ball, ball, 45)).toBeNull();
    expect(plateEdgeOverhang(box, ball, 45)).toEqual(first);
    expect(plateEdgeOverhang(box, ball, 30)?.angle).toBe(30);
  });
});

describe("a mesh the simplifier keeps between two counts", () => {
  it("answers as a mesh read anew, with and without kept edges, and says when it keeps nothing", async () => {
    const soup = ballSoup(24);
    forgetSimplifySources();
    expect(await simplifyKeptSource(1, undefined, 200)).toEqual({ missing: true });
    for (const keepEdges of [false, true]) {
      for (const target of [600, 200, 900, 5, soup.length / 9]) {
        const kept = await simplifyKeptSource(1, target === 600 && !keepEdges ? soup : undefined, target, { keepEdges });
        expect(kept).toEqual(await simplifyTrianglePositions(soup, target, { keepEdges }));
      }
    }
    // Another mesh takes its place; the first is gone.
    const other = ballSoup(12);
    expect(await simplifyKeptSource(2, other, 100)).toEqual(await simplifyTrianglePositions(other, 100));
    expect(await simplifyKeptSource(1, undefined, 200)).toEqual({ missing: true });
    forgetSimplifySources();
    expect(await simplifyKeptSource(2, undefined, 100)).toEqual({ missing: true });
  });
});
