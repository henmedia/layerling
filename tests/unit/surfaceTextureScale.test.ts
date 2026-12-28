import { afterEach, describe, expect, it } from "vitest";
import { ARCH_PART_LIMITS, ARCH_PART_SCALES } from "@/lib/archPartShape";
import { applySurfaceTexture, normalizeSurfaceTexture, SURFACE_TEXTURE_DEFAULTS, SURFACE_TEXTURE_LIMITS, SURFACE_TEXTURE_PATTERNS, SURFACE_TEXTURE_ROOF_TYPES, surfaceTextureToChange } from "@/lib/surfaceTexture";
import { sanitizeStoredSurfaceTextureDefault } from "@/lib/surfaceTextureDefaultStorage";
import { surfaceMeshReport } from "@/lib/surfaceTextureMesh";
import { forgetSurfaceTexture, pastedSurfaceTexture, rememberSurfaceTexture, surfaceTextureStart } from "@/lib/surfaceTextureMemory";
import { normalizeSurfaceTextureScale, SURFACE_TEXTURE_SCALE_FINEST, SURFACE_TEXTURE_SCALE_LIMITS, SURFACE_TEXTURE_SIZE_KEYS, surfaceTextureScaleSizes, surfaceTextureSizesToRefill, surfaceTextureTakesScale } from "@/lib/surfaceTextureScale";
import { tools } from "../../scripts/layerling-mcp-tools.mjs";

/**
 * Surface textures in a model scale (Discussion #2924): bricks, siding, half-timbering, stones and roofs take the sizes of
 * the real thing at 1:87 and the like, so a wall fits the windows and doors of the same scale.
 */
afterEach(forgetSurfaceTexture);

/** An assistant's call on a textured body, as the editor puts it together. */
const changed = (stored: ReturnType<typeof normalizeSurfaceTexture>, change: Record<string, unknown>) =>
  surfaceTextureToChange({ ...stored, ...surfaceTextureSizesToRefill(stored, change), ...change });

