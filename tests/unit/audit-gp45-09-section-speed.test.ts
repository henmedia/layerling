import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { sectionCapMaterial, sectionHatchTexture } from "@/lib/sectionCaps";
import { sliceMeshContours, type SectionMesh } from "@/lib/sectionSvg";
import { clearRegisteredSessionCaches } from "@/lib/sessionCacheRelease";
import { rebuildShapes, setShapeColorPreview, syncSectionCapColorPreview, applySectionClipping } from "@/components/workplane/viewportShapeObjects";
import { disposeChildren, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function bufferGeometryToSectionMesh(geometry: THREE.BufferGeometry): SectionMesh {
  const pos = geometry.getAttribute("position");
  const vertices: Array<[number, number, number]> = [];
  for (let i = 0; i < pos.count; i += 1) vertices.push([pos.getX(i), pos.getY(i), pos.getZ(i)]);
  const faces: Array<[number, number, number]> = [];
  const idx = geometry.getIndex();
  if (idx) {
    for (let i = 0; i < idx.count; i += 3) faces.push([idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)]);
  } else {
    for (let i = 0; i < pos.count; i += 3) faces.push([i, i + 1, i + 2]);
  }
  geometry.dispose();
  return { vertices, faces };
}

function makeBox(id: string, color: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "box",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    color,
    ...extra,
  } as WorkplaneShape);
}

describe("Audit gp45-09: fast section slicing and cached section-cap materials", () => {
  it("slices closed, open, and out-of-bounds meshes identically across axes and offsets", () => {
    const sphere = bufferGeometryToSectionMesh(new THREE.SphereGeometry(10, 24, 16));
    const torus = bufferGeometryToSectionMesh(new THREE.TorusGeometry(10, 3, 12, 24));
    const openSheet: SectionMesh = {
      vertices: [[-10, 0, -5], [10, 0, -5], [10, 10, -5], [-10, 10, -5]],
      faces: [[0, 1, 2], [0, 2, 3]],
    };

    // Out-of-bounds offsets (including exact min and above max) return empty loops.
    expect(sliceMeshContours(sphere, "y", -10)).toEqual([]);
    expect(sliceMeshContours(sphere, "y", -15)).toEqual([]);
    expect(sliceMeshContours(sphere, "y", 10.001)).toEqual([]);
    expect(sliceMeshContours(torus, "z", -3)).toEqual([]);
    expect(sliceMeshContours(torus, "z", 3.1)).toEqual([]);

    // Mid-cuts produce closed loops with expected count and symmetry.
    const sphereMid = sliceMeshContours(sphere, "y", 0);
    expect(sphereMid).toHaveLength(1);
    expect(sphereMid[0].closed).toBe(true);
    expect(sphereMid[0].points.length).toBeGreaterThanOrEqual(12);

    const torusMid = sliceMeshContours(torus, "z", 0);
    expect(torusMid).toHaveLength(2);
    expect(torusMid.every((l) => l.closed)).toBe(true);

    // Open mesh produces a single open polyline in triangle winding direction.
    const openCut = sliceMeshContours(openSheet, "y", 5);
    expect(openCut).toHaveLength(1);
    expect(openCut[0].closed).toBe(false);
    expect(openCut[0].points).toEqual([{ u: 10, v: -5 }, { u: -10, v: -5 }]);
  });

  it("reuses cached section-cap materials across rebuilds and swaps cleanly on hover preview", () => {
    clearRegisteredSessionCaches();
    const hatch = sectionHatchTexture();
    const m1 = sectionCapMaterial("#3b82f6", hatch, false, 0.45);
    const m2 = sectionCapMaterial("#3b82f6", hatch, false, 0.45);
    const mPlain = sectionCapMaterial("#3b82f6", null, false, 0.45);
    const mSeeThrough = sectionCapMaterial("#3b82f6", hatch, true, 0.45);
    expect(m1).toBe(m2);
    expect(m1.userData.cached).toBe(true);
    expect(mPlain).not.toBe(m1);
    expect(mSeeThrough).not.toBe(m1);
    expect(mSeeThrough.transparent).toBe(true);

    // Two caps sharing the same base material: hovering one swaps only its material without tinting the other.
    const state = {
      scene: new THREE.Scene(),
      shapeLayer: new THREE.Group(),
      helperLayer: new THREE.Group(),
      splitLayer: new THREE.Group(),
      transformGuideLayer: new THREE.Group(),
      moveDimensionLayer: new THREE.Group(),
      originDimensionLayer: new THREE.Group(),
      cornerRulerLayer: new THREE.Group(),
      modifierLayer: new THREE.Group(),
      flushHatchLayer: new THREE.Group(),
      workplaneLayer: new THREE.Group(),
      workplanePreviewLayer: new THREE.Group(),
      shapeRecords: new Map(),
      officialShapeLayerActive: false,
      raycaster: new THREE.Raycaster(),
      needsRender: false,
      sectionCapGroup: null,
    } as unknown as ThreeState;

    const box1 = makeBox("b1", "#3b82f6");
    const box2 = makeBox("b2", "#3b82f6", { x: 30 });
    rebuildShapes(state, [box1, box2], ["b1"]);

    const cap1 = new THREE.Mesh(new THREE.BufferGeometry(), m1);
    cap1.name = "SectionCap";
    cap1.userData.sectionCapColor = "#3b82f6";
    cap1.userData.sectionCapOwnerIds = ["b1"];
    const cap2 = new THREE.Mesh(new THREE.BufferGeometry(), m1);
    cap2.name = "SectionCap";
    cap2.userData.sectionCapColor = "#3b82f6";
    cap2.userData.sectionCapOwnerIds = ["b2"];
    const capGroup = new THREE.Group();
    capGroup.add(cap1, cap2);
    state.sectionCapGroup = capGroup;

    setShapeColorPreview(state, { ids: ["b1"], color: "#ef4444" }, [box1, box2]);
    expect(cap1.material).not.toBe(m1);
    expect(cap2.material).toBe(m1);
    expect((cap1.material as THREE.MeshBasicMaterial).color.getHexString()).toBe(new THREE.Color("#ef4444").multiplyScalar(0.78).getHexString());
    expect((cap2.material as THREE.MeshBasicMaterial).color.getHexString()).toBe(new THREE.Color("#3b82f6").multiplyScalar(0.78).getHexString());

    setShapeColorPreview(state, null, [box1, box2]);
    expect(syncSectionCapColorPreview(state)).toBe(false);
    expect(cap1.material).toBe(m1);

    applySectionClipping(state, null);
    disposeChildren(state.shapeLayer);
    cap1.geometry.dispose();
    cap2.geometry.dispose();
    clearRegisteredSessionCaches();
  });
});
