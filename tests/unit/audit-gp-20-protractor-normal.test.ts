import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  EMPTY_PROTRACTOR,
  protractorNormalProbeLength,
  syncProtractorOverlay,
  type ProtractorModel,
  type ProtractorOverlayState,
} from "@/components/workplane/viewportProtractor";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";

function makeState(camera: THREE.PerspectiveCamera | THREE.OrthographicCamera, width = 800, height = 600): ThreeState {
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return {
    camera,
    renderer: {
      domElement: { getBoundingClientRect: () => ({ width, height }) },
      getSize: (out: THREE.Vector2) => out.set(width, height),
    },
    raycaster: new THREE.Raycaster(),
    shapeRecords: new Map(),
    shapeLayer: new THREE.Group(),
  } as unknown as ThreeState;
}

describe("Audit gp-20: protractor normal probe sized in screen pixels", () => {
  it("keeps the 30 px face normal visible when zoomed far out in perspective and orthographic views", () => {
    const faceModel: ProtractorModel = {
      ...EMPTY_PROTRACTOR,
      kind: "faces",
      faces: [{ point: { id: "f1", x: 0, y: 0, z: 0 }, normal: [1, 0, 0] }],
    };

    // Perspective zoomed very far out (1,500,000 mm away: 1 mm projects to < 0.0007 px and used to vanish).
    const farPersp = new THREE.PerspectiveCamera(45, 800 / 600, 1, 5_000_000);
    farPersp.position.set(0, 0, 1_500_000);
    farPersp.lookAt(0, 0, 0);
    const perspState = makeState(farPersp);
    expect(protractorNormalProbeLength(perspState, new THREE.Vector3())).toBeGreaterThan(1000);

    const ref1 = { current: null as ProtractorOverlayState | null };
    let out1: ProtractorOverlayState | null = null;
    syncProtractorOverlay(perspState, true, faceModel, ref1, (v) => { out1 = typeof v === "function" ? v(out1) : v; });
    expect(out1?.normals).toHaveLength(1);
    const n1 = out1!.normals[0];
    expect(Math.hypot(n1.x2 - n1.x1, n1.y2 - n1.y1)).toBeCloseTo(30, 3);
    expect(n1.x2 - n1.x1).toBeCloseTo(30, 3);
    expect(Math.abs(n1.y2 - n1.y1)).toBeLessThan(1e-3);

    // Orthographic zoomed very far out (zoom = 0.0001: 1 mm projects to 0.0003 px and used to vanish).
    const farOrtho = new THREE.OrthographicCamera(-100, 100, 100, -100, 0.1, 10000);
    farOrtho.position.set(0, 0, 500);
    farOrtho.lookAt(0, 0, 0);
    farOrtho.zoom = 0.0001;
    const orthoState = makeState(farOrtho);
    expect(protractorNormalProbeLength(orthoState, new THREE.Vector3())).toBeGreaterThan(1000);

    const ref2 = { current: null as ProtractorOverlayState | null };
    let out2: ProtractorOverlayState | null = null;
    syncProtractorOverlay(orthoState, true, faceModel, ref2, (v) => { out2 = typeof v === "function" ? v(out2) : v; });
    expect(out2?.normals).toHaveLength(1);
    const n2 = out2!.normals[0];
    expect(Math.hypot(n2.x2 - n2.x1, n2.y2 - n2.y1)).toBeCloseTo(30, 3);
    expect(n2.x2 - n2.x1).toBeCloseTo(30, 3);
  });

  it("still skips a face normal pointing straight at the camera", () => {
    const cam = new THREE.PerspectiveCamera(45, 800 / 600, 0.1, 1000);
    cam.position.set(0, 0, 200);
    cam.lookAt(0, 0, 0);
    const state = makeState(cam);
    const faceModel: ProtractorModel = {
      ...EMPTY_PROTRACTOR,
      kind: "faces",
      faces: [{ point: { id: "f1", x: 0, y: 0, z: 0 }, normal: [0, 0, 1] }],
    };
    const ref = { current: null as ProtractorOverlayState | null };
    let out: ProtractorOverlayState | null = null;
    syncProtractorOverlay(state, true, faceModel, ref, (v) => { out = typeof v === "function" ? v(out) : v; });
    expect(out?.normals).toHaveLength(0);
  });
});