describe("surface textures in a model scale", () => {
  it("lays bricks as large as real ones at 1:87, and keeps a size given with the scale", () => {
    expect(normalizeSurfaceTexture({ pattern: "bricks", modelScale: 87 })).toMatchObject({ modelScale: 87, spacing: 2.59, brickHeight: 0.86, brickJoint: 0.2, depth: 0.2 });
    expect(normalizeSurfaceTexture({ pattern: "bricks", modelScale: 45 })).toMatchObject({ spacing: 5, brickHeight: 1.67, brickJoint: 0.22, depth: 0.22 });
    expect(normalizeSurfaceTexture({ pattern: "bricks", modelScale: 87, spacing: 2.4, brickJoint: 0.3 })).toMatchObject({ spacing: 2.4, brickHeight: 0.86, brickJoint: 0.3 });
  });

  it("gives every roof covering the size of its own pieces", () => {
    const course = (roofType: string) => normalizeSurfaceTexture({ pattern: "roof", roofType, modelScale: 87 }).spacing;
    expect(course("shingles")).toBe(1.67);
    expect(course("tiles")).toBe(3.91);
    expect(course("metal")).toBe(5.75);
  });

  it("keeps every size within its limits, at the ends of the scales too, and joints and depths wide enough to print", () => {
    for (const pattern of SURFACE_TEXTURE_PATTERNS.filter(surfaceTextureTakesScale)) for (const roofType of SURFACE_TEXTURE_ROOF_TYPES) {
      for (const modelScale of [...SURFACE_TEXTURE_SCALE_LIMITS, ...ARCH_PART_SCALES.map((entry) => entry.ratio)]) {
        const settings = normalizeSurfaceTexture({ pattern, roofType, modelScale });
        expect(settings.modelScale).toBe(modelScale);
        for (const key of Object.keys(surfaceTextureScaleSizes(settings)) as (typeof SURFACE_TEXTURE_SIZE_KEYS)[number][]) {
          const [lo, hi] = SURFACE_TEXTURE_LIMITS[key];
          expect(settings[key], `${pattern} ${key} 1:${modelScale}`).toBeGreaterThanOrEqual(lo);
          expect(settings[key], `${pattern} ${key} 1:${modelScale}`).toBeLessThanOrEqual(hi);
        }
        expect(settings.depth).toBeGreaterThanOrEqual(SURFACE_TEXTURE_SCALE_FINEST);
        // Settled: read again from a saved design, nothing moves.
        expect(normalizeSurfaceTexture(settings)).toEqual(settings);
      }
    }
  });

  it("takes the building parts' scales, and none for nonsense or a pattern without a real size", () => {
    expect([...SURFACE_TEXTURE_SCALE_LIMITS]).toEqual([...ARCH_PART_LIMITS.scale]);
    expect([0, -87, Number.NaN, 3, 9999, 76.2, 87.004].map(normalizeSurfaceTextureScale)).toEqual([0, 0, 0, 10, 500, 76.2, 87]);
    expect(normalizeSurfaceTexture({ pattern: "bricks" })).toMatchObject({ modelScale: 0, spacing: 12, brickHeight: 4 });
    expect(normalizeSurfaceTexture({ pattern: "knurl", modelScale: 87 })).toMatchObject({ modelScale: 0, spacing: 3 });
  });

  it("changes a textured body to another scale, pattern or covering, and leaves its sizes for any other change", () => {
    const h0 = { ...normalizeSurfaceTexture({ pattern: "bricks", modelScale: 87 }), brickJoint: 0.3 };
    expect(changed(h0, { brickBond: "flemish" })).toMatchObject({ modelScale: 87, spacing: 2.59, brickJoint: 0.3 });
    expect(changed(h0, { modelScale: 160 })).toMatchObject({ modelScale: 160, spacing: 1.41, brickHeight: 0.5, brickJoint: 0.2 });
    expect(changed(h0, { modelScale: 160, brickJoint: 0.25 })).toMatchObject({ spacing: 1.41, brickJoint: 0.25 });
    expect(changed(h0, { modelScale: 0 })).toMatchObject({ modelScale: 0, spacing: 2.59, brickHeight: 0.86, brickJoint: 0.3 });
    expect(changed(h0, { pattern: "roof", roofType: "tiles" })).toMatchObject({ modelScale: 87, spacing: 3.91 });
    // Out of the scale: knurling at its own spacing, and no brick's size left behind for later.
    expect(changed(h0, { pattern: "knurl" })).toMatchObject({ modelScale: 0, spacing: SURFACE_TEXTURE_DEFAULTS.spacing, brickHeight: SURFACE_TEXTURE_DEFAULTS.brickHeight });
    const roof = normalizeSurfaceTexture({ pattern: "roof", modelScale: 87 });
    expect(changed(roof, { roofType: "metal" })).toMatchObject({ modelScale: 87, spacing: 5.75 });
    // Without a scale the sizes stay as they always did.
    expect(changed(normalizeSurfaceTexture({ pattern: "roof", spacing: 3 }), { roofType: "metal" })).toMatchObject({ modelScale: 0, spacing: 3 });
  });

  it("goes along when the texture is remembered, pasted or saved as the default", () => {
    const h0 = normalizeSurfaceTexture({ pattern: "bricks", modelScale: 87, brickJoint: 0.3 });
    rememberSurfaceTexture(h0);
    expect(surfaceTextureStart()).toMatchObject({ modelScale: 87, spacing: 2.59, brickJoint: 0.3 });
    expect(pastedSurfaceTexture(normalizeSurfaceTexture({ pattern: "knurl" }), h0)).toMatchObject({ pattern: "bricks", modelScale: 87, spacing: 2.59 });
    expect(sanitizeStoredSurfaceTextureDefault(JSON.parse(JSON.stringify(h0)))).toMatchObject({ modelScale: 87, spacing: 2.59 });
  });

  it("textures a wall in H0 in every pattern that takes a scale, the bricks in courses of 0.86 mm", () => {
    // A piece of a house wall, 30 x 12 mm and 3 mm thick, standing on the plate (inside frame, y up), faces wound outward.
    const c = [[0, 0, 0], [30, 0, 0], [30, 0, 3], [0, 0, 3], [0, 12, 0], [30, 12, 0], [30, 12, 3], [0, 12, 3]];
    const wall = [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6], [0, 4, 5], [0, 5, 1], [3, 2, 6], [3, 6, 7], [0, 3, 7], [0, 7, 4], [1, 5, 6], [1, 6, 2]].flat().flatMap((i) => c[i]);
    for (const pattern of SURFACE_TEXTURE_PATTERNS.filter(surfaceTextureTakesScale)) {
      const result = applySurfaceTexture(wall, { pattern, modelScale: 87, detail: "coarse" });
      expect(surfaceMeshReport(result.indices, result.vertices.length / 3), pattern).toEqual({ shells: 1, openEdges: 0, nonManifoldEdges: 0 });
      if (pattern === "bricks") expect(result.stats.bricks!.courses).toBe(14);
    }
  }, 60000);

  it("is told to assistants with its real range", () => {
    const tool = tools.find((entry: { name: string }) => entry.name === "layerling_texture_surface") as unknown as { inputSchema: { properties: Record<string, { description: string }> } };
    const { description } = tool.inputSchema.properties.modelScale;
    expect(description).toContain("10 to 500");
    for (const key of SURFACE_TEXTURE_SIZE_KEYS) expect(description).toContain(key);
  });
});
