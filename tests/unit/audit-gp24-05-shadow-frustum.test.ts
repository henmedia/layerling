import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ShapeRenderRecord, ThreeState } from "@/components/workplane/ViewportOverlays";
import { CAMERA_FOV, CAMERA_MAX_DISTANCE, CAMERA_MIN_DISTANCE } from "@/components/workplane/cameraRig";
import { keyLightShadowLayout, rebuildWorkplane, syncKeyLightShadow } from "@/components/workplane/viewportScene";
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

  it("fits the shadow frustum to larger beds and multi-plate layouts across light angles and body heights while preserving light direction", () => {
    const cases: Array<{ label: string; workspace: WorkplaneWorkspaceSettings; bodyHeight: number }> = [
      {
        label: "300x300 typical print (40 mm)",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 300, depth: 300, plates: [""] },
        bodyHeight: 40,
      },
      {
        label: "Bambu A2L 330x320 full height (325 mm)",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: bambuA2L.id, width: bambuA2L.width, depth: bambuA2L.depth, plates: [""] },
        bodyHeight: bambuA2L.height,
      },
      {
        label: "350x350 typical print (40 mm)",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 350, depth: 350, plates: [""] },
        bodyHeight: 40,
      },
      {
        label: "Namma ANA 600X 600x600 (600 mm)",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: ana600.id, width: ana600.width, depth: ana600.depth, plates: [""] },
        bodyHeight: ana600.height,
      },
      {
        label: "Namma EVA 1000 1000x500 (500 mm)",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: eva1000.id, width: eva1000.width, depth: eva1000.depth, plates: [""] },
        bodyHeight: eva1000.height,
      },
      {
        label: "Custom 400x400 taller than bed (450 mm)",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 400, depth: 400, plates: [""] },
        bodyHeight: 450,
      },
      {
        label: "2 x 100x100 plates exceeding +130 mm on X",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 100, depth: 100, plates: ["", ""] },
        bodyHeight: 40,
      },
      {
        label: "2 x Bambu A1 256x256 plates",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: bambuA1.id, width: bambuA1.width, depth: bambuA1.depth, plates: ["", ""] },
        bodyHeight: bambuA1.height,
      },
      {
        label: "12 x Namma EVA 1000 single row",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: eva1000.id, width: eva1000.width, depth: eva1000.depth, plates: Array(12).fill("") },
        bodyHeight: eva1000.height,
      },
      {
        label: "12 x Namma EVA 1000 4x3 grid",
        workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, printer: eva1000.id, width: eva1000.width, depth: eva1000.depth, plates: Array(12).fill(""), platesPerRow: 4 },
        bodyHeight: eva1000.height,
      },
    ];

    const angles: Array<[number, number]> = [[43, 52], [0, 10], [90, 52], [225, 89.5]];

    for (const entry of cases) {
      const shapes = [makeBox({ height: entry.bodyHeight })];
      for (const [lightAzimuth, lightElevation] of angles) {
        const ws = { ...entry.workspace, lightAzimuth, lightElevation };
        const state = makeState(shapes);
        rebuildWorkplane(state, ws);
        const key = state.lights.key;
        state.scene.updateMatrixWorld(true);
        key.shadow.updateMatrices(key);

        const ex = platesExtentX(ws);
        const ez = platesExtentZ(ws);
        expectBoxInsideShadowFrustum(key, ex.minX, ex.maxX, entry.bodyHeight, ez.minZ, ez.maxZ, `${entry.label} az=${lightAzimuth} el=${lightElevation}`);
        expect(key.target.parent, `${entry.label} target attached to scene`).toBe(state.scene);

        // Key light shading direction must remain identical to keyLightPosition(az, el).
        const actualDir = key.position.clone().sub(key.target.position).normalize();
        const expectedPos = keyLightPosition(lightAzimuth, lightElevation, 1);
        const expectedDir = new THREE.Vector3(expectedPos.x, expectedPos.y, expectedPos.z).normalize();
        expect(actualDir.distanceTo(expectedDir), `${entry.label} light direction`).toBeLessThan(1e-6);
      }
    }
  });

  it("preserves crisp texel density on 300/350 mm beds, steps mapSize up to 4096 only for large beds, and tracks body height stably", () => {
    const typical = [makeBox({ height: 40 })];

    // 260 mm stays at 2048 and exact baseline texel size (0.1270 mm).
    const l260 = keyLightShadowLayout({ ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 260, depth: 260, plates: [""] }, typical);
    expect(l260.mapSize).toBe(2048);
    expect((l260.right - l260.left) / l260.mapSize).toBeCloseTo(BASELINE_TEXEL_MM, 6);
    expect(l260.normalBias).toBe(0.045);

    // Small 2-plate bed (2 x 100x100) fits in 2048 without bumping mapSize.
    const l2x100 = keyLightShadowLayout({ ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 100, depth: 100, plates: ["", ""] }, typical);
    expect(l2x100.mapSize).toBe(2048);
    expect(Math.max(l2x100.right - l2x100.left, l2x100.top - l2x100.bottom) / l2x100.mapSize).toBeLessThanOrEqual(BASELINE_TEXEL_MM);

    // Medium-large 270x270 bed steps only to 3072 on typical prints.
    const l270 = keyLightShadowLayout({ ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 270, depth: 270, plates: [""] }, typical);
    expect(l270.mapSize).toBe(3072);
    expect(Math.max(l270.right - l270.left, l270.top - l270.bottom) / l270.mapSize).toBeLessThanOrEqual(BASELINE_TEXEL_MM);
    expect(l270.normalBias).toBe(0.045);

    // 300 mm and 350 mm beds keep texel size <= 260 mm baseline and normalBias unchanged (0.045).
    for (const size of [300, 350]) {
      const layout = keyLightShadowLayout({ ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: size, depth: size, plates: [""] }, typical);
      expect(layout.mapSize).toBe(4096);
      const maxTexel = Math.max(layout.right - layout.left, layout.top - layout.bottom) / layout.mapSize;
      expect(maxTexel, `${size}mm texel <= baseline`).toBeLessThanOrEqual(BASELINE_TEXEL_MM);
      expect(layout.normalBias, `${size}mm normalBias`).toBe(0.045);
    }

    // Tight height: 40 mm body uses much smaller vertical frustum than full 300 mm height, and hidden bodies do not expand it.
    const ws300: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, printer: "", width: 300, depth: 300, plates: [""] };
    const low = keyLightShadowLayout(ws300, [makeBox({ height: 40 }), makeBox({ id: "hidden-tall", height: 300, hidden: true })]);
    const tall = keyLightShadowLayout(ws300, [makeBox({ height: 300 })]);
    expect(low.top - low.bottom).toBeLessThan((tall.top - tall.bottom) * 0.75);

    // GPU maxTextureSize cap is respected and normalBias still scales to actual texel size.
    const capped = keyLightShadowLayout(ws300, typical, 2048);
    expect(capped.mapSize).toBe(2048);
    expect(capped.normalBias).toBeGreaterThan(0.045);

    // Stability: dragging a body horizontally on 300 mm bed is a no-op; lifting it expands frustum without reallocating map.
    const state = makeState([makeBox({ x: 0, z: 0, height: 40 })]);
    rebuildWorkplane(state, ws300);
    const mapDispose = vi.fn();
    const depthDispose = vi.fn();
    state.lights.key.shadow.map = { dispose: mapDispose, depthTexture: { dispose: depthDispose } } as unknown as THREE.WebGLRenderTarget;

    const movedHoriz = syncKeyLightShadow(state, undefined, [makeBox({ x: 90, z: -80, height: 40 })]);
    expect(movedHoriz).toBe(false);
    expect(mapDispose).not.toHaveBeenCalled();

    const lifted = syncKeyLightShadow(state, undefined, [makeBox({ x: 90, z: -80, elevation: 140, height: 40 })]);
    expect(lifted).toBe(true);
    expect(mapDispose).not.toHaveBeenCalled();
    state.scene.updateMatrixWorld(true);
    state.lights.key.shadow.updateMatrices(state.lights.key);
    expectBoxInsideShadowFrustum(state.lights.key, -150, 150, 180, -150, 150, "300mm lifted to 180mm");

    // Switching back to 256 mm disposes the 4096 shadow map and restores 2048.
    rebuildWorkplane(state, { ...DEFAULT_WORKPLANE_WORKSPACE, printer: bambuA1.id, width: 256, depth: 256, plates: [""] });
    expect(state.lights.key.shadow.mapSize.x).toBe(2048);
    expect(state.lights.key.shadow.mapSize.y).toBe(2048);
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
      expect(state.lights.key.shadow.mapSize.x).toBe(4096);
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
