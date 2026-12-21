import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { applySectionClipping } from "@/components/workplane/viewportShapeObjects";
import { syncLayFlatHover } from "@/components/workplane/viewportTransformOverlays";
import { RENDER_LAYER_SHAPES } from "@/components/workplane/viewportPicking";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const boxAsset = toolbarShapeAssets.find((asset) => asset.kind === "box")!;

function makeHoverState(sectionPlane: THREE.Plane | null) {
  const scene = new THREE.Scene();
  const shapeLayer = new THREE.Group();
  scene.add(shapeLayer);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshStandardMaterial());
  mesh.layers.set(RENDER_LAYER_SHAPES);
  mesh.userData.shapeId = "box-1";
  shapeLayer.add(mesh);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
  camera.position.set(0, 0, 50);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();

  const shape = canonicalizeShape({
    ...makeShapeFromAsset({ ...boxAsset, name: "Box" }, { x: 0, z: 0, elevation: 0 }, { width: 20, depth: 20, height: 20 }),
    id: "box-1",
  } as WorkplaneShape);

  return {
    scene,
    shapeLayer,
    camera,
    raycaster: new THREE.Raycaster(),
    pointer: new THREE.Vector2(),
    renderer: {
      domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 200 }) },
      clippingPlanes: [],
    },
    sectionPlane,
    shapeRecords: new Map([["box-1", { shape, object: mesh }]]),
    needsRender: false,
  } as unknown as ThreeState;
}

describe("layFlatHoverLayer section plane clipping (Audit gp21-07)", () => {
  it("clips the hover highlight material when a section plane is active and updates it on toggle", () => {
    const plane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
    const state = makeHoverState(plane);

    // Hover the visible half of the front face (x < 0 -> left of canvas centre).
    syncLayFlatHover(state, ["box-1"], "light", 75, 100, false, null);
    expect(state.layFlatHoverLayer?.visible).toBe(true);
    const material = (state.layFlatHoverLayer?.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
    expect(material.clippingPlanes).toEqual([plane]);

    // Turning the section plane off removes clipping from the existing hover mesh.
    applySectionClipping(state, null);
    expect(material.clippingPlanes).toBeNull();

    // Turning it back on restores clipping on the existing hover mesh.
    applySectionClipping(state, plane);
    expect(material.clippingPlanes).toEqual([plane]);
  });

  it("leaves clippingPlanes null when no section plane is active", () => {
    const state = makeHoverState(null);
    syncLayFlatHover(state, ["box-1"], "light", 100, 100, false, null);
    expect(state.layFlatHoverLayer?.visible).toBe(true);
    const material = (state.layFlatHoverLayer?.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
    expect(material.clippingPlanes).toBeNull();
  });
});
