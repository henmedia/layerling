import { describe, expect, it } from "vitest";
import { meshForShape } from "@/lib/editorMeshCore";
import { segmentMesh, summarizeSegmentation, weldMesh } from "@/lib/meshSurfaceSegments";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp33-11: the library's own ring, exported and read back, came out as 160 cylinders, one for each strip along
 * the tube: the first guess at the torus was a little too far off to be refined. Make exact and the STEP export find
 * the ring now. The edge tool does not: a fillet saved on such a mesh is found again by the strips' edge numbers.
 */
function ring(width: number, height: number) {
  const mesh = meshForShape({ id: "ring", name: "Torus", kind: "torus", color: "#0098c7", x: 0, z: 0, elevation: 0, rotation: 0, width, depth: width, height, size: width } as unknown as WorkplaneShape)!;
  return weldMesh(new Float32Array(mesh.faces.flatMap((face) => face.flatMap((corner) => [...mesh.vertices[corner]]))));
}

describe("audit gp33-11: a ring is one torus whatever its number of steps", () => {
  it.each([[34, 8], [60, 12], [100, 20], [20, 5]])("finds the library ring %i mm wide and %i mm high as one torus", (width, height) => {
    const seg = segmentMesh(ring(width, height), { freeNumbers: true })!;
    expect(summarizeSegmentation(seg)).toMatchObject({ torus: 1, cylinder: 0, sphere: 0, cone: 0, facets: 0 });
    expect(seg.regions).toHaveLength(1);
  }, 30_000);

  it("leaves a ring in its strips where saved numbers may refer to them", () => {
    // 96 steps round the axis and 16 round the tube: fourteen faces, as before.
    const out: number[] = [];
    const at = (i: number, j: number) => {
      const u = (2 * Math.PI * (i % 96)) / 96, v = (2 * Math.PI * (j % 16)) / 16;
      return [(20 + 5 * Math.cos(v)) * Math.cos(u), (20 + 5 * Math.cos(v)) * Math.sin(u), 5 * Math.sin(v)];
    };
    for (let i = 0; i < 96; i += 1) for (let j = 0; j < 16; j += 1) out.push(...at(i, j), ...at(i + 1, j), ...at(i + 1, j + 1), ...at(i, j), ...at(i + 1, j + 1), ...at(i, j + 1));
    const mesh = weldMesh(Float32Array.from(out));
    expect(segmentMesh(mesh)!.regions).toHaveLength(14);
    expect(segmentMesh(mesh, { freeNumbers: true })!.regions).toHaveLength(1);
  }, 30_000);
});
