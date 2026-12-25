import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { createShapeObject } from "@/components/workplane/viewportShapeObjects";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { putGeometryOnBase } from "@/lib/importedMeshDisplay";
import type { PaintedMesh } from "@/lib/paintMesh";
import type { WorkplaneShape } from "@/types/layerling";

const given = vi.hoisted(() => ({ painted: null as unknown }));
vi.mock("@/lib/paintMesh", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/paintMesh")>()),
  paintedBodyMesh: () => given.painted,
}));

/** The buffers as they were made up to 1.214.0: one walk over all faces for each colour. */
function asBefore(painted: PaintedMesh) {
  const colors: string[] = [];
  painted.colors.forEach((color) => { if (color && !colors.includes(color)) colors.push(color); });
  const positions = new Float32Array(painted.vertices.length * 3);
  painted.vertices.forEach(([x, y, z], index) => positions.set([x, y, z], index * 3));
  const index: number[] = [];
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  [null, ...colors].forEach((color, materialIndex) => {
    const start = index.length;
    painted.faces.forEach((face, faceIndex) => {
      if ((painted.colors[faceIndex] ?? null) === color) index.push(face[0], face[1], face[2]);
    });
    if (index.length > start) indexed.addGroup(start, index.length - start, materialIndex);
  });
  indexed.setIndex(index);
  return { geometry: putGeometryOnBase(toCreasedNormals(indexed, Math.PI / 6), true), colors };
}

function painted(segments: number, colorOf: (face: number) => string | null | undefined): PaintedMesh {
  const sphere = new THREE.SphereGeometry(10, segments, segments).translate(0, 10.3, 0);
  const position = sphere.getAttribute("position");
  const corners = sphere.index!.array;
  const faces = Array.from({ length: corners.length / 3 }, (_, face) => [corners[face * 3], corners[face * 3 + 1], corners[face * 3 + 2]] as [number, number, number]);
  return {
    vertices: Array.from({ length: position.count }, (_, index) => [position.getX(index), position.getY(index), position.getZ(index)] as [number, number, number]),
    faces,
    colors: faces.map((_, face) => colorOf(face) as string | null),
    skipped: 0,
    cut: false,
  };
}

const bytes = (geometry: THREE.BufferGeometry, name: string) => Buffer.from(new Uint8Array(geometry.getAttribute(name).array.buffer));

describe("package 125: a painted body's buffers", () => {
  it("come out byte for byte as they were made with a walk for each colour", () => {
    const palette = ["#ff0000", "#00ff00", "#0000ff", "#ffff00", "#00ffff", "#ff00ff"];
    const cases: ((face: number) => string | null | undefined)[] = [
      (face) => (face % 7 === 6 ? null : palette[face % 7]),
      (face) => palette[(face * 7919) % 6],
      () => null,
      (face) => (face < 5 ? undefined : "#ff0000"),
      // A face marked with an empty colour is in no group and not drawn.
      (face) => (face % 3 === 0 ? "" : face % 3 === 1 ? "#00ff00" : null),
      (face) => (face === 100 ? "#123456" : null),
    ];
    let compared = 0;
    for (const segments of [4, 12, 40]) {
      for (const colorOf of cases) {
        const mesh = painted(segments, colorOf);
        given.painted = mesh;
        // Twisted: its normals are still worked out from the faces, not taken from the body without paint (gp33-130).
        const shape = { id: `s${segments}-${compared}`, name: "s", kind: "sphere", color: "#cccccc", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20 + compared / 100, rotation: 0, extrudeTwist: 5, paint: [{ mode: "fill", size: [20, 20, 20], point: [0, 20, 0], normal: [0, 1, 0], angle: 30 }] } as unknown as WorkplaneShape;
        const surface = createShapeObject(shape).children.find((child): child is THREE.Mesh => child instanceof THREE.Mesh && Boolean(child.userData.shapeSurface))!;
        const before = asBefore(mesh);
        expect(surface.geometry.groups).toEqual(before.geometry.groups);
        expect(surface.geometry.userData.paintColors).toEqual(before.colors);
        expect(bytes(surface.geometry, "position").equals(bytes(before.geometry, "position"))).toBe(true);
        expect(bytes(surface.geometry, "normal").equals(bytes(before.geometry, "normal"))).toBe(true);
        compared += 1;
      }
    }
    expect(compared).toBe(18);
  });
});
