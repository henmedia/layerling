import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  rebuildShapes,
  setShapeColorPreview,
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
});
