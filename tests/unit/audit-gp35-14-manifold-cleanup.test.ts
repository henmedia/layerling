import { describe, expect, it } from "vitest";
import type { ManifoldToplevel } from "manifold-3d";
import { buildSketchRevolveMesh } from "@/lib/sketchRevolve";
import { svgBarOverlap, untangledSketchProfile } from "@/lib/svgSketch";
import type { SketchProfile } from "@/types/layerling";

const squareLeft: SketchProfile = {
  points: [
    { id: "a", x: -20, z: 0 },
    { id: "b", x: -10, z: 0 },
    { id: "c", x: -10, z: 10 },
    { id: "d", x: -20, z: 10 },
  ],
  segments: [
    { id: "s0", startId: "a", endId: "b", kind: "line" },
    { id: "s1", startId: "b", endId: "c", kind: "line" },
    { id: "s2", startId: "c", endId: "d", kind: "line" },
    { id: "s3", startId: "d", endId: "a", kind: "line" },
  ],
};

const barAcrossU: SketchProfile = {
  points: [
    { id: "u0", x: 0, z: 0 }, { id: "u1", x: 40, z: 0 }, { id: "u2", x: 40, z: 30 }, { id: "u3", x: 30, z: 30 },
    { id: "u4", x: 30, z: 10 }, { id: "u5", x: 10, z: 10 }, { id: "u6", x: 10, z: 30 }, { id: "u7", x: 0, z: 30 },
    { id: "b0", x: 2, z: 20 }, { id: "b1", x: 38, z: 20 }, { id: "b2", x: 38, z: 25 }, { id: "b3", x: 2, z: 25 },
  ],
  segments: [
    { id: "us0", startId: "u0", endId: "u1", kind: "line" }, { id: "us1", startId: "u1", endId: "u2", kind: "line" },
    { id: "us2", startId: "u2", endId: "u3", kind: "line" }, { id: "us3", startId: "u3", endId: "u4", kind: "line" },
    { id: "us4", startId: "u4", endId: "u5", kind: "line" }, { id: "us5", startId: "u5", endId: "u6", kind: "line" },
    { id: "us6", startId: "u6", endId: "u7", kind: "line" }, { id: "us7", startId: "u7", endId: "u0", kind: "line" },
    { id: "bs0", startId: "b0", endId: "b1", kind: "line" }, { id: "bs1", startId: "b1", endId: "b2", kind: "line" },
    { id: "bs2", startId: "b2", endId: "b3", kind: "line" }, { id: "bs3", startId: "b3", endId: "b0", kind: "line" },
  ],
};

function brokenRuntime(originalMessage: string, failOn: "union" | "toPolygons" | "revolve"): ManifoldToplevel {
  class FakeSection {
    area() {
      return 10;
    }
    simplify() {
      return this;
    }
    toPolygons() {
      if (failOn === "toPolygons") throw new Error(originalMessage);
      return [[[0, 0], [10, 0], [10, 10]]];
    }
    revolve() {
      throw new Error(originalMessage);
    }
    delete() {
      throw new WebAssembly.RuntimeError("memory access out of bounds");
    }
    static union() {
      throw new Error(originalMessage);
    }
  }
  return { CrossSection: FakeSection } as unknown as ManifoldToplevel;
}

describe("Audit gp35-14: freeManifold in finally preserves original error on WASM fault", () => {
  it("preserves original error in svgBarOverlap when section.delete() traps", () => {
    expect(() => svgBarOverlap(brokenRuntime("union failed", "union"), barAcrossU)).toThrow("union failed");
  });

  it("preserves original error in untangledSketchProfile when section.delete() traps", () => {
    expect(() => untangledSketchProfile(brokenRuntime("toPolygons failed", "toPolygons"), squareLeft)).toThrow("toPolygons failed");
  });

  it("preserves original error in buildSketchRevolveMesh when dispose() traps", () => {
    expect(() =>
      buildSketchRevolveMesh(brokenRuntime("revolve failed", "revolve"), squareLeft, {
        startAngle: 0,
        sweepAngle: 360,
        pitch: 0,
        quality: "medium",
      }),
    ).toThrow("revolve failed");
  });
});
