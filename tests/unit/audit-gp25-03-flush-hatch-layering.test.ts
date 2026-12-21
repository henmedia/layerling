// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";
import { buildFlushHatchMesh, collectShapeSurfaceMeshes, computeFlushHatch } from "@/lib/flushHatch";
import { RENDER_LAYER_PREVIEWS } from "@/components/workplane/viewportPicking";
import { setObjectRenderLayer } from "@/components/workplane/ViewportOverlays";
import {
  createShapeObject,
  setEdgeLineStyle,
  setStrongHoles,
  syncShapeObjectAppearance,
} from "@/components/workplane/viewportShapeObjects";
import { renderFrame, type FrameState } from "@/components/workplane/renderFrame";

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
  y = 0,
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
  plate.position.set(0, y, 0);
  plate.rotation.set(-Math.PI / 2, 0, 0);
  plate.renderOrder = -10;
  return plate;
}

function shapeEdgeLines(object: THREE.Object3D): THREE.LineSegments[] {
  const lines: THREE.LineSegments[] = [];
  object.traverse((child) => {
    if (child instanceof THREE.LineSegments && child.userData.shapeEdge) {
      lines.push(child);
    }
  });
  return lines;
}

function shapeSurfaces(object: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  object.traverse((child) => {
    if (child instanceof THREE.Mesh && child.userData.shapeSurface) {
      meshes.push(child);
    }
  });
  return meshes;
}

function hatchMeshes(overlay: THREE.Object3D | null): THREE.Mesh[] {
  if (!overlay) return [];
  const meshes: THREE.Mesh[] = [];
  overlay.traverseVisible((child) => {
    if (child instanceof THREE.Mesh && child.geometry) {
      meshes.push(child);
    }
  });
  return meshes;
}

