import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { CAMERA_FOV, CAMERA_MAX_DISTANCE, CAMERA_MIN_DISTANCE } from "@/components/workplane/cameraRig";
import { rebuildWorkplane } from "@/components/workplane/viewportScene";
import { platesExtentX, platesExtentZ } from "@/lib/buildPlates";
import { printerPresetById } from "@/lib/printBed";
import { keyLightPosition } from "@/lib/workplaneGrid";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

function makeState(): ThreeState {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1600 / 900, 0.1, 6000);
  const target = new THREE.Vector3(0, 0, 0);
  camera.position.set(118, 96, 118);
  camera.lookAt(target);
  const controls = {
    target,
    object: camera,
    minDistance: CAMERA_MIN_DISTANCE,
    maxDistance: CAMERA_MAX_DISTANCE,
    minZoom: 0,
    maxZoom: Infinity,
    enableDamping: true,
    enableRotate: true,
    zoomSpeed: 1,
    panSpeed: 1,
    mouseButtons: {},
    update: () => false,
  } as unknown as ThreeState["controls"];
  const renderer = {
    domElement: { clientWidth: 1600, clientHeight: 900 },
    shadowMap: { enabled: true },
    getPixelRatio: () => 1,
    setPixelRatio: () => {},
  } as unknown as ThreeState["renderer"];
  const key = new THREE.DirectionalLight("#ffffff", 3.1);
  key.position.set(70, 130, 75);
  key.castShadow = true;
  key.shadow.camera.left = -130;
  key.shadow.camera.right = 130;
  key.shadow.camera.top = 130;
  key.shadow.camera.bottom = -130;
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.00008;
  key.shadow.normalBias = 0.045;
  const ambient = new THREE.HemisphereLight("#ffffff", "#d6edf5", 2.1);
  const fill = new THREE.DirectionalLight("#c8f4ff", 1.2);
  const head = new THREE.DirectionalLight("#ffffff", 0);
  scene.add(ambient, key, fill);
  return {
    renderer,
    scene,
    camera,
    controls,
    workplaneLayer: new THREE.Group(),
    lights: { ambient, key, fill, head },
    shapeRecords: new Map(),
    officialShapeLayerActive: false,
    needsRender: false,
    focusReach: null,
  } as unknown as ThreeState;
}

/** Exact main (pre-fix) shadow configuration for comparison on plates up to 260 mm. */
function makeMainBaselineLight(workspace: WorkplaneWorkspaceSettings) {
  const scene = new THREE.Scene();
  const key = new THREE.DirectionalLight("#ffffff", 3.1);
  const pos = keyLightPosition(workspace.lightAzimuth, workspace.lightElevation);
  key.position.set(pos.x, pos.y, pos.z);
  key.castShadow = true;
  key.shadow.camera.left = -130;
  key.shadow.camera.right = 130;
  key.shadow.camera.top = 130;
  key.shadow.camera.bottom = -130;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 500;
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.00008;
  key.shadow.normalBias = 0.045;
  scene.add(key);
  scene.updateMatrixWorld(true);
  key.shadow.updateMatrices(key);
  return key;
}

function expectBoxInsideShadowFrustum(key: THREE.DirectionalLight, minX: number, maxX: number, maxY: number, minZ: number, maxZ: number, label: string) {
  for (const x of [minX, maxX]) {
    for (const y of [0, maxY]) {
      for (const z of [minZ, maxZ]) {
        const ndc = new THREE.Vector3(x, y, z).project(key.shadow.camera);
        expect(Math.abs(ndc.x), `${label} corner (${x},${y},${z}) ndc.x`).toBeLessThanOrEqual(1);
        expect(Math.abs(ndc.y), `${label} corner (${x},${y},${z}) ndc.y`).toBeLessThanOrEqual(1);
        expect(ndc.z, `${label} corner (${x},${y},${z}) ndc.z >= -1`).toBeGreaterThanOrEqual(-1);
        expect(ndc.z, `${label} corner (${x},${y},${z}) ndc.z <= 1`).toBeLessThanOrEqual(1);
      }
    }
  }
}

