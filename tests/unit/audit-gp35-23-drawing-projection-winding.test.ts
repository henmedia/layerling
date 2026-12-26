import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { projectDrawingMeshes, type DrawingMesh } from "@/lib/drawingProjection";

function meshFromGeometry(geometry: THREE.BufferGeometry): DrawingMesh {
  const source = geometry.index ? geometry.toNonIndexed() : geometry;
  const positions = source.getAttribute("position");
  const vertices: [number, number, number][] = [];
  const faces: [number, number, number][] = [];
  for (let i = 0; i < positions.count; i += 1) vertices.push([positions.getX(i), positions.getY(i), positions.getZ(i)]);
  for (let i = 0; i < positions.count; i += 3) faces.push([i, i + 1, i + 2]);
  source.dispose();
  if (source !== geometry) geometry.dispose();
  return { vertices, faces };
}

function reverseMesh(mesh: DrawingMesh): DrawingMesh {
  return {
    vertices: mesh.vertices.map((v) => [...v] as [number, number, number]),
    faces: mesh.faces.map(([a, b, c]) => [a, c, b] as [number, number, number]),
  };
}

describe("Audit gp35-23: drawing projection of an inside-out mesh", () => {
  it("draws the same visible mesh triangles for a reversed sphere, cylinder and box as for the sound winding", () => {
    for (const geom of [
      new THREE.SphereGeometry(10, 16, 12),
      new THREE.CylinderGeometry(8, 8, 20, 24),
      new THREE.BoxGeometry(20, 15, 10),
    ]) {
      const sound = meshFromGeometry(geom);
      const rev = reverseMesh(sound);
      for (const rot of [[20, 30, 0], [90, 0, 0]] as [number, number, number][]) {
        const sTri = projectDrawingMeshes([sound], rot, false, true);
        const rTri = projectDrawingMeshes([rev], rot, false, true);
        expect(rTri.lines.filter((l) => !l.hidden).length).toBe(sTri.lines.filter((l) => !l.hidden).length);
        expect(rTri.lines.length).toBe(sTri.lines.length);

        const sStd = projectDrawingMeshes([sound], rot, false, false);
        const rStd = projectDrawingMeshes([rev], rot, false, false);
        expect(rStd.lines.filter((l) => !l.hidden).length).toBe(sStd.lines.filter((l) => !l.hidden).length);
        expect(rStd.lines.length).toBe(sStd.lines.length);
      }
    }
  });
});
