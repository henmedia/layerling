import { describe, expect, it } from "vitest";
import type { ManifoldToplevel } from "manifold-3d";
import {
  forgetManifoldRuntime,
  loadedManifoldRuntime,
  rememberManifoldRuntime,
  wasManifoldFault,
} from "@/lib/manifoldHandle";
import { punchPlan } from "@/lib/punchTool";
import type { MeshData } from "@/lib/editorMeshCore";

function boxMesh(xmin: number, xmax: number, ymin: number, ymax: number, zmin: number, zmax: number): MeshData {
  return {
    vertices: [
      [xmin, ymin, zmin], [xmax, ymin, zmin], [xmax, ymin, zmax], [xmin, ymin, zmax],
      [xmin, ymax, zmin], [xmax, ymax, zmin], [xmax, ymax, zmax], [xmin, ymax, zmax],
    ],
    faces: [
      [0, 1, 2], [0, 2, 3],
      [4, 6, 5], [4, 7, 6],
      [0, 4, 5], [0, 5, 1],
      [2, 6, 7], [2, 7, 3],
      [0, 3, 7], [0, 7, 4],
      [1, 5, 6], [1, 6, 2],
    ],
  };
}

describe("Audit gp42-02: punchPlan Manifold fault handling and cleanup", () => {
  it("preserves original error when delete() traps and forgets the broken Manifold runtime", () => {
    const trap = new WebAssembly.RuntimeError("memory access out of bounds");
    class TrappingSection {
      isEmpty() {
        return false;
      }
      intersect() {
        throw trap;
      }
      delete() {
        throw new WebAssembly.RuntimeError("delete trap on broken instance");
      }
      static union() {
        return new TrappingSection();
      }
    }
    const fakeRuntime = { CrossSection: TrappingSection } as unknown as ManifoldToplevel;
    rememberManifoldRuntime(fakeRuntime);
    expect(loadedManifoldRuntime()).toBe(fakeRuntime);

    try {
      const punch = boxMesh(-5, 5, 10, 20, -5, 5);
      const target = boxMesh(-10, 10, 0, 10, -10, 10);
      expect(() => punchPlan(fakeRuntime, punch, target, "y", 0, 3)).toThrow("memory access out of bounds");
      expect(wasManifoldFault(trap)).toBe(true);
      expect(loadedManifoldRuntime()).toBeNull();
    } finally {
      forgetManifoldRuntime();
    }
  });
});
