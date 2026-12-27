import path from "node:path";
import { pathToFileURL } from "node:url";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { findPatternPeriod } from "@/lib/stretchPattern";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  runtime = await manifoldModule();
  runtime.setup();
});

describe("stretchPattern audit gp40-05", () => {
  it("accepts the exact vertex-level period when it matches better than the 0.005 mm scan grid", () => {
    const { Manifold } = runtime;
    // 0.3 mm ribs spaced 0.6025 mm apart (halfway between 0.005 mm fine-scan grid points 0.600 and 0.605):
    // the scan grid's least mismatch exceeds PATTERN_MATCH (0.02), while `byLevels` recovers the exact spacing.
    let body = Manifold.cube([20, 2, 30]);
    for (let z = 0.5; z + 0.3 < 29.5; z += 0.6025) {
      const fin = Manifold.cube([20, 10, 0.3]).translate([0, 2, z]);
      body = body.add(fin);
    }
    try {
      expect(findPatternPeriod(body, 28, 0)).toBe(0.603);
    } finally {
      body.delete();
    }
  });
});
