import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { toggleCameraProjection, type CameraRig } from "@/components/workplane/cameraRig";

// The "Soft light" light (#812) rides on the 3D view's camera. Switching between the normal and the flat view
// makes a new camera: the light has to move along, and the old camera has to leave the scene.

function rig(camera: THREE.PerspectiveCamera | THREE.OrthographicCamera): CameraRig {
  const controls = { target: new THREE.Vector3(0, 0, 0), object: camera, minZoom: 0, maxZoom: Infinity, update: () => true };
  const renderer = { domElement: { clientWidth: 800, clientHeight: 600 } };
  return { camera, controls, renderer, needsRender: false } as unknown as CameraRig;
}

describe("toggleCameraProjection keeps the camera light", () => {
  it("moves the head light to the new camera and swaps the camera in the scene, both ways", () => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 800 / 600, 0.1, 6000);
    camera.position.set(100, 80, 120);
    const head = new THREE.DirectionalLight("#ffffff", 1);
    camera.add(head);
    camera.add(head.target);
    scene.add(camera);
    const state = rig(camera);

    toggleCameraProjection(state);
    const flat = state.camera;
    expect(flat).toBeInstanceOf(THREE.OrthographicCamera);
    expect(head.parent).toBe(flat);
    expect(head.target.parent).toBe(flat);
    expect(camera.parent).toBeNull();
    expect(camera.children).toHaveLength(0);
    expect(flat.parent).toBe(scene);
    expect(scene.children.filter((child) => (child as THREE.Camera).isCamera)).toEqual([flat]);

    toggleCameraProjection(state);
    expect(state.camera).toBeInstanceOf(THREE.PerspectiveCamera);
    expect(head.parent).toBe(state.camera);
    expect(flat.parent).toBeNull();
    expect(scene.children.filter((child) => (child as THREE.Camera).isCamera)).toEqual([state.camera]);
  });

  it("leaves a camera in no scene (the second view) as it was", () => {
    const camera = new THREE.PerspectiveCamera(45, 800 / 600, 0.1, 6000);
    camera.position.set(100, 80, 120);
    const state = rig(camera);
    toggleCameraProjection(state);
    expect(state.camera).toBeInstanceOf(THREE.OrthographicCamera);
    expect(state.camera.parent).toBeNull();
    expect(state.camera.children).toHaveLength(0);
  });
});
