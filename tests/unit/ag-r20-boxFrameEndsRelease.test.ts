import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { shapeBoxFrame } from "@/lib/boxFrame";
import { createBoxFrameWithEndsGeometry } from "@/lib/boxFrameEnds";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 20: the frame of a Rounded box with rounded ends, cut with plain openings, let go of every Manifold
 * it made but the cube behind each opening, before that was moved into place. Manifold has no garbage collection of its
 * own, so each rebuild of such a box kept up to three cubes in the mesh kernel's memory.
 */

let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

describe("box frame with rounded ends", () => {
  it("lets go of the cubes it cuts the openings with", () => {
    const shape = {
      id: "frame", name: "Rounded box", kind: "roundedBox", x: 0, z: 0, elevation: 0, size: 30, width: 30, depth: 40, height: 20, rotation: 0, color: "#e74c3c",
      boxFrame: true, cornerFillet: 3, topBottomFillet: 2, boxFrameX: 16, boxFrameY: 24, boxFrameZ: 12,
    } as WorkplaneShape;
    const frame = shapeBoxFrame(shape)!;
    // Plain openings, so each is cut with a cube.
    const plain = { ...frame, innerRadii: undefined, sideRadii: undefined };
    expect(plain.ends).toBeTruthy();
    const cubes: Array<{ deleted: boolean }> = [];
    const cube = runtime.Manifold.cube;
    runtime.Manifold.cube = ((...args: Parameters<typeof cube>) => {
      const made = cube(...args);
      const entry = { deleted: false };
      cubes.push(entry);
      const remove = made.delete.bind(made);
      made.delete = () => {
        entry.deleted = true;
        remove();
      };
      return made;
    }) as typeof cube;
    try {
      createBoxFrameWithEndsGeometry(30, 20, 40, plain);
    } finally {
      runtime.Manifold.cube = cube;
    }
    expect(cubes).toHaveLength(3);
    expect(cubes.every((entry) => entry.deleted)).toBe(true);
  });
});
