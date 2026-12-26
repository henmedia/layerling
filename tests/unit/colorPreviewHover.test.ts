import { readFileSync } from "node:fs";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  canPreviewColorOnShapes,
  isColorHoverPointer,
  onShapeColorPreview,
  previewShapeColor,
  shapeWithPreviewColor,
} from "@/lib/colorPreviewEvents";
import {
  flushGroupDisplayMerges,
  rebuildShapes,
  setShapeColorPreview,
  withColorPreviewSuspended,
} from "@/components/workplane/viewportShapeObjects";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { paintStrokeAt } from "@/lib/paintMesh";
import { DEFAULT_PAINT_TOOL } from "@/lib/paint";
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
const rulerAsset = toolbarShapeAssets.find((entry) => entry.kind === "ruler")!;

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

function makePaintedBox(id: string, baseColor: string, paintColor: string): WorkplaneShape {
  const base = makeBox(id, baseColor);
  const stroke = paintStrokeAt(base, { x: 0, y: 20, z: 0 }, { x: 0, y: 1, z: 0 }, { ...DEFAULT_PAINT_TOOL, mode: "fill", color: paintColor });
  expect(stroke).not.toBeNull();
  return { ...base, paint: [stroke!] };
}

function makeBundle(id: string, children: WorkplaneShape[], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    ...makeBox(id, "#888888"),
    kind: "group",
    groupOperation: "bundle",
    multicolor: true,
    groupedShapes: children,
    ...extra,
  } as WorkplaneShape);
}

