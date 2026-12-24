// @vitest-environment node
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { ManifoldToplevel } from "manifold-3d";
import { buildGroupedShapeFromSelection, buildIntersectionShapeFromSelection, groupedShape, manifoldFromMeshData } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, withHoleMode } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

type MeshData = ReturnType<typeof meshForShape>;
const boxAsset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;

const kernel = vi.hoisted(() => ({ runtime: null as unknown as ManifoldToplevel }));
vi.mock("@/lib/editorMeshCore", async (original) => ({
  ...(await original<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: async () => kernel.runtime,
}));
beforeAll(async () => {
  const { default: loadManifold } = await import("manifold-3d");
  kernel.runtime = await loadManifold();
  kernel.runtime.setup();
});

const LIMIT = 200_000;
const box = (id: string, width: number, depth: number, height: number, more: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({ ...makeShapeFromAsset(boxAsset, { x: 0, z: 0, elevation: 0 }, { width, depth, height }), id, ...more });

/** The volume the triangles enclose as they are drawn, without the kernel. */
function drawnVolume(mesh: MeshData) {
  let sum = 0;
  for (const [i, j, k] of mesh.faces) {
    const [a, b, c] = [mesh.vertices[i], mesh.vertices[j], mesh.vertices[k]];
    sum += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  return sum / 6;
}

function readVolume(mesh: MeshData) {
  const solid = manifoldFromMeshData(kernel.runtime, mesh);
  try {
    expect(solid.status()).toBe("NoError");
    return solid.volume();
  } finally {
    solid.delete();
  }
}

/** Two boxes standing side by side, turned, and what they have in common with a third. */
async function common(rotation: number) {
  const pair = canonicalizeShape({ ...groupedShape([box("a", 40, 40, 30), box("b", 20, 20, 30, { x: 30 })])!, groupOperation: "bundle", rotation, x: 12, z: -7 });
  const other = box("c", 25, 25, 25, { x: 21, z: -2, elevation: 9, rotation: 17 });
  return (await buildIntersectionShapeFromSelection([pair, other], LIMIT)).group!;
}

describe("gp34-80: bodies that touch in one mesh", () => {
  it("gp34-80 reads a mesh of two bodies standing side by side with all its volume, at any turn", async () => {
    const lost: string[] = [];
    for (let rotation = 0; rotation < 180; rotation += 3) {
      const mesh = meshForShape(await common(rotation));
      const drawn = drawnVolume(mesh);
      const read = readVolume(mesh);
      if (Math.abs(read - drawn) > 1) lost.push(`${rotation}: ${read.toFixed(1)} of ${drawn.toFixed(1)}`);
    }
    expect(lost).toEqual([]);
  }, 60_000);

  it("gp34-80 a hole through the result takes away the hole and nothing else", async () => {
    const body = await common(33);
    const hole = withHoleMode(box("h", 4, 4, 60, { x: body.x - 6, z: body.z, elevation: -10 }), true);
    const cut = (await buildGroupedShapeFromSelection([body, hole], LIMIT)).group!;
    const removed = drawnVolume(meshForShape(body)) - drawnVolume(meshForShape(cut));
    expect(removed).toBeGreaterThan(0);
    expect(removed).toBeLessThanOrEqual(4 * 4 * 21 + 1);
  });
});