describe("Audit gp24-05: directional shadow frustum on large and multi-plate beds", () => {
  const eva1000 = printerPresetById("namma-eva-1000-3df05")!;
  const ana600 = printerPresetById("namma-ana-600x")!;
  const bambuA1 = printerPresetById("bambu-lab-a1")!;
  const bambuA2L = printerPresetById("bambu-lab-a2l")!;

  beforeEach(() => {
    vi.stubGlobal("window", { devicePixelRatio: 1 });
    vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, getContext: () => null }) });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fits the shadow frustum to larger beds and multi-plate layouts across light angles while preserving light direction", () => {
    const cases: Array<{ label: string; workspace: WorkplaneWorkspaceSettings; height: number }> = [
      {
        label: "Bambu A2L 330x320x325",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: bambuA2L.id, width: bambuA2L.width, depth: bambuA2L.depth, plates: [""] },
        height: bambuA2L.height,
      },
      {
        label: "Namma ANA 600X 600x600x600",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: ana600.id, width: ana600.width, depth: ana600.depth, plates: [""] },
        height: ana600.height,
      },
      {
        label: "Namma EVA 1000 1000x500x500",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: eva1000.id, width: eva1000.width, depth: eva1000.depth, plates: [""] },
        height: eva1000.height,
      },
      {
        label: "Custom 400x400 bed",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 400, depth: 400, plates: [""] },
        height: 400,
      },
      {
        label: "Resized bed overriding smaller printer preset (600x600)",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: bambuA1.id, width: 600, depth: 600, plates: [""] },
        height: 600,
      },
      {
        label: "2 x 100x100 plates exceeding +130 mm on X",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 100, depth: 100, plates: ["", ""] },
        height: 100,
      },
      {
        label: "2 x Bambu A1 256x256 plates",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: bambuA1.id, width: bambuA1.width, depth: bambuA1.depth, plates: ["", ""] },
        height: bambuA1.height,
      },
      {
        label: "12 x Namma EVA 1000 single row",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: eva1000.id, width: eva1000.width, depth: eva1000.depth, plates: Array(12).fill("") },
        height: eva1000.height,
      },
      {
        label: "12 x Namma EVA 1000 4x3 grid",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: eva1000.id, width: eva1000.width, depth: eva1000.depth, plates: Array(12).fill(""), platesPerRow: 4 },
        height: eva1000.height,
      },
    ];

    const angles: Array<[number, number]> = [[43, 52], [0, 10], [90, 52], [225, 89.5]];

    for (const entry of cases) {
      for (const [lightAzimuth, lightElevation] of angles) {
        const ws = { ...entry.workspace, lightAzimuth, lightElevation };
        const state = makeState();
        rebuildWorkplane(state, ws);
        const key = state.lights.key;
        state.scene.updateMatrixWorld(true);
        key.shadow.updateMatrices(key);

        const ex = platesExtentX(ws);
        const ez = platesExtentZ(ws);
        expectBoxInsideShadowFrustum(key, ex.minX, ex.maxX, entry.height, ez.minZ, ez.maxZ, `${entry.label} az=${lightAzimuth} el=${lightElevation}`);
        expect(key.target.parent, `${entry.label} target attached to scene`).toBe(state.scene);

        // Key light shading direction must remain identical to keyLightPosition(az, el).
        const actualDir = key.position.clone().sub(key.target.position).normalize();
        const expectedPos = keyLightPosition(lightAzimuth, lightElevation, 1);
        const expectedDir = new THREE.Vector3(expectedPos.x, expectedPos.y, expectedPos.z).normalize();
        expect(actualDir.distanceTo(expectedDir), `${entry.label} light direction`).toBeLessThan(1e-6);
      }
    }
  });

  it("keeps plates up to 260 mm bit-identical to main, including after returning from a large multi-plate bed", () => {
    const smallCases: Array<{ label: string; workspace: WorkplaneWorkspaceSettings }> = [
      { label: "default 200x140", workspace: { ...DEFAULT_WORKPLANE_WORKSPACE } },
      { label: "Bambu A1 256x256", workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: bambuA1.id, width: 256, depth: 256, plates: [""] } },
      { label: "260x260 boundary", workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 260, depth: 260, plates: [""] } },
      { label: "260x260 custom light", workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 260, depth: 260, plates: [""], lightAzimuth: 135, lightElevation: 30 } },
      { label: "2 x 60x60 within +-130", workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 60, depth: 60, plates: ["", ""] } },
    ];

    const bigWorkspace: WorkplaneWorkspaceSettings = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      printer: eva1000.id,
      width: eva1000.width,
      depth: eva1000.depth,
      plates: Array(12).fill(""),
    };

    for (const entry of smallCases) {
      const state = makeState();
      // First expand to a huge 12-plate bed, then switch back to the small plate to verify exact restoration.
      rebuildWorkplane(state, bigWorkspace);
      rebuildWorkplane(state, entry.workspace);
      state.scene.updateMatrixWorld(true);
      state.lights.key.shadow.updateMatrices(state.lights.key);

      const baseline = makeMainBaselineLight(entry.workspace);
      const key = state.lights.key;
      expect(key.position.toArray(), `${entry.label} position`).toEqual(baseline.position.toArray());
      expect(key.target.position.toArray(), `${entry.label} target`).toEqual([0, 0, 0]);
      expect(key.shadow.camera.left, `${entry.label} left`).toBe(-130);
      expect(key.shadow.camera.right, `${entry.label} right`).toBe(130);
      expect(key.shadow.camera.top, `${entry.label} top`).toBe(130);
      expect(key.shadow.camera.bottom, `${entry.label} bottom`).toBe(-130);
      expect(key.shadow.camera.near, `${entry.label} near`).toBe(0.5);
      expect(key.shadow.camera.far, `${entry.label} far`).toBe(500);
      expect(key.shadow.bias, `${entry.label} bias`).toBe(-0.00008);
      expect(key.shadow.normalBias, `${entry.label} normalBias`).toBe(0.045);
      expect(Array.from(key.shadow.matrix.elements), `${entry.label} shadow matrix`).toEqual(Array.from(baseline.shadow.matrix.elements));
    }
  });
});
