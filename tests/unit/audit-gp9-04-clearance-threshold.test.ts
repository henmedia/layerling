import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { checkClearance, classifyClearanceGap } from "@/lib/clearanceCheck";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

function boxShape(id: string, x: number, width = 10, depth = 10, height = 10): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    x,
    z: 0,
    elevation: 0,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    locked: false,
    hidden: false,
  } as WorkplaneShape;
}

describe("Audit gp9-04: clearance check threshold edge precision", () => {
  it("classifies an exact 0.3 mm gap as fine regardless of world x position (Float32 rounding)", async () => {
    for (const base of [0, 10, 20, 30, 50, 100]) {
      const a = boxShape(`a-${base}`, base + 5);
      const b = boxShape(`b-${base}`, base + 15.3);
      const result = await checkClearance([a, b], { threshold: 0.3 });
      expect(result.tight, `exact 0.3 mm gap at x=${base}`).toHaveLength(0);
      expect(result.fine, `exact 0.3 mm gap at x=${base}`).toHaveLength(1);
    }
    // A genuinely tight 0.29 mm gap is still flagged as tight.
    const tight = await checkClearance([boxShape("t-a", 15), boxShape("t-b", 25.29)], { threshold: 0.3 });
    expect(tight.tight).toHaveLength(1);
    expect(tight.fine).toHaveLength(0);
  });

  it("classifyClearanceGap tolerates Float32 ULP below threshold while keeping 0.001 mm tighter as tight", () => {
    expect(classifyClearanceGap(Math.fround(20.3) - 20, 0.3)).toBe("fine");
    expect(classifyClearanceGap(0.299, 0.3)).toBe("tight");
  });
});
