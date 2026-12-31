import { describe, expect, it } from "vitest";
import type { ManifoldToplevel } from "manifold-3d";
import {
  forgetManifoldRuntime,
  loadedManifoldRuntime,
  rememberManifoldRuntime,
  wasManifoldFault,
} from "@/lib/manifoldHandle";
import { svgSketchTrimmedInMesh } from "@/lib/svgSketch";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

const squareProfile: SketchProfile = {
  points: [
    { id: "a", x: 0, z: 0 },
    { id: "b", x: 10, z: 0 },
    { id: "c", x: 10, z: 10 },
    { id: "d", x: 0, z: 10 },
  ],
  segments: [
    { id: "s0", startId: "a", endId: "b", kind: "line" },
    { id: "s1", startId: "b", endId: "c", kind: "line" },
    { id: "s2", startId: "c", endId: "d", kind: "line" },
    { id: "s3", startId: "d", endId: "a", kind: "line" },
  ],
};

const minimalShape = {
  width: 10,
  depth: 10,
  height: 5,
  importedMesh: { positions: [0, 0, 0, 10, 0, 0, 10, 0, 10] },
} as unknown as WorkplaneShape;

describe("Audit gp42-02: svgSketchTrimmedInMesh notes Manifold memory faults", () => {
  it("forgets the broken Manifold runtime and marks the fault on WebAssembly.RuntimeError", () => {
    const trap = new WebAssembly.RuntimeError("memory access out of bounds");
    class TrappingSection {
      constructor() {
        throw trap;
      }
    }
    const fakeRuntime = { CrossSection: TrappingSection } as unknown as ManifoldToplevel;
    rememberManifoldRuntime(fakeRuntime);
    expect(loadedManifoldRuntime()).toBe(fakeRuntime);

    try {
      const result = svgSketchTrimmedInMesh(fakeRuntime, squareProfile, minimalShape, minimalShape);
      expect(result).toBeNull();
      expect(wasManifoldFault(trap)).toBe(true);
      expect(loadedManifoldRuntime()).toBeNull();
    } finally {
      forgetManifoldRuntime();
    }
  });
});
