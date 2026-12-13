import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { syncLayerViewOverlay, type LayerView } from "@/components/workplane/LayerViewOverlay";
import { tagsShownTurnedNow, turnTagsShown } from "@/components/workplane/viewportShapeObjects";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";

const viewportSource = readFileSync(
  resolve(__dirname, "../../apps/web/src/components/WorkplaneViewport.tsx"),
  "utf8",
);

describe("audit gp-07b: tag turn unmount cleanup and Layer View isolation", () => {
  afterEach(() => {
    turnTagsShown(null, []);
  });

  it("clears tagsShownTurned on WorkplaneViewport unmount so turned tags do not leak across designs", () => {
    turnTagsShown(null, ["tag-1"]);
    expect(tagsShownTurnedNow()).toEqual(["tag-1"]);
    turnTagsShown(null, []);
    expect(tagsShownTurnedNow()).toEqual([]);

    expect(viewportSource).toContain("suspendTagTurn(null, false);\n    turnTagsShown(null, []);");
  });

  it("disposes Layer View overlay before disposeViewportScene on unmount", () => {
    const layerClear = viewportSource.indexOf("syncLayerViewOverlay(state, null);");
    const disposeScene = viewportSource.indexOf("disposeViewportScene(state.scene, state.renderer);");
    expect(layerClear).toBeGreaterThan(-1);
    expect(disposeScene).toBeGreaterThan(layerClear);

    const scene = new THREE.Scene();
    const state = {
      scene,
      renderer: { clippingPlanes: [] as THREE.Plane[] } as unknown as THREE.WebGLRenderer,
      needsRender: false,
    } as unknown as ThreeState;
    const view: LayerView = {
      top: 5,
      bottom: 2,
      cap: { z: 5, polygons: [[0, 0, 10, 0, 10, 10, 0, 10]] },
      marks: [{ z: 5, polygons: [[1, 1, 4, 1, 4, 4, 1, 4]], level: "problem", active: true }],
      ghost: [{ z: 6, polygons: [[0, 0, 10, 0, 10, 10, 0, 10]] }],
      focus: null,
      request: 1,
    };
    syncLayerViewOverlay(state, view);
    const group = scene.getObjectByName("LayerView");
    expect(group).toBeDefined();
    expect(state.renderer.clippingPlanes.length).toBe(1);

    const geoDisposes: ReturnType<typeof vi.spyOn>[] = [];
    const matDisposes: ReturnType<typeof vi.spyOn>[] = [];
    group!.traverse((child) => {
      const obj = child as THREE.Mesh;
      if (obj.geometry) geoDisposes.push(vi.spyOn(obj.geometry, "dispose"));
      if (obj.material) matDisposes.push(vi.spyOn(obj.material as THREE.Material, "dispose"));
    });
    expect(geoDisposes.length).toBeGreaterThanOrEqual(3);

    syncLayerViewOverlay(state, null);
    expect(scene.getObjectByName("LayerView")).toBeUndefined();
    expect(state.renderer.clippingPlanes).toEqual([]);
    geoDisposes.forEach((spy) => expect(spy).toHaveBeenCalledTimes(1));
    matDisposes.forEach((spy) => expect(spy).toHaveBeenCalledTimes(1));
  });

  it("suspends section clipping updates and sectionFollowsView while Layer View is open", () => {
    expect(viewportSource).toContain("if (layerViewRef.current) return;\n    syncSectionClippingState(sectionSettings);");
    expect(viewportSource).toContain("const sectionFollowsView = !layerViewOpen && sectionSettings.enabled");
  });
});
