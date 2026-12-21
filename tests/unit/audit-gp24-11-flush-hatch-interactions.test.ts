import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  FLUSH_HATCH_MAX_TRIANGLES_PER_BODY,
  collectShapeSurfaceMeshes,
  computeFlushHatch,
  type FlushHatchBodyInput,
} from "@/lib/flushHatch";
import {
  applySectionClipping,
  createShapeObject,
  syncFlushHatchOverlay,
  updateShapeObjectTransform,
} from "@/components/workplane/viewportShapeObjects";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { paintStrokeAt } from "@/lib/paintMesh";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function made(kind: string, patch: Partial<WorkplaneShape> = {}, id = kind): WorkplaneShape {
  const asset = [...toolbarShapeAssets, ...libraryShapeAssets].find((entry) => entry.kind === kind || entry.id === kind)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id, x: 0, z: 0, elevation: 0, ...patch } as WorkplaneShape);
}

function makeState(entries: Array<[string, WorkplaneShape, THREE.Group]>, sectionPlane: THREE.Plane | null = null): ThreeState {
  const scene = new THREE.Scene();
  const shapeLayer = new THREE.Group();
  const flushHatchLayer = new THREE.Group();
  flushHatchLayer.name = "FlushHatch";
  scene.add(shapeLayer, flushHatchLayer);
  const shapeRecords = new Map<string, { shape: WorkplaneShape; object: THREE.Group }>();
  for (const [id, shape, object] of entries) {
    shapeLayer.add(object);
    shapeRecords.set(id, { shape, object });
  }
  return {
    scene,
    shapeLayer,
    flushHatchLayer,
    shapeRecords,
    officialShapeLayerActive: false,
    sectionPlane,
    raycaster: new THREE.Raycaster(),
    needsRender: false,
    flushHatchLastSyncMs: 0,
    flushHatchLastDurationMs: 0,
  } as unknown as ThreeState;
}

function makeGuideSurfaceGroup(shape: WorkplaneShape): THREE.Group {
  // Mirrors createShapeObject's addMesh(BoxGeometry) for ruler / imagePlate without needing a browser Canvas/Image DOM.
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(shape.width ?? shape.size, shape.height, shape.depth ?? shape.size),
    new THREE.MeshBasicMaterial(),
  );
  mesh.userData.shapeSurface = true;
  group.add(mesh);
  updateShapeObjectTransform(group, shape);
  return group;
}

