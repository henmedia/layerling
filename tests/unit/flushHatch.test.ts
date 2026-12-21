import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  FLUSH_HATCH_MAX_TRIANGLES_PER_BODY,
  buildFlushHatchMesh,
  collectShapeSurfaceMeshes,
  computeFlushHatch,
  flushDistanceTolerance,
  flushHatchTexels,
  type FlushHatchBodyInput,
} from "@/lib/flushHatch";
import { DEFAULT_WORKPLANE_WORKSPACE, normalizeWorkspaceSettings } from "@/lib/workplaneSettings";

function boxBody(
  id: string,
  width: number,
  height: number,
  depth: number,
  pos: [number, number, number],
  euler: [number, number, number] = [0, 0, 0],
): FlushHatchBodyInput {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const matrixWorld = new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...euler)),
    new THREE.Vector3(1, 1, 1),
  );
  return { id, meshes: [{ geometry, matrixWorld }] };
}

function cylinderBody(
  id: string,
  radius: number,
  height: number,
  pos: [number, number, number],
  radialSegments = 48,
  euler: [number, number, number] = [0, 0, 0],
): FlushHatchBodyInput {
  const geometry = new THREE.CylinderGeometry(radius, radius, height, radialSegments);
  const matrixWorld = new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...euler)),
    new THREE.Vector3(1, 1, 1),
  );
  return { id, meshes: [{ geometry, matrixWorld }] };
}

