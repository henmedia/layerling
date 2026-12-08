import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";

/**
 * Boxes cut by upright boxes are cut without the kernel, and that result is the one taken. The kernel used to be
 * asked all the same, for a body nobody read: four fifths of the time of a plate with a grid of square holes.
 */
const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null, asked: 0 }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => {
    kernel.asked += 1;
    return kernel.runtime;
  },
}));
beforeAll(async () => {
  kernel.runtime = manifoldModule().then((runtime) => { runtime.setup(); rememberManifoldRuntime(runtime); return runtime; });
  await kernel.runtime;
});

const box = (id: string, x: number, z: number, extra: Partial<WorkplaneShape> = {}) => ({ id, name: "Box", kind: "box", color: "#cf101b", x, z, elevation: 0, rotation: 0, width: 20, depth: 20, size: 20, height: 20, locked: false, hidden: false, ...extra } as WorkplaneShape);

/** A plate of 100 x 100 x 4 with `side` x `side` square holes of 4 mm through it. */
function plateWithHoles(side: number, extra: Partial<WorkplaneShape> = {}) {
  const shapes = [box("plate", 0, 0, { width: 100, depth: 100, size: 100, height: 4 })];
  for (let i = 0; i < side; i += 1) {
    for (let j = 0; j < side; j += 1) {
      const at = (index: number) => -40 + (80 * index) / Math.max(1, side - 1);
      shapes.push(box(`h${i}-${j}`, at(i), at(j), { width: 4, depth: 4, size: 4, height: 10, elevation: -3, hole: true, ...extra }));
    }
  }
  return shapes;
}

function volume(positions: ArrayLike<number>) {
  let six = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = Array.prototype.slice.call(positions, i, i + 9) as number[];
    six += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  return Math.abs(six) / 6;
}

describe("a group of boxes cut by upright boxes", () => {
  it("is cut without asking the kernel, and is the plate less its holes", async () => {
    kernel.asked = 0;
    const result = await buildGroupedShapeFromSelection(plateWithHoles(5), 200_000);
    expect(kernel.asked).toBe(0);
    expect(result.group?.importedMesh).toBeTruthy();
    // The cutters reach a hair past their size, so the holes come out a hair larger.
    expect(Math.abs(volume(result.group!.importedMesh!.positions) - (100 * 100 * 4 - 25 * 4 * 4 * 4))).toBeLessThan(3);
    expect(result.mergeWarning).toBeUndefined();
  });

  it("still asks the kernel when a hole is turned", async () => {
    kernel.asked = 0;
    const result = await buildGroupedShapeFromSelection(plateWithHoles(2, { rotation: 30 }), 200_000);
    expect(kernel.asked).toBeGreaterThan(0);
    expect(Math.abs(volume(result.group!.importedMesh!.positions) - (100 * 100 * 4 - 4 * 4 * 4 * 4))).toBeLessThan(1);
  });
});
