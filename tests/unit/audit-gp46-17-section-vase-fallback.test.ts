import { afterEach, describe, expect, it } from "vitest";
import { sectionMeshesOffThread } from "@/lib/geometryWorker";
import { loadTextFonts } from "@/lib/textFonts";
import { patternMapsLoaded, resetPatternMaps } from "@/lib/vase/vase-patterns.mjs";
import { ensureVasePatternMaps, resetVasePatternMapsStateForTests } from "@/lib/vasePatternMaps";
import { normalizeVaseSettings } from "@/lib/vaseSettings";
import { releaseIdleVaseWorker } from "@/lib/vaseShape";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function patternedVase(id: string): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: "Patterned Vase",
    kind: "vase",
    color: "#2e8b8b",
    x: 0,
    z: 0,
    elevation: 0,
    size: 80,
    width: 80,
    depth: 80,
    height: 120,
    rotation: 0,
    vase: normalizeVaseSettings({ effect: "waben", quality: "entwurf" }),
  });
}

function textShape(id: string): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: "Label",
    kind: "text",
    text: "Hi",
    color: "#336699",
    x: 100,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 10,
    height: 4,
    rotation: 0,
  });
}

describe("Audit gp46-17: sectionMeshesOffThread loads vase pattern maps on containsText fallback", () => {
  afterEach(async () => {
    resetPatternMaps();
    resetVasePatternMapsStateForTests();
    releaseIdleVaseWorker();
    await ensureVasePatternMaps();
  });

  it("loads vase pattern maps before meshing a scene with both text and a patterned vase", async () => {
    await loadTextFonts();
    resetPatternMaps();
    resetVasePatternMapsStateForTests();
    releaseIdleVaseWorker();
    expect(patternMapsLoaded()).toBe(false);

    const result = await sectionMeshesOffThread([patternedVase("v-sec"), textShape("t-sec")]);
    expect(result.solidsCount).toBe(2);
    expect(patternMapsLoaded()).toBe(true);
  });
});
