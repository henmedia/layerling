import { readFileSync } from "node:fs";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  applySectionClipping,
  flushGroupDisplayMerges,
  onGroupDisplayReady,
  rebuildShapes,
  setShapeColorPreview,
  sharedLineMaterialCache,
  syncFlushHatchOverlay,
  syncSectionCapColorPreview,
  TRANSPARENT_SOLID_OPACITY,
  withColorPreviewSuspended,
} from "@/components/workplane/viewportShapeObjects";
import {
  disposeChildren,
  pruneUnusedSharedViewportResources,
  sharedShapeGeometryCache,
  sharedShapeMaterialCache,
  type ThreeState,
} from "@/components/workplane/ViewportOverlays";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { DEFAULT_PAINT_TOOL } from "@/lib/paint";
import { paintStrokeAt } from "@/lib/paintMesh";
import { SHAPE_FINISHES } from "@/lib/shapeFinish";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  kernel.runtime = Promise.resolve(runtime);
});

const boxAsset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;

function makeBox(id: string, color: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    ...makeShapeFromAsset(boxAsset, { x: 0, z: 0 }),
    id,
    name: id,
    color,
    width: 20,
    depth: 20,
    height: 20,
    size: 20,
    ...extra,
  } as WorkplaneShape);
}

function makeImagePlate(id: string): WorkplaneShape {
  return makeBox(id, "#ffffff", {
    height: 0.4,
    imagePlate: {
      dataUrl: "",
      mimeType: "image/png",
      pixelWidth: 64,
      pixelHeight: 64,
      opacity: 0.75,
    },
  });
}

function viewState(): ThreeState {
  return {
    scene: new THREE.Scene(),
    shapeLayer: new THREE.Group(),
    helperLayer: new THREE.Group(),
    flushHatchLayer: new THREE.Group(),
    shapeRecords: new Map(),
    raycaster: new THREE.Raycaster(),
    sectionPlane: null,
    sectionCapGroup: null,
    officialShapeLayerActive: false,
    needsRender: false,
  } as unknown as ThreeState;
}

function surfaceMeshes(object: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  object.traverse((child) => {
    if (child instanceof THREE.Mesh && child.userData.shapeSurface) meshes.push(child);
  });
  return meshes;
}

function materialColorsHex(mesh: THREE.Mesh): string[] {
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  return mats.map((mat) => `#${(mat as THREE.MeshStandardMaterial).color.getHexString()}`);
}

