import Module, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { wrapMeshAroundCylinder, type CylinderWrapInput, type CylinderWrapOptions } from "@/lib/cylinderWrap";
import { solidWrapBender } from "@/lib/cylinderWrapSolid";

/*
 * Which fine bodies are cut triangle by triangle and which strip by strip (cross-read of audit gp33-02). The bumpy ones go fast
 * triangle by triangle; a plate with many holes went from 4 to 68 seconds that way and came out a third heavier.
 */

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await Module();
  runtime.setup();
});

function meshOf(solid: InstanceType<ManifoldToplevel["Manifold"]>): CylinderWrapInput {
  const mesh = solid.getMesh();
  const vertices: CylinderWrapInput["vertices"] = [];
  for (let at = 0; at < mesh.vertProperties.length; at += mesh.numProp) vertices.push([mesh.vertProperties[at], mesh.vertProperties[at + 1], mesh.vertProperties[at + 2]]);
  const faces: CylinderWrapInput["faces"] = [];
  for (let at = 0; at < mesh.triVerts.length; at += 3) faces.push([mesh.triVerts[at], mesh.triVerts[at + 1], mesh.triVerts[at + 2]]);
  return { vertices, faces };
}

function perforatedPlate(columns: number, rows: number, pitch: number, radius: number, segments: number, thickness: number) {
  const { CrossSection } = runtime;
  const holes = [];
  for (let i = 0; i < columns; i += 1) for (let j = 0; j < rows; j += 1) holes.push(CrossSection.circle(radius, segments).translate([(i + 0.5) * pitch, (j + 0.5) * pitch]));
  return meshOf(CrossSection.square([columns * pitch, rows * pitch]).subtract(CrossSection.compose(holes)).extrude(thickness).rotate([-90, 0, 0]));
}

/** A plate of small triangles between two heights. */
function grid(columns: number, rows: number, cell: number, bottom: number, top: (i: number, j: number) => number): CylinderWrapInput {
  const vertices: CylinderWrapInput["vertices"] = [];
  const faces: CylinderWrapInput["faces"] = [];
  const at = (level: number, i: number, j: number) => level * (columns + 1) * (rows + 1) + j * (columns + 1) + i;
  for (const level of [0, 1]) for (let j = 0; j <= rows; j += 1) for (let i = 0; i <= columns; i += 1) vertices.push([i * cell, level ? top(i, j) : bottom, j * cell]);
  const quad = (a: number, b: number, c: number, d: number) => faces.push([a, b, c], [a, c, d]);
  for (let j = 0; j < rows; j += 1) for (let i = 0; i < columns; i += 1) {
    quad(at(0, i, j), at(0, i + 1, j), at(0, i + 1, j + 1), at(0, i, j + 1));
    quad(at(1, i, j), at(1, i, j + 1), at(1, i + 1, j + 1), at(1, i + 1, j));
  }
  for (let i = 0; i < columns; i += 1) {
    quad(at(0, i, 0), at(1, i, 0), at(1, i + 1, 0), at(0, i + 1, 0));
    quad(at(0, i + 1, rows), at(1, i + 1, rows), at(1, i, rows), at(0, i, rows));
  }
  for (let j = 0; j < rows; j += 1) {
    quad(at(0, 0, j + 1), at(1, 0, j + 1), at(1, 0, j), at(0, 0, j));
    quad(at(0, columns, j), at(1, columns, j), at(1, columns, j + 1), at(0, columns, j + 1));
  }
  return { vertices, faces };
}

/**
 * Wraps and counts how often a body is cut in two (once at most triangle by triangle, a hundred times and more for strips) and the
 * most triangles the kernel was handed at once.
 */
