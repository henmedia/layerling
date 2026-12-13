// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { renderFrame, type FrameState } from "@/components/workplane/renderFrame";
import { orthographicZoomRange, resetCamera, setCameraToViewDirection, type CameraRig } from "@/components/workplane/cameraRig";
import { syncWorkplaneHoverPreview } from "@/components/workplane/viewportScene";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";

describe("audit gp-07: renderFrame cleanup, cameraRig reset/direction, and hover preview", () => {
  it("renderFrame restores split see-through halves and plate depthWrite even if renderer.render throws", () => {
    const scene = new THREE.Scene();
    const plateMat = new THREE.MeshStandardMaterial({ depthWrite: true });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), plateMat);
    plate.name = "WorkplaneBase";
    plate.rotation.x = -Math.PI / 2;
    plate.updateMatrixWorld(true);
    scene.add(plate);

    const shapeLayer = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.5 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), bodyMat);
    body.updateMatrixWorld(true);
    shapeLayer.add(body);
    scene.add(shapeLayer);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
    camera.position.set(0, 50, 50);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();

    const childCountBefore = scene.children.length;
    const state: FrameState = {
      renderer: {
        render: () => {
          throw new Error("simulated WebGL error");
        },
      } as unknown as THREE.WebGLRenderer,
      scene,
      camera,
      shapeLayer,
      shapeRecords: new Map(),
      sectionPlane: null,
    };

    expect(() => renderFrame(state)).toThrow("simulated WebGL error");
    // Temporary far-half meshes must have been removed and clippingPlanes restored.
    expect(scene.children.length).toBe(childCountBefore);
    expect(bodyMat.clippingPlanes).toBeNull();
    expect(plateMat.depthWrite).toBe(true);
  });

  it("resetCamera updates orthographic controls minZoom/maxZoom and sets needsRender", () => {
    const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, -1000, 1000);
    camera.position.set(118, 96, 118);
    const canvas = document.createElement("canvas");
    Object.defineProperty(canvas, "clientWidth", { value: 400 });
    Object.defineProperty(canvas, "clientHeight", { value: 200 });
    const rig: CameraRig = {
      renderer: { domElement: canvas } as unknown as THREE.WebGLRenderer,
      camera,
      controls: { target: new THREE.Vector3(), update: vi.fn(), minZoom: 999, maxZoom: 999 } as unknown as CameraRig["controls"],
      needsRender: false,
      focusReach: null,
    };

    resetCamera(rig);
    const expected = orthographicZoomRange(camera);
    expect(rig.controls.minZoom).toBeCloseTo(expected.min, 6);
    expect(rig.controls.maxZoom).toBeCloseTo(expected.max, 6);
    expect(rig.needsRender).toBe(true);
  });

  it("setCameraToViewDirection does not mutate input direction and normalizes non-unit vectors when animate=false", () => {
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 6000);
    camera.position.set(0, 0, 100);
    const rig: CameraRig = {
      renderer: { domElement: document.createElement("canvas") } as unknown as THREE.WebGLRenderer,
      camera,
      controls: { target: new THREE.Vector3(0, 0, 0), update: vi.fn() } as unknown as CameraRig["controls"],
      needsRender: false,
      focusReach: null,
    };

    const dir = new THREE.Vector3(0, 10, 0);
    setCameraToViewDirection(rig, dir, false);
    expect(dir.y).toBe(10);
    expect(rig.camera.position.length()).toBeCloseTo(100, 6);
  });

  it("syncWorkplaneHoverPreview does not set needsRender when already hidden", () => {
    const layer = new THREE.Group();
    layer.visible = false;
    const state = {
      scene: new THREE.Scene(),
      workplanePreviewLayer: layer,
      needsRender: false,
    } as unknown as ThreeState;

    syncWorkplaneHoverPreview(state, null, {} as never, "light");
    expect(state.needsRender).toBe(false);

    layer.visible = true;
    syncWorkplaneHoverPreview(state, null, {} as never, "light");
    expect(layer.visible).toBe(false);
    expect(state.needsRender).toBe(true);
  });
});
