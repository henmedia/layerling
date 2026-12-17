import path from "node:path";
import { pathToFileURL } from "node:url";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { closedMeshFaceOrientation, closedMeshVolume } from "@/lib/cadProfileExtrusion";
import { exportSolidVolume, rotationFromQuaternion, splitShapeByPlane } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { quaternionForShape } from "@/lib/geometryRotation";
import { overhangArea } from "@/lib/overhang";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

type Vec3 = [number, number, number];
type Face = [number, number, number];

/** Axis-aligned box mesh from [x0,y0,z0] to [x1,y1,z1], wound outwards (or inwards when invert=true). */
function boxMesh(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, invert = false) {
  const vertices: Vec3[] = [
    [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
  ];
  const base: Face[] = [
    [0, 2, 1], [0, 3, 2], // -z
    [4, 5, 6], [4, 6, 7], // +z
    [0, 1, 5], [0, 5, 4], // -y
    [2, 3, 7], [2, 7, 6], // +y
    [0, 4, 7], [0, 7, 3], // -x
    [1, 2, 6], [1, 6, 5], // +x
  ];
  return { vertices, faces: invert ? base.map(([a, b, c]): Face => [a, c, b]) : base };
}

function joinMeshes(...parts: Array<{ vertices: Vec3[]; faces: Face[] }>) {
  const vertices: Vec3[] = [];
  const faces: Face[] = [];
  for (const part of parts) {
    const offset = vertices.length;
    vertices.push(...part.vertices);
    for (const [a, b, c] of part.faces) faces.push([a + offset, b + offset, c + offset]);
  }
  return { vertices, faces };
}

function rotateMesh(mesh: { vertices: Vec3[]; faces: Face[] }, eulerDeg: Vec3) {
  const q = new THREE.Quaternion().setFromEuler(
    new THREE.Euler((eulerDeg[0] * Math.PI) / 180, (eulerDeg[1] * Math.PI) / 180, (eulerDeg[2] * Math.PI) / 180, "XYZ"),
  );
  const v = new THREE.Vector3();
  const vertices: Vec3[] = mesh.vertices.map(([x, y, z]) => {
    v.set(x, y, z).applyQuaternion(q);
    return [v.x, v.y, v.z];
  });
  return { vertices, faces: mesh.faces };
}

function makeKind(kind: WorkplaneShape["kind"]): WorkplaneShape {
  return { ...makeShapeFromAsset(toolbarShapeAssets.find((a) => a.kind === kind)!), id: `t-${kind}`, x: 0, z: 0, elevation: 0 };
}

function rotateYShape(shape: WorkplaneShape, deg: number): WorkplaneShape {
  const dq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (deg * Math.PI) / 180);
  const q = dq.clone().multiply(quaternionForShape(shape));
  return { ...shape, ...rotationFromQuaternion(q) };
}