function viewState(): ThreeState {
  return {
    scene: new THREE.Scene(),
    shapeLayer: new THREE.Group(),
    helperLayer: new THREE.Group(),
    shapeRecords: new Map(),
    sectionPlane: null,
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

describe("colour preview on swatch hover (Discussion #2917)", () => {
  it("notifies listeners and stops after unsubscribing", () => {
    const seen: Array<{ ids: readonly string[]; color: string } | null> = [];
    const off = onShapeColorPreview((preview) => seen.push(preview));
    previewShapeColor({ ids: ["a"], color: "#ef4444" });
    previewShapeColor(null);
    off();
    previewShapeColor({ ids: ["a"], color: "#22c55e" });
    expect(seen).toEqual([{ ids: ["a"], color: "#ef4444" }, null]);
  });

  it("allows mouse and hovering pen pointers only, ignoring touch and pressed drags", () => {
    expect(isColorHoverPointer({ pointerType: "mouse", buttons: 0 })).toBe(true);
    expect(isColorHoverPointer({ pointerType: "pen", buttons: 0 })).toBe(true);
    expect(isColorHoverPointer({ pointerType: "touch", buttons: 0 })).toBe(false);
    expect(isColorHoverPointer({ pointerType: "mouse", buttons: 1 })).toBe(false);
    expect(isColorHoverPointer({ pointerType: "pen", buttons: 1 })).toBe(false);
    expect(isColorHoverPointer({ pointerType: "", buttons: 0 })).toBe(false);
  });

  it("refuses preview when any targeted shape is locked or holds a shape lock", () => {
    const plain = makeBox("plain", "#3b82f6");
    const locked = makeBox("locked", "#3b82f6", { locked: true });
    const shapeLocked = makeBox("shape-locked", "#3b82f6", { shapeLocked: true });
    const bundleWithLocked = makeBundle("bundle-locked", [makeBox("b1", "#3b82f6"), makeBox("b2", "#22c55e", { shapeLocked: true })]);
    const shapes = [plain, locked, shapeLocked, bundleWithLocked];

    expect(canPreviewColorOnShapes(shapes, ["plain"])).toBe(true);
    expect(canPreviewColorOnShapes(shapes, ["locked"])).toBe(false);
    expect(canPreviewColorOnShapes(shapes, ["shape-locked"])).toBe(false);
    expect(canPreviewColorOnShapes(shapes, ["plain", "locked"])).toBe(false);
    expect(canPreviewColorOnShapes(shapes, ["plain", "shape-locked"])).toBe(false);
    expect(canPreviewColorOnShapes(shapes, ["bundle-locked"])).toBe(false);
    expect(canPreviewColorOnShapes(shapes, [])).toBe(false);
    expect(canPreviewColorOnShapes(shapes, ["missing"])).toBe(false);
  });

  it("matches the click result for plain solids, painted bodies, bundles, groups, holes and non-solids", () => {
    const plain = makeBox("plain", "#3b82f6");
    expect(shapeWithPreviewColor(plain, "#ef4444").color).toBe("#ef4444");

    const painted = makePaintedBox("painted", "#3b82f6", "#facc15");
    const previewPainted = shapeWithPreviewColor(painted, "#ef4444");
    expect(previewPainted.color).toBe("#ef4444");
    expect(previewPainted.paint).toBe(painted.paint);

    const bundle = makeBundle("bundle", [makeBox("c1", "#3b82f6"), makeBox("c2", "#22c55e")]);
    const previewBundle = shapeWithPreviewColor(bundle, "#ef4444");
    expect(previewBundle.color).toBe("#ef4444");
    expect(previewBundle.multicolor).toBe(false);
    expect(previewBundle.groupedShapes?.[0].color).toBe("#3b82f6");
    expect(previewBundle.groupedShapes?.[1].color).toBe("#22c55e");

    const hole = makeBox("hole", "#3b82f6", { hole: true });
    expect(shapeWithPreviewColor(hole, "#ef4444")).toBe(hole);

    const ruler = canonicalizeShape({ ...makeShapeFromAsset(rulerAsset, { x: 0, z: 0 }), id: "ruler" } as WorkplaneShape);
    expect(shapeWithPreviewColor(ruler, "#ef4444")).toBe(ruler);
  });

  it("swaps materials without rebuilding geometry on plain bodies and keeps record.shape unchanged", () => {
    const state = viewState();
    const box = makeBox("box-1", "#3b82f6");
    const other = makeBox("box-2", "#22c55e", { x: 30 });
    rebuildShapes(state, [box, other], ["box-1"]);

    const record1 = state.shapeRecords.get("box-1")!;
    const record2 = state.shapeRecords.get("box-2")!;
    const [mesh1] = surfaceMeshes(record1.object);
    const [mesh2] = surfaceMeshes(record2.object);
    const geomBefore = mesh1.geometry;

    setShapeColorPreview(state, { ids: ["box-1"], color: "#ef4444" }, [box, other]);
    expect(materialColorsHex(mesh1)).toEqual(["#ef4444"]);
    expect(materialColorsHex(mesh2)).toEqual(["#22c55e"]);
    expect(mesh1.geometry).toBe(geomBefore);
    expect(record1.shape).toBe(box);
    expect(record1.shape.color).toBe("#3b82f6");

    // Suspended capture sees the real colour, then restores the preview afterwards.
    const capturedColor = withColorPreviewSuspended(state, () => materialColorsHex(mesh1));
    expect(capturedColor).toEqual(["#3b82f6"]);
    expect(materialColorsHex(mesh1)).toEqual(["#ef4444"]);

    setShapeColorPreview(state, null, [box, other]);
    expect(materialColorsHex(mesh1)).toEqual(["#3b82f6"]);
    expect(mesh1.geometry).toBe(geomBefore);
  });

  it("previews painted bodies (unpainted faces change, painted faces stay) without geometry rebuild", () => {
    const state = viewState();
    const painted = makePaintedBox("painted-1", "#3b82f6", "#facc15");
    rebuildShapes(state, [painted], ["painted-1"]);

    const record = state.shapeRecords.get("painted-1")!;
    const [mesh] = surfaceMeshes(record.object);
    const geomBefore = mesh.geometry;
    expect(materialColorsHex(mesh)).toEqual(["#3b82f6", "#facc15"]);

    setShapeColorPreview(state, { ids: ["painted-1"], color: "#ef4444" }, [painted]);
    expect(materialColorsHex(mesh)).toEqual(["#ef4444", "#facc15"]);
    expect(mesh.geometry).toBe(geomBefore);

    setShapeColorPreview(state, null, [painted]);
    expect(materialColorsHex(mesh)).toEqual(["#3b82f6", "#facc15"]);
    expect(mesh.geometry).toBe(geomBefore);
  });

  it("previews multicolor bundles (including painted children) in one colour and restores without geometry rebuild", () => {
    const state = viewState();
    const childA = makePaintedBox("b-painted", "#3b82f6", "#facc15");
    const childB = makeBox("b-plain", "#22c55e", { x: 25 });
    const bundle = makeBundle("bundle-1", [childA, childB], { color: "#888888", multicolor: true });
    rebuildShapes(state, [bundle], ["bundle-1"]);

    const record = state.shapeRecords.get("bundle-1")!;
    const meshes = surfaceMeshes(record.object);
    expect(meshes).toHaveLength(2);
    const geomsBefore = meshes.map((m) => m.geometry);
    expect(materialColorsHex(meshes[0])).toEqual(["#3b82f6", "#facc15"]);
    expect(materialColorsHex(meshes[1])).toEqual(["#22c55e"]);

    // Clicking a colour on a bundle turns Multicolor off and makes every child solid in that colour.
    setShapeColorPreview(state, { ids: ["bundle-1"], color: "#ef4444" }, [bundle]);
    expect(materialColorsHex(meshes[0])).toEqual(["#ef4444"]);
    expect(materialColorsHex(meshes[1])).toEqual(["#ef4444"]);
    expect(meshes.map((m) => m.geometry)).toEqual(geomsBefore);

    // Leaving restores each child's own colour and painted faces.
    setShapeColorPreview(state, null, [bundle]);
    expect(materialColorsHex(meshes[0])).toEqual(["#3b82f6", "#facc15"]);
    expect(materialColorsHex(meshes[1])).toEqual(["#22c55e"]);
    expect(meshes.map((m) => m.geometry)).toEqual(geomsBefore);
  });

  it("previews multicolor cut groups by disabling vertexColors without rebuilding geometry", async () => {
    const state = viewState();
    const partA = makeBox("cut-a", "#d41721", { x: 0 });
    const partB = makeBox("cut-b", "#0098c7", { x: 8 });
    const hole = makeBox("cut-h", "#888888", { x: 4, hole: true, width: 6, depth: 6, height: 30 });
    const built = await buildGroupedShapeFromSelection([partA, partB, hole], 100_000);
    const cutGroup = canonicalizeShape({ ...built.group!, id: "cut-group-1", multicolor: true });
    rebuildShapes(state, [cutGroup], ["cut-group-1"]);
    flushGroupDisplayMerges();

    const record = state.shapeRecords.get("cut-group-1")!;
    const [mesh] = surfaceMeshes(record.object);
    const geomBefore = mesh.geometry;
    expect(geomBefore.getAttribute("color")).toBeTruthy();
    expect((mesh.material as THREE.MeshStandardMaterial).vertexColors).toBe(true);

    setShapeColorPreview(state, { ids: ["cut-group-1"], color: "#22c55e" }, [cutGroup]);
    expect(mesh.geometry).toBe(geomBefore);
    expect((mesh.material as THREE.MeshStandardMaterial).vertexColors).toBe(false);
    expect(materialColorsHex(mesh)).toEqual(["#22c55e"]);

    setShapeColorPreview(state, null, [cutGroup]);
    expect(mesh.geometry).toBe(geomBefore);
    expect((mesh.material as THREE.MeshStandardMaterial).vertexColors).toBe(true);
  });

  it("does not preview locked or shape-locked bodies even when targeted", () => {
    const state = viewState();
    const unlocked = makeBox("u-1", "#3b82f6");
    const shapeLocked = makeBox("l-1", "#22c55e", { x: 30, shapeLocked: true });
    rebuildShapes(state, [unlocked, shapeLocked], ["u-1", "l-1"]);

    const [meshU] = surfaceMeshes(state.shapeRecords.get("u-1")!.object);
    const [meshL] = surfaceMeshes(state.shapeRecords.get("l-1")!.object);

    setShapeColorPreview(state, { ids: ["u-1", "l-1"], color: "#ef4444" }, [unlocked, shapeLocked]);
    expect(materialColorsHex(meshU)).toEqual(["#3b82f6"]);
    expect(materialColorsHex(meshL)).toEqual(["#22c55e"]);
  });

  it("suspends colour preview in all canvas, thumbnail and MCP capture helpers", () => {
    const viewport = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8");
    const turnPictures = readFileSync("apps/web/src/components/workplane/turnPictures.ts", "utf8");
    const captureCanvas = viewport.slice(viewport.indexOf("window.layerlingCaptureCanvas ="), viewport.indexOf("const takeDesignPicture ="));
    const designPicture = viewport.slice(viewport.indexOf("const takeDesignPicture ="), viewport.indexOf("window.layerlingCaptureCanvasAsync ="));
    const captureView = viewport.slice(viewport.indexOf("window.layerlingCaptureView ="), viewport.indexOf("window.layerlingCaptureImage ="));
    const captureImage = viewport.slice(viewport.indexOf("window.layerlingCaptureImage ="), viewport.indexOf("perfRef.current.lastSample ="));
    const cleanImage = turnPictures.slice(turnPictures.indexOf("export function captureCleanImage"), turnPictures.indexOf("export function openTurnPictures"));

    expect(captureCanvas).toContain("withColorPreviewSuspended");
    expect(designPicture).toContain("withColorPreviewSuspended");
    expect(captureView).toContain("withColorPreviewSuspended");
    expect(captureImage).toContain("captureCleanImage(state, options)");
    expect(cleanImage).toContain("withColorPreviewSuspended");
  });
});
