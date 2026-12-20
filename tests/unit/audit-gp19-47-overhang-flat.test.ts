import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { closedMeshFaceOrientation, closedMeshFaceOrientationFlat } from "@/lib/cadProfileExtrusion";
import { overhangArea, overhangAreaFlat } from "@/lib/overhang";
import { overhangFigures } from "@/lib/overhangFigures";
import type { WorkplaneShape } from "@/types/layerling";

function geoToSoup(geo: THREE.BufferGeometry): number[] {
  const pos = geo.attributes.position.array as Float32Array;
  const idx = geo.index ? geo.index.array : null;
  const count = idx ? idx.length : pos.length / 3;
  const soup = new Array<number>(count * 3);
  for (let i = 0; i < count; i += 1) {
    const vi = (idx ? idx[i] : i) * 3;
    soup[i * 3] = pos[vi];
    soup[i * 3 + 1] = pos[vi + 1];
    soup[i * 3 + 2] = pos[vi + 2];
  }
  return soup;
}

function soupToIndexed(soup: readonly number[]) {
  const vertices: [number, number, number][] = [];
  const faces: [number, number, number][] = [];
  for (let f = 0; f < soup.length; f += 9) {
    const v = vertices.length;
    vertices.push(
      [soup[f], soup[f + 1], soup[f + 2]],
      [soup[f + 3], soup[f + 4], soup[f + 5]],
      [soup[f + 6], soup[f + 7], soup[f + 8]],
    );
    faces.push([v, v + 1, v + 2]);
  }
  return { vertices, faces };
}

describe("gp19-47 flat orientation and overhang figures", () => {
  it("matches indexed closedMeshFaceOrientation and overhangArea on tiny, hollow, open, and non-manifold meshes", () => {
    const tet = new THREE.TetrahedronGeometry(6);
    const tetSoup = geoToSoup(tet);
    tet.dispose();

    const outer = new THREE.SphereGeometry(10, 12, 12);
    const inner = new THREE.SphereGeometry(6, 12, 12);
    const hollowSoup = [...geoToSoup(outer), ...geoToSoup(inner)];
    outer.dispose();
    inner.dispose();

    const box = new THREE.BoxGeometry(10, 10, 10);
    const nonManifoldSoup = [...geoToSoup(box), -5, -5, -5, 5, -5, -5, 0, -10, -10];
    box.dispose();

    const openSoup = [0, 5, 0, 10, 5, 0, 10, 5, 10, 0, 5, 0, 10, 5, 10, 0, 5, 10];

    for (const soup of [tetSoup, hollowSoup, nonManifoldSoup, openSoup]) {
      const { vertices, faces } = soupToIndexed(soup);
      const indexedOrient = closedMeshFaceOrientation(vertices, faces);
      const flatOrient = closedMeshFaceOrientationFlat(soup);
      expect(Array.from(flatOrient.flip)).toEqual(Array.from(indexedOrient.flip));
      expect(flatOrient.pieceVolume).toEqual(indexedOrient.pieceVolume);

      const indexedOverhang = overhangArea(vertices, faces, 45, 0, 0, Infinity);
      const flatOverhang = overhangAreaFlat(soup, 45, 0, 0, Infinity);
      expect(flatOverhang.areaMm2).toBeCloseTo(indexedOverhang.areaMm2, 9);
      expect(flatOverhang.lowestY).toBe(indexedOverhang.lowestY);
      expect(flatOverhang.steepestDegrees).toBe(indexedOverhang.steepestDegrees);
    }
  });

  it("computes identical overhangFigures for imported meshes with and without overlapping cover", () => {
    const sphere = new THREE.SphereGeometry(12, 16, 16);
    sphere.translate(0, 12, 0);
    const soup = geoToSoup(sphere);
    sphere.dispose();

    const imported: WorkplaneShape = {
      id: "imp-1",
      name: "Imported Sphere",
      kind: "mesh",
      color: "#64748b",
      x: 0,
      z: 0,
      elevation: 4,
      size: 24,
      width: 24,
      depth: 24,
      height: 24,
      rotation: 25,
      rotationX: 10,
      rotationZ: -15,
      locked: false,
      hidden: false,
      importedMesh: { positions: soup, baseWidth: 24, baseDepth: 24, baseHeight: 24, triangleCount: soup.length / 9 },
    };
    const coveringBox: WorkplaneShape = {
      id: "box-1",
      name: "Support Box",
      kind: "box",
      color: "#3b82f6",
      x: 0,
      z: 0,
      elevation: 0,
      size: 20,
      width: 20,
      depth: 20,
      height: 12,
      rotation: 0,
      rotationX: 0,
      rotationZ: 0,
      locked: false,
      hidden: false,
    };

    const alone = overhangFigures([imported], 45);
    const covered = overhangFigures([imported, coveringBox], 45);
    expect(alone.areaMm2).toBeGreaterThan(0);
    expect(alone.steepest?.name).toBe("Imported Sphere");
    expect(covered.areaMm2).toBeLessThan(alone.areaMm2);
  });

  it("turns the corners of a mirrored open import round as meshForShape does", () => {
    // An open dome, the same on both sides of x = 0: mirrored on x it stands in the same place, and meshForShape turns
    // its triangles round so its winding is the same as unmirrored.
    const dome = new THREE.SphereGeometry(12, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    dome.translate(0, 12, 0);
    const soup = geoToSoup(dome);
    dome.dispose();
    const shape = (mirrorX: boolean): WorkplaneShape => ({
      id: "dome", name: "Dome", kind: "mesh", color: "#64748b", x: 0, z: 0, elevation: 6, size: 24, width: 24, depth: 24, height: 12,
      rotation: 0, rotationX: 0, rotationZ: 0, locked: false, hidden: false, mirrorX,
      importedMesh: { positions: soup, baseWidth: 24, baseDepth: 24, baseHeight: 12, triangleCount: soup.length / 9 },
    });
    const plain = overhangFigures([shape(false)], 45);
    const mirrored = overhangFigures([shape(true)], 45);
    expect(mirrored.areaMm2).toBeCloseTo(plain.areaMm2, 6);
  });
});

