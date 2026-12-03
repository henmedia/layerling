import { afterEach, describe, expect, it } from "vitest";
import * as THREE from "three";
import { finishEnvironmentRadiance, finishEnvironmentTexture, finishPatternFragment } from "@/components/workplane/finishMaterial";
import { setTextureLookShape, sharedShapeMaterial } from "@/components/workplane/viewportShapeObjects";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { FINISH_PRESETS, SHAPE_FINISHES, finishLook, isShapeFinish, matchingFinishPreset, shapeFinish, STANDARD_FINISH_LOOK } from "@/lib/shapeFinish";
import { patchFitsShapeLock } from "@/lib/shapeLock";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A material look in the colour card (Discussion #1529): matte, glossy, metal, brushed metal, wood or stone, for
 * mockups. It only changes how the body is drawn; the shape, its colour and the exports stay as they are.
 */

const body = (id: string, more: Partial<WorkplaneShape> = {}): WorkplaneShape => canonicalizeShape({
  id, name: "Box", kind: "box", color: "#b4b9bf", x: 0, z: 0, elevation: 0,
  size: 30, width: 30, depth: 30, height: 20, rotation: 0, ...more,
});

describe("a body's material look", () => {
  afterEach(() => {
    setTextureLookShape(null);
  });

  it("draws a body without a finish as it always was", () => {
    const material = sharedShapeMaterial(body("plain"));
    expect(material.roughness).toBe(STANDARD_FINISH_LOOK.roughness);
    expect(material.metalness).toBe(STANDARD_FINISH_LOOK.metalness);
    expect(material.envMap).toBeNull();
    expect(material.customProgramCacheKey()).toBe("layerling-overhang");
  });

  it("makes metal metallic and lets it reflect the studio, in the body's own colour", () => {
    const material = sharedShapeMaterial(body("steel", { finish: "metal" }));
    expect(material.metalness).toBe(1);
    expect(material.roughness).toBeLessThan(0.4);
    expect(material.envMap).toBe(finishEnvironmentTexture());
    expect(material.envMapIntensity).toBe(finishLook("metal").reflection);
    expect(`#${material.color.getHexString()}`).toBe("#b4b9bf");
  });

  it("makes matte rougher and glossy smoother than the usual look", () => {
    expect(sharedShapeMaterial(body("m", { finish: "matte" })).roughness).toBeGreaterThan(STANDARD_FINISH_LOOK.roughness);
    expect(sharedShapeMaterial(body("g", { finish: "glossy" })).roughness).toBeLessThan(0.25);
  });

  it("gives wood, stone and brushed metal a pattern of their own in the shader", () => {
    for (const finish of ["wood", "stone", "brushed"] as const) {
      const material = sharedShapeMaterial(body(finish, { finish }));
      expect(material.customProgramCacheKey()).toBe(`layerling-overhang-${finish}`);
      const shader = {
        uniforms: {},
        vertexShader: "#include <common>\n#include <project_vertex>",
        fragmentShader: "#include <common>\n#include <color_fragment>",
      } as unknown as THREE.WebGLProgramParametersWithUniforms;
      material.onBeforeCompile(shader, undefined as unknown as THREE.WebGLRenderer);
      expect(shader.vertexShader).toContain("vFinishPosition = mat3( modelMatrix ) * transformed;");
      expect(shader.fragmentShader).toContain("float finishNoise");
      expect(shader.fragmentShader).toContain(finishPatternFragment(finish));
      // The overhang hatching comes after the pattern, so it still shows on a wooden body.
      expect(shader.fragmentShader.indexOf("uOverhangOn > 0.5")).toBeGreaterThan(shader.fragmentShader.indexOf(finishPatternFragment(finish)));
    }
  });

  it("shares one material between bodies of the same colour and finish, and not with another finish", () => {
    expect(sharedShapeMaterial(body("a", { finish: "wood" }))).toBe(sharedShapeMaterial(body("b", { finish: "wood" })));
    expect(sharedShapeMaterial(body("a", { finish: "wood" }))).not.toBe(sharedShapeMaterial(body("a", { finish: "stone" })));
  });

  it("leaves holes and the look at a texture alone", () => {
    const hole = body("hole", { hole: true, finish: "metal" });
    expect(shapeFinish(hole)).toBeUndefined();
    expect(sharedShapeMaterial(hole).metalness).toBe(0.02);
    const metal = body("t", { finish: "metal" });
    setTextureLookShape("t");
    expect(sharedShapeMaterial(metal).metalness).toBe(STANDARD_FINISH_LOOK.metalness);
    expect(sharedShapeMaterial(metal).envMap).toBeNull();
  });

  it("ignores a finish it does not know, from an old or a hand-edited file", () => {
    const odd = body("odd", { finish: "velvet" as WorkplaneShape["finish"] });
    expect(shapeFinish(odd)).toBeUndefined();
    expect(sharedShapeMaterial(odd).roughness).toBe(STANDARD_FINISH_LOOK.roughness);
    expect(isShapeFinish("velvet")).toBe(false);
    expect(SHAPE_FINISHES.every(isShapeFinish)).toBe(true);
  });

  it("counts a new finish as a change, is kept on a locked shape and is reported to MCP", () => {
    const plain = body("a");
    expect(workplaneShapesEqual(plain, { ...plain, finish: "wood" })).toBe(false);
    expect(workplaneShapesEqual({ ...plain, finish: "wood" }, { ...plain, finish: "wood" })).toBe(true);
    expect(patchFitsShapeLock({ finish: "metal" })).toBe(true);
    expect(mcpShapeSummary({ ...plain, finish: "stone" }).finish).toBe("stone");
    expect(mcpShapeSummary(plain).finish).toBeUndefined();
    expect(mcpShapeSummary({ ...plain, hole: true, finish: "stone" }).finish).toBeUndefined();
  });

  it("knows the preset a body matches, by finish and colour", () => {
    expect(matchingFinishPreset(body("brass", { finish: "metal", color: "#C9A446" }))?.id).toBe("brass");
    expect(matchingFinishPreset(body("plain", { color: "#c9a446" }))).toBeUndefined();
    expect(matchingFinishPreset(body("wood", { finish: "wood", color: "#c9a446" }))).toBeUndefined();
    expect(new Set(FINISH_PRESETS.map((preset) => preset.id)).size).toBe(FINISH_PRESETS.length);
    FINISH_PRESETS.forEach((preset) => {
      expect(isShapeFinish(preset.finish)).toBe(true);
      expect(preset.color).toMatch(/^#[0-9a-f]{6}$/);
    });
  });

  it("lights the studio from above, so polished metal shows where up is", () => {
    expect(finishEnvironmentRadiance(new THREE.Vector3(0, 1, 0))).toBeGreaterThan(finishEnvironmentRadiance(new THREE.Vector3(0, -1, 0)));
    const texture = finishEnvironmentTexture();
    expect(texture.mapping).toBe(THREE.EquirectangularReflectionMapping);
    expect(texture.image.width).toBe(128);
    expect(finishEnvironmentTexture()).toBe(texture);
    expect(finishLook("metal").reflection).toBeGreaterThan(finishLook("matte").reflection);
  });
});

describe("redrawing a body when its finish changes", () => {
  it("changes the material signature, so the view builds the body's material again", async () => {
    const { shapeMaterialSignature } = await import("@/components/workplane/viewportShapeObjects");
    const plain = body("sig");
    expect(shapeMaterialSignature({ ...plain, finish: "wood" })).not.toBe(shapeMaterialSignature(plain));
    expect(shapeMaterialSignature({ ...plain, finish: "wood" })).not.toBe(shapeMaterialSignature({ ...plain, finish: "stone" }));
  });
});