describe("Audit gp10-02: closedMeshFaceOrientation on non-manifold touching bodies", () => {
  beforeAll(() => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  });

  it("matches exact volumes at any origin offset and odd rotation for face-sharing, edge-sharing and stacked cubes", () => {
    const oddAngles: Vec3 = [37.5, -23.7, 61.3];
    for (const o of [0, 50, -5, -15]) {
      const shareFace = joinMeshes(boxMesh(o, o, o, o + 10, o + 10, o + 10), boxMesh(o + 10, o, o, o + 20, o + 10, o + 10));
      const shareEdge = joinMeshes(boxMesh(o, o, o, o + 10, o + 10, o + 10), boxMesh(o + 10, o, o + 10, o + 20, o + 10, o + 20));
      const stacked = joinMeshes(
        boxMesh(o, o, o, o + 10, o + 10, o + 10),
        boxMesh(o, o + 10, o, o + 10, o + 20, o + 10),
        boxMesh(o, o + 20, o, o + 10, o + 30, o + 10),
      );
      for (const rot of [false, true]) {
        const sf = rot ? rotateMesh(shareFace, oddAngles) : shareFace;
        const se = rot ? rotateMesh(shareEdge, oddAngles) : shareEdge;
        const st = rot ? rotateMesh(stacked, oddAngles) : stacked;

        const rSf = closedMeshFaceOrientation(sf.vertices, sf.faces);
        expect(rSf.pieceVolume.length).toBe(1);
        expect(rSf.pieceVolume[0]).toBeCloseTo(2000, 5);
        expect(Array.from(rSf.flip).every((f) => f === 1)).toBe(true);

        const rSe = closedMeshFaceOrientation(se.vertices, se.faces);
        expect(rSe.pieceVolume.length).toBe(2);
        expect(closedMeshVolume(se.vertices, se.faces)).toBeCloseTo(2000, 5);
        expect(Array.from(rSe.flip).every((f) => f === 1)).toBe(true);

        const rSt = closedMeshFaceOrientation(st.vertices, st.faces);
        expect(rSt.pieceVolume.length).toBe(1);
        expect(rSt.pieceVolume[0]).toBeCloseTo(3000, 5);
        expect(Array.from(rSt.flip).every((f) => f === 1)).toBe(true);
      }
    }
  });

  it("turns a touching body stored inside out back outwards", () => {
    const mesh = joinMeshes(boxMesh(50, 50, 50, 60, 60, 60, false), boxMesh(60, 50, 60, 70, 60, 70, true));
    const res = closedMeshFaceOrientation(mesh.vertices, mesh.faces);
    expect(res.pieceVolume.length).toBe(2);
    expect(closedMeshVolume(mesh.vertices, mesh.faces)).toBeCloseTo(2000, 5);
    expect(Array.from(res.flip.slice(0, 12)).every((f) => f === 1)).toBe(true);
    expect(Array.from(res.flip.slice(12, 24)).every((f) => f === -1)).toBe(true);
  });

  it("handles a cavity touching the outer wall along an edge and along a face", () => {
    // 1) Cavity touching outer wall along one shared edge: outer cube [0..20]^3 with x=0 wall split along y=10,
    //    inner cavity is a triangular prism inside [0..20]^3 sharing edge (0,10,4)-(0,10,16).
    const outer = boxMesh(0, 0, 0, 20, 20, 20, false);
    // Replace the -x face ([0,4,7], [0,7,3]) with triangles meeting at (0,10,4) and (0,10,16) so the cavity shares that edge.
    const oVerts: Vec3[] = [
      ...outer.vertices,
      [0, 10, 4], // 8
      [0, 10, 16], // 9
    ];
    const oFaces: Face[] = [
      ...outer.faces.filter((_, i) => i !== 8 && i !== 9),
      // Split -x face (normal -x): corners 0=(0,0,0), 4=(0,0,20), 7=(0,20,20), 3=(0,20,0), inner edge 8=(0,10,4) -> 9=(0,10,16)
      [0, 4, 8], [4, 9, 8], [4, 7, 9], [7, 3, 9], [3, 8, 9], [3, 0, 8],
    ];
    // Triangular prism cavity inside [0..20]^3 sharing edge (0,10,4)-(0,10,16), apexes at (8,6,z) and (8,14,z), wound inward.
    // Cross-section area = 0.5 * 8 * 8 = 32, length = 12, volume = 384.
    const cVerts: Vec3[] = [
      [0, 10, 4], [8, 6, 4], [8, 14, 4],
      [0, 10, 16], [8, 6, 16], [8, 14, 16],
    ];
    // Outward faces of prism, then inverted for cavity:
    const cOut: Face[] = [
      [0, 2, 1], // z=4 (-z)
      [3, 4, 5], // z=16 (+z)
      [0, 1, 4], [0, 4, 3],
      [1, 2, 5], [1, 5, 4],
      [2, 0, 3], [2, 3, 5],
    ];
    const cavityEdgeMesh = joinMeshes(
      { vertices: oVerts, faces: oFaces },
      { vertices: cVerts, faces: cOut.map(([a, b, c]): Face => [a, c, b]) },
    );
    expect(closedMeshVolume(cavityEdgeMesh.vertices, cavityEdgeMesh.faces)).toBeCloseTo(8000 - 384, 5);

    // 2) Cavity touching outer wall along a whole face (conforming shared face x=0, y in [0..10], z in [0..10]):
    //    outer = [0..20]x[0..10]x[0..10] (vol 2000), cavity = [0..10]x[0..10]x[0..10] (vol 1000, wound inward).
    const cavityFaceConforming = joinMeshes(boxMesh(0, 0, 0, 20, 10, 10, false), boxMesh(0, 0, 0, 10, 10, 10, true));
    expect(closedMeshVolume(cavityFaceConforming.vertices, cavityFaceConforming.faces)).toBeCloseTo(1000, 5);
    const shiftedConforming = joinMeshes(boxMesh(50, 50, 50, 70, 60, 60, false), boxMesh(50, 50, 50, 60, 60, 60, true));
    expect(closedMeshVolume(shiftedConforming.vertices, shiftedConforming.faces)).toBeCloseTo(1000, 5);

    // 3) Cavity touching outer wall along a face (non-conforming, no shared edges, cavity's first face on x=0):
    const cavityFaceNonConforming = joinMeshes(boxMesh(0, 0, 0, 20, 20, 20, false), boxMesh(0, 5, 5, 10, 15, 15, true));
    expect(closedMeshVolume(cavityFaceNonConforming.vertices, cavityFaceNonConforming.faces)).toBeCloseTo(8000 - 1000, 5);
  });

  it("handles four cubes round one edge (both 2x2 face-sharing and edge-only) and a 5x5x5 checkerboard", () => {
    // 4 cubes in a 2x2 grid sharing 4 faces and 1 central 8-face edge at offset 50
    const grid2x2 = joinMeshes(
      boxMesh(50, 50, 50, 60, 60, 60),
      boxMesh(60, 50, 50, 70, 60, 60),
      boxMesh(50, 60, 50, 60, 70, 60),
      boxMesh(60, 60, 50, 70, 70, 60),
    );
    expect(closedMeshVolume(grid2x2.vertices, grid2x2.faces)).toBeCloseTo(4000, 5);
    expect(closedMeshVolume(rotateMesh(grid2x2, [37.5, -23.7, 61.3]).vertices, grid2x2.faces)).toBeCloseTo(4000, 5);

    // 4 triangular prisms sharing only the central z-axis edge (0,0,0)-(0,0,10), one stored inside out
    const prisms = [0, 1, 2, 3].map((k) => {
      const a0 = (k * Math.PI) / 2 + 0.1;
      const a1 = a0 + Math.PI / 3;
      const r = 10;
      const v: Vec3[] = [
        [0, 0, 0], [r * Math.cos(a0), r * Math.sin(a0), 0], [r * Math.cos(a1), r * Math.sin(a1), 0],
        [0, 0, 10], [r * Math.cos(a0), r * Math.sin(a0), 10], [r * Math.cos(a1), r * Math.sin(a1), 10],
      ];
      const f: Face[] = [
        [0, 2, 1], [3, 4, 5],
        [0, 1, 4], [0, 4, 3],
        [1, 2, 5], [1, 5, 4],
        [2, 0, 3], [2, 3, 5],
      ];
      return { vertices: v, faces: k === 2 ? f.map(([i, j, l]): Face => [i, l, j]) : f };
    });
    const fourEdge = joinMeshes(...prisms);
    const expectedOne = 0.5 * 10 * 10 * Math.sin(Math.PI / 3) * 10;
    const resFour = closedMeshFaceOrientation(fourEdge.vertices, fourEdge.faces);
    expect(resFour.pieceVolume.length).toBe(4);
    expect(closedMeshVolume(fourEdge.vertices, fourEdge.faces)).toBeCloseTo(4 * expectedOne, 5);

    // 5 x 5 x 5 checkerboard of 10 mm cubes (63 filled cells, shifted to offset 50, both outward and all-inward)
    for (const invertAll of [false, true]) {
      const cubes: Array<{ vertices: Vec3[]; faces: Face[] }> = [];
      for (let ix = 0; ix < 5; ix += 1) {
        for (let iy = 0; iy < 5; iy += 1) {
          for (let iz = 0; iz < 5; iz += 1) {
            if ((ix + iy + iz) % 2 !== 0) continue;
            cubes.push(boxMesh(50 + ix * 10, 50 + iy * 10, 50 + iz * 10, 60 + ix * 10, 60 + iy * 10, 60 + iz * 10, invertAll));
          }
        }
      }
      expect(cubes.length).toBe(63);
      const checker = joinMeshes(...cubes);
      const resChecker = closedMeshFaceOrientation(checker.vertices, checker.faces);
      expect(closedMeshVolume(checker.vertices, checker.faces)).toBeCloseTo(63000, 4);
      expect(Array.from(resChecker.flip).every((f) => f === (invertAll ? -1 : 1))).toBe(true);
      const rotChecker = rotateMesh(checker, [37.5, -23.7, 61.3]);
      expect(closedMeshVolume(rotChecker.vertices, rotChecker.faces)).toBeCloseTo(63000, 4);
    }
  });

  it("does not report top faces of touching bodies as overhangs in overhangArea", () => {
    const faceTouch = joinMeshes(boxMesh(50, 0, 50, 60, 10, 60), boxMesh(60, 0, 50, 70, 10, 60));
    const edgeTouch = joinMeshes(boxMesh(50, 0, 50, 60, 10, 60), boxMesh(60, 0, 60, 70, 10, 70));
    expect(overhangArea(faceTouch.vertices, faceTouch.faces, 45, 0)).toEqual({ areaMm2: 0, lowestY: null, steepestDegrees: null });
    expect(overhangArea(edgeTouch.vertices, edgeTouch.faces, 45, 0)).toEqual({ areaMm2: 0, lowestY: null, steepestDegrees: null });
    // Even for three stacked cubes, the top face (y=30) must keep outward (+y) normal (flip === 1)
    const stacked = joinMeshes(
      boxMesh(50, 0, 50, 60, 10, 60),
      boxMesh(50, 10, 50, 60, 20, 60),
      boxMesh(50, 20, 50, 60, 30, 60),
    );
    const { flip } = closedMeshFaceOrientation(stacked.vertices, stacked.faces);
    expect(Array.from(flip).every((f) => f === 1)).toBe(true);
  });

  it("preserves volume sum of rotated torus, cone and star halves split on an odd angle", async () => {
    const rad = (37.5 * Math.PI) / 180;
    const plane = { axis: "custom" as const, normal: [Math.cos(rad), 0, -Math.sin(rad)] as Vec3, position: 2 };
    for (const kind of ["torus", "cone", "star"] as const) {
      const shape = rotateYShape(makeKind(kind), 37.5);
      const origVol = (await exportSolidVolume([shape])).volumeMm3;
      const split = await splitShapeByPlane(shape, plane);
      expect(split.parts?.length).toBe(2);
      const combinedVol = (await exportSolidVolume(split.parts!)).volumeMm3;
      expect(Math.abs(combinedVol - origVol) / origVol).toBeLessThan(1e-3);
    }
  });
});
