import { describe, expect, it } from "vitest";
import * as surfaceTexture from "@/lib/surfaceTexture";
import * as surfaceTextureTufted from "@/lib/surfaceTextureTufted";
import { runMcpAction } from "./helpers/mcpActionHarness";

const body = { id: "a", name: "Box", kind: "box", color: "#4f8df5", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, locked: false, hidden: false };

const textureScope = {
  ...surfaceTexture,
  ...surfaceTextureTufted,
  mcpTargetShape: () => body,
  bodyLocked: () => false,
  shapeUnderSurfaceTexture: () => null,
  looseBricksChanged: () => false,
  canTextureSurface: () => true,
  getManifoldRuntime: async () => null,
  surfaceTextureMasksFor: () => [],
  currentShapes: () => [body],
  surfaceTextureToChange: (given: Record<string, unknown>) => surfaceTexture.normalizeSurfaceTexture(given),
  surfaceTextureLayerPlaced: (layer: surfaceTexture.SurfaceTextureSettings) => layer.faces.length > 0 || Boolean(layer.region) || layer.pattern === "text",
  surfacePatternPartWay: () => true,
  surfaceTextureLayersToMake: () => [],
  wholeOnThePage: async () => new Float64Array(0),
};

describe("audit gp57-08: texture_surface refuses tuftButtonPart and string brickLoose in extra layers", () => {
  it("refuses tuftButtonPart true or 'true' inside layers instead of silently stripping it", async () => {
    await expect(runMcpAction("texture_surface", {
      id: "a",
      pattern: "knurl",
      layers: [{ pattern: "tufted", faces: ["top"], patternPart: true, tuftButtonPart: true }],
    }, textureScope)).rejects.toThrow("tuftButtonPart needs the tufting to be the only layer");

    await expect(runMcpAction("texture_surface", {
      id: "a",
      pattern: "knurl",
      layers: [{ pattern: "tufted", faces: ["top"], patternPart: "true", tuftButtonPart: "true" }],
    }, textureScope)).rejects.toThrow("tuftButtonPart needs the tufting to be the only layer");
  });

  it("refuses brickLoose 'true' inside layers as well as boolean true", async () => {
    await expect(runMcpAction("texture_surface", {
      id: "a",
      pattern: "knurl",
      layers: [{ pattern: "bricks", faces: ["top"], patternPart: "true", brickLoose: "true" }],
    }, textureScope)).rejects.toThrow("brickLoose needs the bricks to be the only layer");
  });
});