describe("audit gp26-02: viewport colour preview fixes", () => {
  it("skips untouched non-solids (reference images) and holes during multi-selection colour preview without reallocating materials", () => {
    const state = viewState();
    const box = makeBox("box-1", "#3b82f6");
    const plate = makeImagePlate("plate-1");
    const hole = makeBox("hole-1", "#888888", { x: 30, hole: true });
    const shapes = [box, plate, hole];
    rebuildShapes(state, shapes, ["box-1", "plate-1", "hole-1"]);

    const [boxMesh] = surfaceMeshes(state.shapeRecords.get("box-1")!.object);
    const [plateMesh] = surfaceMeshes(state.shapeRecords.get("plate-1")!.object);
    const [holeMesh] = surfaceMeshes(state.shapeRecords.get("hole-1")!.object);
    const plateMaterialBefore = plateMesh.material;
    const holeMaterialBefore = holeMesh.material;

    setShapeColorPreview(state, { ids: ["box-1", "plate-1", "hole-1"], color: "#ef4444" }, shapes);
    expect(materialColorsHex(boxMesh)).toEqual(["#ef4444"]);
    expect(plateMesh.material).toBe(plateMaterialBefore);
    expect(holeMesh.material).toBe(holeMaterialBefore);

    setShapeColorPreview(state, null, shapes);
    expect(materialColorsHex(boxMesh)).toEqual(["#3b82f6"]);
    expect(plateMesh.material).toBe(plateMaterialBefore);
    expect(holeMesh.material).toBe(holeMaterialBefore);
    disposeChildren(state.shapeLayer);
  });

  it("drops activeColorPreview when no visible colourable shape matches so unhiding later does not apply a stale preview", () => {
    const state = viewState();
    const hiddenBox = makeBox("hidden-1", "#3b82f6", { hidden: true });
    rebuildShapes(state, [hiddenBox], ["hidden-1"]);
    expect(state.shapeRecords.has("hidden-1")).toBe(false);

    setShapeColorPreview(state, { ids: ["hidden-1"], color: "#ef4444" }, [hiddenBox]);

    const shownBox = { ...hiddenBox, hidden: false };
    rebuildShapes(state, [shownBox], ["hidden-1"]);
    const [mesh] = surfaceMeshes(state.shapeRecords.get("hidden-1")!.object);
    expect(materialColorsHex(mesh)).toEqual(["#3b82f6"]);
    disposeChildren(state.shapeLayer);
  });

  it("has no dead activeColorPreview restore inside the useOfficialModifierRendering branch", () => {
    const src = readFileSync("apps/web/src/components/workplane/viewportShapeObjects.ts", "utf8");
    const branchStart = src.indexOf("if (useOfficialModifierRendering) {");
    const branchEnd = src.indexOf("const wasOfficial = state.officialShapeLayerActive;", branchStart);
    expect(branchStart).toBeGreaterThan(-1);
    expect(branchEnd).toBeGreaterThan(branchStart);
    const modifierBranch = src.slice(branchStart, branchEnd);
    expect(modifierBranch).toContain("activeColorPreview.delete(state)");
    expect(modifierBranch).not.toContain("activeColorPreview.get(state)");
  });

  it("previews and restores section-view cut caps in sync with hovered bodies, bundles, shared caps and capture suspension", () => {
    const shaded = (hex: string) => `#${new THREE.Color(hex).multiplyScalar(0.78).getHexString()}`;
    const makeCap = (color: string, ownerIds: string[]) => {
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(0.78) });
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
      mesh.name = "SectionCap";
      mesh.userData.sectionCapColor = color;
      mesh.userData.sectionCapOwnerIds = ownerIds;
      return mesh;
    };
    const capHex = (mesh: THREE.Mesh) => `#${(mesh.material as THREE.MeshBasicMaterial).color.getHexString()}`;

    const state = viewState();
    const box1 = makeBox("box-1", "#3b82f6");
    const box2 = makeBox("box-2", "#22c55e", { x: 30 });
    const bundle = canonicalizeShape({
      ...makeBox("bundle-1", "#888888", { x: 60 }),
      kind: "group",
      groupOperation: "bundle",
      multicolor: true,
      groupedShapes: [makeBox("b-a", "#3b82f6"), makeBox("b-b", "#facc15", { x: 25 })],
    } as WorkplaneShape);
    const shapes = [box1, box2, bundle];
    state.sectionPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 10);
    rebuildShapes(state, shapes, ["box-1"]);

    const cap1 = makeCap("#3b82f6", ["box-1"]);
    const cap2 = makeCap("#22c55e", ["box-2"]);
    const capShared = makeCap("#3b82f6", ["box-1", "box-2"]);
    const capBundleA = makeCap("#3b82f6", ["bundle-1"]);
    const capBundleB = makeCap("#facc15", ["bundle-1"]);
    const capGroup = new THREE.Group();
    capGroup.add(cap1, cap2, capShared, capBundleA, capBundleB);
    state.sectionCapGroup = capGroup;

    // Hovering only box-1 tints cap1, leaves cap2 and the shared (box-1 + box-2) cap untouched.
    setShapeColorPreview(state, { ids: ["box-1"], color: "#ef4444" }, shapes);
    expect(capHex(cap1)).toBe(shaded("#ef4444"));
    expect(capHex(cap2)).toBe(shaded("#22c55e"));
    expect(capHex(capShared)).toBe(shaded("#3b82f6"));

    // Capturing suspends section cap preview too, then restores it afterwards.
    const suspended = withColorPreviewSuspended(state, () => capHex(cap1));
    expect(suspended).toBe(shaded("#3b82f6"));
    expect(capHex(cap1)).toBe(shaded("#ef4444"));

    // Hovering both box-1 and box-2 tints cap1, cap2 and the shared cap.
    setShapeColorPreview(state, { ids: ["box-1", "box-2"], color: "#a855f7" }, shapes);
    expect(capHex(cap1)).toBe(shaded("#a855f7"));
    expect(capHex(cap2)).toBe(shaded("#a855f7"));
    expect(capHex(capShared)).toBe(shaded("#a855f7"));

    // Hovering a multicolor bundle tints all of its caps and restores each child's own colour on leave.
    setShapeColorPreview(state, { ids: ["bundle-1"], color: "#ef4444" }, shapes);
    expect(capHex(cap1)).toBe(shaded("#3b82f6"));
    expect(capHex(cap2)).toBe(shaded("#22c55e"));
    expect(capHex(capShared)).toBe(shaded("#3b82f6"));
    expect(capHex(capBundleA)).toBe(shaded("#ef4444"));
    expect(capHex(capBundleB)).toBe(shaded("#ef4444"));

    setShapeColorPreview(state, null, shapes);
    expect(capHex(capBundleA)).toBe(shaded("#3b82f6"));
    expect(capHex(capBundleB)).toBe(shaded("#facc15"));

    // Async section-cap arrival while a hover preview is already active immediately takes the preview colour.
    setShapeColorPreview(state, { ids: ["box-1"], color: "#22c55e" }, shapes);
    const lateCap = makeCap("#3b82f6", ["box-1"]);
    const lateGroup = new THREE.Group();
    lateGroup.add(lateCap);
    state.sectionCapGroup = lateGroup;
    expect(syncSectionCapColorPreview(state)).toBe(true);
    expect(capHex(lateCap)).toBe(shaded("#22c55e"));

    setShapeColorPreview(state, null, shapes);
    applySectionClipping(state, null);
    disposeChildren(state.shapeLayer);
  });

  it("preserves transparent finishes, section clipping planes, and FlushHatch overlay across swatch hovers and restores", () => {
    const state = viewState();
    const finishes = SHAPE_FINISHES;
    const boxes = finishes.map((finish, index) =>
      makeBox(`fin-${finish}`, "#3b82f6", { x: index * 20, transparent: true, finish }),
    );
    // Second box flush with the first (same top at y=20, touching at x=10) so FlushHatch builds an overlay.
    const flushNeighbor = makeBox("flush-neighbor", "#22c55e", { x: 20, z: 0 });
    const shapes = [...boxes, flushNeighbor];
    const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 10);
    rebuildShapes(state, shapes, [boxes[0].id]);
    applySectionClipping(state, plane);
    syncFlushHatchOverlay(state, true, [boxes[0].id]);
    const hatchBefore = state.flushHatchLayer.children[0];
    expect(hatchBefore).toBeTruthy();

    for (const box of boxes) {
      rebuildShapes(state, shapes, [box.id]);
      const [mesh] = surfaceMeshes(state.shapeRecords.get(box.id)!.object);
      const before = mesh.material as THREE.MeshStandardMaterial;
      expect(before.transparent).toBe(true);
      expect(before.opacity).toBeCloseTo(TRANSPARENT_SOLID_OPACITY, 5);
      expect(before.depthWrite).toBe(false);
      expect(before.clippingPlanes).toEqual([plane]);

      setShapeColorPreview(state, { ids: [box.id], color: "#ef4444" }, shapes);
      const during = mesh.material as THREE.MeshStandardMaterial;
      expect(`#${during.color.getHexString()}`).toBe("#ef4444");
      expect(during.transparent).toBe(true);
      expect(during.opacity).toBeCloseTo(TRANSPARENT_SOLID_OPACITY, 5);
      expect(during.depthWrite).toBe(false);
      expect(during.roughness).toBe(before.roughness);
      expect(during.metalness).toBe(before.metalness);
      expect(during.envMap).toBe(before.envMap);
      expect(during.polygonOffset).toBe(before.polygonOffset);
      expect(during.polygonOffsetUnits).toBe(before.polygonOffsetUnits);
      expect(during.clippingPlanes).toEqual([plane]);

      setShapeColorPreview(state, null, shapes);
      const after = mesh.material as THREE.MeshStandardMaterial;
      expect(after).toBe(before);
      expect(after.clippingPlanes).toEqual([plane]);
    }

    // FlushHatch overlay stays intact and cached across swatch hover cycles.
    syncFlushHatchOverlay(state, true, [boxes[0].id]);
    expect(state.flushHatchLayer.children[0]).toBe(hatchBefore);

    // Turning section clipping off clears clippingPlanes on cached preview materials too.
    applySectionClipping(state, null);
    for (const entry of sharedShapeMaterialCache.values()) {
      expect(entry.material.clippingPlanes).toBeNull();
    }
    disposeChildren(state.shapeLayer);
    disposeChildren(state.flushHatchLayer);
  });

  it("keeps active hover preview when an async group merge completes (onGroupDisplayReady) and restores vertex colours on leave", async () => {
    const state = viewState();
    const partA = makeBox("ag-a", "#d41721", { x: -5 });
    const partB = makeBox("ag-b", "#0098c7", { x: 5 });
    const built = await buildGroupedShapeFromSelection([partA, partB], 100_000);
    const plainGroup = canonicalizeShape({
      ...built.group!,
      id: "async-group-1",
      multicolor: true,
    });
    expect(plainGroup.importedMesh).toBeUndefined();

    let readyEvents = 0;
    const offReady = onGroupDisplayReady(() => {
      readyEvents += 1;
      rebuildShapes(state, [plainGroup], [plainGroup.id]);
    });
    vi.useFakeTimers();
    try {
      // Initial rebuild renders separate parts while the 250ms merge timer is pending.
      rebuildShapes(state, [plainGroup], [plainGroup.id]);
      const separateBefore = surfaceMeshes(state.shapeRecords.get(plainGroup.id)!.object);
      expect(separateBefore).toHaveLength(2);

      // User hovers green swatch while the group is still in separate-parts form.
      setShapeColorPreview(state, { ids: [plainGroup.id], color: "#22c55e" }, [plainGroup]);
      expect(materialColorsHex(separateBefore[0])).toEqual(["#22c55e"]);
      expect(materialColorsHex(separateBefore[1])).toEqual(["#22c55e"]);

      // Timer fires runGroupMerges -> onGroupDisplayReady -> rebuildShapes.
      vi.advanceTimersByTime(300);
      expect(readyEvents).toBe(1);
      const mergedMeshes = surfaceMeshes(state.shapeRecords.get(plainGroup.id)!.object);
      expect(mergedMeshes).toHaveLength(1);
      expect(mergedMeshes[0].geometry.getAttribute("color")).toBeTruthy();
      expect((mergedMeshes[0].material as THREE.MeshStandardMaterial).vertexColors).toBe(false);
      expect(materialColorsHex(mergedMeshes[0])).toEqual(["#22c55e"]);

      // Leaving restores multicolor vertex colours cleanly on the merged mesh.
      setShapeColorPreview(state, null, [plainGroup]);
      expect((mergedMeshes[0].material as THREE.MeshStandardMaterial).vertexColors).toBe(true);
    } finally {
      vi.useRealTimers();
      offReady();
      flushGroupDisplayMerges();
      disposeChildren(state.shapeLayer);
    }
  });

  it("caps shared material cache, balances refcounts, and allocates zero geometries or line materials across 300 distinct hovers", () => {
    const state = viewState();
    const plain = makeBox("soak-plain", "#3b82f6", { finish: "metal", transparent: true });
    const stroke = paintStrokeAt(makeBox("soak-paint", "#22c55e", { x: 30 }), { x: 0, y: 20, z: 0 }, { x: 0, y: 1, z: 0 }, { ...DEFAULT_PAINT_TOOL, mode: "fill", color: "#facc15" });
    const painted = { ...makeBox("soak-paint", "#22c55e", { x: 30 }), paint: [stroke!] };
    const bundle = canonicalizeShape({
      ...makeBox("soak-bundle", "#888888", { x: 60 }),
      kind: "group",
      groupOperation: "bundle",
      multicolor: true,
      groupedShapes: [makeBox("sb-1", "#3b82f6"), makeBox("sb-2", "#a855f7", { x: 25 })],
    } as WorkplaneShape);
    const shapes = [plain, painted, bundle];
    rebuildShapes(state, shapes, [plain.id, painted.id, bundle.id]);
    pruneUnusedSharedViewportResources();

    const totalUsers = () => Array.from(sharedShapeMaterialCache.values()).reduce((sum, entry) => sum + entry.users, 0);
    const usersBefore = totalUsers();
    const geomCountBefore = sharedShapeGeometryCache.size;
    const lineMatCountBefore = sharedLineMaterialCache.size;

    let maxCacheSize = sharedShapeMaterialCache.size;
    for (let i = 0; i < 300; i += 1) {
      const hex = `#${((i * 7919) & 0xffffff).toString(16).padStart(6, "0")}`;
      setShapeColorPreview(state, { ids: [plain.id, painted.id, bundle.id], color: hex }, shapes);
      if (sharedShapeMaterialCache.size > maxCacheSize) maxCacheSize = sharedShapeMaterialCache.size;
    }
    setShapeColorPreview(state, null, shapes);

    // LRU cap stays bounded at MAX_SHARED_SHAPE_MATERIALS (128), refcounts match baseline exactly,
    // and zero new geometries or line materials are created.
    expect(maxCacheSize).toBeLessThanOrEqual(128);
    expect(sharedShapeMaterialCache.size).toBeLessThanOrEqual(128);
    expect(totalUsers()).toBe(usersBefore);
    expect(sharedShapeGeometryCache.size).toBe(geomCountBefore);
    expect(sharedLineMaterialCache.size).toBe(lineMatCountBefore);

    // Disposing shapes and pruning leaves zero retained materials in the cache.
    disposeChildren(state.shapeLayer);
    pruneUnusedSharedViewportResources();
    expect(sharedShapeMaterialCache.size).toBe(0);
  });
});
