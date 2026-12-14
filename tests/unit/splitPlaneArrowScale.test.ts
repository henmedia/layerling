import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { worldLengthForScreenPixels } from "@/lib/workplaneGrid";
import { modelSplitPlane } from "@/lib/modelSplit";
import {
  SPLIT_ARROW_GROUP_NAME,
  SPLIT_ARROW_LENGTH_PX,
  syncSplitPlane,
  updateSplitPlaneArrowScale,
} from "@/components/workplane/viewportScene";

// Discussion #2681: the split plane's drag arrow keeps a fixed size on the screen instead of growing with the part.
describe("worldLengthForScreenPixels", () => {
  it("converts a CSS pixel size to world mm for perspective and orthographic cameras", () => {
    const persp = worldLengthForScreenPixels({ perspective: true, fovDegrees: 45 }, 500, 800, 80, 12);
    expect(persp).toBeCloseTo(80 * ((2 * 500 * Math.tan(Math.PI / 8)) / 800), 9);

    const perspZoomed = worldLengthForScreenPixels({ perspective: true, fovDegrees: 45, zoom: 2 }, 500, 800, 80, 12);
    expect(perspZoomed).toBeCloseTo(persp / 2, 9);

    const ortho = worldLengthForScreenPixels({ perspective: false, top: 200, bottom: -200, zoom: 2 }, 0, 800, 80, 12);
    expect(ortho).toBeCloseTo(80 * 0.25, 9);
  });

  it("falls back when the camera or viewport cannot be measured", () => {
    expect(worldLengthForScreenPixels({ perspective: true, fovDegrees: 45 }, 0, 800, 80, 12)).toBe(12);
    expect(worldLengthForScreenPixels({ perspective: true, fovDegrees: 45 }, -50, 800, 80, 12)).toBe(12);
    expect(worldLengthForScreenPixels({ perspective: true, fovDegrees: 45 }, 500, 0, 80, 12)).toBe(12);
    expect(worldLengthForScreenPixels({ perspective: false, top: 200, bottom: -200, zoom: 2 }, 0, 800, 0, 12)).toBe(12);
  });
});

describe("syncSplitPlane's screen-constant drag arrow", () => {
  const smallPlane = modelSplitPlane([[-10, 0, -10], [10, 20, 10]], "y", 10)!;
  const longPlane = modelSplitPlane([[-175, 0, -10], [175, 20, 10]], "y", 10)!;

  function buildLayer(plane: typeof smallPlane, stretchFlipped = false) {
    const splitLayer = new THREE.Group();
    splitLayer.name = "SplitPlane";
    const state = { splitLayer, shapeLayer: new THREE.Group(), needsRender: false } as never;
    syncSplitPlane(state, plane, false, [], null, null, stretchFlipped);
    return splitLayer;
  }

  it("gives a small and a long part the same arrow scale for the same camera and follows zoom", () => {
    const smallLayer = buildLayer(smallPlane);
    const longLayer = buildLayer(longPlane);

    const camera = new THREE.PerspectiveCamera(45, 16 / 10, 0.1, 2000);
    camera.position.set(0, 10, 300);
    camera.lookAt(0, 10, 0);
    camera.updateMatrixWorld();

    updateSplitPlaneArrowScale(smallLayer, camera, 800);
    updateSplitPlaneArrowScale(longLayer, camera, 800);

    const smallArrow = smallLayer.getObjectByName(SPLIT_ARROW_GROUP_NAME)!;
    const longArrow = longLayer.getObjectByName(SPLIT_ARROW_GROUP_NAME)!;
    expect(smallArrow).toBeDefined();
    expect(longArrow).toBeDefined();
    expect(smallArrow.scale.x).toBeCloseTo(longArrow.scale.x, 9);

    const expectedPerPixel = (2 * 300 * Math.tan(Math.PI / 8)) / 800;
    expect(smallArrow.scale.x).toBeCloseTo(expectedPerPixel, 6);

    // Zooming in to half the distance halves the world scale so the arrow keeps the same pixel length.
    camera.position.set(0, 10, 150);
    camera.lookAt(0, 10, 0);
    camera.updateMatrixWorld();
    updateSplitPlaneArrowScale(longLayer, camera, 800);
    expect(longArrow.scale.x).toBeCloseTo(expectedPerPixel / 2, 6);
  });

  it("scales in orthographic view and keeps the grab ball at about 22 px radius", () => {
    const layer = buildLayer(longPlane);
    const ortho = new THREE.OrthographicCamera(-200, 200, 125, -125, 0.1, 2000);
    ortho.zoom = 2;
    ortho.position.set(0, 10, 300);
    ortho.lookAt(0, 10, 0);
    ortho.updateMatrixWorld();

    updateSplitPlaneArrowScale(layer, ortho, 500);
    const arrow = layer.getObjectByName(SPLIT_ARROW_GROUP_NAME)!;
    // Frustum height 250 mm / zoom 2 / 500 px = 0.25 mm/px
    expect(arrow.scale.x).toBeCloseTo(0.25, 9);

    let hit: THREE.Mesh | undefined;
    arrow.traverse((child) => {
      if (child instanceof THREE.Mesh && child.userData.splitPlaneHandle === true) hit = child;
    });
    expect(hit).toBeDefined();
    const sphereRadiusPx = (hit!.geometry as THREE.SphereGeometry).parameters.radius;
    expect(sphereRadiusPx).toBeCloseTo(SPLIT_ARROW_LENGTH_PX * 0.18 * 1.5, 6);
    expect(sphereRadiusPx).toBeGreaterThanOrEqual(20);
    expect(sphereRadiusPx).toBeLessThanOrEqual(24);
  });

  it("flips the arrow and grab ball in stretch-flipped mode and omits both for evenly spread planes", () => {
    const flipped = buildLayer(smallPlane, true);
    const arrow = flipped.getObjectByName(SPLIT_ARROW_GROUP_NAME)!;
    let hit: THREE.Mesh | undefined;
    arrow.traverse((child) => {
      if (child instanceof THREE.Mesh && child.userData.splitPlaneHandle === true) hit = child;
    });
    expect(hit?.position.z).toBeLessThan(0);

    const fixedLayer = buildLayer({ ...smallPlane, fixed: true });
    expect(fixedLayer.getObjectByName(SPLIT_ARROW_GROUP_NAME)).toBeUndefined();
  });
});