describe("Audit gp24-11: flush hatch skips previewOnly ghosts and non-solid guides", () => {
  it("does not hatch a selected body against a previewOnly shape (e.g. intersect or clearance preview)", () => {
    const solid = made("box", { width: 20, depth: 20, height: 10 }, "solid");
    const preview = made("box", { width: 10, depth: 10, height: 10, previewOnly: true }, "intersect-preview");
    const state = makeState([
      ["solid", solid, createShapeObject(solid, true)],
      ["intersect-preview", preview, createShapeObject(preview, false)],
    ]);

    syncFlushHatchOverlay(state, true, ["solid"], false);
    expect(state.flushHatchLayer.children).toHaveLength(0);
    syncFlushHatchOverlay(state, true, ["intersect-preview"], false);
    expect(state.flushHatchLayer.children).toHaveLength(0);
  });

  it("does not hatch a selected body against a 3D ruler or reference imagePlate", () => {
    const solid = made("box", { width: 20, depth: 20, height: 10 }, "solid");
    const ruler = made("ruler", { width: 100, depth: 20, height: 0.2 }, "ruler");
    const refImage = made("box", {
      width: 40,
      depth: 40,
      height: 0.2,
      imagePlate: { dataUrl: "data:image/png;base64,iVBORw0KGgo=", opacity: 0.7 },
    } as Partial<WorkplaneShape>, "ref-image");

    const stateRuler = makeState([
      ["solid", solid, createShapeObject(solid, true)],
      ["ruler", ruler, makeGuideSurfaceGroup(ruler)],
    ]);
    syncFlushHatchOverlay(stateRuler, true, ["solid"], false);
    expect(stateRuler.flushHatchLayer.children).toHaveLength(0);
    syncFlushHatchOverlay(stateRuler, true, ["ruler"], false);
    expect(stateRuler.flushHatchLayer.children).toHaveLength(0);

    const stateImage = makeState([
      ["solid", solid, createShapeObject(solid, true)],
      ["ref-image", refImage, makeGuideSurfaceGroup(refImage)],
    ]);
    syncFlushHatchOverlay(stateImage, true, ["solid"], false);
    expect(stateImage.flushHatchLayer.children).toHaveLength(0);
    syncFlushHatchOverlay(stateImage, true, ["ref-image"], false);
    expect(stateImage.flushHatchLayer.children).toHaveLength(0);
  });

  it("still hatches real flush pairs across holes, transparent solids, painted mirrored bodies, groups, section clipping, and >20k meshes", () => {
    // 1. Solid + flush hole and transparent solid
    const solid = made("box", { width: 20, depth: 20, height: 10 }, "solid");
    const hole = made("box", { width: 10, depth: 10, height: 8, elevation: 2, hole: true }, "hole");
    const transparent = made("box", { width: 10, depth: 10, height: 8, elevation: 2, transparent: true }, "trans");

    const stateHole = makeState([
      ["solid", solid, createShapeObject(solid, true)],
      ["hole", hole, createShapeObject(hole, false)],
    ]);
    syncFlushHatchOverlay(stateHole, true, ["solid"], false);
    expect(stateHole.flushHatchLayer.children).toHaveLength(1);

    const stateTrans = makeState([
      ["solid", solid, createShapeObject(solid, true)],
      ["trans", transparent, createShapeObject(transparent, false)],
    ]);
    syncFlushHatchOverlay(stateTrans, true, ["solid"], false);
    expect(stateTrans.flushHatchLayer.children).toHaveLength(1);

    // 2. Asymmetric painted body mirrored across X swaps flush side cleanly
    const wedge = made("wedge", { width: 20, depth: 20, height: 10 }, "wedge");
    const stroke = paintStrokeAt(wedge, { x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }, {
      mode: "fill", color: "#ff0000", angle: 30, diameter: 6, ball: false, band: 2, erase: false,
    });
    expect(stroke).not.toBeNull();
    const painted = { ...wedge, paintStrokes: [stroke!] };
    const paintedMirrored = { ...painted, id: "wedge-m", mirrorX: true };
    const leftBox = made("box", { width: 10, depth: 20, height: 10, x: -15 }, "left");
    const rightBox = made("box", { width: 10, depth: 20, height: 10, x: 15 }, "right");
    const leftMeshes = collectShapeSurfaceMeshes(createShapeObject(leftBox, false));
    const rightMeshes = collectShapeSurfaceMeshes(createShapeObject(rightBox, false));
    const pMeshes = collectShapeSurfaceMeshes(createShapeObject(painted, true));
    const pmMeshes = collectShapeSurfaceMeshes(createShapeObject(paintedMirrored, true));

    const areaPLeft = computeFlushHatch([{ id: "wedge", meshes: pMeshes }, { id: "left", meshes: leftMeshes }], ["wedge"]).overlapArea;
    const areaPRight = computeFlushHatch([{ id: "wedge", meshes: pMeshes }, { id: "right", meshes: rightMeshes }], ["wedge"]).overlapArea;
    const areaMLeft = computeFlushHatch([{ id: "wedge-m", meshes: pmMeshes }, { id: "left", meshes: leftMeshes }], ["wedge-m"]).overlapArea;
    const areaMRight = computeFlushHatch([{ id: "wedge-m", meshes: pmMeshes }, { id: "right", meshes: rightMeshes }], ["wedge-m"]).overlapArea;
    expect(areaMLeft).toBeCloseTo(areaPRight, 1);
    expect(areaMRight).toBeCloseTo(areaPLeft, 1);

    // 3. Stretched & mirrored bundle + updateShapeObjectTransform on frozen object
    const c1 = made("box", { width: 20, depth: 20, height: 20, x: -10 }, "c1");
    const c2 = made("box", { width: 20, depth: 20, height: 10, x: 10 }, "c2");
    const bundle = canonicalizeShape({
      ...made("box", { width: 40, depth: 20, height: 20 }, "bundle"),
      groupOperation: "bundle",
      groupedShapes: [c1, c2],
    } as WorkplaneShape);
    const stretchedMirrored = { ...bundle, id: "bundle-m", height: 30, mirrorX: true };
    const obm = createShapeObject(stretchedMirrored, true);
    const probeRight = createShapeObject(made("box", { width: 10, depth: 10, height: 30, x: 10 }, "pr"), false);
    const bundleRes = computeFlushHatch([
      { id: "bundle-m", meshes: collectShapeSurfaceMeshes(obm) },
      { id: "pr", meshes: collectShapeSurfaceMeshes(probeRight) },
    ], ["bundle-m"]);
    expect(bundleRes.overlapArea).toBeCloseTo(200, 1);

    // Frozen transform update reflects mirror + move
    const movedObj = createShapeObject(made("box", { width: 10, depth: 10, height: 8, x: 80, elevation: 2 }, "m"), false);
    updateShapeObjectTransform(movedObj, made("box", { width: 10, depth: 10, height: 8, x: 0, elevation: 2, mirrorX: true }, "m"));
    const afterMove = computeFlushHatch([
      { id: "solid", meshes: collectShapeSurfaceMeshes(createShapeObject(solid, true)) },
      { id: "m", meshes: collectShapeSurfaceMeshes(movedObj) },
    ], ["solid"]);
    expect(afterMove.overlapArea).toBeCloseTo(100, 1);

    // 4. Section clipping propagates to FlushHatch on create and toggle off
    const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 5);
    const stateSec = makeState([
      ["solid", solid, createShapeObject(solid, true)],
      ["hole", hole, createShapeObject(hole, false)],
    ], plane);
    syncFlushHatchOverlay(stateSec, true, ["solid"], false);
    const mat = (stateSec.flushHatchLayer.children[0].children[0] as THREE.Mesh).material as THREE.Material;
    expect(mat.clippingPlanes).toEqual([plane]);
    applySectionClipping(stateSec, null);
    expect(mat.clippingPlanes).toBeNull();

    // 5. Dense mesh > 20,000 triangles (single or multi-mesh) is skipped without blocking companion pairs; repeated calls are bit-identical
    const denseGeo = new THREE.BufferGeometry();
    denseGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((FLUSH_HATCH_MAX_TRIANGLES_PER_BODY + 1) * 9), 3));
    const denseBody: FlushHatchBodyInput = { id: "dense", meshes: [{ geometry: denseGeo, matrixWorld: new THREE.Matrix4() }] };
    const sMeshes = collectShapeSurfaceMeshes(createShapeObject(solid, true));
    const hMeshes = collectShapeSurfaceMeshes(createShapeObject(hole, false));
    const run1 = computeFlushHatch([denseBody, { id: "solid", meshes: sMeshes }, { id: "hole", meshes: hMeshes }], ["dense", "solid"]);
    const run2 = computeFlushHatch([denseBody, { id: "solid", meshes: sMeshes }, { id: "hole", meshes: hMeshes }], ["dense", "solid"]);
    expect(run1.skippedBodyIds).toEqual(["dense"]);
    expect(run1.overlapArea).toBeCloseTo(100, 1);
    expect(Array.from(run2.positions)).toEqual(Array.from(run1.positions));
    expect(Array.from(run2.uvs)).toEqual(Array.from(run1.uvs));
  });
});
