import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import {
  projectShapeExtent,
  sharedEdgesGeometryCache,
  sharedShapeMaterialCache,
  syncMoveDimensionWorldLines,
  syncTapeOverlay,
  type TapeModel,
  type TapeOverlayState,
  type ThreeState,
} from "@/components/workplane/ViewportOverlays";
import { applySectionClipping, sharedLineMaterialCache } from "@/components/workplane/viewportShapeObjects";
import { syncFaceMarks } from "@/components/workplane/viewportFaceMarks";
import { renderFrame, showFaceMarksThroughPlates } from "@/components/workplane/renderFrame";
import { pickMoldHandle, pickMoldOpening, syncMoldPreviewOverlay } from "@/components/workplane/MoldPreviewOverlay";
import { syncHistoryPickHighlight } from "@/components/workplane/historyPickHighlight";
import { circleOfEdgePoints, roundEdgeMeasure } from "@/lib/tapeCircle";
import { planarFaces } from "@/lib/faceCentre";
import { normalizeSavedCornerRulers } from "@/lib/cornerRulerStore";
import { CORNER_RULER_MAX_ARM } from "@/lib/rulerDimensions";
import { createMoveDimensionOverlay } from "@/lib/moveDimensionLines";
import { setLengthUnit } from "@/lib/measurementUnits";
import type { WorkplaneShape } from "@/types/layerling";

function makeOverlayState(width = 800, height = 600): ThreeState {
  const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 6000);
  camera.position.set(0, 20, 100);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();

  return {
    camera,
    renderer: {
      domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width, height }) },
      getSize: (v: THREE.Vector2) => v.set(width, height),
    },
    scene: new THREE.Scene(),
    shapeLayer: new THREE.Group(),
    shapeRecords: new Map(),
    moveDimensionLayer: new THREE.Group(),
    cadFaceLayer: new THREE.Group(),
    raycaster: new THREE.Raycaster(),
    pointer: new THREE.Vector2(),
    sectionPlane: null,
    needsRender: false,
  } as unknown as ThreeState;
}

