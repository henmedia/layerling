import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ShapeRenderRecord, ThreeState } from "@/components/workplane/ViewportOverlays";
import { CAMERA_FOV, CAMERA_MAX_DISTANCE, CAMERA_MIN_DISTANCE } from "@/components/workplane/cameraRig";
import { keyLightShadowLayout, rebuildWorkplane } from "@/components/workplane/viewportScene";
import { platesExtentX, platesExtentZ } from "@/lib/buildPlates";
import { printerPresetById } from "@/lib/printBed";
import { keyLightPosition } from "@/lib/workplaneGrid";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

const BASELINE_TEXEL_MM = 260 / 2048;

function makeBox(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: overrides.id ?? "box-1",
    name: overrides.name ?? "Box",
    kind: "box",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    size: 40,
    width: 40,
    depth: 40,
    height: 40,
    rotation: 0,
    ...overrides,
  };
}

function makeState(shapes: readonly WorkplaneShape[] = [], maxTextureSize = 8192): ThreeState {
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
    capabilities: { maxTextureSize },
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
  const shapeRecords = new Map<string, ShapeRenderRecord>();
  for (const shape of shapes) {
    shapeRecords.set(shape.id, {
      object: new THREE.Group(),
      shape,
      transformSignature: "",
      materialSignature: "",
      geometrySignature: "",
      selected: false,
    });
  }
  return {
    renderer,
    scene,
    camera,
    controls,
    workplaneLayer: new THREE.Group(),
    lights: { ambient, key, fill, head },
    shapeRecords,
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
  key.shadow.mapSize.set(2048, 2048);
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

  it("fits the static shadow frustum to larger beds and multi-plate layouts across light angles while preserving light direction", () => {
    const cases: Array<{ label: string; workspace: WorkplaneWorkspaceSettings; buildHeight: number }> = [
      {
        label: "300x300 custom bed",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 300, depth: 300, plates: [""] },
        buildHeight: 300,
      },
      {
        label: "Bambu A2L 330x320",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: bambuA2L.id, width: bambuA2L.width, depth: bambuA2L.depth, plates: [""] },
        buildHeight: bambuA2L.height,
      },
      {
        label: "350x350 custom bed",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 350, depth: 350, plates: [""] },
        buildHeight: 350,
      },
      {
        label: "Namma ANA 600X 600x600",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: ana600.id, width: ana600.width, depth: ana600.depth, plates: [""] },
        buildHeight: ana600.height,
      },
      {
        label: "Namma EVA 1000 1000x500",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: eva1000.id, width: eva1000.width, depth: eva1000.depth, plates: [""] },
        buildHeight: eva1000.height,
      },
      {
        label: "1000x1000 custom bed",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 1000, depth: 1000, plates: [""] },
        buildHeight: 1000,
      },
      {
        label: "2 x 100x100 plates exceeding +130 mm on X",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 100, depth: 100, plates: ["", ""] },
        buildHeight: 100,
      },
      {
        label: "2 x Bambu A1 256x256 plates",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: bambuA1.id, width: bambuA1.width, depth: bambuA1.depth, plates: ["", ""] },
        buildHeight: bambuA1.height,
      },
      {
        label: "12 x Namma EVA 1000 single row",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: eva1000.id, width: eva1000.width, depth: eva1000.depth, plates: Array(12).fill("") },
        buildHeight: eva1000.height,
      },
      {
        label: "12 x Namma EVA 1000 4x3 grid",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: eva1000.id, width: eva1000.width, depth: eva1000.depth, plates: Array(12).fill(""), platesPerRow: 4 },
        buildHeight: eva1000.height,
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
        expectBoxInsideShadowFrustum(key, ex.minX, ex.maxX, entry.buildHeight, ez.minZ, ez.maxZ, `${entry.label} az=${lightAzimuth} el=${lightElevation}`);
        expect(key.target.parent, `${entry.label} target attached to scene`).toBe(state.scene);

        // Key light shading direction must remain identical to keyLightPosition(az, el).
        const actualDir = key.position.clone().sub(key.target.position).normalize();
        const expectedPos = keyLightPosition(lightAzimuth, lightElevation, 1);
        const expectedDir = new THREE.Vector3(expectedPos.x, expectedPos.y, expectedPos.z).normalize();
        expect(actualDir.distanceTo(expectedDir), `${entry.label} light direction`).toBeLessThan(1e-6);
      }
    }
  });

  it("steps mapSize once from 2048 to 3072 from plates only, independent of light angle and bodies", () => {
    // 260 mm stays at 2048 and exact baseline texel size (0.1270 mm).
    const l260 = keyLightShadowLayout({ ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 260, depth: 260, plates: [""] });
    expect(l260.mapSize).toBe(2048);
    expect((l260.right - l260.left) / l260.mapSize).toBeCloseTo(BASELINE_TEXEL_MM, 6);
    expect(l260.normalBias).toBe(0.045);

    // Every bed above the small-bed limit steps once to 3072 (never 4096), regardless of light angle.
    const largeWorkspaces: WorkplaneWorkspaceSettings[] = [
      { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 270, depth: 270, plates: [""] },
      { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 300, depth: 300, plates: [""] },
      { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 350, depth: 350, plates: [""] },
      { ...DEFAULT_WORKPLANE_WORKSPACE, printer: ana600.id, width: ana600.width, depth: ana600.depth, plates: [""] },
      { ...DEFAULT_WORKPLANE_WORKSPACE, printer: eva1000.id, width: eva1000.width, depth: eva1000.depth, plates: [""] },
      { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 1000, depth: 1000, plates: [""] },
      { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 100, depth: 100, plates: ["", ""] },
    ];
    for (const ws of largeWorkspaces) {
      for (const lightAzimuth of [0, 43, 90, 180, 270]) {
        for (const lightElevation of [10, 35, 52, 85]) {
          const layout = keyLightShadowLayout({ ...ws, lightAzimuth, lightElevation });
          expect(layout.mapSize, `${ws.width}x${ws.depth}x${ws.plates.length} az=${lightAzimuth} el=${lightElevation}`).toBe(3072);
        }
      }
    }

    // GPU maxTextureSize cap is respected and normalBias still scales to actual texel size.
    const ws300: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 300, depth: 300, plates: [""] };
    const full3072 = keyLightShadowLayout(ws300);
    const capped2048 = keyLightShadowLayout(ws300, 2048);
    expect(capped2048.mapSize).toBe(2048);
    expect(capped2048.normalBias).toBeCloseTo(full3072.normalBias * 1.5, 6);

    // Sweeping light angles on a 270 mm or 300 mm bed never disposes/reallocates the shadow map,
    // and changing bodies does not change the shadow frustum at all.
    const ws270: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 270, depth: 270, plates: [""] };
    const state = makeState([makeBox({ x: 0, z: 0, height: 40 })]);
    rebuildWorkplane(state, ws270);
    expect(state.lights.key.shadow.mapSize.toArray()).toEqual([3072, 3072]);
    const mapDispose = vi.fn();
    const depthDispose = vi.fn();
    state.lights.key.shadow.map = { dispose: mapDispose, depthTexture: { dispose: depthDispose } } as unknown as THREE.WebGLRenderTarget;

    for (const [lightAzimuth, lightElevation] of [[0, 15], [45, 30], [135, 60], [270, 85], [43, 52]] as const) {
      rebuildWorkplane(state, { ...ws270, lightAzimuth, lightElevation });
      expect(state.lights.key.shadow.mapSize.toArray()).toEqual([3072, 3072]);
    }
    expect(mapDispose).not.toHaveBeenCalled();
    expect(depthDispose).not.toHaveBeenCalled();

    // Bodies do not affect the frustum: tall lifted body gives the exact same frustum and shadow matrix as a 40 mm body.
    state.scene.updateMatrixWorld(true);
    state.lights.key.shadow.updateMatrices(state.lights.key);
    const matrixBefore = Array.from(state.lights.key.shadow.matrix.elements);
    const stateTall = makeState([makeBox({ x: 80, z: -60, elevation: 180, height: 260 })]);
    rebuildWorkplane(stateTall, ws270);
    stateTall.scene.updateMatrixWorld(true);
    stateTall.lights.key.shadow.updateMatrices(stateTall.lights.key);
    expect(Array.from(stateTall.lights.key.shadow.matrix.elements)).toEqual(matrixBefore);

    // Switching back to 256 mm disposes the 3072 shadow map and restores 2048.
    rebuildWorkplane(state, { ...DEFAULT_WORKPLANE_WORKSPACE, printer: bambuA1.id, width: 256, depth: 256, plates: [""] });
    expect(state.lights.key.shadow.mapSize.toArray()).toEqual([2048, 2048]);
    expect(depthDispose).toHaveBeenCalledTimes(1);
    expect(mapDispose).toHaveBeenCalledTimes(1);
    expect(state.lights.key.shadow.map).toBeNull();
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
      const state = makeState([makeBox({ height: 120 })]);
      // First expand to a huge 12-plate bed, then switch back to the small plate to verify exact restoration.
      rebuildWorkplane(state, bigWorkspace);
      expect(state.lights.key.shadow.mapSize.x).toBe(3072);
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
      expect(key.shadow.mapSize.toArray(), `${entry.label} mapSize`).toEqual([2048, 2048]);
      expect(key.shadow.bias, `${entry.label} bias`).toBe(-0.00008);
      expect(key.shadow.normalBias, `${entry.label} normalBias`).toBe(0.045);
      expect(Array.from(key.shadow.matrix.elements), `${entry.label} shadow matrix`).toEqual(Array.from(baseline.shadow.matrix.elements));
    }
  });
});