describe("flushHatch detection (#2902)", () => {
  it("detects fully overlapping flush top faces of two boxes", () => {
    const a = boxBody("a", 20, 10, 20, [0, 5, 0]);
    const b = boxBody("b", 10, 10, 10, [0, 5, 0]);
    const res = computeFlushHatch([a, b], ["a"]);
    // Both top (y=10) and bottom (y=0) faces overlap by 10x10 = 100 mm^2 each -> 200 mm^2.
    expect(res.triangleCount).toBeGreaterThan(0);
    expect(res.flushPlanePairCount).toBe(2);
    expect(res.overlapArea).toBeCloseTo(200, 1);
  });

  it("detects partial overlap of flush top faces with exact overlap area", () => {
    // Box A: x in [-10, 10], y in [0, 10], z in [-10, 10]
    // Box B: x in [0, 20], y in [2, 10], z in [0, 20] -> only top y=10 is flush, overlap is [0,10]x[0,10] = 100 mm^2
    const a = boxBody("a", 20, 10, 20, [0, 5, 0]);
    const b = boxBody("b", 20, 8, 20, [10, 6, 10]);
    const res = computeFlushHatch([a, b], ["a"]);
    expect(res.flushPlanePairCount).toBe(1);
    expect(res.overlapArea).toBeCloseTo(100, 1);
    expect(res.triangleCount).toBeGreaterThanOrEqual(2);
  });

  it("returns nothing when flush faces do not overlap in the plane", () => {
    // Same top height y=10, separated by 5 mm along X.
    const a = boxBody("a", 10, 10, 10, [0, 5, 0]);
    const b = boxBody("b", 10, 10, 10, [15, 5, 0]);
    const res = computeFlushHatch([a, b], ["a"]);
    expect(res.triangleCount).toBe(0);
    expect(res.overlapArea).toBe(0);
  });

  it("returns nothing when two boxes only touch along a single edge", () => {
    // Box A: x in [0, 10], y in [0, 10], z in [0, 10]
    // Box B: x in [10, 20], y in [10, 20], z in [0, 10] -> only touch along edge (x=10, y=10)
    const a = boxBody("a", 10, 10, 10, [5, 5, 5]);
    const b = boxBody("b", 10, 10, 10, [15, 15, 5]);
    const res = computeFlushHatch([a, b], ["a"]);
    expect(res.triangleCount).toBe(0);
    expect(res.overlapArea).toBe(0);
  });

  it("detects box stacked on box (opposite-facing coplanar faces)", () => {
    // Bottom box: y in [0, 10], width 20, depth 20
    // Top box: y in [10, 20], width 12, depth 8 -> face-to-face contact at y=10 with area 96 mm^2
    const bottom = boxBody("bottom", 20, 10, 20, [0, 5, 0]);
    const top = boxBody("top", 12, 10, 8, [0, 15, 0]);
    const res = computeFlushHatch([bottom, top], ["top"]);
    expect(res.flushPlanePairCount).toBe(1);
    expect(res.overlapArea).toBeCloseTo(96, 1);
  });

  it("detects a cylinder cap flush with a box top face", () => {
    // Box: y in [0, 10], 30x30; Cylinder: radius 6, y in [2, 10] -> top cap at y=10, area = pi * 36 ≈ 113.1 mm^2
    const box = boxBody("box", 30, 10, 30, [0, 5, 0]);
    const cyl = cylinderBody("cyl", 6, 8, [0, 6, 0], 64);
    const res = computeFlushHatch([box, cyl], ["cyl"]);
    expect(res.flushPlanePairCount).toBe(1);
    expect(res.overlapArea).toBeCloseTo(Math.PI * 36, 0);
  });

  it("detects flush faces on arbitrarily rotated bodies", () => {
    // Rotate both boxes by the same oblique Euler angles around the origin.
    const euler: [number, number, number] = [0.64, -0.41, 0.29];
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...euler));
    const offsetB = new THREE.Vector3(4, 1, 0).applyQuaternion(q);
    // Box A: 20x10x20 centered at origin (local top y=+5)
    // Box B: 10x8x10 at local (4, +1, 0) (local top y=+5, local bottom y=-3 -> only top is flush, overlap 10x10=100? Wait: x in [-1, 9] inside [-10, 10] -> 10x10=100)
    const a = boxBody("a", 20, 10, 20, [0, 0, 0], euler);
    const b = boxBody("b", 10, 8, 10, [offsetB.x, offsetB.y, offsetB.z], euler);
    const res = computeFlushHatch([a, b], ["a"]);
    expect(res.flushPlanePairCount).toBe(1);
    expect(res.overlapArea).toBeCloseTo(100, 1);
  });

  it("includes holes and transparent bodies when collected from Three.js shape objects", () => {
    const solidGroup = new THREE.Group();
    const solidMesh = new THREE.Mesh(new THREE.BoxGeometry(20, 10, 20));
    solidMesh.userData.shapeSurface = true;
    solidGroup.position.set(0, 5, 0);
    solidGroup.add(solidMesh);

    // A hole body sitting flush on the top face (y=10), 8x8x6 (y in [4, 10]).
    const holeGroup = new THREE.Group();
    const holeMesh = new THREE.Mesh(
      new THREE.BoxGeometry(8, 6, 8),
      new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.52 }),
    );
    holeMesh.userData.shapeSurface = true;
    holeGroup.position.set(0, 7, 0);
    holeGroup.add(holeMesh);

    const bodies: FlushHatchBodyInput[] = [
      { id: "solid", meshes: collectShapeSurfaceMeshes(solidGroup) },
      { id: "hole", meshes: collectShapeSurfaceMeshes(holeGroup) },
    ];
    const res = computeFlushHatch(bodies, ["hole"]);
    expect(res.flushPlanePairCount).toBe(1);
    expect(res.overlapArea).toBeCloseTo(64, 1);
  });

  it("respects the distance tolerance (accepts 0.005 mm, rejects 0.1 mm)", () => {
    const a = boxBody("a", 20, 10, 20, [0, 5, 0]);
    const within = boxBody("within", 10, 10, 10, [0, 5.005, 0]);
    const outside = boxBody("outside", 10, 10, 10, [0, 5.1, 0]);

    expect(computeFlushHatch([a, within], ["a"]).triangleCount).toBeGreaterThan(0);
    expect(computeFlushHatch([a, outside], ["a"]).triangleCount).toBe(0);
  });

  it("scales distance tolerance gently with coordinate scale", () => {
    const small = new THREE.Box3(new THREE.Vector3(-10, 0, -10), new THREE.Vector3(10, 10, 10));
    const huge = new THREE.Box3(new THREE.Vector3(-1000, 0, -1000), new THREE.Vector3(1000, 1000, 1000));
    expect(flushDistanceTolerance(small, small)).toBe(0.01);
    expect(flushDistanceTolerance(huge, huge)).toBeCloseTo(0.1, 5);
  });

  it("skips dense meshes above the triangle threshold without computing", () => {
    // Build a synthetic geometry with FLUSH_HATCH_MAX_TRIANGLES_PER_BODY + 100 triangles.
    const triCount = FLUSH_HATCH_MAX_TRIANGLES_PER_BODY + 100;
    const denseGeo = new THREE.BufferGeometry();
    denseGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(triCount * 9), 3));
    const denseBody: FlushHatchBodyInput = {
      id: "dense",
      meshes: [{ geometry: denseGeo, matrixWorld: new THREE.Matrix4() }],
    };
    const normal = boxBody("box", 20, 10, 20, [0, 5, 0]);

    const res = computeFlushHatch([denseBody, normal], ["dense"]);
    expect(res.triangleCount).toBe(0);
    expect(res.testedBodyPairs).toBe(0);
    expect(res.skippedBodyIds).toEqual(["dense"]);
  });

  it("builds a properly layered overlay mesh and normalizes workspace.flushFaces with legacy fallback", () => {
    const a = boxBody("a", 20, 10, 20, [0, 5, 0]);
    const b = boxBody("b", 10, 8, 10, [0, 6, 0]);
    const res = computeFlushHatch([a, b], ["a"]);
    const overlay = buildFlushHatchMesh(res);
    expect(overlay).not.toBeNull();
    expect(overlay!.children).toHaveLength(1);
    const mesh = overlay!.children[0] as THREE.Mesh;
    expect(mesh.renderOrder).toBe(1);
    const mat = mesh.material as THREE.MeshBasicMaterial;
    expect(mat.transparent).toBe(true);
    expect(mat.depthWrite).toBe(false);
    expect(mat.depthTest).toBe(true);
    expect(mat.polygonOffset).toBe(true);
    expect(mat.polygonOffsetUnits).toBe(-3);

    const texels = flushHatchTexels(32);
    expect(texels.length).toBe(32 * 32 * 4);

    // Three-state flushFaces setting: default hatch, accepts all three values, migrates old booleans on read without writing them back.
    expect(DEFAULT_WORKPLANE_WORKSPACE.flushFaces).toBe("hatch");
    expect(normalizeWorkspaceSettings({}).flushFaces).toBe("hatch");
    expect(normalizeWorkspaceSettings({ flushFaces: "calm" }).flushFaces).toBe("calm");
    expect(normalizeWorkspaceSettings({ flushFaces: "flicker" }).flushFaces).toBe("flicker");
    expect(normalizeWorkspaceSettings({ flushFaces: "hatch" }).flushFaces).toBe("hatch");
    expect(normalizeWorkspaceSettings({ flushFaces: "unknown" }).flushFaces).toBe("hatch");

    const fromLegacyFlicker = normalizeWorkspaceSettings({ flushFlicker: true });
    expect(fromLegacyFlicker.flushFaces).toBe("flicker");
    expect("flushFlicker" in fromLegacyFlicker).toBe(false);
    expect("flushHatch" in fromLegacyFlicker).toBe(false);

    const fromLegacyHatch = normalizeWorkspaceSettings({ flushHatch: true });
    expect(fromLegacyHatch.flushFaces).toBe("hatch");
    expect("flushHatch" in fromLegacyHatch).toBe(false);

    // Explicit flushFaces wins over legacy flags.
    expect(normalizeWorkspaceSettings({ flushFaces: "calm", flushFlicker: true, flushHatch: true }).flushFaces).toBe("calm");
  });
});
