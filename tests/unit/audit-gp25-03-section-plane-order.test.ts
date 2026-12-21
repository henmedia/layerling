// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { createAxisArrows, updateSectionPlaneHelper } from "@/components/workplane/viewportScene";
import { createShapeObject } from "@/components/workplane/viewportShapeObjects";
import { buildFlushHatchMesh, collectShapeSurfaceMeshes, computeFlushHatch } from "@/lib/flushHatch";
import { renderFrame, type FrameState } from "@/components/workplane/renderFrame";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";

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

describe("audit gp25-03: section-plane tint quad and border render strictly after selected edges without colliding with higher overlays", () => {
  it("layers SectionPlaneQuad (3) strictly after selected edges (2) and SectionPlaneBorder (4) strictly after the quad and below axis sprites (5) and reference plate back side (10)", () => {
    const scene = new THREE.Scene();
    const shapeA = makeBox("a", { x: -10 });
    const shapeB = makeBox("b", { x: 0, width: 10, depth: 10 });
    const objA = createShapeObject(shapeA, true);
    const objB = createShapeObject(shapeB, false);
    const shapeLayer = new THREE.Group();
    shapeLayer.add(objA, objB);
    scene.add(shapeLayer);

    const shapeRecords = new Map([
      [shapeA.id, { shape: shapeA, object: objA }],
      [shapeB.id, { shape: shapeB, object: objB }],
    ]);

    const state = {
      scene,
      shapeRecords,
      sectionPlaneHelper: null,
      needsRender: false,
    } as unknown as ThreeState;

    updateSectionPlaneHelper(
      state,
      { enabled: true, axis: "x", offset: 0, flipped: false, showPlane: true },
      DEFAULT_WORKPLANE_WORKSPACE,
    );

    const helper = state.sectionPlaneHelper;
    expect(helper).not.toBeNull();
    const quad = helper!.getObjectByName("SectionPlaneQuad") as THREE.Mesh;
    const border = helper!.getObjectByName("SectionPlaneBorder") as THREE.LineLoop;
    expect(quad).toBeDefined();
    expect(border).toBeDefined();

    // Collect selected edge renderOrders and same-facing flush hatch renderOrder.
    const selectedEdgeOrders: number[] = [];
    objA.traverse((child) => {
      if (child instanceof THREE.LineSegments && child.userData.shapeEdge) {
        selectedEdgeOrders.push(child.renderOrder);
      }
    });
    expect(selectedEdgeOrders.length).toBeGreaterThan(0);
    const maxSelectedEdgeOrder = Math.max(...selectedEdgeOrders);

    const hatchRes = computeFlushHatch(
      [
        { id: shapeA.id, meshes: collectShapeSurfaceMeshes(objA) },
        { id: shapeB.id, meshes: collectShapeSurfaceMeshes(objB) },
      ],
      [shapeA.id],
    );
    const hatchOverlay = buildFlushHatchMesh(hatchRes)!;
    const sameHatch = hatchOverlay.children.find((c) => c.name === "FlushHatchSameFacing") as THREE.Mesh;
    expect(sameHatch).toBeDefined();

    // Strict layering chain: same-facing hatch (1) < selected edges (2) < SectionPlaneQuad (3) < SectionPlaneBorder (4).
    expect(sameHatch.renderOrder).toBe(1);
    expect(maxSelectedEdgeOrder).toBe(2);
    expect(quad.renderOrder).toBeGreaterThan(maxSelectedEdgeOrder);
    expect(quad.renderOrder).toBe(3);
    expect(border.renderOrder).toBeGreaterThan(quad.renderOrder);
    expect(border.renderOrder).toBe(4);

    // Quad stays translucent without writing depth; border keeps depthWrite false.
    const quadMat = quad.material as THREE.MeshBasicMaterial;
    const borderMat = border.material as THREE.LineBasicMaterial;
    expect(quadMat.transparent).toBe(true);
    expect(quadMat.depthWrite).toBe(false);
    expect(borderMat.depthWrite).toBe(false);

    // Counter-proof: verify upper neighbours stay strictly above SectionPlaneBorder (4):
    // 1. Axis arrow letter sprites render at 5.
    const stubCtx = {
      textAlign: "",
      textBaseline: "",
      font: "",
      lineJoin: "",
      lineWidth: 0,
      strokeStyle: "",
      fillStyle: "",
      strokeText: () => {},
      fillText: () => {},
    } as unknown as CanvasRenderingContext2D;
    const getCtxSpy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(stubCtx);
    try {
      const arrows = createAxisArrows(200, 200);
      const spriteOrders: number[] = [];
      arrows.traverse((child) => {
        if (child instanceof THREE.Sprite) spriteOrders.push(child.renderOrder);
      });
      expect(spriteOrders).toEqual([5, 5, 5]);
      expect(Math.min(...spriteOrders)).toBeGreaterThan(border.renderOrder);
    } finally {
      getCtxSpy.mockRestore();
    }

    // 2. WorkplaneBaseReference seen from behind renders at 10 (> SectionPlaneBorder 4).
    const refPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 200),
      new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.22, depthWrite: true }),
    );
    refPlate.name = "WorkplaneBaseReference";
    refPlate.rotation.set(-Math.PI / 2, 0, 0);
    scene.add(refPlate);
    scene.updateMatrixWorld(true);

    const cameraBelow = new THREE.PerspectiveCamera(45, 1, 0.1, 2000);
    cameraBelow.position.set(30, -60, 40);
    cameraBelow.lookAt(0, 0, 0);
    cameraBelow.updateMatrixWorld();

    let refBackOrder = 0;
    const renderer = {
      getRenderTarget: () => null,
      getDrawingBufferSize: (target: THREE.Vector2) => target.set(0, 0),
      render: (renderedScene: THREE.Scene) => {
        const ref = renderedScene.getObjectByName("WorkplaneBaseReference");
        if (ref) refBackOrder = ref.renderOrder;
      },
    } as unknown as THREE.WebGLRenderer;
    renderFrame({ renderer, scene, camera: cameraBelow, shapeLayer, shapeRecords, sectionPlane: null } as FrameState);
    expect(refBackOrder).toBe(10);
    expect(refBackOrder).toBeGreaterThan(border.renderOrder);
  });
});
