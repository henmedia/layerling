// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";
import { buildFlushHatchMesh, collectShapeSurfaceMeshes, computeFlushHatch } from "@/lib/flushHatch";
import { RENDER_LAYER_PREVIEWS } from "@/components/workplane/viewportPicking";
import { setObjectRenderLayer } from "@/components/workplane/ViewportOverlays";
import { createShapeObject } from "@/components/workplane/viewportShapeObjects";
import {
  renderFrame,
  showFaceMarksThroughPlates,
  splitFlushHatchAtPlates,
  type FrameState,
} from "@/components/workplane/renderFrame";

function makeBox(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    x: 0,
    z: 0,
    elevation: 0,
    width: 20,
    depth: 20,
    height: 10,
    rotation: 0,
    color: "#e67e22",
    ...overrides,
  };
}

function makePlate(
  plateName: "WorkplaneBase" | "WorkplaneBaseReference" = "WorkplaneBase",
  { y = 0, rotationX = -Math.PI / 2, rotationY = 0, x = 0 }: { y?: number; rotationX?: number; rotationY?: number; x?: number } = {},
) {
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200),
    new THREE.MeshStandardMaterial({
      transparent: true,
      opacity: plateName === "WorkplaneBaseReference" ? 0.22 : 0.68,
      depthWrite: true,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 16,
    }),
  );
  plate.name = plateName;
  plate.position.set(x, y, 0);
  plate.rotation.set(rotationX, rotationY, 0);
  plate.renderOrder = -10;
  return plate;
}

function makeScene(shapes: WorkplaneShape[], selectedIds: string[], withHatch: boolean, plates = [makePlate()]) {
  const scene = new THREE.Scene();
  plates.forEach((plate) => scene.add(plate));

  const shapeLayer = new THREE.Group();
  shapeLayer.name = "Shapes";
  const shapeRecords = new Map();
  const selected = new Set(selectedIds);
  for (const shape of shapes) {
    const object = createShapeObject(shape, selected.has(shape.id));
    shapeLayer.add(object);
    shapeRecords.set(shape.id, { object, shape });
  }
  scene.add(shapeLayer);

  const flushHatchLayer = new THREE.Group();
  flushHatchLayer.name = "FlushHatch";
  flushHatchLayer.layers.set(RENDER_LAYER_PREVIEWS);
  scene.add(flushHatchLayer);

  let hatchMesh: THREE.Mesh | null = null;
  if (withHatch) {
    const bodies = shapes.map((shape) => ({
      id: shape.id,
      meshes: collectShapeSurfaceMeshes(shapeRecords.get(shape.id).object),
    }));
    const result = computeFlushHatch(bodies, selectedIds);
    expect(result.triangleCount).toBeGreaterThan(0);
    const hatchOverlay = buildFlushHatchMesh(result);
    expect(hatchOverlay).not.toBeNull();
    setObjectRenderLayer(hatchOverlay!, RENDER_LAYER_PREVIEWS);
    flushHatchLayer.add(hatchOverlay!);
    hatchMesh = hatchOverlay!.children[0] as THREE.Mesh;
  }

  scene.updateMatrixWorld(true);
  return { scene, shapeLayer, shapeRecords, flushHatchLayer, hatchMesh, plates };
}

function perspectiveCameraAt(x: number, y: number, z: number) {
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 2000);
  camera.position.set(x, y, z);
  camera.lookAt(0, 0, 0);
  camera.layers.enable(RENDER_LAYER_PREVIEWS);
  camera.updateMatrixWorld();
  return camera;
}

function orthoCameraLookingUpFromBelow() {
  const camera = new THREE.OrthographicCamera(-100, 100, 100, -100, 0.1, 1000);
  camera.position.set(0, -60, 0);
  camera.lookAt(0, 0, 0);
  camera.layers.enable(RENDER_LAYER_PREVIEWS);
  camera.updateMatrixWorld();
  return camera;
}

