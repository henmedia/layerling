import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  tapeArcCentres,
  tapeCentresNear,
  tapePathCache,
  tapeWorldPaths,
} from "@/components/workplane/viewportTape";
import { createShapeObject, updateShapeObjectTransform } from "@/components/workplane/viewportShapeObjects";
import type { ShapeRenderRecord, ThreeState } from "@/components/workplane/ViewportOverlays";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp27-08: port GP26-09's zero-allocation Arvo AABB culling, precomputed viewProj,
 * frustum depth half-space rejection (culling behind-camera bodies), and zero-string
 * TapeLineCacheStamp (for both tapeWorldPaths and tapeLineArcs) onto main while preserving
 * GP26-01's culling, cadDisplayEdge, holesOnly, snapOnly, and insideOpening rules.
 */

function makeState(shapes: WorkplaneShape[], camera: THREE.Camera, selected = false): ThreeState {
  const scene = new THREE.Scene();
  const shapeLayer = new THREE.Group();
  shapeLayer.name = "Shapes";
  scene.add(shapeLayer);

  const shapeRecords = new Map<string, ShapeRenderRecord>();
  for (const shape of shapes) {
    const object = createShapeObject(shape, selected, undefined, true, undefined, 0);
    shapeLayer.add(object);
    shapeRecords.set(shape.id, {
      object,
      shape,
      transformSignature: "",
      materialSignature: "",
      geometrySignature: "",
      selected,
    });
  }
  scene.updateMatrixWorld(true);

  const domElement = {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800, right: 1280, bottom: 800, x: 0, y: 0, toJSON: () => ({}) } as DOMRect),
  } as unknown as HTMLCanvasElement;

  return {
    renderer: { domElement } as unknown as THREE.WebGLRenderer,
    scene,
    camera,
    controls: {} as ThreeState["controls"],
    workplaneLayer: new THREE.Group(),
    workplanePreviewLayer: new THREE.Group(),
    shapeLayer,
    helperLayer: new THREE.Group(),
    transformGuideLayer: new THREE.Group(),
    raycaster: new THREE.Raycaster(),
    pointer: new THREE.Vector2(),
    shapeRecords,
    sectionPlane: null,
    needsRender: false,
  } as unknown as ThreeState;
}

function projectToScreen(point: THREE.Vector3, camera: THREE.Camera, width = 1280, height = 800) {
  const p = point.clone().project(camera);
  return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height };
}