function wrap(mesh: CylinderWrapInput, options: CylinderWrapOptions) {
  let prototype = Object.getPrototypeOf(runtime.Manifold.cube([1, 1, 1])) as Record<string, unknown>;
  while (!Object.prototype.hasOwnProperty.call(prototype, "splitByPlane")) prototype = Object.getPrototypeOf(prototype) as Record<string, unknown>;
  const original = prototype.splitByPlane as (...args: unknown[]) => unknown;
  let splits = 0;
  prototype.splitByPlane = function (this: unknown, ...args: unknown[]) {
    splits += 1;
    return original.apply(this, args);
  };
  const ofMesh = runtime.Manifold.ofMesh;
  let handed = 0;
  runtime.Manifold.ofMesh = (piece) => {
    handed = Math.max(handed, piece.triVerts.length / 3);
    return ofMesh.call(runtime.Manifold, piece);
  };
  try {
    const result = wrapMeshAroundCylinder(mesh, options, solidWrapBender(runtime));
    if ("error" in result) throw new Error(result.error);
    return { splits, handed, positions: result.positions };
  } finally {
    prototype.splitByPlane = original;
    runtime.Manifold.ofMesh = ofMesh;
  }
}

function badEdges(positions: number[]) {
  const ids = new Map<string, number>();
  const point = (at: number) => {
    const key = `${positions[at].toFixed(6)},${positions[at + 1].toFixed(6)},${positions[at + 2].toFixed(6)}`;
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key)!;
  };
  const count = new Map<number, number>();
  for (let i = 0; i < positions.length; i += 9) {
    const corners = [point(i), point(i + 3), point(i + 6)];
    corners.forEach((a, index) => {
      const b = corners[(index + 1) % 3];
      const key = Math.min(a, b) * 1e7 + Math.max(a, b);
      count.set(key, (count.get(key) ?? 0) + 1);
    });
  }
  return [...count.values()].filter((value) => value !== 2).length;
}

describe("fine bodies wrapped round a cylinder", () => {
  it.each([["once around", { diameter: 0, fullCircle: true }], ["350 degrees", { diameter: 108 / Math.PI * 360 / 350 }]] as const)("a plate with many holes %s is still cut into strips", (_, options) => {
    const plate = perforatedPlate(36, 10, 3, 1, 16, 1);
    expect(plate.faces.length).toBeGreaterThan(20_000);
    expect(wrap(plate, options).splits).toBeGreaterThan(100);
  }, 30_000);

  it("a plate with many holes over a part of the wall is not cut into many times the triangles it needs", () => {
    const plate = perforatedPlate(48, 10, 1.5, 0.5, 14, 1);
    expect(plate.faces.length).toBeGreaterThan(20_000);
    const result = wrap(plate, { diameter: 72 / Math.PI * 360 / 150 });
    expect(result.splits).toBe(0);
    // Three times is the most a body that goes this way needs; it was handed fifteen times, and the kernel took seconds to join them again.
    expect(result.handed).toBeLessThan(plate.faces.length * 3);
    expect(badEdges(result.positions)).toBe(0);
  }, 60_000);

  it("a bumpy plate goes triangle by triangle once around and nearly around", () => {
    const plate = grid(120, 45, 0.5, 0, (i, j) => 1 + 0.2 * Math.sin(i * 0.3) * Math.cos(j * 0.2));
    expect(plate.faces.length).toBeGreaterThan(20_000);
    expect(wrap(plate, { diameter: 0, fullCircle: true }).splits).toBe(1);
    expect(wrap(plate, { diameter: 60 / Math.PI * 360 / 350 }).splits).toBe(0);
  }, 30_000);

  it.each([["over a part of the wall", { diameter: 72 }, 0], ["once around", { diameter: 0, fullCircle: true }, 1]] as const)("two fine layers that touch in one mesh go triangle by triangle %s, without the skin between them", (_, options, splits) => {
    const bump = (i: number, j: number) => 2 + 0.2 * Math.sin(i * 0.3) * Math.cos(j * 0.2);
    const lower = grid(120, 45, 0.5, 0, () => 1), upper = grid(120, 45, 0.5, 1, bump);
    const both: CylinderWrapInput = {
      vertices: [...lower.vertices, ...upper.vertices],
      faces: [...lower.faces, ...upper.faces.map(([a, b, c]) => [a + lower.vertices.length, b + lower.vertices.length, c + lower.vertices.length] as [number, number, number])],
    };
    const result = wrap(both, options);
    expect(result.splits).toBe(splits);
    expect(badEdges(result.positions)).toBe(0);
  }, 30_000);
});