type CapturedHatchDraw = {
  renderOrder: number;
  depthTest: boolean;
  depthWrite: boolean;
  polygonOffsetUnits: number;
  layersMask: number;
  clippingPlanes: THREE.Plane[];
  material: THREE.MeshBasicMaterial;
};

function pointKeptByPlanes(point: THREE.Vector3, planes: readonly THREE.Plane[]) {
  return planes.every((plane) => plane.distanceToPoint(point) >= -1e-9);
}

function captureRenderSnapshot(
  scene: THREE.Scene,
  shapeLayer: THREE.Group,
  shapeRecords: FrameState["shapeRecords"],
  camera: THREE.Camera,
  hatchGeometry: THREE.BufferGeometry | null,
  sectionPlane: THREE.Plane | null = null,
) {
  let plates: Array<{ name: string; renderOrder: number; depthWrite: boolean; depthTest: boolean; transparent: boolean }> = [];
  let edgeLines: Array<{
    renderOrder: number;
    depthTest: boolean;
    depthWrite: boolean;
    transparent: boolean;
    clippingPlaneCount: number;
    drawsAfterDepthWritingPlate: boolean;
  }> = [];
  let hatchDraws: CapturedHatchDraw[] = [];

  const renderer = {
    render: (renderedScene: THREE.Scene) => {
      plates = [];
      edgeLines = [];
      hatchDraws = [];
      renderedScene.traverseVisible((object) => {
        if (object.name === "WorkplaneBase" || object.name === "WorkplaneBaseReference") {
          const mat = (object as THREE.Mesh).material as THREE.Material;
          plates.push({
            name: object.name,
            renderOrder: object.renderOrder,
            depthWrite: mat.depthWrite,
            depthTest: mat.depthTest,
            transparent: mat.transparent,
          });
        }
        if ((object as THREE.Line).isLine && object.userData.shapeEdge) {
          const mat = (object as THREE.Line).material as THREE.LineBasicMaterial;
          edgeLines.push({
            renderOrder: object.renderOrder,
            depthTest: mat.depthTest,
            depthWrite: mat.depthWrite,
            transparent: mat.transparent,
            clippingPlaneCount: mat.clippingPlanes?.length ?? 0,
            drawsAfterDepthWritingPlate: false,
          });
        }
        if (hatchGeometry && (object as THREE.Mesh).isMesh && (object as THREE.Mesh).geometry === hatchGeometry) {
          const mat = (object as THREE.Mesh).material as THREE.MeshBasicMaterial;
          hatchDraws.push({
            renderOrder: object.renderOrder,
            depthTest: mat.depthTest,
            depthWrite: mat.depthWrite,
            polygonOffsetUnits: mat.polygonOffsetUnits,
            layersMask: object.layers.mask,
            clippingPlanes: mat.clippingPlanes ? [...mat.clippingPlanes] : [],
            material: mat,
          });
        }
      });

      // Three.js sorts transparent objects by renderOrder ascending; any transparent depth-tested edge line
      // with renderOrder > plate.renderOrder tests against the depth that the plate wrote.
      const depthWritingPlateOrders = plates.filter((p) => p.depthWrite).map((p) => p.renderOrder);
      edgeLines.forEach((line) => {
        line.drawsAfterDepthWritingPlate = line.transparent
          && line.depthTest
          && depthWritingPlateOrders.some((plateOrder) => line.renderOrder > plateOrder);
      });
    },
  } as unknown as THREE.WebGLRenderer;

  renderFrame({ renderer, scene, camera, shapeLayer, shapeRecords, sectionPlane });
  return { plates, edgeLines, hatchDraws };
}