describe("Audit gp27-08: tapeCentresNear culling and zero-string line cache stamps", () => {
  it("culls behind-camera and far-away targets without caching their paths, and snaps immediately once moved in front", () => {
    const nearTube: WorkplaneShape = {
      id: "near", name: "near", kind: "tube", color: "#60a5fa",
      x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 12, size: 20, rotation: 0,
      sides: 32, thickness: 3,
    } as WorkplaneShape;
    // Camera sits at (80, 90, 120) looking at (0, 6, 0); (220, 0, 260) lies strictly behind the camera eye.
    const behindTube: WorkplaneShape = {
      id: "behind", name: "behind", kind: "tube", color: "#ef4444",
      x: 220, z: 260, elevation: 0, width: 20, depth: 20, height: 12, size: 20, rotation: 15,
      sides: 32, thickness: 3,
    } as WorkplaneShape;
    const farTube: WorkplaneShape = {
      id: "far", name: "far", kind: "tube", color: "#f59e0b",
      x: -260, z: -220, elevation: 0, width: 20, depth: 20, height: 12, size: 20, rotation: 25,
      sides: 32, thickness: 3,
    } as WorkplaneShape;
    const mirroredTiltedTube: WorkplaneShape = {
      id: "tilted", name: "tilted", kind: "tube", color: "#10b981",
      x: -35, z: 20, elevation: 4, width: 18, depth: 18, height: 10, size: 18,
      rotation: 30, rotationX: 45, rotationZ: -15, mirrorX: true, sides: 32, thickness: 3,
    } as WorkplaneShape;

    for (const camera of [
      (() => { const c = new THREE.PerspectiveCamera(45, 1280 / 800, 0.1, 2000); c.position.set(80, 90, 120); c.lookAt(0, 6, 0); c.updateMatrixWorld(true); c.updateProjectionMatrix(); return c; })(),
      (() => { const c = new THREE.OrthographicCamera(-140, 140, 87.5, -87.5, -1000, 2000); c.position.set(80, 90, 120); c.lookAt(0, 6, 0); c.updateMatrixWorld(true); c.updateProjectionMatrix(); return c; })(),
    ]) {
      const state = makeState([nearTube, behindTube, farTube, mirroredTiltedTube], camera, true);
      const ids = ["near", "behind", "far", "tilted"];
      const topCenter = projectToScreen(new THREE.Vector3(0, 12, 0), camera);

      const res = tapeCentresNear(state, ids, topCenter.x, topCenter.y, true, true, { holesOnly: true, snapOnly: true });
      expect(res.snap).toBeTruthy();
      expect(res.snap?.candidate.attachment?.shapeId).toBe("near");
      expect(res.snap?.candidate.centre).toBe("hole");

      for (const culledId of ["behind", "far"]) {
        const obj = state.shapeRecords.get(culledId)!.object;
        let cachedLines = 0;
        obj.traverse((child) => {
          if (child instanceof THREE.Line && tapePathCache.has(child)) cachedLines += 1;
        });
        expect(cachedLines, `${culledId} must not populate tapePathCache`).toBe(0);
      }

      // Moving the previously behind-camera tube to the origin makes it snap immediately.
      const behindObj = state.shapeRecords.get("behind")!.object;
      updateShapeObjectTransform(behindObj, { ...behindTube, x: 0, z: 0 });
      const afterMove = tapeCentresNear(state, ["behind"], topCenter.x, topCenter.y, true, true, { holesOnly: true, snapOnly: true });
      expect(afterMove.snap?.candidate.attachment?.shapeId).toBe("behind");
      expect(afterMove.snap?.candidate.centre).toBe("hole");
    }
  });

  it("still snaps when a target straddles the camera plane (w <= 0 on some corners) and respects insideOpening", () => {
    const bigTube: WorkplaneShape = {
      id: "big", name: "big", kind: "tube", color: "#60a5fa",
      x: 0, z: 0, elevation: 0, width: 120, depth: 120, height: 10, size: 120, rotation: 0,
      sides: 48, thickness: 10,
    } as WorkplaneShape;
    const camera = new THREE.PerspectiveCamera(60, 1280 / 800, 0.1, 2000);
    camera.position.set(0, 30, 30);
    camera.lookAt(0, 10, 0);
    camera.updateMatrixWorld(true);
    camera.updateProjectionMatrix();

    const state = makeState([bigTube], camera);
    const center = projectToScreen(new THREE.Vector3(0, 10, 0), camera);
    const res = tapeCentresNear(state, ["big"], center.x, center.y, true, true, { holesOnly: true, insideOpening: true });
    expect(res.snap?.candidate.centre).toBe("hole");
    expect(res.snap?.candidate.attachment?.shapeId).toBe("big");
  });

  it("invalidates tapeWorldPaths and tapeArcCentres caches on transform, attribute replacement, BufferAttribute version, and InterleavedBuffer version", () => {
    const geom = new THREE.BufferGeometry();
    const pos = new THREE.BufferAttribute(new Float32Array([0, 0, 0, 10, 0, 0]), 3);
    geom.setAttribute("position", pos);
    const line = new THREE.LineSegments(geom);
    line.updateMatrixWorld(true);

    const p1 = tapeWorldPaths(line, pos);
    expect(tapeWorldPaths(line, pos)).toBe(p1);

    line.position.set(5, 0, 0);
    line.updateMatrixWorld(true);
    const p2 = tapeWorldPaths(line, pos);
    expect(p2).not.toBe(p1);
    expect(p2[0][0].x).toBe(5);
    expect(p2[0][1].x).toBe(15);

    pos.setXYZ(1, 20, 0, 0);
    pos.needsUpdate = true;
    const p3 = tapeWorldPaths(line, pos);
    expect(p3).not.toBe(p2);
    expect(p3[0][1].x).toBe(25);

    // Replacing position attribute on the same geometry with same count & version 0 must still invalidate.
    const posReplaced = new THREE.BufferAttribute(new Float32Array([1, 0, 0, 30, 0, 0]), 3);
    geom.setAttribute("position", posReplaced);
    const p4 = tapeWorldPaths(line, posReplaced);
    expect(p4).not.toBe(p3);
    expect(p4[0][0].x).toBe(6);
    expect(p4[0][1].x).toBe(35);

    // InterleavedBufferAttribute invalidates via data.version.
    const interleavedBuf = new THREE.InterleavedBuffer(new Float32Array([0, 0, 0, 1, 10, 0, 0, 1]), 4);
    const interleavedPos = new THREE.InterleavedBufferAttribute(interleavedBuf, 3, 0);
    geom.setAttribute("position", interleavedPos);
    const p5 = tapeWorldPaths(line, interleavedPos);
    expect(tapeWorldPaths(line, interleavedPos)).toBe(p5);
    interleavedPos.setXYZ(1, 40, 0, 0);
    interleavedBuf.needsUpdate = true;
    const p6 = tapeWorldPaths(line, interleavedPos);
    expect(p6).not.toBe(p5);
    expect(p6[0][1].x).toBe(45);

    // tapeArcCentres detects an open quarter-circle arc and updates cleanly when moved.
    const arcPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i += 1) {
      const a = (i / 8) * (Math.PI / 2);
      arcPts.push(new THREE.Vector3(Math.cos(a) * 10, 5, Math.sin(a) * 10));
    }
    const arcGeom = new THREE.BufferGeometry().setFromPoints(arcPts);
    const arcLine = new THREE.Line(arcGeom);
    const group = new THREE.Group();
    group.userData.shapeId = "arc-shape";
    group.add(arcLine);

    const cam = new THREE.PerspectiveCamera(45, 1280 / 800, 0.1, 2000);
    cam.position.set(0, 80, 80);
    cam.lookAt(0, 5, 0);
    cam.updateMatrixWorld(true);
    cam.updateProjectionMatrix();

    const state = makeState([], cam);
    state.shapeLayer.add(group);
    state.shapeRecords.set("arc-shape", {
      object: group,
      shape: { id: "arc-shape", name: "arc", kind: "box", color: "#888", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 10, size: 20, rotation: 0 } as WorkplaneShape,
      transformSignature: "", materialSignature: "", geometrySignature: "", selected: true,
    });
    state.scene.updateMatrixWorld(true);

    const s0 = projectToScreen(new THREE.Vector3(0, 5, 0), cam);
    const a1 = tapeArcCentres(state, ["arc-shape"], s0.x, s0.y, 16);
    expect(a1.length).toBeGreaterThan(0);
    expect(a1[0].point.x).toBeCloseTo(0, 3);
    expect(a1[0].point.z).toBeCloseTo(0, 3);

    // Move group: tapeArcCache stamp must invalidate and report the new world center.
    group.position.set(15, 0, -10);
    group.updateMatrixWorld(true);
    const s1 = projectToScreen(new THREE.Vector3(15, 5, -10), cam);
    const a2 = tapeArcCentres(state, ["arc-shape"], s1.x, s1.y, 16);
    expect(a2.length).toBeGreaterThan(0);
    expect(a2[0].point.x).toBeCloseTo(15, 3);
    expect(a2[0].point.z).toBeCloseTo(-10, 3);
  });
});
