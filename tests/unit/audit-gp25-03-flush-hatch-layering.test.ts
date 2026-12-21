// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";
import { buildFlushHatchMesh, collectShapeSurfaceMeshes, computeFlushHatch } from "@/lib/flushHatch";
import { RENDER_LAYER_PREVIEWS } from "@/components/workplane/viewportPicking";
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
    const hatch = buildFlushHatchMesh(result);
    expect(hatch).not.toBeNull();
    const hatchMat = hatch!.material as THREE.MeshBasicMaterial;

    // Hatch draws after holes and transparent bodies (renderOrder 0) so neither blends over it.
    expect(holeSurfaceA.renderOrder).toBe(0);
    expect(transSurface.renderOrder).toBe(0);
    expect(hatch!.renderOrder).toBe(1);
    expect(hatch!.renderOrder).toBeGreaterThan(holeSurfaceA.renderOrder);
    expect(hatch!.renderOrder).toBeGreaterThan(transSurface.renderOrder);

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
    const hatchMesh = buildFlushHatchMesh(result)!;
    hatchMesh.layers.set(RENDER_LAYER_PREVIEWS);
    flushHatchLayer.add(hatchMesh);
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
    // Far-side hatch must draw AFTER far-side holes (-20) and BEFORE WorkplaneBase (-10).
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
});