describe("audit gp25-03: FlushHatch layers over flush holes and transparent bodies while keeping selected edges on top", () => {
  it("layers FlushHatch at renderOrder 1 (above holes/transparent solids at 0) while preserving depth-test occlusion by non-flush holes", () => {
    const holeA = makeBox("hole-a", { width: 30, depth: 30, height: 10, hole: true });
    const holeB = makeBox("hole-b", { width: 16, depth: 16, height: 8, elevation: 2, hole: true });
    const trans = makeBox("trans", { width: 16, depth: 16, height: 8, elevation: 2, transparent: true });

    const objHoleA = createShapeObject(holeA, true);
    const objHoleB = createShapeObject(holeB, false);
    const objTrans = createShapeObject(trans, false);

    const holeSurfaceA = shapeSurfaces(objHoleA)[0];
    const holeMatA = holeSurfaceA.material as THREE.MeshStandardMaterial;
    const transSurface = shapeSurfaces(objTrans)[0];
    const transMat = transSurface.material as THREE.MeshStandardMaterial;

    const result = computeFlushHatch(
      [
        { id: "hole-a", meshes: collectShapeSurfaceMeshes(objHoleA) },
        { id: "hole-b", meshes: collectShapeSurfaceMeshes(objHoleB) },
      ],
      ["hole-a"],
    );
    const hatchOverlay = buildFlushHatchMesh(result);
    expect(hatchOverlay).not.toBeNull();
    const meshes = hatchMeshes(hatchOverlay);
    expect(meshes).toHaveLength(1);
    const hatch = meshes[0];
    const hatchMat = hatch.material as THREE.MeshBasicMaterial;

    // Same-facing hatch draws after holes and transparent bodies (renderOrder 0) so neither blends over it.
    expect(holeSurfaceA.renderOrder).toBe(0);
    expect(transSurface.renderOrder).toBe(0);
    expect(hatch.renderOrder).toBe(1);
    expect(hatch.renderOrder).toBeGreaterThan(holeSurfaceA.renderOrder);
    expect(hatch.renderOrder).toBeGreaterThan(transSurface.renderOrder);

    // Holes write depth with polygonOffset (-0.75, -2); hatch depth-tests without writing depth at (-1.5, -3).
    // Flush hole faces let the coplanar hatch pass (-3 < -2), while non-flush holes in front occlude the hatch.
    expect(holeMatA.transparent).toBe(true);
    expect(holeMatA.depthWrite).toBe(true);
    expect(holeMatA.polygonOffset).toBe(true);
    expect(holeMatA.polygonOffsetUnits).toBe(-2);
    expect(transMat.transparent).toBe(true);
    expect(transMat.depthWrite).toBe(false);
    expect(hatchMat.transparent).toBe(true);
    expect(hatchMat.depthTest).toBe(true);
    expect(hatchMat.depthWrite).toBe(false);
    expect(hatchMat.polygonOffset).toBe(true);
    expect(hatchMat.polygonOffsetFactor).toBeLessThan(holeMatA.polygonOffsetFactor);
    expect(hatchMat.polygonOffsetUnits).toBeLessThan(holeMatA.polygonOffsetUnits);
  });

  it("raises selected shape edge lines to renderOrder 2 (above hatch 1) and keeps unselected edge lines at renderOrder 0", () => {
    const prevStrong = false;
    setEdgeLineStyle(true, "#141b21");
    setStrongHoles(true, 0);
    try {
      const solid = makeBox("solid");
      const hole = makeBox("hole", { hole: true });
      const trans = makeBox("trans", { transparent: true });
      const painted = makeBox("painted", {
        paint: [{ mode: "fill", color: "#2563eb", size: [20, 10, 20], point: [0, 10, 0], normal: [0, 1, 0], angle: 30 }],
      });

      for (const shape of [solid, hole, trans, painted]) {
        const selectedObj = createShapeObject(shape, true);
        const selLines = shapeEdgeLines(selectedObj);
        expect(selLines.length).toBeGreaterThan(0);
        expect(selLines.every((line) => line.renderOrder === 2)).toBe(true);

        const unselectedObj = createShapeObject(shape, false);
        const unselLines = shapeEdgeLines(unselectedObj);
        expect(unselLines.length).toBeGreaterThan(0);
        expect(unselLines.every((line) => line.renderOrder === 0)).toBe(true);

        // Selection toggle via syncShapeObjectAppearance updates edge renderOrder both ways.
        syncShapeObjectAppearance(unselectedObj, shape, true, "selection");
        expect(shapeEdgeLines(unselectedObj).every((line) => line.renderOrder === 2)).toBe(true);
        syncShapeObjectAppearance(unselectedObj, shape, false, "selection");
        expect(shapeEdgeLines(unselectedObj).every((line) => line.renderOrder === 0)).toBe(true);
      }
    } finally {
      setEdgeLineStyle(false, "#141b21");
      setStrongHoles(prevStrong, 0);
    }
  });

  it("layers far-side FlushHatch behind plates after far-side holes/transparent bodies (-20 < farHatch < -10) and keeps WorkplaneBaseReference back-side (10) above both hatch (1) and selected edges (2)", () => {
    const holeA = makeBox("hole-a", { width: 30, depth: 30, height: 10, elevation: 5, hole: true });
    const holeB = makeBox("hole-b", { width: 16, depth: 16, height: 10, elevation: 5, hole: true });

    const scene = new THREE.Scene();
    const plate = makePlate("WorkplaneBase", 0);
    scene.add(plate);

    const shapeLayer = new THREE.Group();
    const shapeRecords = new Map<string, { shape: WorkplaneShape; object: THREE.Group }>();
    const objA = createShapeObject(holeA, true);
    const objB = createShapeObject(holeB, false);
    shapeLayer.add(objA, objB);
    shapeRecords.set(holeA.id, { shape: holeA, object: objA });
    shapeRecords.set(holeB.id, { shape: holeB, object: objB });
    scene.add(shapeLayer);

    const flushHatchLayer = new THREE.Group();
    flushHatchLayer.name = "FlushHatch";
    flushHatchLayer.layers.set(RENDER_LAYER_PREVIEWS);
    const result = computeFlushHatch(
      [
        { id: holeA.id, meshes: collectShapeSurfaceMeshes(objA) },
        { id: holeB.id, meshes: collectShapeSurfaceMeshes(objB) },
      ],
      [holeA.id],
    );
    const hatchOverlay = buildFlushHatchMesh(result)!;
    setObjectRenderLayer(hatchOverlay, RENDER_LAYER_PREVIEWS);
    const hatchMesh = hatchMeshes(hatchOverlay)[0];
    flushHatchLayer.add(hatchOverlay);
    scene.add(flushHatchLayer);
    scene.updateMatrixWorld(true);

    const cameraBelow = new THREE.PerspectiveCamera(45, 1, 0.1, 2000);
    cameraBelow.position.set(30, -60, 40);
    cameraBelow.lookAt(0, 0, 0);
    cameraBelow.layers.enable(RENDER_LAYER_PREVIEWS);
    cameraBelow.updateMatrixWorld();

    let farHoleOrders: number[] = [];
    let farHatchOrders: number[] = [];
    let plateOrder = 0;

    const renderer = {
      render: (renderedScene: THREE.Scene) => {
        farHoleOrders = [];
        farHatchOrders = [];
        renderedScene.traverseVisible((obj) => {
          if (obj.name === "WorkplaneBase") plateOrder = obj.renderOrder;
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          if (mesh.geometry === hatchMesh.geometry) {
            farHatchOrders.push(mesh.renderOrder);
          } else if (mesh.parent === renderedScene && mesh.renderOrder < -10) {
            farHoleOrders.push(mesh.renderOrder);
          }
        });
      },
    } as unknown as THREE.WebGLRenderer;

    renderFrame({ renderer, scene, camera: cameraBelow, shapeLayer, shapeRecords, sectionPlane: null } as FrameState);

    expect(plateOrder).toBe(-10);
    expect(farHoleOrders.length).toBeGreaterThanOrEqual(2);
    expect(farHoleOrders.every((order) => order === -20)).toBe(true);
    expect(farHatchOrders).toHaveLength(1);
    // Far-side same-facing hatch must draw AFTER far-side holes (-20) and BEFORE WorkplaneBase (-10).
    expect(farHatchOrders[0]).toBe(-19);
    expect(farHatchOrders[0]).toBeGreaterThan(-20);
    expect(farHatchOrders[0]).toBeLessThan(plateOrder);
    // Restored cleanly after renderFrame.
    expect(hatchMesh.renderOrder).toBe(1);

    // WorkplaneBaseReference seen from behind renders at 10, strictly after near-side hatch (1) and selected edges (2).
    const refScene = new THREE.Scene();
    const refPlate = makePlate("WorkplaneBaseReference", 0);
    refScene.add(refPlate, shapeLayer, flushHatchLayer);
    refScene.updateMatrixWorld(true);
    let refOrder = 0;
    let refHatchOrder = 0;
    let refEdgeOrders: number[] = [];
    const refRenderer = {
      render: (renderedScene: THREE.Scene) => {
        refEdgeOrders = [];
        renderedScene.traverseVisible((obj) => {
          if (obj.name === "WorkplaneBaseReference") refOrder = obj.renderOrder;
          if ((obj as THREE.Mesh).isMesh && (obj as THREE.Mesh).geometry === hatchMesh.geometry) {
            refHatchOrder = obj.renderOrder;
          }
          if (obj instanceof THREE.LineSegments && obj.userData.shapeEdge) {
            refEdgeOrders.push(obj.renderOrder);
          }
        });
      },
    } as unknown as THREE.WebGLRenderer;
    renderFrame({ renderer: refRenderer, scene: refScene, camera: cameraBelow, shapeLayer, shapeRecords, sectionPlane: null } as FrameState);
    expect(refOrder).toBe(10);
    expect(refHatchOrder).toBe(1);
    expect(refEdgeOrders).toContain(2);
    expect(refOrder).toBeGreaterThan(Math.max(refHatchOrder, ...refEdgeOrders));
  });

  it("layers opposite-facing contact hatch (touching hole on solid) at renderOrder -1 before holes, and splits mixed scenes cleanly including mirrored shapes", () => {
    // Hole sitting directly on top of a solid (opposite-facing contact at y = 10):
    const solid = makeBox("solid-bot", { width: 30, depth: 30, height: 10, elevation: 0 });
    const touchingHole = makeBox("hole-top", { width: 16, depth: 16, height: 10, elevation: 10, hole: true });
    // Partner hole flush with touchingHole's top face (y = 20, same-facing):
    const topPartner = makeBox("hole-partner", { width: 10, depth: 10, height: 8, elevation: 12, hole: true });

    const objSolid = createShapeObject(solid, false);
    const objTouching = createShapeObject(touchingHole, true);
    const objPartner = createShapeObject(topPartner, false);

    // Pure opposite-facing contact (hole resting on solid): must render at -1 (before hole at 0).
    const contactOnly = computeFlushHatch(
      [
        { id: solid.id, meshes: collectShapeSurfaceMeshes(objSolid) },
        { id: touchingHole.id, meshes: collectShapeSurfaceMeshes(objTouching) },
      ],
      [touchingHole.id],
    );
    expect(contactOnly.triangleCount).toBeGreaterThan(0);
    expect(contactOnly.sameFacingTriangleCount).toBe(0);
    expect(contactOnly.oppositeFacingTriangleCount).toBe(contactOnly.triangleCount);

    const contactOverlay = buildFlushHatchMesh(contactOnly);
    const contactMeshes = hatchMeshes(contactOverlay);
    expect(contactMeshes).toHaveLength(1);
    expect(contactMeshes[0].renderOrder).toBe(-1);
    expect(contactMeshes[0].renderOrder).toBeLessThan(shapeSurfaces(objTouching)[0].renderOrder);

    // Mixed scene: touchingHole has both opposite-facing contact (y=10) AND same-facing top (y=20).
    const mixed = computeFlushHatch(
      [
        { id: solid.id, meshes: collectShapeSurfaceMeshes(objSolid) },
        { id: touchingHole.id, meshes: collectShapeSurfaceMeshes(objTouching) },
        { id: topPartner.id, meshes: collectShapeSurfaceMeshes(objPartner) },
      ],
      [touchingHole.id],
    );
    expect(mixed.sameFacingTriangleCount).toBeGreaterThan(0);
    expect(mixed.oppositeFacingTriangleCount).toBeGreaterThan(0);
    expect(mixed.triangleCount).toBe(mixed.sameFacingTriangleCount + mixed.oppositeFacingTriangleCount);

    const mixedOverlay = buildFlushHatchMesh(mixed);
    const mixedMeshes = hatchMeshes(mixedOverlay);
    expect(mixedMeshes).toHaveLength(2);
    const sameMesh = mixedMeshes.find((m) => m.renderOrder === 1);
    const oppMesh = mixedMeshes.find((m) => m.renderOrder === -1);
    expect(sameMesh).toBeDefined();
    expect(oppMesh).toBeDefined();
    // Separate materials so per-mesh plate clipping in renderFrame never leaks across orientations.
    expect(sameMesh!.material).not.toBe(oppMesh!.material);

    // Counter-proof for mirrored shapes (negative determinant matrixWorld):
    // Mirrored hole flush on top of solid must stay same-facing (1), mirrored hole stacked on solid must stay contact (-1).
    for (const mirror of [
      { mirrorX: true },
      { mirrorX: true, mirrorY: true },
      { mirrorX: true, mirrorY: true, mirrorZ: true },
    ]) {
      const mirroredFlush = createShapeObject(makeBox("mf", { width: 12, depth: 12, height: 6, elevation: 4, hole: true, ...mirror }), true);
      const resFlush = computeFlushHatch(
        [
          { id: solid.id, meshes: collectShapeSurfaceMeshes(objSolid) },
          { id: "mf", meshes: collectShapeSurfaceMeshes(mirroredFlush) },
        ],
        ["mf"],
      );
      expect(resFlush.sameFacingTriangleCount).toBeGreaterThan(0);
      expect(resFlush.oppositeFacingTriangleCount).toBe(0);

      const mirroredStacked = createShapeObject(makeBox("ms", { width: 12, depth: 12, height: 6, elevation: 10, hole: true, ...mirror }), true);
      const resStacked = computeFlushHatch(
        [
          { id: solid.id, meshes: collectShapeSurfaceMeshes(objSolid) },
          { id: "ms", meshes: collectShapeSurfaceMeshes(mirroredStacked) },
        ],
        ["ms"],
      );
      expect(resStacked.sameFacingTriangleCount).toBe(0);
      expect(resStacked.oppositeFacingTriangleCount).toBeGreaterThan(0);
    }
  });

  it("layers far-side opposite-facing contact hatch at -21 (before far holes -20) and restores both orientations' renderOrders cleanly after renderFrame", () => {
    // Lifted above plate (y > 0) viewed from below:
    // hole-bot (y = 6..16) touches solid-top (y = 16..26) at y = 16 (opposite-facing),
    // and shares bottom face (y = 6) with hole-partner (y = 6..14, same-facing).
    const holeBot = makeBox("hole-bot", { width: 30, depth: 30, height: 10, elevation: 6, hole: true });
    const solidTop = makeBox("solid-top", { width: 20, depth: 20, height: 10, elevation: 16 });
    const holePartner = makeBox("hole-partner", { width: 14, depth: 14, height: 8, elevation: 6, hole: true });

    const scene = new THREE.Scene();
    const plate = makePlate("WorkplaneBase", 0);
    scene.add(plate);

    const shapeLayer = new THREE.Group();
    const shapeRecords = new Map<string, { shape: WorkplaneShape; object: THREE.Group }>();
    for (const shape of [holeBot, solidTop, holePartner]) {
      const obj = createShapeObject(shape, shape.id === holeBot.id);
      shapeLayer.add(obj);
      shapeRecords.set(shape.id, { shape, object: obj });
    }
    scene.add(shapeLayer);

    const flushHatchLayer = new THREE.Group();
    flushHatchLayer.name = "FlushHatch";
    flushHatchLayer.layers.set(RENDER_LAYER_PREVIEWS);
    const result = computeFlushHatch(
      [holeBot, solidTop, holePartner].map((s) => ({
        id: s.id,
        meshes: collectShapeSurfaceMeshes(shapeRecords.get(s.id)!.object),
      })),
      [holeBot.id],
    );
    const overlay = buildFlushHatchMesh(result)!;
    setObjectRenderLayer(overlay, RENDER_LAYER_PREVIEWS);
    flushHatchLayer.add(overlay);
    scene.add(flushHatchLayer);
    scene.updateMatrixWorld(true);

    const meshes = hatchMeshes(overlay);
    const sameMesh = meshes.find((m) => m.renderOrder === 1)!;
    const contactMesh = meshes.find((m) => m.renderOrder === -1)!;
    expect(sameMesh).toBeDefined();
    expect(contactMesh).toBeDefined();

    const cameraBelow = new THREE.PerspectiveCamera(45, 1, 0.1, 2000);
    cameraBelow.position.set(30, -60, 40);
    cameraBelow.lookAt(0, 0, 0);
    cameraBelow.layers.enable(RENDER_LAYER_PREVIEWS);
    cameraBelow.updateMatrixWorld();

    let farHoleOrders: number[] = [];
    let sameDrawOrder: number | null = null;
    let contactDrawOrder: number | null = null;
    let plateOrder = 0;

    const renderer = {
      getRenderTarget: () => null,
      getDrawingBufferSize: (target: THREE.Vector2) => target.set(0, 0),
      render: (renderedScene: THREE.Scene) => {
        farHoleOrders = [];
        sameDrawOrder = null;
        contactDrawOrder = null;
        renderedScene.traverseVisible((obj) => {
          if (obj.name === "WorkplaneBase") plateOrder = obj.renderOrder;
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          if (mesh.geometry === sameMesh.geometry) sameDrawOrder = mesh.renderOrder;
          else if (mesh.geometry === contactMesh.geometry) contactDrawOrder = mesh.renderOrder;
          else if (mesh.parent === renderedScene && mesh.renderOrder < -10) farHoleOrders.push(mesh.renderOrder);
        });
      },
    } as unknown as THREE.WebGLRenderer;

    renderFrame({ renderer, scene, camera: cameraBelow, shapeLayer, shapeRecords, sectionPlane: null } as FrameState);

    expect(plateOrder).toBe(-10);
    expect(farHoleOrders.length).toBeGreaterThanOrEqual(2);
    expect(farHoleOrders.every((order) => order === -20)).toBe(true);
    // Far-side contact hatch draws BEFORE far holes (-21 < -20); far-side same-facing draws AFTER far holes (-19 > -20) and BEFORE plate (-10).
    expect(contactDrawOrder).toBe(-21);
    expect(sameDrawOrder).toBe(-19);
    // Each mesh's own near-side renderOrder is restored cleanly after renderFrame.
    expect(contactMesh.renderOrder).toBe(-1);
    expect(sameMesh.renderOrder).toBe(1);

    // Straddling case: move boxes so both a same-facing vertical wall and an opposite-facing vertical contact wall straddle y = 0.
    const sLeft = makeBox("s-left", { width: 20, depth: 20, height: 10, x: -10, elevation: -5 });
    const hRight = makeBox("h-right", { width: 20, depth: 20, height: 10, x: 10, elevation: -5, hole: true });
    const hOverlap = makeBox("h-overlap", { width: 20, depth: 20, height: 10, x: 16, elevation: -5, hole: true });
    const straddleScene = new THREE.Scene();
    straddleScene.add(makePlate("WorkplaneBase", 0));
    const straddleShapes = new THREE.Group();
    const straddleRecords = new Map<string, { shape: WorkplaneShape; object: THREE.Group }>();
    for (const s of [sLeft, hRight, hOverlap]) {
      const obj = createShapeObject(s, s.id === hRight.id);
      straddleShapes.add(obj);
      straddleRecords.set(s.id, { shape: s, object: obj });
    }
    straddleScene.add(straddleShapes);
    const straddleHatchLayer = new THREE.Group();
    straddleHatchLayer.name = "FlushHatch";
    straddleHatchLayer.layers.set(RENDER_LAYER_PREVIEWS);
    const straddleRes = computeFlushHatch(
      [sLeft, hRight, hOverlap].map((s) => ({
        id: s.id,
        meshes: collectShapeSurfaceMeshes(straddleRecords.get(s.id)!.object),
      })),
      [hRight.id],
    );
    const straddleOverlay = buildFlushHatchMesh(straddleRes)!;
    setObjectRenderLayer(straddleOverlay, RENDER_LAYER_PREVIEWS);
    straddleHatchLayer.add(straddleOverlay);
    straddleScene.add(straddleHatchLayer);
    straddleScene.updateMatrixWorld(true);

    const straddleMeshes = hatchMeshes(straddleOverlay);
    const sSame = straddleMeshes.find((m) => m.renderOrder === 1)!;
    const sContact = straddleMeshes.find((m) => m.renderOrder === -1)!;
    expect(sSame).toBeDefined();
    expect(sContact).toBeDefined();

    const cameraAbove = new THREE.PerspectiveCamera(45, 1, 0.1, 2000);
    cameraAbove.position.set(30, 60, 40);
    cameraAbove.lookAt(0, 0, 0);
    cameraAbove.layers.enable(RENDER_LAYER_PREVIEWS);
    cameraAbove.updateMatrixWorld();

    let sameOrders: number[] = [];
    let contactOrders: number[] = [];
    const straddleRenderer = {
      getRenderTarget: () => null,
      getDrawingBufferSize: (target: THREE.Vector2) => target.set(0, 0),
      render: (renderedScene: THREE.Scene) => {
        sameOrders = [];
        contactOrders = [];
        renderedScene.traverseVisible((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          if (mesh.geometry === sSame.geometry) sameOrders.push(mesh.renderOrder);
          else if (mesh.geometry === sContact.geometry) contactOrders.push(mesh.renderOrder);
        });
      },
    } as unknown as THREE.WebGLRenderer;

    const childrenBefore = straddleScene.children.length;
    renderFrame({
      renderer: straddleRenderer,
      scene: straddleScene,
      camera: cameraAbove,
      shapeLayer: straddleShapes,
      shapeRecords: straddleRecords,
      sectionPlane: null,
    } as FrameState);

    expect(sameOrders.sort((a, b) => a - b)).toEqual([-19, 1]);
    expect(contactOrders.sort((a, b) => a - b)).toEqual([-21, -1]);
    expect(straddleScene.children.length).toBe(childrenBefore);
    expect(sSame.renderOrder).toBe(1);
    expect(sContact.renderOrder).toBe(-1);
    expect((sSame.material as THREE.MeshBasicMaterial).clippingPlanes).toBeNull();
    expect((sContact.material as THREE.MeshBasicMaterial).clippingPlanes).toBeNull();
  });
});
