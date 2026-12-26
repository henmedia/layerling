import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { manifoldMeshToPositions } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { meshOffsetPositions } from "@/lib/meshOffset";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit gp35-55: meshOffsetPositions shrink must not over-erode thin walls, hollow shells or curved solids", () => {
  let runtime: Awaited<ReturnType<typeof manifoldModule>>;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  const base = {
    id: "src",
    name: "Mesh",
    kind: "box",
    color: "#888888",
    x: 0,
    z: 0,
    elevation: 0,
    size: 10,
    width: 10,
    depth: 10,
    height: 10,
    rotation: 0,
  } as WorkplaneShape;

  function toMeshShape(solid: InstanceType<typeof runtime.Manifold>): WorkplaneShape {
    const shape = splitShapeFromWorldPositions(base, manifoldMeshToPositions(solid.getMesh()), "mesh", "Mesh");
    if (!shape) throw new Error("failed to build mesh shape");
    return shape;
  }

  function weld(positions: number[]) {
    const mesh = new runtime.Mesh({
      numProp: 3,
      vertProperties: Float32Array.from(positions),
      triVerts: Uint32Array.from({ length: positions.length / 3 }, (_, index) => index),
    });
    mesh.merge();
    return runtime.Manifold.ofMesh(mesh);
  }

  it("keeps a thin tilted plate over 1,000 triangles intact when shrunk by 0.5 mm", async () => {
    // 1.15 mm plate tilted so its normal aligns with (1, 1, 1)/sqrt(3), paired with a sphere post (> 1,000 tris).
    const plate = runtime.Manifold.cube([20, 1.15, 20], true).rotate([45, 0, -Math.atan(Math.SQRT1_2) * (180 / Math.PI)]);
    const post = runtime.Manifold.sphere(3, 48).translate([30, 0, 0]);
    const body = runtime.Manifold.compose([plate, post]);
    const shape = toMeshShape(body);
    expect(shape.importedMesh!.triangleCount).toBeGreaterThan(1000);

    const shrunk = await meshOffsetPositions(shape, 0.5, true, runtime);
    expect("positions" in shrunk).toBe(true);
    if (!("positions" in shrunk)) return;

    const moved = weld(shrunk.positions);
    expect(moved.status()).toBe("NoError");
    // Both the thin tilted plate and the post must survive (HEAD silently dropped the plate).
    expect(moved.decompose().length).toBe(2);
    expect(moved.volume()).toBeGreaterThan(150);

    [plate, post, body, moved].forEach((solid) => solid.delete());
  }, 60_000);

  it("keeps a thin hollow sphere shell closed without punching through-holes when shrunk", async () => {
    const outer = runtime.Manifold.sphere(10, 32);
    const inner = runtime.Manifold.sphere(8.85, 32);
    const shell = outer.subtract(inner);
    const shape = toMeshShape(shell);
    expect(shape.importedMesh!.triangleCount).toBeGreaterThan(1000);

    const shrunk = await meshOffsetPositions(shape, 0.5, true, runtime);
    expect("positions" in shrunk).toBe(true);
    if (!("positions" in shrunk)) return;

    const moved = weld(shrunk.positions);
    expect(moved.status()).toBe("NoError");
    // HEAD punched 8 through-holes (genus 7, volume ~24 mm³); inscribed ball keeps the shell intact (> 150 mm³, genus <= -1).
    expect(moved.volume()).toBeGreaterThan(150);
    expect(moved.genus()).toBeLessThanOrEqual(-1);

    [outer, inner, shell, moved].forEach((solid) => solid.delete());
  }, 60_000);

  it("does not shrink a solid sphere past the requested distance", async () => {
    const sphere = runtime.Manifold.sphere(10, 36);
    const shape = toMeshShape(sphere);
    expect(shape.importedMesh!.triangleCount).toBeLessThanOrEqual(1000);

    const shrunk = await meshOffsetPositions(shape, 5, true, runtime);
    expect("positions" in shrunk).toBe(true);
    if (!("positions" in shrunk)) return;

    const moved = weld(shrunk.positions);
    expect(moved.status()).toBe("NoError");
    // True shrunk sphere R=5 has volume 523.6 mm³; HEAD over-eroded to ~354 mm³.
    expect(moved.volume()).toBeGreaterThan(500);
    const room = moved.minGap(runtime.Manifold.cube([60, 60, 60], true).subtract(sphere), 10);
    expect(room).toBeLessThanOrEqual(5 + 0.005);

    [sphere, moved].forEach((solid) => solid.delete());
  }, 60_000);
});
