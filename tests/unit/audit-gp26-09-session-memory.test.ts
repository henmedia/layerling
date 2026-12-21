import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  flushHatchOverlayCaches,
  rebuildShapes,
  setShapeColorPreview,
  sharedLineMaterialCache,
  syncFlushHatchOverlay,
} from "@/components/workplane/viewportShapeObjects";
import {
  disposeChildren,
  pruneUnusedSharedViewportResources,
  sharedShapeGeometryCache,
  sharedShapeMaterialCache,
  type ThreeState,
} from "@/components/workplane/ViewportOverlays";
import { splitFlushHatchAtPlates, splitSeeThroughAtPlate } from "@/components/workplane/renderFrame";
import { tapeCentresNear } from "@/components/workplane/viewportTape";
import { onShapeColorPreview, previewShapeColor } from "@/lib/colorPreviewEvents";
import type { WorkplaneShape } from "@/types/layerling";

function makeState(): ThreeState {
  const scene = new THREE.Scene();
  const shapeLayer = new THREE.Group();
  shapeLayer.name = "Shapes";
  const helperLayer = new THREE.Group();
  helperLayer.name = "Helpers";
  const flushHatchLayer = new THREE.Group();
  flushHatchLayer.name = "FlushHatch";
  const workplaneLayer = new THREE.Group();
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(250, 250),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.3, depthWrite: true }),
  );
  plate.name = "WorkplaneBase";
  plate.rotation.x = -Math.PI / 2;
  workplaneLayer.add(plate);
  scene.add(workplaneLayer, shapeLayer, helperLayer, flushHatchLayer);

  const camera = new THREE.PerspectiveCamera(45, 1280 / 800, 0.1, 2000);
  camera.position.set(100, 80, 120);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix();

  const domElement = {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800, right: 1280, bottom: 800, x: 0, y: 0, toJSON: () => ({}) } as DOMRect),
  } as unknown as HTMLCanvasElement;

  return {
    renderer: { domElement } as unknown as THREE.WebGLRenderer,
    scene,
    camera,
    controls: {} as ThreeState["controls"],
    workplaneLayer,
    workplanePreviewLayer: new THREE.Group(),
    shapeLayer,
    helperLayer,
    flushHatchLayer,
    transformGuideLayer: new THREE.Group(),
    raycaster: new THREE.Raycaster(),
    pointer: new THREE.Vector2(),
    shapeRecords: new Map(),
    sectionPlane: null,
    officialShapeLayerActive: false,
    needsRender: false,
  } as unknown as ThreeState;
}

function box(id: string, x: number, z: number, color = "#3b82f6", extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id, name: id, kind: "box", color,
    x, z, elevation: 0, width: 20, depth: 20, height: 20, size: 20, rotation: 0,
    ...extra,
  } as WorkplaneShape;
}

function surfaceMeshOf(object: THREE.Object3D): THREE.Mesh {
  let found: THREE.Mesh | null = null;
  object.traverse((child) => {
    if (!found && child instanceof THREE.Mesh && child.userData.shapeSurface) found = child;
  });
  return found!;
}