describe("audit gp2-07: section clipping cleanup, scene overlays, and geometry/math edge cases", () => {
  it("applySectionClipping(state, null) clears shared material caches and clips FaceMarks, and showFaceMarksThroughPlates includes FaceMarks", () => {
    const state = makeOverlayState();
    const cachedMat = new THREE.MeshStandardMaterial();
    const cachedLine = new THREE.LineBasicMaterial();
    sharedShapeMaterialCache.set("__gp2_07_test_mat__", { material: cachedMat, users: 1 });
    sharedLineMaterialCache.set("__gp2_07_test_line__", cachedLine);

    try {
      syncFaceMarks(state, [{ vertices: new Float32Array([-5, -2, 0, 5, -2, 0, 0, -2, 5]), role: "source" }]);
      const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 5);
      applySectionClipping(state, plane);

      expect(cachedMat.clippingPlanes).toEqual([plane]);
      expect(cachedLine.clippingPlanes).toEqual([plane]);
      const faceMarkMesh = state.scene.getObjectByName("FaceMarks")!.children[0] as THREE.Mesh;
      expect((faceMarkMesh.material as THREE.Material).clippingPlanes).toEqual([plane]);

      // Clearing section clipping on unmount resets module-level shared material caches to null.
      applySectionClipping(state, null);
      expect(cachedMat.clippingPlanes).toBeNull();
      expect(cachedLine.clippingPlanes).toBeNull();
      expect((faceMarkMesh.material as THREE.Material).clippingPlanes).toBeNull();

      // Viewing from below: FaceMarks at y = -2 is on the opposite side of WorkplaneBase (y = 0) from camera at y = +20 -> plate depthWrite temporarily disabled!
      const plate = new THREE.Mesh(
        new THREE.PlaneGeometry(100, 100),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: true }),
      );
      plate.name = "WorkplaneBase";
      plate.rotation.x = -Math.PI / 2;
      state.scene.add(plate);
      state.scene.updateMatrixWorld(true);

      const restore = showFaceMarksThroughPlates(state.scene, state.camera);
      expect(restore).not.toBeNull();
      expect((plate.material as THREE.Material).depthWrite).toBe(false);
      restore?.();
      expect((plate.material as THREE.Material).depthWrite).toBe(true);
    } finally {
      sharedShapeMaterialCache.delete("__gp2_07_test_mat__");
      sharedLineMaterialCache.delete("__gp2_07_test_line__");
      cachedMat.dispose();
      cachedLine.dispose();
    }
  });

  it("drawCutPreviews hides shape edge LineSegments during depth and ink passes so GL_LINES are not rendered into bodiesFar", () => {
    const bodyGroup = new THREE.Group();
    const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial());
    const bodyEdges = new THREE.LineSegments(new THREE.EdgesGeometry(bodyMesh.geometry), new THREE.LineBasicMaterial());
    bodyGroup.add(bodyMesh, bodyEdges);

    const holeGroup = new THREE.Group();
    const holeMesh = new THREE.Mesh(new THREE.BoxGeometry(10, 30, 10), new THREE.MeshBasicMaterial());
    const holeEdges = new THREE.LineSegments(new THREE.EdgesGeometry(holeMesh.geometry), new THREE.LineBasicMaterial());
    holeGroup.add(holeMesh, holeEdges);

    const scene = new THREE.Scene();
    const shapeLayer = new THREE.Group();
    shapeLayer.add(bodyGroup, holeGroup);
    scene.add(shapeLayer);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
    camera.position.set(0, 25, 80);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    const lineVisibilityDuringOverridePasses: boolean[] = [];
    const renderer = {
      autoClear: true,
      getRenderTarget: () => null,
      getDrawingBufferSize: (v: THREE.Vector2) => v.set(200, 200),
      setRenderTarget: vi.fn(),
      clear: vi.fn(),
      render: vi.fn(() => {
        if (scene.overrideMaterial) {
          lineVisibilityDuringOverridePasses.push(bodyEdges.visible, holeEdges.visible);
        }
      }),
    } as unknown as THREE.WebGLRenderer;

    const shapeRecords = new Map([
      ["b1", { shape: { id: "b1", hole: false, hidden: false } as WorkplaneShape, object: bodyGroup }],
      ["h1", { shape: { id: "h1", hole: true, hidden: false } as WorkplaneShape, object: holeGroup }],
    ]);

    renderFrame({ renderer, scene, camera, shapeLayer, shapeRecords, sectionPlane: null });

    // 3 override passes (bodiesNear, bodiesFar, ink) * 2 edge objects = 6 checks, all false during cut-preview passes and restored afterward!
    expect(lineVisibilityDuringOverridePasses).toEqual([false, false, false, false, false, false]);
    expect(bodyEdges.visible).toBe(true);
    expect(holeEdges.visible).toBe(true);
  });

  it("MoldPreviewOverlay updates world matrices immediately so pickMoldHandle and pickMoldOpening succeed before the next frame", () => {
    const state = makeOverlayState();
    // Move scene/camera so knob at (0, 16, 0) is directly at screen center (400, 300).
    state.camera.position.set(0, 16, 80);
    state.camera.lookAt(0, 16, 0);
    state.camera.updateMatrixWorld();

    syncMoldPreviewOverlay(state, {
      partingCorners: [[-20, 0, -20], [20, 0, -20], [20, 0, 20], [-20, 0, 20]],
      highPoints: [{ point: [0, 14, 0], vented: true, sprue: false, opening: 2 }],
      up: [0, 1, 0],
      handle: { centre: [0, 0, 0], reach: 10 }, // knob at y = 10 * 1.6 = 16
    });

    expect(pickMoldHandle(state, 400, 300)).toBe(true);
    // Aim at opening post at y = 14..26 (e.g. y = 16 overlaps post cylinder too when handle omitted).
    syncMoldPreviewOverlay(state, {
      partingCorners: [[-20, 0, -20], [20, 0, -20], [20, 0, 20], [-20, 0, 20]],
      highPoints: [{ point: [0, 14, 0], vented: true, sprue: false, opening: 2 }],
      up: [0, 1, 0],
    });
    expect(pickMoldOpening(state, 400, 300, ["m1"], ["m1"])).toEqual({ remove: 2 });
  });

  it("syncHistoryPickHighlight reuses sharedEdgesGeometryCache on cached geometries and applies sectionPlane", () => {
    const state = makeOverlayState();
    const geometry = new THREE.SphereGeometry(15, 80, 80); // 12,800 triangles
    geometry.userData.cached = true;

    const group = new THREE.Group();
    group.userData.shapeId = "s1";
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial());
    mesh.userData.shapeId = "s1";
    group.add(mesh);
    state.shapeLayer.add(group);
    state.shapeRecords.set("s1", {
      shape: { id: "s1", name: "Sphere", kind: "sphere", color: "#48c", x: 0, z: 0, size: 30, height: 30, rotation: 0 },
      object: group,
    } as never);
    const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
    state.sectionPlane = plane;

    try {
      syncHistoryPickHighlight(state, ["s1"]);
      expect(sharedEdgesGeometryCache.get(geometry)?.get(30)).toBeDefined();
      const layer = state.scene.getObjectByName("history-pick-highlight")!;
      const materials = layer.userData.materials as THREE.Material[];
      expect(materials[0].clippingPlanes).toEqual([plane]);

      // Warm repeat call hits sharedEdgesGeometryCache instead of re-running fastEdgesGeometry.
      syncHistoryPickHighlight(state, ["s1"]);
      expect(sharedEdgesGeometryCache.get(geometry)?.get(30)?.userData.cached).toBe(true);
    } finally {
      sharedEdgesGeometryCache.get(geometry)?.forEach((e) => e.dispose());
      sharedEdgesGeometryCache.delete(geometry);
      syncHistoryPickHighlight(state, []);
      geometry.dispose();
    }
  });

  it("projectShapeExtent accounts for mirrorX/Y/Z on asymmetric imported meshes and syncMoveDimensionWorldLines handles top-down lift arrows", () => {
    const asymmetricShape: WorkplaneShape = {
      id: "imp",
      name: "Asym",
      kind: "box",
      color: "#48c",
      x: 0,
      z: 0,
      size: 20,
      width: 20,
      depth: 10,
      height: 10,
      rotation: 0,
      mirrorX: true,
      importedMesh: {
        // Asymmetric vertices shifted entirely to +X in local mesh space: [2..12]
        positions: [2, 0, -5, 12, 0, -5, 12, 10, 5],
        indices: [0, 1, 2],
        baseWidth: 20,
        baseHeight: 10,
        baseDepth: 10,
      },
    };
    const xAxis = new THREE.Vector3(1, 0, 0);
    const yAxis = new THREE.Vector3(0, 1, 0);
    const zAxis = new THREE.Vector3(0, 0, 1);

    const unmirrored = projectShapeExtent({ ...asymmetricShape, mirrorX: false }, xAxis, yAxis, zAxis, new THREE.Vector3());
    const mirrored = projectShapeExtent(asymmetricShape, xAxis, yAxis, zAxis, new THREE.Vector3());
    expect(unmirrored.min.x).toBeCloseTo(2, 5);
    expect(unmirrored.max.x).toBeCloseTo(12, 5);
    expect(mirrored.min.x).toBeCloseTo(-12, 5);
    expect(mirrored.max.x).toBeCloseTo(-2, 5);

    // Looking straight down along -Y while lifting along +Y: arrowhead must not degenerate to zero area!
    const state = makeOverlayState();
    state.camera.position.set(0, 100, 0);
    state.camera.up.set(0, 0, -1);
    state.camera.lookAt(0, 0, 0);
    state.camera.updateMatrixWorld();

    syncMoveDimensionWorldLines(
      state,
      {
        active: true,
        originX: 0,
        originZ: 0,
        planeY: 0,
        deltaX: 0,
        deltaZ: 0,
        lift: { start: new THREE.Vector3(0, 0, 0), axis: new THREE.Vector3(0, 1, 0), delta: 15, side: new THREE.Vector3(5, 0, 0) },
      },
      "light",
    );
    const arrow = state.moveDimensionLayer.children.find((c) => c instanceof THREE.Mesh && !(c as unknown as { isLineSegments2?: boolean }).isLineSegments2) as THREE.Mesh;
    expect(arrow).toBeDefined();
    const pos = arrow.geometry.getAttribute("position");
    const v0 = new THREE.Vector3().fromBufferAttribute(pos, 0);
    const v1 = new THREE.Vector3().fromBufferAttribute(pos, 1);
    const v2 = new THREE.Vector3().fromBufferAttribute(pos, 2);
    expect(v1.clone().sub(v0).cross(v2.clone().sub(v0)).length()).toBeGreaterThan(0.01);
  });

  it("guards planarFaces NaN hang, clamps extreme corner-ruler arms, rejects cyclic trapezoids/polygons as circles, and aligns non-mm zero thresholds", () => {
    // 1. planarFaces with NaN vertex coordinates must terminate cleanly without hanging in hash probing.
    const rawPositions = new Float32Array([
      0, 0, 0,  10, 0, 0,  10, 10, 0,
      0, 0, 0,  10, 10, 0,  0, 10, 0,
      Number.NaN, 0, 0,  1, 2, 3,  4, 5, 6,
    ]);
    const faces = planarFaces(rawPositions, null);
    expect(faces).not.toBeNull();
    expect(faces!.faceOf(0)?.area).toBeCloseTo(100, 5);
    expect(faces!.faceOf(2)).toBeNull();

    // 2. normalizeSavedCornerRulers clamps huge arm lengths and rejects zero-length frame vectors.
    const wp = { origin: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 1, z: 0 }, xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: 1 } };
    const clamped = normalizeSavedCornerRulers([{
      corner: { x: 0, y: 0, z: 0 },
      workplane: wp,
      frame: { xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: 1 }, normal: { x: 0, y: 1, z: 0 } },
      armLengthX: 1e8,
      armLengthZ: 80,
    }]);
    expect(clamped?.[0].armLengthX).toBe(CORNER_RULER_MAX_ARM);
    expect(normalizeSavedCornerRulers([{
      corner: { x: 0, y: 0, z: 0 },
      workplane: wp,
      frame: { xAxis: { x: 0, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: 1 }, normal: { x: 0, y: 1, z: 0 } },
      armLengthX: 100,
      armLengthZ: 80,
    }])).toBeNull();

    // 3. circleOfEdgePoints / roundEdgeMeasure reject closed triangles, closed rectangles, and 4-point isosceles trapezoids.
    const closedTriangle = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(10, 0, 0), new THREE.Vector3(5, 0, 8.66), new THREE.Vector3(0, 0, 0)];
    const closedRect = [new THREE.Vector3(-10, 0, -5), new THREE.Vector3(10, 0, -5), new THREE.Vector3(10, 0, 5), new THREE.Vector3(-10, 0, 5), new THREE.Vector3(-10, 0, -5)];
    const trapezoid = [new THREE.Vector3(-51, 0, -0.26), new THREE.Vector3(-50, 0, 0), new THREE.Vector3(50, 0, 0), new THREE.Vector3(51, 0, -0.26)];
    expect(circleOfEdgePoints(closedTriangle)).toBeNull();
    expect(roundEdgeMeasure(closedRect)).toBeNull();
    expect(circleOfEdgePoints(trapezoid)).toBeNull();

    // 4. Non-mm unit zero-threshold consistency in createMoveDimensionOverlay and syncTapeOverlay.
    setLengthUnit({ units: "Metric (Default)", scale: "1:10 (centimeters)" });
    try {
      // 0.2 mm = 0.02 cm, which rounds to "0.0" at accuracy 1 -> must NOT produce a "0.0" move arrow or "XY" with "ΔY 0.0"!
      expect(createMoveDimensionOverlay({
        originX: 0,
        originZ: 0,
        planeY: 0,
        deltaX: 0.2,
        deltaZ: 0,
        accuracy: 1,
        width: 800,
        height: 600,
        project: ({ x, z }) => ({ x: 400 + x, y: 300 + z }),
      })).toBeNull();

      const state = makeOverlayState();
      const tapeModel: TapeModel = {
        points: [
          { id: "p1", x: 0, y: 0, z: 0 },
          { id: "p2", x: 20, y: 0, z: 0.2 }, // 2.0 cm along X, 0.02 cm along Y
        ],
        segments: [{ id: "s1", startId: "p1", endId: "p2" }],
        startPointId: null,
        hover: null,
      };
      const ref = { current: null as TapeOverlayState | null };
      let out: TapeOverlayState | null = null;
      syncTapeOverlay(state, tapeModel, ref, (v) => { out = typeof v === "function" ? v(out) : v; }, 1, { shapes: [], selectedIds: [] });
      expect(out?.segments[0].axes).toBe("X");
      expect(out?.segments[0].deltas).toBe("");
    } finally {
      setLengthUnit({ units: "Metric (Default)", scale: "1:1 (millimeters)" });
    }
  });
});
