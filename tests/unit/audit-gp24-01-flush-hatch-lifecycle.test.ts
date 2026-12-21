// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";
import { disposeChildren, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { collectShapeSurfaceMeshes, computeFlushHatch } from "@/lib/flushHatch";
import {
  applySectionClipping,
  createShapeObject,
  rebuildShapes,
  setFlushFaces,
  syncFlushHatchOverlay,
} from "@/components/workplane/viewportShapeObjects";
import { buildSettingsFile, parseSettingsFile, readBrowserSettings, settingsFileText } from "@/lib/settingsFile";
import {
  mergedWorkspaceProfiles,
  normalizeWorkspaceProfiles,
  withWorkspaceProfile,
} from "@/lib/workspaceProfiles";
import {
  DEFAULT_WORKPLANE_WORKSPACE,
  normalizeWorkspaceSettings,
  workspaceWithSavedDefault,
} from "@/lib/workplaneSettings";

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

function makeThreeState(): ThreeState {
  const scene = new THREE.Scene();
  const shapeLayer = new THREE.Group();
  shapeLayer.name = "Shapes";
  const flushHatchLayer = new THREE.Group();
  flushHatchLayer.name = "FlushHatch";
  const helperLayer = new THREE.Group();
  helperLayer.name = "SelectionHelpers";
  scene.add(shapeLayer, flushHatchLayer, helperLayer);
  return {
    scene,
    shapeLayer,
    flushHatchLayer,
    helperLayer,
    shapeRecords: new Map(),
    officialShapeLayerActive: false,
    raycaster: new THREE.Raycaster(),
    sectionPlane: null,
    needsRender: false,
  } as unknown as ThreeState;
}

describe("audit gp24-01: collectShapeSurfaceMeshes visibility, modifier lifecycle, mirroring, clipping, and settings", () => {
  afterEach(() => {
    setFlushFaces("hatch");
  });

  it("collectShapeSurfaceMeshes ignores surface meshes inside hidden ancestor groups", () => {
    const root = new THREE.Group();
    const visibleBranch = new THREE.Group();
    const visibleMesh = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10));
    visibleMesh.userData.shapeSurface = true;
    visibleBranch.add(visibleMesh);

    const hiddenBranch = new THREE.Group();
    hiddenBranch.visible = false;
    const hiddenMesh = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10));
    hiddenMesh.userData.shapeSurface = true;
    // Child mesh itself stays visible=true; only its parent branch is hidden.
    hiddenBranch.add(hiddenMesh);

    root.add(visibleBranch, hiddenBranch);
    expect(collectShapeSurfaceMeshes(root)).toHaveLength(1);

    root.visible = false;
    expect(collectShapeSurfaceMeshes(root)).toHaveLength(0);
  });

  it("clears FlushHatch when entering official modifier rendering and restores it when exiting", () => {
    const state = makeThreeState();
    const a = makeBox("a", { width: 20, depth: 20, height: 10, x: 0, z: 0 });
    const b = makeBox("b", { width: 10, depth: 10, height: 10, x: 0, z: 0 });

    setFlushFaces("hatch");
    rebuildShapes(state, [a, b], ["a"], false);
    syncFlushHatchOverlay(state, true, ["a"]);
    expect(state.flushHatchLayer.children).toHaveLength(1);

    // Entering Fillet/Chamfer official modifier rendering must remove the stale FlushHatch overlay.
    rebuildShapes(state, [a, b], ["a"], true);
    expect(state.officialShapeLayerActive).toBe(true);
    expect(state.flushHatchLayer.children).toHaveLength(0);

    // Cancelling back to normal rendering must restore FlushHatch without requiring a shape/selection change.
    rebuildShapes(state, [a, b], ["a"], false);
    expect(state.officialShapeLayerActive).toBe(false);
    expect(state.flushHatchLayer.children).toHaveLength(1);

    // When flushFaces is calm, exiting official modifier rendering keeps FlushHatch empty.
    setFlushFaces("calm");
    rebuildShapes(state, [a, b], ["a"], true);
    rebuildShapes(state, [a, b], ["a"], false);
    expect(state.flushHatchLayer.children).toHaveLength(0);
  });

  it("restores FlushHatch on leaving modifier mode using the real selection instead of shapeOutlineIds", () => {
    const state = makeThreeState();
    const a = makeBox("a", { width: 20, depth: 20, height: 10, x: 0, z: 0 });
    const b = makeBox("b", { width: 10, depth: 10, height: 10, x: 0, z: 0 });
    const isolated = makeBox("isolated", { width: 10, depth: 10, height: 10, x: 80, z: 0 });

    setFlushFaces("hatch");
    rebuildShapes(state, [a, b, isolated], ["a"], false);
    syncFlushHatchOverlay(state, true, ["a"]);
    expect(state.flushHatchLayer.children).toHaveLength(1);

    // Split / workplane mode passes [] as shapeOutlineIds; leaving modifier mode must still sync with real selection ["a"].
    rebuildShapes(state, [a, b, isolated], [], true);
    expect(state.flushHatchLayer.children).toHaveLength(0);
    rebuildShapes(state, [a, b, isolated], [], false);
    expect(state.flushHatchLayer.children).toHaveLength(1);

    // Pick-only mode passes pick-only ids (["isolated"]) as shapeOutlineIds; leaving modifier mode must still use ["a"].
    rebuildShapes(state, [a, b, isolated], ["isolated"], true);
    expect(state.flushHatchLayer.children).toHaveLength(0);
    rebuildShapes(state, [a, b, isolated], ["isolated"], false);
    expect(state.flushHatchLayer.children).toHaveLength(1);

    // If the real selection becomes empty during modifier mode, leaving modifier mode must not hatch pick-only ["a"].
    rebuildShapes(state, [a, b, isolated], ["a"], true);
    syncFlushHatchOverlay(state, true, []);
    rebuildShapes(state, [a, b, isolated], ["a"], false);
    expect(state.flushHatchLayer.children).toHaveLength(0);
  });

  it("detects flush faces accurately on mirrored / negatively scaled shapes (1, 2, and 3 mirrored axes and non-uniform negative scale)", () => {
    const base = makeBox("base", { width: 20, depth: 20, height: 10, x: 0, z: 0 });
    for (const mirror of [
      { mirrorX: true },
      { mirrorX: true, mirrorY: true },
      { mirrorX: true, mirrorY: true, mirrorZ: true },
    ]) {
      const mirrored = makeBox("mirrored", { width: 10, depth: 8, height: 6, x: 2, z: -1, elevation: 4, ...mirror });
      const baseObj = createShapeObject(base, false);
      const mirroredObj = createShapeObject(mirrored, true);
      const res = computeFlushHatch(
        [
          { id: "base", meshes: collectShapeSurfaceMeshes(baseObj) },
          { id: "mirrored", meshes: collectShapeSurfaceMeshes(mirroredObj) },
        ],
        ["mirrored"],
      );
      // Only top face at y=10 is flush; overlap area is 10 * 8 = 80 mm^2.
      expect(res.flushPlanePairCount).toBe(1);
      expect(res.overlapArea).toBeCloseTo(80, 1);
    }

    // Asymmetric wedge-like prism scaled negatively on X (-2, 1, 0.5) against a matching box.
    const prismGeo = new THREE.BufferGeometry();
    // Single horizontal triangle at y=10 with vertices (0,10,0), (5,10,0), (0,10,10) -> area 25;
    // scaled by (-2, 1, 0.5) -> vertices (0,10,0), (-10,10,0), (0,10,5) -> area 25.
    prismGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([
      0, 10, 0,
      5, 10, 0,
      0, 10, 10,
    ]), 3));
    const negMatrix = new THREE.Matrix4().makeScale(-2, 1, 0.5);
    const boxObj = createShapeObject(base, false);
    const resNeg = computeFlushHatch(
      [
        { id: "prism", meshes: [{ geometry: prismGeo, matrixWorld: negMatrix }] },
        { id: "box", meshes: collectShapeSurfaceMeshes(boxObj) },
      ],
      ["prism"],
    );
    expect(resNeg.flushPlanePairCount).toBe(1);
    expect(resNeg.overlapArea).toBeCloseTo(25, 1);
  });

  it("keeps FlushHatch material clippingPlanes synced across section view toggle and overlay rebuilds", () => {
    const state = makeThreeState();
    const a = makeBox("a", { width: 20, depth: 20, height: 10 });
    const b = makeBox("b", { width: 10, depth: 10, height: 10 });
    rebuildShapes(state, [a, b], ["a"]);
    syncFlushHatchOverlay(state, true, ["a"]);

    const initialMat = (state.flushHatchLayer.children[0].children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
    expect(initialMat.clippingPlanes).toBeNull();

    const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 5);
    applySectionClipping(state, plane);
    expect(initialMat.clippingPlanes).toEqual([plane]);

    // Rebuilding the hatch while section clipping is active attaches the active plane immediately.
    // gp24-12 keeps the overlay material across rebuilds (so renderFrame's plate-split clones stay),
    // so force a real recompute with another selection and check the planes, not the material identity.
    syncFlushHatchOverlay(state, true, ["a", "b"]);
    const rebuiltMat = (state.flushHatchLayer.children[0].children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
    expect(rebuiltMat.clippingPlanes).toEqual([plane]);
    // A rebuild from scratch (overlay layer cleared, e.g. by the modifier mode) attaches the plane as well.
    disposeChildren(state.flushHatchLayer);
    syncFlushHatchOverlay(state, true, ["a"]);
    const freshMat = (state.flushHatchLayer.children[0].children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
    expect(freshMat).not.toBe(initialMat);
    expect(freshMat.clippingPlanes).toEqual([plane]);

    // Turning section clipping off clears clippingPlanes on the hatch mesh.
    applySectionClipping(state, null);
    expect(freshMat.clippingPlanes).toBeNull();
  });

  it("round-trips all flushFaces modes and migrates legacy flags through settingsFile and workspaceProfiles", () => {
    for (const mode of ["calm", "flicker", "hatch"] as const) {
      const workspace = { ...DEFAULT_WORKPLANE_WORKSPACE, flushFaces: mode };
      const profiles = withWorkspaceProfile([], `Profile ${mode}`, workspace, "1.0 mm")!;
      expect(profiles).toHaveLength(1);
      expect(profiles[0].workspace.flushFaces).toBe(mode);

      const file = buildSettingsFile(workspace, "1.0 mm", { ...readBrowserSettings(null), workspaceProfiles: profiles }, new Date("2026-12-21T00:00:00Z"));
      const parsed = parseSettingsFile(settingsFileText(file));
      expect(parsed).not.toBeNull();
      expect(parsed!.workspace.flushFaces).toBe(mode);
      expect(parsed!.browser.workspaceProfiles?.[0].workspace.flushFaces).toBe(mode);

      const applied = workspaceWithSavedDefault(DEFAULT_WORKPLANE_WORKSPACE, parsed!.workspace);
      expect(applied.flushFaces).toBe(mode);
    }

    // Legacy pre-release flags in a settings file and workspace profiles migrate cleanly without persisting legacy keys.
    const legacyJson = JSON.stringify({
      format: "layerling-settings",
      version: 1,
      savedAt: "2026-12-20T00:00:00Z",
      workspace: { flushFlicker: true },
      snap: "1.0 mm",
      browser: {
        workspaceProfiles: [
          { name: "LegacyFlicker", workspace: { flushFlicker: true }, snap: "1.0 mm" },
          { name: "LegacyHatch", workspace: { flushHatch: true }, snap: "1.0 mm" },
        ],
      },
    });
    const parsedLegacy = parseSettingsFile(legacyJson);
    expect(parsedLegacy!.workspace.flushFaces).toBe("flicker");
    expect("flushFlicker" in parsedLegacy!.workspace).toBe(false);
    expect(parsedLegacy!.browser.workspaceProfiles?.map((p) => p.workspace.flushFaces)).toEqual(["flicker", "hatch"]);

    const merged = mergedWorkspaceProfiles(
      normalizeWorkspaceProfiles([{ name: "Own", workspace: { flushFaces: "calm" }, snap: "1.0 mm" }]),
      parsedLegacy!.browser.workspaceProfiles ?? [],
    );
    expect(merged.map((p) => [p.name, p.workspace.flushFaces])).toEqual([
      ["Own", "calm"],
      ["LegacyFlicker", "flicker"],
      ["LegacyHatch", "hatch"],
    ]);

    // Pre-1.210.0 design workspace (no flushFaces field) defaults to hatch.
    expect(normalizeWorkspaceSettings({ width: 200, depth: 200 }).flushFaces).toBe("hatch");
  });
});
