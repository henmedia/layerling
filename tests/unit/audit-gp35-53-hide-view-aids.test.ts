// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { showFaceMarksThroughPlates } from "@/components/workplane/renderFrame";
import { hideViewAids, showWholeDesign } from "@/components/workplane/turnPictures";
import { syncFaceMarks } from "@/components/workplane/viewportFaceMarks";
import { RENDER_LAYER_HELPERS, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { RENDER_LAYER_PREVIEWS } from "@/components/workplane/viewportShapeObjects";

function view() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1.5, 0.1, 1000);
  camera.position.set(0, -100, 100);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  camera.layers.enable(RENDER_LAYER_HELPERS);
  camera.layers.enable(RENDER_LAYER_PREVIEWS);
  const layer = (name?: string) => {
    const group = new THREE.Group();
    if (name) group.name = name;
    scene.add(group);
    return group;
  };
  const plateMat = new THREE.MeshBasicMaterial({ depthWrite: true });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), plateMat);
  plate.name = "WorkplaneBase";
  plate.rotation.x = -Math.PI / 2;
  const workplaneLayer = layer("Workplane");
  workplaneLayer.add(plate);

  const shapeLayer = layer("Shapes");
  const splitLayer = layer("SplitPlane");
  splitLayer.layers.set(RENDER_LAYER_PREVIEWS);
  const pointMarks = layer("PointMarks");
  pointMarks.layers.set(RENDER_LAYER_PREVIEWS);
  const shapeWorkplanePreview = layer("ShapeWorkplanePreview");
  shapeWorkplanePreview.layers.set(RENDER_LAYER_PREVIEWS);

  const state = {
    scene,
    camera,
    shapeLayer,
    raycaster: new THREE.Raycaster(),
    renderer: { clippingPlanes: [] },
    workplaneLayer,
    workplanePreviewLayer: layer("WorkplanePreview"),
    flushHatchLayer: layer("FlushHatch"),
    helperLayer: layer("SelectionHelpers"),
    splitLayer,
    transformGuideLayer: layer("TransformGuides"),
    moveDimensionLayer: layer("MoveDimensions"),
    originDimensionLayer: layer("OriginDimensions"),
    cornerRulerLayer: layer("CornerRuler"),
    modifierLayer: layer("EdgeModifier"),
    sectionPlaneHelper: layer("SectionPlaneHelper"),
    sectionCapGroup: layer("SectionCap"),
    sectionPlane: null,
  } as unknown as ThreeState;
  return { state, camera, plateMat, splitLayer, pointMarks, shapeWorkplanePreview };
}

describe("Audit gp35-53: hideViewAids hides preview layers, split plane, face marks and insert markers", () => {
  it("hides splitLayer, FaceMarks and RENDER_LAYER_PREVIEWS during capture and restores them", () => {
    const { state, camera, plateMat, splitLayer } = view();
    // Face mark placed above the plate (behind the plate from the camera below y = -100).
    syncFaceMarks(state, [{ vertices: new Float32Array([0, 20, 0, 10, 20, 0, 0, 20, 10]), role: "source" }]);
    const faceMarks = state.scene.getObjectByName("FaceMarks")!;
    expect(faceMarks.visible).toBe(true);

    // Before hiding aids, showFaceMarksThroughPlates sees FaceMarks behind the plate and turns plate depthWrite off.
    const undoBefore = showFaceMarksThroughPlates(state.scene, camera);
    expect(undoBefore).not.toBeNull();
    expect(plateMat.depthWrite).toBe(false);
    undoBefore!();
    expect(plateMat.depthWrite).toBe(true);

    const restore = showWholeDesign(state);
    expect(splitLayer.visible).toBe(false);
    expect(faceMarks.visible).toBe(false);
    expect(camera.layers.isEnabled(RENDER_LAYER_HELPERS)).toBe(false);
    expect(camera.layers.isEnabled(RENDER_LAYER_PREVIEWS)).toBe(false);
    // With FaceMarks hidden, plate depthWrite stays untouched while drawing the clean picture.
    expect(showFaceMarksThroughPlates(state.scene, camera)).toBeNull();
    expect(plateMat.depthWrite).toBe(true);

    restore();
    expect(splitLayer.visible).toBe(true);
    expect(faceMarks.visible).toBe(true);
    expect(camera.layers.isEnabled(RENDER_LAYER_HELPERS)).toBe(true);
    expect(camera.layers.isEnabled(RENDER_LAYER_PREVIEWS)).toBe(true);
  });

  it("keeps RENDER_LAYER_PREVIEWS and splitLayer off if they were already off", () => {
    const { state, camera, splitLayer } = view();
    splitLayer.visible = false;
    camera.layers.disable(RENDER_LAYER_PREVIEWS);
    const restore = hideViewAids(state, camera, true);
    expect(camera.layers.isEnabled(RENDER_LAYER_PREVIEWS)).toBe(false);
    restore();
    expect(splitLayer.visible).toBe(false);
    expect(camera.layers.isEnabled(RENDER_LAYER_PREVIEWS)).toBe(false);
  });

  it("puts threadInsertPreview and threadInsertCenter helpers on RENDER_LAYER_HELPERS", () => {
    const source = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8");
    const previewStart = source.indexOf("const { partner } = threadInsertPreview;");
    const previewEnd = source.indexOf("},[threadInsertPreview]);", previewStart);
    expect(previewStart).toBeGreaterThan(-1);
    expect(source.slice(previewStart, previewEnd)).toContain("RENDER_LAYER_HELPERS");

    const centerStart = source.indexOf("if(!state || !threadInsertCenter) return;");
    const centerEnd = source.indexOf("},[threadInsertCenter]);", centerStart);
    expect(centerStart).toBeGreaterThan(-1);
    const centerBlock = source.slice(centerStart, centerEnd);
    expect(centerBlock).toContain("setObjectRenderLayer(lines, RENDER_LAYER_HELPERS)");
    expect(centerBlock).toContain("setObjectRenderLayer(dot, RENDER_LAYER_HELPERS)");
  });
});
