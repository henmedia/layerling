import { afterEach, describe, expect, it } from "vitest";
import { buildGroupedShapeOffThread, exportSolidVolumeOffThread, faceReadPositionsOffThread } from "@/lib/geometryWorker";
import { loadTextFonts } from "@/lib/textFonts";
import { patternMapsLoaded, resetPatternMaps } from "@/lib/vase/vase-patterns.mjs";
import { ensureVasePatternMaps, resetVasePatternMapsStateForTests, shapeNeedsVasePatternMaps } from "@/lib/vasePatternMaps";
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

function plainBox(id: string, x = 0): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "box",
    color: "#d41721",
    x,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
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

describe("Audit gp46-01: on-demand vase pattern maps on page-thread shortcuts and history", () => {
  afterEach(async () => {
    resetPatternMaps();
    resetVasePatternMapsStateForTests();
    releaseIdleVaseWorker();
    await ensureVasePatternMaps();
  });

  it("detects patterned vases inside edgeTreatmentHistory (hollowed/filleted/textured)", () => {
    resetPatternMaps();
    resetVasePatternMapsStateForTests();
    const vase = patternedVase("vase-before");
    const hollowed = {
      ...plainBox("vase-hollowed"),
      kind: "mesh" as const,
      edgeTreatmentHistory: [
        {
          id: "shell-1",
          feature: { kind: "shell" as const, amount: 2 },
          before: vase,
        },
      ],
    } as WorkplaneShape;

    expect(shapeNeedsVasePatternMaps(hollowed)).toBe(true);
    expect(patternMapsLoaded()).toBe(false);
  });

  it("loads vase pattern maps on buildGroupedShapeOffThread direct page-thread shortcut (no holes/meshes)", async () => {
    resetPatternMaps();
    resetVasePatternMapsStateForTests();
    releaseIdleVaseWorker();
    expect(patternMapsLoaded()).toBe(false);

    const result = await buildGroupedShapeOffThread([patternedVase("v-grp"), plainBox("b-grp", 60)], 500_000);
    expect(result.group).not.toBeNull();
    expect(patternMapsLoaded()).toBe(true);
  });

  it("loads vase pattern maps on faceReadPositionsOffThread direct page-thread shortcut", async () => {
    resetPatternMaps();
    resetVasePatternMapsStateForTests();
    releaseIdleVaseWorker();
    expect(patternMapsLoaded()).toBe(false);

    const positions = await faceReadPositionsOffThread(patternedVase("v-face"));
    expect(positions.length).toBeGreaterThan(0);
    expect(patternMapsLoaded()).toBe(true);
  });

  it("loads vase pattern maps on containsText direct page-thread shortcuts (exportSolidVolumeOffThread)", async () => {
    await loadTextFonts();
    resetPatternMaps();
    resetVasePatternMapsStateForTests();
    releaseIdleVaseWorker();
    expect(patternMapsLoaded()).toBe(false);

    const estimate = await exportSolidVolumeOffThread([patternedVase("v-est"), textShape("t-est")]);
    expect(estimate.volumeMm3).toBeGreaterThan(0);
    expect(patternMapsLoaded()).toBe(true);
  });
});