describe("Audit gp26-09: long-session memory and FlushHatch/split-half release", () => {
  it("releases geometry references on split-half meshes after splitFlushHatchAtPlates and splitSeeThroughAtPlate undo", () => {
    const state = makeState();
    const plate = state.scene.getObjectByName("WorkplaneBase")!;
    // Two coplanar boxes straddling the plate at y = 0, plus a transparent box straddling y = 0
    const shapes: WorkplaneShape[] = [
      box("a", 0, 0, "#3b82f6", { elevation: -8 }),
      box("b", 20, 0, "#ef4444", { elevation: -8 }),
      box("t", -30, 0, "#22c55e", { elevation: -8, transparent: true }),
    ];
    rebuildShapes(state, shapes, ["a"]);
    syncFlushHatchOverlay(state, true, ["a"], false);

    const overlay = state.flushHatchLayer!.children[0] as THREE.Group;
    expect(overlay).toBeTruthy();
    const hatchSubMesh = overlay.children[0] as THREE.Mesh;
    const oldHatchGeo = hatchSubMesh.geometry;

    const beforeSceneCount = state.scene.children.length;
    const undoHatch = splitFlushHatchAtPlates(state);
    expect(undoHatch).toBeTruthy();
    const hatchHalves = state.scene.children.slice(beforeSceneCount) as THREE.Mesh[];
    expect(hatchHalves.length).toBeGreaterThan(0);
    expect(hatchHalves[0].geometry).toBe(oldHatchGeo);
    undoHatch!();
    // After the frame undo, cached far-half helper mesh must not retain oldHatchGeo.
    expect(hatchHalves[0].geometry).not.toBe(oldHatchGeo);

    const transparentMesh = surfaceMeshOf(state.shapeRecords.get("t")!.object);
    const transparentGeo = transparentMesh.geometry;
    const beforeSeeThroughCount = state.scene.children.length;
    const undoSeeThrough = splitSeeThroughAtPlate(state, plate);
    const seeThroughHalves = state.scene.children.slice(beforeSeeThroughCount) as THREE.Mesh[];
    expect(seeThroughHalves.length).toBeGreaterThan(0);
    expect(seeThroughHalves[0].geometry).toBe(transparentGeo);
    undoSeeThrough();
    expect(seeThroughHalves[0].geometry).not.toBe(transparentGeo);

    disposeChildren(state.shapeLayer);
    disposeChildren(state.flushHatchLayer!);
    state.shapeRecords.clear();
    pruneUnusedSharedViewportResources();
  });

  it("drops flushHatchOverlayCaches on entering official modifier rendering and stays bounded across a 400-action session", () => {
    const state = makeState();
    const plate = state.scene.getObjectByName("WorkplaneBase")!;
    let shapes: WorkplaneShape[] = [
      box("a", 0, 0, "#3b82f6"),
      box("b", 20, 0, "#ef4444"),
      box("c", 0, 20, "#22c55e", { transparent: true }),
      box("d", -20, 0, "#a855f7", { hole: true }),
      { ...box("t", -40, 0, "#06b6d4"), kind: "tube", sides: 32, thickness: 3 } as WorkplaneShape,
    ];
    rebuildShapes(state, shapes, ["a"]);
    syncFlushHatchOverlay(state, true, ["a"], false);
    expect(flushHatchOverlayCaches.has(state)).toBe(true);

    // Entering official modifier rendering disposes flushHatchLayer AND must drop flushHatchOverlayCaches immediately.
    rebuildShapes(state, shapes, ["a"], true);
    expect(flushHatchOverlayCaches.has(state)).toBe(false);

    // Return to normal rendering and run a 400-action soak (150 swatch hovers, 100 drag/flush-hatch/render-split, 80 snaps, 70 undo/redo)
    rebuildShapes(state, shapes, ["a"], false);
    const unsub = onShapeColorPreview((p) => setShapeColorPreview(state, p, shapes));
    for (let i = 0; i < 150; i += 1) {
      const hex = `#${((0x112233 + i * 0x010305) & 0xffffff).toString(16).padStart(6, "0")}`;
      previewShapeColor({ ids: [i % 2 === 0 ? "a" : "c"], color: hex });
    }
    previewShapeColor(null);
    unsub();
    expect(sharedShapeMaterialCache.size).toBeLessThanOrEqual(128);

    for (let i = 0; i < 100; i += 1) {
      const zOff = i % 2 === 0 ? 0 : 0.002 * (i % 5);
      shapes = shapes.map((s) => (s.id === "b" ? { ...s, z: zOff, elevation: i % 4 === 0 ? -5 : 0 } : s));
      rebuildShapes(state, shapes, ["a", "b"]);
      syncFlushHatchOverlay(state, true, ["a", "b"], false);
      const u1 = splitSeeThroughAtPlate(state, plate);
      const u2 = splitFlushHatchAtPlates(state);
      u2?.();
      u1?.();
    }

    const ids = shapes.map((s) => s.id);
    for (let i = 0; i < 80; i += 1) {
      tapeCentresNear(state, ids, 500 + (i % 200), 300 + (i % 200), true, true);
    }

    for (let i = 0; i < 70; i += 1) {
      const alt = i % 2 === 0
        ? shapes.slice(0, 4)
        : [...shapes, box(`tmp_${i}`, 60, i, `#${(0x204060 + i * 777).toString(16).padStart(6, "0")}`)];
      rebuildShapes(state, alt, [alt[0].id], i % 10 === 0);
      syncFlushHatchOverlay(state, true, [alt[0].id], false);
    }

    expect(sharedShapeMaterialCache.size).toBeLessThanOrEqual(128);
    expect(sharedLineMaterialCache.size).toBeLessThanOrEqual(16);

    disposeChildren(state.shapeLayer);
    disposeChildren(state.flushHatchLayer!);
    state.shapeRecords.clear();
    syncFlushHatchOverlay(state, false, []);
    pruneUnusedSharedViewportResources();
    expect(sharedShapeMaterialCache.size).toBe(0);
    expect(sharedShapeGeometryCache.size).toBe(0);
    expect(flushHatchOverlayCaches.has(state)).toBe(false);
  });
});
