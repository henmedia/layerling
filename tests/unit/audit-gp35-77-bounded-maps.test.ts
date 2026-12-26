import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  partsResourceKey,
  rebuildShapes,
  setEdgeLineStyle,
  sharedLineMaterialCache,
} from "@/components/workplane/viewportShapeObjects";
import {
  disposeChildren,
  pruneUnusedSharedViewportResources,
  type ThreeState,
} from "@/components/workplane/ViewportOverlays";
import { rememberTubeTyped, tubeTyped } from "@/lib/tubeDiameters";
import { isDesignViewSuppressed, removeDesignStorage } from "@/lib/designStorageCleanup";
import { clearRegisteredSessionCaches } from "@/lib/sessionCacheRelease";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(id: string, color: string, width = 20): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color,
    x: 0,
    z: 0,
    width,
    depth: 20,
    height: 15,
    size: Math.max(width, 20),
    elevation: 0,
    rotation: 0,
    hole: false,
    locked: false,
    hidden: false,
  };
}

function makeThreeState(): ThreeState {
  const scene = new THREE.Scene();
  const shapeLayer = new THREE.Group();
  scene.add(shapeLayer);
  return {
    renderer: { domElement: { clientWidth: 800, clientHeight: 600 } } as unknown as THREE.WebGLRenderer,
    scene,
    camera: new THREE.PerspectiveCamera(45, 1.33, 0.1, 1000),
    controls: { target: new THREE.Vector3(), update: () => {} } as never,
    workplaneLayer: new THREE.Group(),
    workplanePreviewLayer: new THREE.Group(),
    shapeLayer,
    helperLayer: new THREE.Group(),
    splitLayer: new THREE.Group(),
    transformGuideLayer: new THREE.Group(),
    moveDimensionLayer: new THREE.Group(),
    originDimensionLayer: new THREE.Group(),
    cornerRulerLayer: new THREE.Group(),
    modifierLayer: new THREE.Group(),
    flushHatchLayer: new THREE.Group(),
    shapeRecords: new Map(),
    officialShapeLayerActive: false,
    raycaster: new THREE.Raycaster(),
    pointer: new THREE.Vector2(),
    dragPlane: new THREE.Plane(),
    animationId: 0,
    needsRender: false,
    wasCameraMoving: false,
    lastOverlaySync: 0,
    lastViewCubeSync: 0,
    rotationHandleSides: null,
    sectionPlane: null,
    sectionPlaneHelper: null,
    sectionCapGroup: null,
    lights: {} as never,
    disposeInteractionListeners: () => {},
    resize: () => {},
  };
}

describe("audit gp35-77: shared line materials and session tracking maps stay bounded", () => {
  it("caps sharedLineMaterialCache across custom edge-line colors and prunes unused materials on teardown", () => {
    const state = makeThreeState();
    try {
      for (let i = 0; i < 120; i += 1) {
        const color = `#${((0x102030 + i * 7919) & 0xffffff).toString(16).padStart(6, "0")}`;
        setEdgeLineStyle(true, color);
        rebuildShapes(state, [makeBox(`b-${i}`, color)], []);
        rebuildShapes(state, [], []);
      }
      expect(sharedLineMaterialCache.size).toBeLessThanOrEqual(64);

      disposeChildren(state.shapeLayer);
      state.shapeRecords.clear();
      pruneUnusedSharedViewportResources();
      expect(sharedLineMaterialCache.size).toBe(0);
    } finally {
      setEdgeLineStyle(false, "#141b21");
      disposeChildren(state.shapeLayer);
      state.shapeRecords.clear();
      pruneUnusedSharedViewportResources();
    }
  });

  it("bounds tubeTyped history per shape and clears it when closing the editor", () => {
    clearRegisteredSessionCaches();
    for (let i = 0; i < 320; i += 1) {
      rememberTubeTyped(`tube-${i}`, "outer", { outer: 20 + (i % 10), wall: 2 });
    }
    // Oldest entries beyond 256 were evicted while recent entries remain.
    expect(tubeTyped("tube-0")).toEqual([]);
    expect(tubeTyped("tube-319").length).toBe(1);

    clearRegisteredSessionCaches();
    expect(tubeTyped("tube-319")).toEqual([]);
  });

  it("evicts oldest entries from suppressedDesignViews past 512", () => {
    const noop = { removeItem: () => {} };
    for (let i = 0; i < 600; i += 1) {
      removeDesignStorage([`gp35-77-del-${i}`], noop);
    }
    expect(isDesignViewSuppressed("gp35-77-del-0")).toBe(false);
    expect(isDesignViewSuppressed("gp35-77-del-599")).toBe(true);
  });

  it("evicts old partsResourceKey content hashes past 2048 without breaking live part arrays", () => {
    const firstParts = [makeBox("p-0", "#3b82f6", 10)];
    const firstKey = partsResourceKey(firstParts);
    // Live array keeps its WeakMap key even after 2200 distinct hashes roll past.
    for (let i = 1; i <= 2200; i += 1) {
      partsResourceKey([makeBox(`p-${i}`, "#3b82f6", 10 + i * 0.01)]);
    }
    expect(partsResourceKey(firstParts)).toBe(firstKey);
    // Fresh clone of p-0 gets a new key because its content hash rolled out of the bounded map.
    const freshCloneKey = partsResourceKey([makeBox("p-0", "#3b82f6", 10)]);
    expect(freshCloneKey).not.toBe(firstKey);
  });
});
