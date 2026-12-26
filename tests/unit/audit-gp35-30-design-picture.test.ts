// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { showWholeDesign } from "@/components/workplane/turnPictures";
import { RENDER_LAYER_HELPERS, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { applySectionClipping, overhangUniforms } from "@/components/workplane/viewportShapeObjects";

function view() {
  const material = new THREE.MeshStandardMaterial();
  const shapeLayer = new THREE.Group();
  shapeLayer.add(new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), material));
  const camera = new THREE.PerspectiveCamera();
  camera.layers.enable(RENDER_LAYER_HELPERS);
  const layer = () => new THREE.Group();
  const lower = new THREE.Plane(new THREE.Vector3(0, 1, 0), -2);
  const state = {
    scene: new THREE.Scene(),
    camera,
    shapeLayer,
    raycaster: new THREE.Raycaster(),
    renderer: { clippingPlanes: [lower] },
    workplaneLayer: layer(),
    workplanePreviewLayer: layer(),
    flushHatchLayer: layer(),
    helperLayer: layer(),
    transformGuideLayer: layer(),
    moveDimensionLayer: layer(),
    originDimensionLayer: layer(),
    cornerRulerLayer: layer(),
    modifierLayer: layer(),
    sectionPlaneHelper: layer(),
    sectionCapGroup: layer(),
    sectionPlane: null,
  } as unknown as ThreeState;
  return { state, material, camera, lower };
}

describe("Audit gp35-30: the design's own picture shows it whole", () => {
  it("takes the cut, its face, the aids and the overhang stripes away, and puts each back", () => {
    const { state, material, camera, lower } = view();
    const cut = new THREE.Plane(new THREE.Vector3(1, 0, 0), 3);
    applySectionClipping(state, cut);
    state.moveDimensionLayer.visible = false;
    overhangUniforms.uOverhangOn.value = 1;
    const lowerPlanes = state.renderer.clippingPlanes;
    try {
      const showViewAgain = showWholeDesign(state);
      expect(material.clippingPlanes).toBeNull();
      expect(state.sectionPlane).toBeNull();
      expect(state.renderer.clippingPlanes).toEqual([]);
      expect(state.sectionCapGroup!.visible).toBe(false);
      expect(state.sectionPlaneHelper!.visible).toBe(false);
      expect(state.helperLayer.visible).toBe(false);
      expect(camera.layers.isEnabled(RENDER_LAYER_HELPERS)).toBe(false);
      expect(overhangUniforms.uOverhangOn.value).toBe(0);
      expect(state.workplaneLayer.visible).toBe(true);

      showViewAgain();
      // The same plane, not a copy: moving the cut changes its numbers in place.
      expect(state.sectionPlane).toBe(cut);
      expect(material.clippingPlanes![0]).toBe(cut);
      expect(state.renderer.clippingPlanes).toBe(lowerPlanes);
      expect(state.renderer.clippingPlanes[0]).toBe(lower);
      expect(state.sectionCapGroup!.visible).toBe(true);
      expect(state.sectionPlaneHelper!.visible).toBe(true);
      expect(state.helperLayer.visible).toBe(true);
      expect(state.moveDimensionLayer.visible).toBe(false);
      expect(camera.layers.isEnabled(RENDER_LAYER_HELPERS)).toBe(true);
      expect(overhangUniforms.uOverhangOn.value).toBe(1);
      expect(state.needsRender).toBe(true);
    } finally {
      overhangUniforms.uOverhangOn.value = 0;
    }
  });

  it("leaves a cut face hidden by the layer view hidden, and no shader is asked for without a cut", () => {
    const { state, material } = view();
    state.sectionCapGroup!.visible = false;
    const version = material.version;
    showWholeDesign(state)();
    expect(state.sectionCapGroup!.visible).toBe(false);
    expect(material.version).toBe(version);
  });

  it("is used for the design's picture only, never for a picture asked for on purpose", () => {
    const source = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8");
    const start = source.indexOf("const takeDesignPicture = async");
    const end = source.indexOf("window.layerlingCaptureCanvasAsync =", start);
    const picture = source.slice(start, end);
    expect(picture.indexOf("= showWholeDesign(state)")).toBeGreaterThan(-1);
    expect(picture.indexOf("= showWholeDesign(state)")).toBeLessThan(picture.indexOf("renderFrame(state)"));
    expect(picture.indexOf("showViewAgain?.()")).toBeGreaterThan(picture.indexOf("} finally {"));
    expect(source.split("showWholeDesign(state)")).toHaveLength(2);
  });
});
