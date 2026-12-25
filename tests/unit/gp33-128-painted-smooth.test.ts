import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createShapeObject } from "@/components/workplane/viewportShapeObjects";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

// Without the kernel a stroke colours whole faces, which is all these need: how a body is lit does not ask for its cuts.

/** How many of a body's triangles are lit as part of a round surface, their three corners not facing the same way. */
function roundTriangles(shape: WorkplaneShape) {
  let round = 0;
  createShapeObject(shape, false).traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !mesh.userData.shapeSurface) return;
    const normal = mesh.geometry.getAttribute("normal");
    const index = mesh.geometry.index;
    const corners = index ? index.count : normal.count;
    for (let at = 0; at + 2 < corners; at += 3) {
      const [a, b, c] = [at, at + 1, at + 2].map((corner) => new THREE.Vector3().fromBufferAttribute(normal, index ? index.getX(corner) : corner));
      if (a.distanceTo(b) > 1e-3 || a.distanceTo(c) > 1e-3) round += 1;
    }
  });
  return round;
}

const paintedLike = (shape: WorkplaneShape): WorkplaneShape => ({
  ...shape,
  id: `${shape.id}-painted`,
  paint: [{ mode: "fill", color: "#ff0000", size: [shape.width ?? shape.size, shape.height, shape.depth ?? shape.size], point: [0, shape.height, 0], normal: [0, 1, 0], angle: 5 }],
} as unknown as WorkplaneShape);

const body = (kind: string, more: Partial<WorkplaneShape> = {}) => {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  return { ...makeShapeFromAsset(asset), id: `${kind}-${JSON.stringify(more).length}`, ...more } as WorkplaneShape;
};

function meshBody(id: string, geometry: THREE.BufferGeometry, normals: boolean) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.computeBoundingBox();
  flat.translate(0, -flat.boundingBox!.min.y, 0);
  const positions = [...flat.getAttribute("position").array];
  return {
    ...body("box"), kind: "mesh", id, width: 20, depth: 20, height: 20, size: 20,
    importedMesh: { positions, triangleCount: positions.length / 9, baseWidth: 20, baseDepth: 20, baseHeight: 20, sourceFormat: "stl", ...(normals ? { normals: [...flat.getAttribute("normal").array] } : {}) },
  } as unknown as WorkplaneShape;
}

describe("a painted body is lit as it is without paint", () => {
  it("round bodies stay round with a colour on them", () => {
    for (const kind of ["cylinder", "sphere", "cone", "ellipse"]) {
      const shape = body(kind);
      expect(roundTriangles(shape), kind).toBeGreaterThan(50);
      expect(roundTriangles(paintedLike(shape)), kind).toBeGreaterThan(50);
    }
  });

  it("every shape of the library is round with paint where it is without, and flat where it is flat", () => {
    const different: string[] = [];
    let compared = 0;
    for (const kind of new Set(toolbarShapeAssets.map((asset) => asset.kind))) {
      if (kind === "text" || kind === "ruler") continue; // Letters need their fonts, a ruler cannot be painted.
      const shape = body(kind);
      compared += 1;
      if (roundTriangles(shape) > 0 !== roundTriangles(paintedLike(shape)) > 0) different.push(kind);
    }
    expect(different).toEqual([]);
    expect(compared).toBeGreaterThan(55);
  }, 90_000);

  it("a slice of a cylinder and a polygon of many sides stay flat, a twisted box is round in its bands", () => {
    for (const shape of [body("cylinder", { cylinderAngle: 120 }), body("polygon", { sides: 24 })]) {
      expect(roundTriangles(shape)).toBe(0);
      expect(roundTriangles(paintedLike(shape))).toBe(0);
    }
    const twisted = body("box", { extrudeTwist: 60 });
    expect(roundTriangles(twisted)).toBeGreaterThan(0);
    expect(roundTriangles(paintedLike(twisted))).toBeGreaterThan(0);
  });

  it("an imported mesh goes by its own normals", () => {
    const sphere = () => new THREE.SphereGeometry(10, 32, 24);
    const facets = sphere().toNonIndexed();
    facets.computeVertexNormals();
    for (const [shape, round] of [[meshBody("own", sphere(), true), true], [meshBody("facets", facets, true), false], [meshBody("none", sphere(), false), false],
      [{ ...meshBody("tapered", sphere(), true), taperTopScale: 0.5 }, false], [{ ...body("cylinder"), id: "tapered cylinder", taperTopScale: 0.5 }, true]] as const) {
      expect(roundTriangles(shape) > 0, shape.id).toBe(round);
      expect(roundTriangles(paintedLike(shape)) > 0, `${shape.id} painted`).toBe(round);
    }
  });
});
