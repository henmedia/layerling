import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import { offsetSolid } from "@/lib/cadShell";
import { applyOffsetResultsToShapes, finishOffsetCopy, resolveOffsetCopyRole, type OffsetCopyRole } from "@/lib/offsetCopy";
import { cloneWorkplaneShapeTreeWithFreshIds } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeBoxShape(id: string, name: string, width: number, depth: number, height: number, color = "#e11d48"): WorkplaneShape {
  return {
    id,
    name,
    kind: "box",
    width,
    depth,
    height,
    x: 0,
    y: 0,
    z: 0,
    rotation: 0,
    color,
  };
}

/**
 * Discussion #2559: Offset body "keep the original" with the roles swapped (original becomes the hole,
 * grown or shrunk copy is added as a solid) verified against the real OCCT kernel.
 */
describe("offset body copy-as-solid with the real OCCT kernel (Discussion #2559)", () => {
  let kernel: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  function runOffsetOnBox(
    shapes: WorkplaneShape[],
    targetIds: string[],
    distance: number,
    shrink: boolean,
    copyRole: OffsetCopyRole,
  ) {
    const results = targetIds.map((id) => {
      const target = shapes.find((shape) => shape.id === id)!;
      const box = kernel.makeBox(target.width, target.depth, target.height);
      const offsetHandle = offsetSolid(kernel, box, distance, shrink, "sharp");
      const bounds = kernel.getBoundingBox(offsetHandle, false);
      const volume = kernel.getVolume(offsetHandle);
      kernel.release(offsetHandle);
      kernel.release(box);

      const cloned = cloneWorkplaneShapeTreeWithFreshIds(target, "offset");
      const offset = finishOffsetCopy(
        {
          ...cloned,
          width: bounds.xmax - bounds.xmin,
          depth: bounds.ymax - bounds.ymin,
          height: bounds.zmax - bounds.zmin,
        },
        copyRole,
      );
      return { target, offset, volume };
    });

    const next = applyOffsetResultsToShapes(shapes, results, copyRole);
    return { next, results };
  }

  it("grows a body with copyAs=solid: original turns into a hole, copy is solid and larger by 2 * distance", () => {
    const calc = makeBoxShape("calc", "Calculator", 40, 30, 20, "#2563eb");
    const { next, results } = runOffsetOnBox([calc], ["calc"], 2, false, "solid");

    expect(next).toHaveLength(2);
    const [original, solidCopy] = next;
    expect(original.id).toBe("calc");
    expect(original.hole).toBe(true);
    expect(original.width).toBe(40);
    expect(original.depth).toBe(30);
    expect(original.height).toBe(20);

    expect(solidCopy.id).not.toBe("calc");
    expect(solidCopy.hole).toBe(false);
    expect(solidCopy.color).toBe("#2563eb");
    expect(solidCopy.width).toBeCloseTo(44, 4);
    expect(solidCopy.depth).toBeCloseTo(34, 4);
    expect(solidCopy.height).toBeCloseTo(24, 4);
    expect(results[0].volume).toBeCloseTo(44 * 34 * 24, 2);
  });

  it("shrinks a body with copyAs=solid: original turns into a hole, copy is solid and smaller by 2 * distance", () => {
    const outer = makeBoxShape("outer", "Outer", 40, 30, 20, "#16a34a");
    const { next, results } = runOffsetOnBox([outer], ["outer"], 2, true, "solid");

    expect(next).toHaveLength(2);
    const [original, solidCopy] = next;
    expect(original.hole).toBe(true);
    expect(solidCopy.hole).toBe(false);
    expect(solidCopy.color).toBe("#16a34a");
    expect(solidCopy.width).toBeCloseTo(36, 4);
    expect(solidCopy.depth).toBeCloseTo(26, 4);
    expect(solidCopy.height).toBeCloseTo(16, 4);
    expect(results[0].volume).toBeCloseTo(36 * 26 * 16, 2);
  });

  it("keeps copyAs=hole unchanged: original stays solid, grown copy is a hole", () => {
    const part = makeBoxShape("part", "Part", 40, 30, 20, "#d97706");
    const { next } = runOffsetOnBox([part], ["part"], 0.2, false, "hole");

    expect(next).toHaveLength(2);
    expect(next[0].hole).toBeFalsy();
    expect(next[1].hole).toBe(true);
    expect(next[1].width).toBeCloseTo(40.4, 4);
  });

  it("handles two selected bodies with copyAs=solid and resolves the MCP parameter", () => {
    const role = resolveOffsetCopyRole({ copyAs: "solid" });
    expect(role).toBe("solid");

    const a = makeBoxShape("a", "Body A", 30, 20, 10, "#ef4444");
    const b = makeBoxShape("b", "Body B", 25, 25, 15, "#8b5cf6");
    const { next } = runOffsetOnBox([a, b], ["a", "b"], 1.5, false, role!);

    expect(next).toHaveLength(4);
    expect(next[0].id).toBe("a");
    expect(next[0].hole).toBe(true);
    expect(next[1].id).toBe("b");
    expect(next[1].hole).toBe(true);
    expect(next[2].hole).toBe(false);
    expect(next[2].color).toBe("#ef4444");
    expect(next[2].width).toBeCloseTo(33, 4);
    expect(next[3].hole).toBe(false);
    expect(next[3].color).toBe("#8b5cf6");
    expect(next[3].width).toBeCloseTo(28, 4);
  });
});
