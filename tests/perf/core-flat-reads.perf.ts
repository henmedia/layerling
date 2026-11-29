import { describe, expect, it } from "vitest";
import { importedMeshWorldPositions, meshAabb, meshForShape } from "@/lib/editorMeshCore";
import { meshPartCount, meshPartCountOfPositions } from "@/lib/meshPartCount";
import { modelSplitPlane } from "@/lib/modelSplit";
import { weldMeshVertices } from "@/lib/objExport";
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

const ms = (run: () => void) => {
  const start = performance.now();
  run();
  return Math.round(performance.now() - start);
};

describe("the editor's own readings of a large import", () => {
  it("measures box, part count, split steps and welding for a million triangles", async () => {
    const soup = ballSoup(500);
    const shape = {
      id: "ball", name: "ball", kind: "mesh", color: "#888888", x: 12, z: -7, elevation: 3, rotation: 20, rotationX: 15, size: 80, width: 80, depth: 80, height: 80,
      importedMesh: { positions: soup, baseWidth: 80, baseDepth: 80, baseHeight: 80, triangleCount: soup.length / 9, sourceFormat: "stl" },
    } as unknown as WorkplaneShape;

    // The box as it was: through every corner of meshForShape.
    const boxBefore = ms(() => {
      let min = Infinity;
      meshForShape(shape).vertices.forEach(([x]) => { min = Math.min(min, x); });
    });
    const boxAfter = ms(() => meshAabb(shape));

    const partsBefore = ms(() => meshPartCount(meshForShape(shape), 0.0005));
    const partsAfter = ms(() => meshPartCountOfPositions(importedMeshWorldPositions(shape)!, 0.0005));

    // Ten steps of a dragged split plane; the tool asks twice a step. Before, every ask read all points anew: a copy
    // of the list stands for that here.
    const points = meshForShape(shape).vertices;
    const copy = [...points];
    const stepsBefore = ms(() => {
      for (let step = 0; step < 10; step += 1) {
        modelSplitPlane(step % 2 ? points : copy, "y", 10 + step / 10, [0.001 * step, 0]);
        modelSplitPlane(step % 2 ? points : copy, "y", 10 + step / 10, [0.001 * step + 0.0005, 0]);
      }
    });
    modelSplitPlane(points, "y", 10);
    const stepsAfter = ms(() => {
      for (let step = 0; step < 10; step += 1) {
        modelSplitPlane(points, "y", 10 + step / 10);
        modelSplitPlane(points, "y", 10 + step / 10);
      }
    });

    const mesh = meshForShape(shape);
    const old = await import("./_objExportOld").then((module) => module.weldMeshVertices, () => null);
    const weldBefore = old ? ms(() => old(mesh)) : null;
    const weldAfter = ms(() => weldMeshVertices(mesh));

    process.stdout.write(`${JSON.stringify({ triangles: soup.length / 9, boxBefore, boxAfter, partsBefore, partsAfter, stepsBefore, stepsAfter, weldBefore, weldAfter })}\n`);
    expect(stepsAfter).toBeLessThan(stepsBefore);
  });
});