describe("audit gp24-01: FlushHatch draws through plates without disabling plate depthWrite", () => {
  it("keeps FlushHatch out of showFaceMarksThroughPlates so plates keep writing depth", () => {
    // Above plate viewed from below
    const lifted = makeScene(
      [makeBox("a", { elevation: 5 }), makeBox("b", { width: 10, depth: 10, elevation: 5 })],
      ["a"],
      true,
    );
    expect(showFaceMarksThroughPlates(lifted.scene, perspectiveCameraAt(30, -60, 40))).toBeNull();
    expect((lifted.plates[0].material as THREE.Material).depthWrite).toBe(true);

    // Sunk boxes with flush side face viewed from above
    const sunk = makeScene(
      [makeBox("a", { elevation: -5, x: -5 }), makeBox("b", { elevation: -5, x: 5 })],
      ["a"],
      true,
    );
    expect(showFaceMarksThroughPlates(sunk.scene, perspectiveCameraAt(30, 60, 40))).toBeNull();
    expect((sunk.plates[0].material as THREE.Material).depthWrite).toBe(true);

    // Short-lived face marks still open plate depthWrite as before, even when FlushHatch is also present.
    const hover = new THREE.Group();
    hover.name = "LayFlatHover";
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-5, 10, -5, 5, 10, -5, 5, 10, 5]), 3));
    hover.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })));
    lifted.scene.add(hover);
    const undo = showFaceMarksThroughPlates(lifted.scene, perspectiveCameraAt(30, -60, 40));
    expect(undo).not.toBeNull();
    expect((lifted.plates[0].material as THREE.Material).depthWrite).toBe(false);
    undo?.();
    expect((lifted.plates[0].material as THREE.Material).depthWrite).toBe(true);
  });

  it("draws edge lines behind the plate identically to main when orbiting below with lifted flush boxes, while showing the hatch faded through the plate (perspective and ortho)", () => {
    const shapes = [
      makeBox("a", { width: 20, depth: 20, height: 10, elevation: 5 }),
      makeBox("b", { width: 10, depth: 10, height: 10, elevation: 5 }),
    ];

    for (const camera of [perspectiveCameraAt(30, -60, 40), orthoCameraLookingUpFromBelow()]) {
      const baseline = makeScene(shapes, ["a"], false);
      const withHatch = makeScene(shapes, ["a"], true);
      const childrenBefore = withHatch.scene.children.length;

      const baseSnap = captureRenderSnapshot(baseline.scene, baseline.shapeLayer, baseline.shapeRecords, camera, null);
      const hatchSnap = captureRenderSnapshot(withHatch.scene, withHatch.shapeLayer, withHatch.shapeRecords, camera, withHatch.hatchMesh!.geometry);

      // Plates and edge lines draw identically to main (plate keeps depthWrite=true, edge lines draw after it).
      expect(baseSnap.edgeLines.length).toBeGreaterThan(0);
      expect(hatchSnap.plates).toEqual(baseSnap.plates);
      expect(hatchSnap.edgeLines).toEqual(baseSnap.edgeLines);
      expect(hatchSnap.plates[0].depthWrite).toBe(true);
      expect(hatchSnap.edgeLines.every((line) => line.drawsAfterDepthWritingPlate)).toBe(true);

      // Hatch lies wholly behind the plate from below -> drawn BEFORE WorkplaneBase (-19 < -10) so it shows through faded.
      expect(hatchSnap.hatchDraws).toHaveLength(1);
      expect(hatchSnap.hatchDraws[0].renderOrder).toBeLessThan(hatchSnap.plates[0].renderOrder);
      expect(hatchSnap.hatchDraws[0].depthTest).toBe(true);
      expect(hatchSnap.hatchDraws[0].depthWrite).toBe(false);
      expect(hatchSnap.hatchDraws[0].clippingPlanes).toHaveLength(0);

      // Scene and mesh renderOrder restored cleanly after renderFrame.
      expect(withHatch.scene.children.length).toBe(childrenBefore);
      expect(withHatch.hatchMesh!.renderOrder).toBe(1);
    }
  });

  it("draws edge lines behind the plate identically to main for boxes sunk to elevation -5 seen from above, and splits the flush side face across the plate", () => {
    // Two boxes spanning y in [-5, +5] with a flush front side face at z = +10, x in [-5, +5].
    const shapes = [
      makeBox("a", { width: 20, depth: 20, height: 10, x: -5, elevation: -5 }),
      makeBox("b", { width: 20, depth: 20, height: 10, x: 5, elevation: -5 }),
    ];
    const camera = perspectiveCameraAt(30, 60, 40);

    const baseline = makeScene(shapes, ["a"], false);
    const withHatch = makeScene(shapes, ["a"], true);
    const childrenBefore = withHatch.scene.children.length;

    const baseSnap = captureRenderSnapshot(baseline.scene, baseline.shapeLayer, baseline.shapeRecords, camera, null);
    const hatchSnap = captureRenderSnapshot(withHatch.scene, withHatch.shapeLayer, withHatch.shapeRecords, camera, withHatch.hatchMesh!.geometry);

    // Plate keeps depthWrite=true and every edge line matches main identically.
    expect(hatchSnap.plates).toEqual(baseSnap.plates);
    expect(hatchSnap.edgeLines).toEqual(baseSnap.edgeLines);
    expect(hatchSnap.plates[0].depthWrite).toBe(true);
    expect(hatchSnap.edgeLines.every((line) => line.drawsAfterDepthWritingPlate)).toBe(true);

    // FlushHatch splits cleanly into a far half (before plate, faded) and a near half (after plate, crisp).
    expect(hatchSnap.hatchDraws).toHaveLength(2);
    const plateOrder = hatchSnap.plates[0].renderOrder;
    const farDraw = hatchSnap.hatchDraws.find((d) => d.renderOrder < plateOrder)!;
    const nearDraw = hatchSnap.hatchDraws.find((d) => d.renderOrder > plateOrder)!;
    expect(farDraw).toBeDefined();
    expect(nearDraw).toBeDefined();
    expect(farDraw.layersMask).toBe(nearDraw.layersMask);
    expect(farDraw.polygonOffsetUnits).toBe(-3);

    // Every sample point on the flush side face (above, on, below plate) lands in exactly one half.
    const abovePlate = new THREE.Vector3(0, 4, 10);
    const onPlate = new THREE.Vector3(0, 0, 10);
    const belowPlate = new THREE.Vector3(0, -4, 10);

    expect(pointKeptByPlanes(abovePlate, nearDraw.clippingPlanes)).toBe(true);
    expect(pointKeptByPlanes(abovePlate, farDraw.clippingPlanes)).toBe(false);

    expect(pointKeptByPlanes(onPlate, nearDraw.clippingPlanes)).toBe(true);
    expect(pointKeptByPlanes(onPlate, farDraw.clippingPlanes)).toBe(false);

    expect(pointKeptByPlanes(belowPlate, nearDraw.clippingPlanes)).toBe(false);
    expect(pointKeptByPlanes(belowPlate, farDraw.clippingPlanes)).toBe(true);

    // Temporary far half removed and original clippingPlanes restored after renderFrame.
    expect(withHatch.scene.children.length).toBe(childrenBefore);
    expect((withHatch.hatchMesh!.material as THREE.MeshBasicMaterial).clippingPlanes).toBeNull();
  });

  it("handles boxes standing on the plate (y in [0, 10]) from above (no split) and from below (bottom stays near, side/top goes far)", () => {
    const shapes = [
      makeBox("a", { width: 20, depth: 20, height: 10, x: -5, elevation: 0 }),
      makeBox("b", { width: 20, depth: 20, height: 10, x: 5, elevation: 0 }),
    ];
    const withHatch = makeScene(shapes, ["a"], true);
    const geo = withHatch.hatchMesh!.geometry;

    // From above: wholly on camera side -> single draw at renderOrder 1, no clipping.
    const aboveSnap = captureRenderSnapshot(withHatch.scene, withHatch.shapeLayer, withHatch.shapeRecords, perspectiveCameraAt(30, 60, 40), geo);
    expect(aboveSnap.hatchDraws).toHaveLength(1);
    expect(aboveSnap.hatchDraws[0].renderOrder).toBe(1);
    expect(aboveSnap.hatchDraws[0].clippingPlanes).toHaveLength(0);

    // From below: y = 0 bottom stays in near half (renderOrder 1), y > 0 side/top goes to far half (< -10).
    const belowSnap = captureRenderSnapshot(withHatch.scene, withHatch.shapeLayer, withHatch.shapeRecords, perspectiveCameraAt(30, -60, 40), geo);
    expect(belowSnap.plates[0].depthWrite).toBe(true);
    expect(belowSnap.hatchDraws).toHaveLength(2);
    const farDraw = belowSnap.hatchDraws.find((d) => d.renderOrder < belowSnap.plates[0].renderOrder)!;
    const nearDraw = belowSnap.hatchDraws.find((d) => d.renderOrder > belowSnap.plates[0].renderOrder)!;
    expect(pointKeptByPlanes(new THREE.Vector3(0, 0, 0), nearDraw.clippingPlanes)).toBe(true);
    expect(pointKeptByPlanes(new THREE.Vector3(0, 0, 0), farDraw.clippingPlanes)).toBe(false);
    expect(pointKeptByPlanes(new THREE.Vector3(0, 5, 10), farDraw.clippingPlanes)).toBe(true);
    expect(pointKeptByPlanes(new THREE.Vector3(0, 5, 10), nearDraw.clippingPlanes)).toBe(false);
  });

  it("handles WorkplaneBaseReference from below (renderOrder 10) and simultaneous non-coplanar WorkplaneBase + WorkplaneBaseReference splits without double-draw", () => {
    // WorkplaneBaseReference alone from below: orderPlatesForView moves it to renderOrder 10 (> 1), so FlushHatch already draws before it.
    const refOnly = makeScene(
      [makeBox("a", { elevation: 5 }), makeBox("b", { width: 10, depth: 10, elevation: 5 })],
      ["a"],
      true,
      [makePlate("WorkplaneBaseReference", { y: 0 })],
    );
    const refSnap = captureRenderSnapshot(
      refOnly.scene,
      refOnly.shapeLayer,
      refOnly.shapeRecords,
      perspectiveCameraAt(30, -60, 40),
      refOnly.hatchMesh!.geometry,
    );
    expect(refSnap.plates[0].renderOrder).toBe(10);
    expect(refSnap.plates[0].depthWrite).toBe(true);
    expect(refSnap.hatchDraws).toHaveLength(1);
    expect(refSnap.hatchDraws[0].renderOrder).toBe(1);
    expect(refSnap.hatchDraws[0].renderOrder).toBeLessThan(refSnap.plates[0].renderOrder);

    // Active vertical WorkplaneBase (x = 0) + horizontal WorkplaneBaseReference (y = 0) both at renderOrder -10 from (60, 60, 60).
    // Two boxes straddling both x = 0 and y = 0 with a flush front face spanning x in [-5, +5], y in [-5, +5].
    const verticalActive = makePlate("WorkplaneBase", { rotationX: 0, rotationY: Math.PI / 2 });
    const horizontalRef = makePlate("WorkplaneBaseReference", { y: 0 });
    const dual = makeScene(
      [
        makeBox("a", { width: 20, depth: 20, height: 10, x: -5, elevation: -5 }),
        makeBox("b", { width: 20, depth: 20, height: 10, x: 5, elevation: -5 }),
      ],
      ["a"],
      true,
      [verticalActive, horizontalRef],
    );
    const dualSnap = captureRenderSnapshot(
      dual.scene,
      dual.shapeLayer,
      dual.shapeRecords,
      perspectiveCameraAt(60, 60, 60),
      dual.hatchMesh!.geometry,
    );
    expect(dualSnap.plates.every((p) => p.depthWrite && p.renderOrder === -10)).toBe(true);
    expect(dualSnap.hatchDraws).toHaveLength(3);

    // Every quadrant of (x, y) on the flush face must be kept by exactly one draw call:
    // (+3, +3) is in front of both plates -> renderOrder 1; all other 3 quadrants -> renderOrder < -10.
    const quadrants: Array<[THREE.Vector3, boolean]> = [
      [new THREE.Vector3(3, 3, 10), false],
      [new THREE.Vector3(-3, 3, 10), true],
      [new THREE.Vector3(3, -3, 10), true],
      [new THREE.Vector3(-3, -3, 10), true],
    ];
    for (const [point, expectBehind] of quadrants) {
      const keepers = dualSnap.hatchDraws.filter((draw) => pointKeptByPlanes(point, draw.clippingPlanes));
      expect(keepers).toHaveLength(1);
      if (expectBehind) {
        expect(keepers[0].renderOrder).toBeLessThan(-10);
      } else {
        expect(keepers[0].renderOrder).toBe(1);
      }
    }
  });

  it("preserves sectionPlane, skips hidden or plate-coplanar-only hatch, cleans up on render throw, and disposes far-half clone material with the source", () => {
    const shapes = [
      makeBox("a", { width: 20, depth: 20, height: 10, x: -5, elevation: -5 }),
      makeBox("b", { width: 20, depth: 20, height: 10, x: 5, elevation: -5 }),
    ];
    const withHatch = makeScene(shapes, ["a"], true);
    const sectionPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 5);
    const mat = withHatch.hatchMesh!.material as THREE.MeshBasicMaterial;
    mat.clippingPlanes = [sectionPlane];

    // Section plane is kept on both halves and restored after the frame.
    const snap = captureRenderSnapshot(
      withHatch.scene,
      withHatch.shapeLayer,
      withHatch.shapeRecords,
      perspectiveCameraAt(30, 60, 40),
      withHatch.hatchMesh!.geometry,
      sectionPlane,
    );
    expect(snap.hatchDraws).toHaveLength(2);
    expect(snap.hatchDraws.every((d) => d.clippingPlanes.includes(sectionPlane))).toBe(true);
    expect(mat.clippingPlanes).toEqual([sectionPlane]);

    // Disposing the original hatch material disposes its cached far-half clone material too.
    const farMat = snap.hatchDraws.find((d) => d.renderOrder < -10)!.material;
    expect(farMat).not.toBe(mat);
    const disposeSpy = vi.spyOn(farMat, "dispose");
    mat.dispose();
    expect(disposeSpy).toHaveBeenCalledTimes(1);

    // Hidden layer or coplanar-only hatch on y = 0 needs no split.
    const onPlateOnly = makeScene(
      [makeBox("top", { elevation: 0 }), makeBox("bottom", { width: 10, depth: 10, elevation: -10 })],
      ["top"],
      true,
    );
    expect(splitFlushHatchAtPlates({ scene: onPlateOnly.scene, camera: perspectiveCameraAt(30, -60, 40), sectionPlane: null })).toBeNull();

    // Render throw still cleans up temporary far-half clones and restores clippingPlanes.
    const throwing = makeScene(shapes, ["a"], true);
    const childrenBefore = throwing.scene.children.length;
    const throwingState: FrameState = {
      renderer: {
        render: () => {
          throw new Error("simulated WebGL error");
        },
      } as unknown as THREE.WebGLRenderer,
      scene: throwing.scene,
      camera: perspectiveCameraAt(30, 60, 40),
      shapeLayer: throwing.shapeLayer,
      shapeRecords: throwing.shapeRecords,
      sectionPlane: null,
    };
    expect(() => renderFrame(throwingState)).toThrow("simulated WebGL error");
    expect(throwing.scene.children.length).toBe(childrenBefore);
    expect((throwing.hatchMesh!.material as THREE.MeshBasicMaterial).clippingPlanes).toBeNull();
    expect((throwing.plates[0].material as THREE.Material).depthWrite).toBe(true);
  });
});
