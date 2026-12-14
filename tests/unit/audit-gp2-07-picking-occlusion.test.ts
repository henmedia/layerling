import * as THREE from "three";
import { acceleratedRaycast, computeBoundsTree } from "three-mesh-bvh";
import { describe, expect, it, vi } from "vitest";
import { modifierEdgePointHidden, pickCadFace, shapeGeometryTouchesScreenRect } from "@/components/WorkplaneViewport";
import { RENDER_LAYER_SHAPES, wallRaySkip } from "@/components/workplane/viewportPicking";
import { pickModelTapeCandidate, pickTapeSelectionFirst, tapeCentresNear } from "@/components/workplane/viewportTape";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import type { CadFacePick } from "@/lib/cadFacePick";
import type { WorkplaneShape } from "@/types/layerling";

function makeBoxGroup(
  shape: WorkplaneShape,
  material: THREE.Material,
  withBvh = false,
): THREE.Group {
  const group = new THREE.Group();
  group.userData.shapeId = shape.id;
  group.userData.tapeDimensions = [shape.width ?? shape.size, shape.height, shape.depth ?? shape.size];
  group.position.set(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
  const geometry = new THREE.BoxGeometry(shape.width ?? shape.size, shape.height, shape.depth ?? shape.size);
  if (withBvh) {
    computeBoundsTree.call(geometry);
  }
  const mesh = new THREE.Mesh(geometry, material);
  if (withBvh) {
    mesh.raycast = acceleratedRaycast;
  }
  mesh.userData.shapeId = shape.id;
  mesh.layers.enable(RENDER_LAYER_SHAPES);
  group.add(mesh);
  group.updateMatrixWorld(true);
  return group;
}

function makeState(shapes: Array<{ shape: WorkplaneShape; object: THREE.Object3D }>, width = 800, height = 600) {
  const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 6000);
  camera.position.set(0, 10, 120);
  camera.lookAt(0, 10, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();

  const shapeLayer = new THREE.Group();
  const shapeRecords = new Map<string, { shape: WorkplaneShape; object: THREE.Object3D }>();
  for (const entry of shapes) {
    shapeLayer.add(entry.object);
    shapeRecords.set(entry.shape.id, entry);
  }
  shapeLayer.updateMatrixWorld(true);

  const getBoundingClientRect = vi.fn(() => ({ left: 0, top: 0, width, height }));
  const raycaster = new THREE.Raycaster() as THREE.Raycaster & { firstHitOnly?: boolean };
  raycaster.firstHitOnly = true;

  const state = {
    camera,
    renderer: {
      domElement: { getBoundingClientRect },
      getSize: (v: THREE.Vector2) => v.set(width, height),
    },
    scene: new THREE.Scene(),
    shapeLayer,
    shapeRecords,
    cadFaceLayer: new THREE.Group(),
    raycaster,
    pointer: new THREE.Vector2(),
    sectionPlane: null as THREE.Plane | null,
    officialShapeLayerActive: false,
    officialShapes: null,
  } as unknown as ThreeState;

  return { state, getBoundingClientRect, raycaster };
}

describe("audit gp2-07: picking, occlusion, and marquee visibility alignment", () => {
  it("modifierEdgePointHidden ignores see-through depthWrite:false bodies and locked image plates while blocking behind opaque bodies", () => {
    const backShape: WorkplaneShape = { id: "back", name: "Back", kind: "box", color: "#47a", x: 0, z: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0 };
    const frontGlass: WorkplaneShape = { id: "glass", name: "Glass", kind: "box", color: "#9cf", x: 0, z: 30, size: 30, width: 30, depth: 10, height: 30, rotation: 0, transparent: true };
    const lockedPlate: WorkplaneShape = { id: "img", name: "Image", kind: "box", color: "#fff", x: 0, z: 45, size: 40, width: 40, depth: 1, height: 30, rotation: 0, imagePlate: { assetId: "a1", aspectRatio: 1, opacity: 1 }, locked: true };

    const backObj = makeBoxGroup(backShape, new THREE.MeshStandardMaterial({ depthWrite: true }));
    const glassMat = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.42, depthWrite: false });
    const glassObj = makeBoxGroup(frontGlass, glassMat);
    const imgObj = makeBoxGroup(lockedPlate, new THREE.MeshBasicMaterial({ depthWrite: true }));

    const { state } = makeState([
      { shape: backShape, object: backObj },
      { shape: frontGlass, object: glassObj },
      { shape: lockedPlate, object: imgObj },
    ]);

    // Front edge of backShape at (0, 10, 10) is visible through see-through glass and locked image plate.
    expect(modifierEdgePointHidden(state, new THREE.Vector3(0, 10, 10))).toBe(false);

    // Making frontGlass opaque (depthWrite: true) hides the edge behind it.
    glassMat.depthWrite = true;
    expect(modifierEdgePointHidden(state, new THREE.Vector3(0, 10, 10))).toBe(true);
  });

  it("pickCadFace is not blocked by see-through depthWrite:false bodies or locked image plates", () => {
    const targetShape: WorkplaneShape = { id: "target", name: "Target", kind: "box", color: "#47a", x: 0, z: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0 };
    const frontGlass: WorkplaneShape = { id: "glass", name: "Glass", kind: "box", color: "#9cf", x: 0, z: 30, size: 30, width: 30, depth: 10, height: 30, rotation: 0, transparent: true };

    const targetObj = makeBoxGroup(targetShape, new THREE.MeshStandardMaterial({ depthWrite: true }));
    const glassMat = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.42, depthWrite: false });
    const glassObj = makeBoxGroup(frontGlass, glassMat);
    const { state } = makeState([
      { shape: targetShape, object: targetObj },
      { shape: frontGlass, object: glassObj },
    ]);

    // Build a single quad facing +Z at z = 10 on targetShape (centered at screen center (400, 300)).
    const pick: CadFacePick = {
      shapeId: "target",
      positions: new Float32Array([
        -10, 0, 10,  10, 0, 10,  10, 20, 10,
        -10, 0, 10,  10, 20, 10, -10, 20, 10,
      ]),
      indices: new Uint32Array([0, 1, 2, 3, 4, 5]),
      triangleFaces: new Int32Array([7, 7]),
      faces: new Map([[7, { triangles: [0, 1] }]]) as unknown as CadFacePick["faces"],
    };

    expect(pickCadFace(state, pick, 400, 300)).toBe(7);
    glassMat.depthWrite = true;
    expect(pickCadFace(state, pick, 400, 300)).toBeNull();
  });

  it("pickModelTapeCandidate respects foreground occlusion on surface hits and disables BVH firstHitOnly under sectionPlane", () => {
    const backSelected: WorkplaneShape = { id: "selected-back", name: "Back", kind: "box", color: "#47a", x: 0, z: 0, size: 30, width: 30, depth: 20, height: 30, rotation: 0 };
    const frontUnselected: WorkplaneShape = { id: "front-other", name: "Front", kind: "box", color: "#e63", x: 0, z: 35, size: 30, width: 30, depth: 20, height: 30, rotation: 0 };

    const backObj = makeBoxGroup(backSelected, new THREE.MeshStandardMaterial({ transparent: false, side: THREE.DoubleSide }), true);
    const frontObj = makeBoxGroup(frontUnselected, new THREE.MeshStandardMaterial({ transparent: false, side: THREE.DoubleSide }), true);
    const { state, raycaster } = makeState([
      { shape: backSelected, object: backObj },
      { shape: frontUnselected, object: frontObj },
    ]);

    // Clicking screen center (400, 300) hits frontUnselected; pickTapeSelectionFirst (skipHidden = true) must NOT pick backSelected through frontUnselected!
    const picked = pickTapeSelectionFirst(
      ["selected-back"],
      ["selected-back", "front-other"],
      (ids) => ({ candidate: pickModelTapeCandidate(state, ids, 400, 300, null, null, false, true) }),
    );
    expect(picked.candidate?.attachment?.shapeId).toBe("front-other");

    // Section plane slicing away z > 35 (cuts front face of frontUnselected at z = 45, exposing back interior wall at z = 25)
    // while raycaster.firstHitOnly is true: both pickModelTapeCandidate and tapeCentresNear must find the interior wall!
    state.sectionPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 35);
    raycaster.firstHitOnly = true;
    const sectionedSurface = pickModelTapeCandidate(state, ["front-other"], 400, 300);
    expect(sectionedSurface).not.toBeNull();
    expect(sectionedSurface!.z).toBeCloseTo(25, 2);

    const sectionedCentres = tapeCentresNear(state, ["front-other"], 400, 300);
    expect(sectionedCentres.offers.some((c) => c.kind === "face" && Math.abs(c.z - 25) < 0.1)).toBe(true);
  });

  it("shapeGeometryTouchesScreenRect caches screen size, skips hidden branches, clips section-cut triangles, and wallRaySkip skips previewOnly", () => {
    const wideShape: WorkplaneShape = { id: "wide", name: "Wide", kind: "box", color: "#47a", x: 0, z: 0, size: 80, width: 80, depth: 20, height: 20, rotation: 0 };
    const wideObj = makeBoxGroup(wideShape, new THREE.MeshStandardMaterial());
    const { state, getBoundingClientRect } = makeState([{ shape: wideShape, object: wideObj }]);

    // Right half of wideShape (x > 0) projects to screen x > 400.
    const rightMarquee = { left: 460, top: 250, right: 520, bottom: 350 };
    expect(shapeGeometryTouchesScreenRect(state, "wide", rightMarquee)).toBe(true);

    // Cut away everything with x > 0 (`normal = (-1, 0, 0), constant = 0` keeps x <= 0 only):
    // marquee over cut-away right side (x > 400) must no longer select wideShape, while left side still does!
    state.sectionPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
    expect(shapeGeometryTouchesScreenRect(state, "wide", rightMarquee)).toBe(false);
    expect(shapeGeometryTouchesScreenRect(state, "wide", { left: 280, top: 250, right: 340, bottom: 350 })).toBe(true);

    // viewScreenSize cached getBoundingClientRect across all 3 calls instead of calling it per marquee move.
    expect(getBoundingClientRect).toHaveBeenCalledTimes(1);

    // Hidden intermediate group is skipped via traverseVisible.
    wideObj.children[0].visible = false;
    expect(shapeGeometryTouchesScreenRect(state, "wide", { left: 280, top: 250, right: 340, bottom: 350 })).toBeNull();

    // wallRaySkip skips previewOnly shapes in addition to hidden shapes.
    const skip = wallRaySkip(
      [
        wideShape,
        { ...wideShape, id: "preview", previewOnly: true },
        { ...wideShape, id: "hidden", hidden: true },
      ],
      new Set(),
    );
    expect(skip.has("preview")).toBe(true);
    expect(skip.has("hidden")).toBe(true);
    expect(skip.has("wide")).toBe(false);
  });
});
