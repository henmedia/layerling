import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { acceleratedRaycast, computeBoundsTree } from "three-mesh-bvh";
import { exportFaceColors } from "@/lib/editorBooleans";
import { ownerCoveringTriangle } from "@/lib/partColorCover";
import type { MeshData } from "@/lib/editorMeshCore";

type Solid = { probe: THREE.Mesh; box: THREE.Box3; color: string; faceColors?: string[] };

const REF_PROBE = new THREE.Vector3(0.5773, 0.5774, 0.5775).normalize();

function referencePartColorAt(solid: Solid, point: THREE.Vector3): string {
  if (!solid.faceColors) return solid.color;
  const geometry = solid.probe.geometry as THREE.BufferGeometry & { boundsTree?: { closestPointToPoint(p: THREE.Vector3): { faceIndex: number } | null } };
  const hit = geometry.boundsTree?.closestPointToPoint(point);
  if (!hit) return solid.color;
  const face = geometry.index ? Math.floor(geometry.index.getX(hit.faceIndex * 3) / 3) : hit.faceIndex;
  return solid.faceColors[face] ?? solid.color;
}

function referenceExportFaceColors(mesh: MeshData, solids: Solid[], fallback: string): string[] {
  const raycaster = new THREE.Raycaster();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const edge = new THREE.Vector3();
  const point = new THREE.Vector3();
  const near = 0.5;
  const solidOrder = new Map(solids.map((solid, index) => [solid, index]));
  return mesh.faces.map(([ia, ib, ic]) => {
    a.fromArray(mesh.vertices[ia]);
    b.fromArray(mesh.vertices[ib]);
    c.fromArray(mesh.vertices[ic]);
    normal.subVectors(b, a).cross(edge.subVectors(c, a));
    const area = normal.length();
    if (area < 1e-12) return fallback;
    normal.divideScalar(area);
    point.addVectors(a, b).add(c).multiplyScalar(1 / 3).addScaledVector(normal, -0.02);
    const containing = solids.filter((solid) => {
      if (!solid.box.containsPoint(point)) return false;
      raycaster.set(point, REF_PROBE);
      return raycaster.intersectObject(solid.probe, false).length % 2 === 1;
    });
    if (containing.length > 1) {
      return referencePartColorAt(ownerCoveringTriangle(containing, a, b, c, normal, 0.02, raycaster, (left, right) => (solidOrder.get(left) ?? -1) - (solidOrder.get(right) ?? -1)), point);
    }
    if (containing.length === 1) return referencePartColorAt(containing[0], point);
    let best: Solid | null = null;
    let bestDistance = near;
    for (const solid of solids) {
      const distance = solid.box.distanceToPoint(point);
      if (distance <= bestDistance) {
        best = solid;
        bestDistance = distance;
      }
    }
    return best ? referencePartColorAt(best, point) : fallback;
  });
}

function makeSolid(geom: THREE.BufferGeometry, color: string, faceColors?: string[]): Solid {
  const nonIndexed = geom.index ? geom.toNonIndexed() : geom;
  nonIndexed.computeBoundingBox();
  computeBoundsTree.call(nonIndexed, { targetLeafSize: 12 });
  const probe = new THREE.Mesh(nonIndexed, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  probe.raycast = acceleratedRaycast;
  return { probe, box: nonIndexed.boundingBox!, color, ...(faceColors ? { faceColors } : {}) };
}

function meshDataFromGeometry(geom: THREE.BufferGeometry): MeshData {
  const nonIndexed = geom.index ? geom.toNonIndexed() : geom;
  const pos = nonIndexed.getAttribute("position");
  const vertices: [number, number, number][] = [];
  const faces: [number, number, number][] = [];
  for (let i = 0; i < pos.count; i += 3) {
    const base = vertices.length;
    vertices.push([pos.getX(i), pos.getY(i), pos.getZ(i)]);
    vertices.push([pos.getX(i + 1), pos.getY(i + 1), pos.getZ(i + 1)]);
    vertices.push([pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2)]);
    faces.push([base, base + 1, base + 2]);
  }
  return { name: "mesh", vertices, faces };
}

describe("audit gp22-07: exportFaceColors exact parity", () => {
  it("matches reference face-by-face across overlapping, painted, small, mirrored, degenerate, and distant faces", () => {
    const g1 = new THREE.BoxGeometry(60, 10, 60, 4, 2, 4);
    g1.translate(30, 5, 30);
    const g2 = new THREE.BoxGeometry(30, 10, 30, 2, 2, 2);
    g2.translate(30, 5, 30);
    // Small 4-tri mesh
    const gSmall = new THREE.TetrahedronGeometry(12);
    gSmall.translate(45, 5, 45);
    // Mirrored box with per-face paint colors
    const gMirror = new THREE.BoxGeometry(20, 10, 20);
    gMirror.applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1));
    gMirror.translate(15, 5, 15);
    const mirrorFaces = gMirror.index ? gMirror.index.count / 3 : gMirror.getAttribute("position").count / 3;
    const faceColors = Array.from({ length: mirrorFaces }, (_, i) => (i % 2 === 0 ? "#112233" : "#445566"));

    const solids: Solid[] = [
      makeSolid(g1, "#ff0000"),
      makeSolid(g2, "#00ff00"),
      makeSolid(gSmall, "#0000ff"),
      makeSolid(gMirror, "#ffff00", faceColors),
    ];

    const targetGeom = new THREE.BoxGeometry(60, 10, 60, 10, 2, 10);
    targetGeom.translate(30, 5, 30);
    const mesh = meshDataFromGeometry(targetGeom);
    targetGeom.dispose();
    // Add degenerate triangle, near-box triangle, and far-away triangle
    const base = mesh.vertices.length;
    mesh.vertices.push([0, 0, 0], [0, 0, 0], [0, 0, 0]);
    mesh.faces.push([base, base + 1, base + 2]);
    mesh.vertices.push([60.2, 5, 30], [60.2, 6, 30], [60.2, 5, 31]);
    mesh.faces.push([base + 3, base + 4, base + 5]);
    mesh.vertices.push([200, 5, 200], [201, 5, 200], [200, 5, 201]);
    mesh.faces.push([base + 6, base + 7, base + 8]);

    const expected = referenceExportFaceColors(mesh, solids, "#abcdef");
    const actual = exportFaceColors(mesh, solids, "#abcdef");
    expect(actual).toEqual(expected);

    solids.forEach((s) => {
      s.probe.geometry.dispose();
      (s.probe.material as THREE.Material).dispose();
    });
  });
});
