// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  applySectionClipping,
  createShapeObject,
  drawnForTextureLook,
  firstShapeById,
  groupChildAppearance,
  rulerMarkSizePatch,
  setTextureLookShape,
  syncShapeObjectAppearance,
} from "@/components/workplane/viewportShapeObjects";
import { cameraSideOfPlane, splitSeeThroughAtPlate } from "@/components/workplane/renderFrame";
import { protractorFaceNormalWorld, type ProtractorFace } from "@/components/workplane/viewportProtractor";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import type { WorkplaneShape } from "@/types/layerling";

// Round 31 (Antigravity), fork C: the 3D view's picking, plates, ruler, layer view, protractor and paint lasso.

const base = { name: "part", color: "#d41721", x: 0, z: 0, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0 };
const shape = (overrides: Partial<WorkplaneShape>) => ({ ...base, id: "s", kind: "box", size: 20, width: 20, depth: 20, height: 20, ...overrides }) as WorkplaneShape;

afterEach(() => {
  setTextureLookShape(null);
});

describe("19: section view picks every hit", () => {
  it("turns firstHitOnly off while the plane is on and back on without it", () => {
    const raycaster = new THREE.Raycaster() as THREE.Raycaster & { firstHitOnly?: boolean };
    raycaster.firstHitOnly = true;
    const state = { raycaster, shapeLayer: new THREE.Group(), scene: new THREE.Scene(), cadFaceLayer: null, sectionPlane: null, needsRender: false } as unknown as ThreeState;
    applySectionClipping(state, new THREE.Plane(new THREE.Vector3(0, -1, 0), 5));
    expect(raycaster.firstHitOnly).toBe(false);
    applySectionClipping(state, null);
    expect(raycaster.firstHitOnly).toBe(true);
  });
});

describe("22: the ruler", () => {
  it("keeps its six materials (scale on top) when its colour changes", () => {
    const ruler = shape({ id: "r", kind: "ruler", width: 120, depth: 20, height: 3, size: 120 });
    const object = createShapeObject(ruler, false, () => undefined);
    const surface = object.children.find((child): child is THREE.Mesh => child instanceof THREE.Mesh && Boolean(child.userData.shapeSurface))!;
    expect(Array.isArray(surface.material)).toBe(true);
    syncShapeObjectAppearance(object, { ...ruler, color: "#2266aa" }, false, true);
    expect(Array.isArray(surface.material) && surface.material.length).toBe(6);
  });

  it("a width typed at a ruler's mark keeps a cylinder round", () => {
    const cylinder = shape({ kind: "cylinder", width: 20, depth: 20, size: 20 });
    const patch = rulerMarkSizePatch(cylinder, "width", 30);
    expect(patch.width).toBeCloseTo(30, 9);
    expect(patch.depth).toBeCloseTo(30, 9);
  });

  it("a box's width alone changes its width", () => {
    const patch = rulerMarkSizePatch(shape({ width: 20, depth: 10, size: 20 }), "width", 40);
    expect(patch.width).toBeCloseTo(40, 9);
    expect(patch.depth ?? 10).toBeCloseTo(10, 9);
  });
});

describe("23: plate side and see-through bodies with several materials", () => {
  it("a flat camera's side comes from where it looks, not from its position", () => {
    const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, -1000, 1000);
    // Looking down, but standing below a plate raised to y = 50.
    camera.position.set(0, 20, 0);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    expect(cameraSideOfPlane(camera, new THREE.Vector3(0, 50, 0), new THREE.Vector3(0, 1, 0))).toBe(1);
    const perspective = new THREE.PerspectiveCamera();
    perspective.position.set(0, 20, 0);
    perspective.lookAt(0, 0, 0);
    perspective.updateMatrixWorld();
    expect(cameraSideOfPlane(perspective, new THREE.Vector3(0, 50, 0), new THREE.Vector3(0, 1, 0))).toBe(-1);
  });

  it("splits a see-through body with an array of materials at the plate", () => {
    const scene = new THREE.Scene();
    const shapeLayer = new THREE.Group();
    scene.add(shapeLayer);
    const a = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.4 });
    const b = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.4 });
    const geometry = new THREE.BoxGeometry(10, 10, 10);
    geometry.addGroup(0, 18, 0);
    geometry.addGroup(18, 18, 1);
    const mesh = new THREE.Mesh(geometry, [a, b]);
    shapeLayer.add(mesh);
    scene.updateMatrixWorld(true);
    const plate = new THREE.Object3D();
    plate.rotation.x = -Math.PI / 2;
    plate.updateMatrixWorld(true);
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(0, 50, 0);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const undo = splitSeeThroughAtPlate({ scene, camera, shapeLayer, sectionPlane: null }, plate);
    expect(a.clippingPlanes?.length).toBe(1);
    expect(b.clippingPlanes?.length).toBe(1);
    const half = scene.children.find((child) => child !== shapeLayer) as THREE.Mesh | undefined;
    expect(half && Array.isArray(half.material) && half.material.length).toBe(2);
    undo();
    expect(a.clippingPlanes).toBeNull();
  });
});

describe("27: protractor and texture look", () => {
  it("a wedge's slope reads its new angle after the body was made taller", () => {
    const object = new THREE.Group();
    object.userData.tapeDimensions = [20, 40, 20];
    object.updateMatrixWorld(true);
    const state = { shapeRecords: new Map([["w", { object }]]) } as unknown as ThreeState;
    // Clicked at 20 x 20 x 20: the slope's normal at 45 degrees.
    const n = 1 / Math.SQRT2;
    const face: ProtractorFace = { point: { id: "p", x: 0, y: 0, z: 0, attachment: { shapeId: "w", normalized: [0, 0, 0] } }, normal: [0, n, n], sizes: [20, 20, 20] };
    const normal = protractorFaceNormalWorld(state, face);
    // Twice as tall: the slope rises at atan(2) = 63.4 degrees, its normal leans to 26.6 degrees off the depth axis.
    expect(THREE.MathUtils.radToDeg(Math.atan2(normal.y, normal.z))).toBeCloseTo(26.565, 2);
    // A face from before (no sizes) reads as it did.
    const old = protractorFaceNormalWorld(state, { ...face, sizes: undefined });
    expect(old.y).toBeCloseTo(n, 9);
  });

  it("the parts of a pattern bundle are drawn for the texture look", () => {
    const child = shape({ id: "part" });
    const bundle = shape({ id: "bundle", kind: "group" as WorkplaneShape["kind"], groupOperation: "bundle", groupedShapes: [child] });
    setTextureLookShape("bundle");
    expect(drawnForTextureLook(groupChildAppearance(bundle, child))).toBe(true);
    setTextureLookShape(null);
    expect(drawnForTextureLook(groupChildAppearance(bundle, child))).toBe(false);
  });
});

describe("8.2: lookups by id", () => {
  it("keeps the first shape of an id, as find did", () => {
    const first = shape({ id: "x", name: "first" });
    const second = shape({ id: "x", name: "second" });
    expect(firstShapeById([first, second]).get("x")?.name).toBe("first");
    expect(firstShapeById([{ ...first, hidden: true }, second], (entry) => !entry.hidden).get("x")?.name).toBe("second");
  });
});
