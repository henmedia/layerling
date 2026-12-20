import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CAMERA_FOV, orthographicZoomRange, toggleCameraProjection, type CameraRig } from "@/components/workplane/cameraRig";
import { saveViewInSlot, showViewInSlot } from "@/components/workplane/cameraViews";
import { goBackFromHeldView, holdView } from "@/components/workplane/viewLock";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import type { DesignView } from "@/lib/designView";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

function makeRig(position: THREE.Vector3, target = new THREE.Vector3(), width = 800, height = 600): CameraRig {
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, width / height, 0.1, 6000);
  camera.position.copy(position);
  camera.lookAt(target);
  const controls = {
    target: target.clone(),
    object: camera,
    enableRotate: true,
    minZoom: 0,
    maxZoom: Infinity,
    update: () => true,
  } as unknown as CameraRig["controls"];
  const renderer = { domElement: { clientWidth: width, clientHeight: height } } as unknown as CameraRig["renderer"];
  return { renderer, camera, controls, needsRender: false, focusReach: null };
}

function expectedHalfHeight(distance: number) {
  return Math.max(0.001, distance * Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2)));
}

describe("audit gp19-41: orthographic frustum and zoom range on restored views", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: memoryStorage() });
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("restores the saved orthographic half-height from perspective or from another orthographic distance", () => {
    const close = makeRig(new THREE.Vector3(0, 0, 20), new THREE.Vector3(0, 0, 0));
    toggleCameraProjection(close);
    const closeOrtho = close.camera as THREE.OrthographicCamera;
    const expectedClose = expectedHalfHeight(20);
    expect(closeOrtho.top).toBeCloseTo(expectedClose, 5);
    saveViewInSlot("design-1", close, 0);

    const far = makeRig(new THREE.Vector3(0, 0, 200), new THREE.Vector3(0, 0, 0));
    toggleCameraProjection(far);
    saveViewInSlot("design-1", far, 1);

    // Restore close orthographic view from a far perspective camera.
    const fromPersp = makeRig(new THREE.Vector3(118, 96, 118), new THREE.Vector3(0, 0, 0));
    expect(showViewInSlot("design-1", fromPersp, 0)).toBeNull();
    const restoredFromPersp = fromPersp.camera as THREE.OrthographicCamera;
    expect(restoredFromPersp).toBeInstanceOf(THREE.OrthographicCamera);
    expect(restoredFromPersp.top).toBeCloseTo(expectedClose, 4);
    expect(restoredFromPersp.bottom).toBeCloseTo(-expectedClose, 4);
    expect(restoredFromPersp.right).toBeCloseTo(expectedClose * (800 / 600), 4);
    expect(restoredFromPersp.left).toBeCloseTo(-expectedClose * (800 / 600), 4);
    const rangeClose = orthographicZoomRange(restoredFromPersp);
    expect(fromPersp.controls.minZoom).toBeCloseTo(rangeClose.min, 8);
    expect(fromPersp.controls.maxZoom).toBeCloseTo(rangeClose.max, 8);

    // Switch between far (d=200) and close (d=20) while already in orthographic mode.
    expect(showViewInSlot("design-1", fromPersp, 1)).toBeNull();
    const restoredFar = fromPersp.camera as THREE.OrthographicCamera;
    const expectedFar = expectedHalfHeight(200);
    expect(restoredFar.top).toBeCloseTo(expectedFar, 4);
    expect(showViewInSlot("design-1", fromPersp, 0)).toBeNull();
    expect((fromPersp.camera as THREE.OrthographicCamera).top).toBeCloseTo(expectedClose, 4);
  });

  it("recomputes orthographic frustum and zoom range in goBackFromHeldView", () => {
    const view = makeRig(new THREE.Vector3(0, 0, 20), new THREE.Vector3(0, 0, 0));
    toggleCameraProjection(view);
    const held = holdView(view, null, "front");
    expect(held.before.orthographic).toBe(true);
    // Simulate user switching to perspective and zooming way out while held.
    toggleCameraProjection(view);
    view.camera.position.set(0, 0, 200);
    goBackFromHeldView(view, held);
    const ortho = view.camera as THREE.OrthographicCamera;
    const expected = expectedHalfHeight(20);
    expect(ortho).toBeInstanceOf(THREE.OrthographicCamera);
    expect(ortho.top).toBeCloseTo(expected, 4);
    const range = orthographicZoomRange(ortho);
    expect(view.controls.minZoom).toBeCloseTo(range.min, 8);
    expect(view.controls.maxZoom).toBeCloseTo(range.max, 8);
  });

  it("round-trips a v1.207.0-style DesignView unchanged without altering zoom or file format", async () => {
    const view: DesignView = { orthographic: true, position: [0, 0, 30], target: [0, 0, 0], up: [0, 1, 0], zoom: 1.5 };
    const box: WorkplaneShape = { id: "b", name: "Box", kind: "box", color: "#123456", x: 0, z: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0 };
    const bytes = await exportLylProject({
      projectName: "Ortho",
      createdAt: 1700000000000,
      modifiedAt: 1700000001000,
      shapes: [box],
      history: [editorHistoryEntry([box], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
      view,
      savedViews: [view, null, null, null],
    });
    const restored = await importLylProject(bytes);
    expect(restored.view).toEqual(view);
    expect(restored.savedViews).toEqual([view, null, null, null]);
  });
});
