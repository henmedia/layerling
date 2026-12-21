import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  applySectionClipping,
  rebuildShapes,
  setShapeColorPreview,
  syncSectionCapColorPreview,
  withColorPreviewSuspended,
} from "@/components/workplane/viewportShapeObjects";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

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
  });
});
