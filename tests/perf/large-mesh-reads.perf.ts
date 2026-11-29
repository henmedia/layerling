import { describe, expect, it } from "vitest";
import { meshForShape } from "@/lib/editorMeshCore";
import { weldOnGrid } from "@/lib/gridWeld";
import { forgetSimplifySources, simplifyKeptSource, simplifyTrianglePositions } from "@/lib/meshSimplify";
import { bodyOverhang, overhangBodies, overhangCover, overhangFigures } from "@/lib/overhangFigures";
import { printCheckOpenMeshes } from "@/lib/printCheck";
import { surfaceMeshReport } from "@/lib/surfaceTextureMesh";
import type { WorkplaneShape } from "@/types/layerling";

/** A ball as a triangle soup of about 4 * rings² triangles. */
function ballSoup(rings: number, radius = 40) {
  const point = (i: number, j: number) => {
    const theta = Math.PI * i / rings, phi = 2 * Math.PI * (j % (rings * 2)) / (rings * 2);
    return [radius * Math.sin(theta) * Math.cos(phi), radius + radius * Math.cos(theta), radius * Math.sin(theta) * Math.sin(phi)];
  };
  const soup: number[] = [];
  for (let i = 0; i < rings; i += 1) {
    for (let j = 0; j < rings * 2; j += 1) {
      const a = point(i, j), b = point(i + 1, j), c = point(i + 1, j + 1), d = point(i, j + 1);
      if (i > 0) soup.push(a[0], a[1], a[2], d[0], d[1], d[2], b[0], b[1], b[2]);
      if (i < rings - 1) soup.push(d[0], d[1], d[2], c[0], c[1], c[2], b[0], b[1], b[2]);
    }
  }
  return soup;
}

function meshShape(id: string, positions: number[], patch: Partial<WorkplaneShape> = {}) {
  return {
    id, name: id, kind: "mesh", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 20, size: 80, width: 80, depth: 80, height: 80,
    importedMesh: { positions, baseWidth: 80, baseDepth: 80, baseHeight: 80, triangleCount: positions.length / 9, sourceFormat: "stl" },
    ...patch,
  } as unknown as WorkplaneShape;
}

const ms = (run: () => void) => {
  const start = performance.now();
  run();
  return Math.round(performance.now() - start);
};

describe("large imported meshes", () => {
  for (const rings of [250, 500]) {
    it(`reads ${4 * rings * rings} triangles: overhang line, open edges, simplify`, async () => {
      const soup = ballSoup(rings);
      const triangles = soup.length / 9;
      const shape = meshShape("ball", soup);
      const open = meshShape("open", soup.slice(0, soup.length - 27));

      // The overhang line as it was: the cover reads the mesh, the body reads it again.
      const overhangBefore = ms(() => {
        const cover = overhangCover([shape]);
        for (const body of overhangBodies([shape])) bodyOverhang(body, 45, Infinity, { parts: cover.parts });
      });
      const overhangAfter = ms(() => overhangFigures([shape], 45));

      // The open edges as they were: the mesh as corners and triangles, welded, counted.
      const openBefore = ms(() => {
        const mesh = meshForShape(open);
        const { ids, count } = weldOnGrid(mesh.vertices, 1e-4);
        const corners: number[] = [];
        for (const [a, b, c] of mesh.faces) if (ids[a] !== ids[b] && ids[b] !== ids[c] && ids[c] !== ids[a]) corners.push(ids[a], ids[b], ids[c]);
        surfaceMeshReport(Uint32Array.from(corners), count);
      });
      const openAfter = ms(() => expect(printCheckOpenMeshes([open])).toHaveLength(1));

      // Four rests of the slider, with edges kept: each read anew, and with the mesh kept.
      const targets = [0.5, 0.3, 0.2, 0.1].map((share) => Math.round(triangles * share));
      let start = performance.now();
      for (const target of targets) await simplifyTrianglePositions(soup, target, { keepEdges: true });
      const simplifyBefore = Math.round((performance.now() - start) / targets.length);
      forgetSimplifySources();
      start = performance.now();
      await simplifyKeptSource(1, soup, targets[0], { keepEdges: true });
      const simplifyFirst = Math.round(performance.now() - start);
      start = performance.now();
      for (const target of targets.slice(1)) await simplifyKeptSource(1, undefined, target, { keepEdges: true });
      const simplifyNext = Math.round((performance.now() - start) / (targets.length - 1));
      forgetSimplifySources();

      process.stdout.write(`${JSON.stringify({ triangles, overhangBefore, overhangAfter, openBefore, openAfter, simplifyBefore, simplifyFirst, simplifyNext })}\n`);
      expect(simplifyNext).toBeLessThan(simplifyBefore);
    });
  }
});
