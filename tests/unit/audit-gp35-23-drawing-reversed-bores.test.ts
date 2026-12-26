import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { generateDrawing } from "@/lib/drawingExport";
import type { DrawingMesh } from "@/lib/drawingProjection";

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

function plateWithTopBore(): DrawingMesh {
  const outline = new THREE.Shape([
    new THREE.Vector2(-15, -15),
    new THREE.Vector2(15, -15),
    new THREE.Vector2(15, 15),
    new THREE.Vector2(-15, 15),
  ]);
  const hole = new THREE.Path();
  hole.absarc(0, 0, 2.5, 0, Math.PI * 2, true);
  outline.holes.push(hole);
  return meshFromGeometry(new THREE.ExtrudeGeometry(outline, { depth: 10, bevelEnabled: false, curveSegments: 32 }).rotateX(Math.PI / 2));
}

describe("Audit gp35-23: drawing bore detection on reversed meshes", () => {
  it("finds the bore on a reversed plate with a bore, matching the sound winding", () => {
    const sound = plateWithTopBore();
    const reversed = reverseMesh(sound);

    const soundDrawing = generateDrawing([sound], "Plate sound");
    const revDrawing = generateDrawing([reversed], "Plate reversed");

    expect(soundDrawing.views[1].holes).toHaveLength(1);
    expect(soundDrawing.views[1].holes[0].diameter).toBeCloseTo(5, 3);

    expect(revDrawing.views.map((v) => v.holes.length)).toEqual(soundDrawing.views.map((v) => v.holes.length));
    expect(revDrawing.views[1].holes[0].diameter).toBeCloseTo(5, 3);
  });

  it("does not report an external round post as a bore when its mesh is reversed", () => {
    const post = meshFromGeometry(new THREE.CylinderGeometry(4, 4, 15, 32));
    const reversedPost = reverseMesh(post);

    expect(generateDrawing([post], "Post sound").views.every((v) => v.holes.length === 0)).toBe(true);
    expect(generateDrawing([reversedPost], "Post reversed").views.every((v) => v.holes.length === 0)).toBe(true);
  });
});
