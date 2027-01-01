import { describe, expect, it } from "vitest";
import { DirectedEdgeTable } from "@/lib/edgeTable";
import { meshIsClosed } from "@/lib/meshSeams";
import { paintSmoothLines, smoothPaintBorders, type SmoothMesh } from "@/lib/paintSmooth";

/**
 * How long "Smooth borders" (paintSmooth.ts, Discussion #3232) needs on a large mesh: the lines the view shows before
 * anything is laid, and the smoothing itself. The body is a ball of triangles painted on whole triangles in four
 * colours, as a figure painted in a slicer is: every border runs in steps, some 900 mm of them in all.
 */
function ball(depth: number, radius: number): SmoothMesh {
  const t = (1 + Math.sqrt(5)) / 2;
  const positions = [-1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, 0, 0, -1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, t, 0, -1, t, 0, 1, -t, 0, -1, -t, 0, 1];
  let faces = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  for (let level = 0; level < depth; level += 1) {
    const middles = new Map<number, number>();
    const next: number[] = [];
    const middle = (a: number, b: number) => {
      const key = a < b ? a * 16777216 + b : b * 16777216 + a;
      let found = middles.get(key);
      if (found === undefined) {
        found = positions.length / 3;
        positions.push((positions[a * 3] + positions[b * 3]) / 2, (positions[a * 3 + 1] + positions[b * 3 + 1]) / 2, (positions[a * 3 + 2] + positions[b * 3 + 2]) / 2);
        middles.set(key, found);
      }
      return found;
    };
    for (let face = 0; face < faces.length; face += 3) {
      const [a, b, c] = [faces[face], faces[face + 1], faces[face + 2]];
      const [ab, bc, ca] = [middle(a, b), middle(b, c), middle(c, a)];
      next.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
    }
    faces = next;
  }
  for (let index = 0; index < positions.length; index += 3) {
    const length = Math.hypot(positions[index], positions[index + 1], positions[index + 2]);
    for (let axis = 0; axis < 3; axis += 1) positions[index + axis] *= radius / length;
  }
  // Four colours: a cap, a slanted belt, a patch on one side, and the rest in the body's own.
  const colors: (string | null)[] = [];
  for (let face = 0; face < faces.length; face += 3) {
    const [a, b, c] = [faces[face] * 3, faces[face + 1] * 3, faces[face + 2] * 3];
    const [x, y, z] = [0, 1, 2].map((axis) => (positions[a + axis] + positions[b + axis] + positions[c + axis]) / 3);
    colors.push(y > radius * 0.6 ? "#ff0000" : Math.abs(x * 0.4 + y * 0.8 + z * 0.3) < radius * 0.12 ? "#00ff00" : Math.hypot(x - radius, y, z) < radius * 0.5 ? "#0000ff" : null);
  }
  return { positions, faces, colors };
}

function neighboursOf(mesh: SmoothMesh) {
  const count = mesh.faces.length / 3;
  const edges = new DirectedEdgeTable(count * 3);
  const faceAt = new Int32Array(edges.capacity);
  for (let face = 0; face < count; face += 1) for (let corner = 0; corner < 3; corner += 1) faceAt[edges.slot(mesh.faces[face * 3 + corner], mesh.faces[face * 3 + ((corner + 1) % 3)])] = face;
  const out = new Int32Array(count * 3).fill(-1);
  for (let face = 0; face < count; face += 1) for (let corner = 0; corner < 3; corner += 1) {
    const across = edges.find(mesh.faces[face * 3 + ((corner + 1) % 3)], mesh.faces[face * 3 + corner]);
    if (across >= 0) out[face * 3 + corner] = faceAt[across];
  }
  return out;
}

const timed = <T,>(run: () => T) => {
  const start = performance.now();
  const value = run();
  return { value, ms: Number((performance.now() - start).toFixed(1)) };
};

describe("smoothing the borders of a painted ball", () => {
  it.each([[6, 81_920], [7, 327_680], [8, 1_310_720]])("prints the times for an icosahedron divided %i times (%i triangles)", (depth, triangles) => {
    const mesh = ball(depth, 40);
    expect(mesh.faces.length / 3).toBe(triangles);
    const neighbours = neighboursOf(mesh);
    const options = { strength: 2, angle: 45 };
    const lines = timed(() => paintSmoothLines(mesh, neighbours, options));
    const smoothed = timed(() => smoothPaintBorders(mesh, neighbours, options));
    const result = smoothed.value!;
    const faces = result.mesh.faces.length / 3;
    process.stdout.write(`${JSON.stringify({ triangles, previewMs: lines.ms, previewSegments: lines.value!.lines.length / 6, smoothMs: smoothed.ms, movedMm: Math.round(result.moved), trianglesAfter: faces, limited: result.limited })}\n`);
    const tuples: [number, number, number][] = [];
    for (let face = 0; face < result.mesh.faces.length; face += 3) tuples.push([result.mesh.faces[face], result.mesh.faces[face + 1], result.mesh.faces[face + 2]]);
    expect(meshIsClosed(tuples)).toBe(true);
    // Not many more triangles than there were, and the view is not held up for long.
    expect(faces).toBeLessThan(triangles * 1.5 + 40_000);
    expect(lines.ms).toBeLessThan(5_000);
    expect(smoothed.ms).toBeLessThan(30_000);
  }, 120_000);
});
