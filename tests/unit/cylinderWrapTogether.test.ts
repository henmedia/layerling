import Module, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { joinWrapBounds, meshWrapBounds, wrapMeshAroundCylinder, type CylinderWrapInput, type CylinderWrapOptions, type CylinderWrapResult } from "@/lib/cylinderWrap";
import { positionsWithoutFlatShells, solidWrapBender } from "@/lib/cylinderWrapSolid";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await Module();
  runtime.setup();
});

type Box = { x: [number, number]; y: [number, number]; z: [number, number] };

function box({ x, y, z }: Box): CylinderWrapInput {
  const solid = runtime.Manifold.cube([x[1] - x[0], y[1] - y[0], z[1] - z[0]]).translate([x[0], y[0], z[0]]);
  const mesh = solid.getMesh();
  const vertices: CylinderWrapInput["vertices"] = [];
  for (let at = 0; at < mesh.vertProperties.length; at += mesh.numProp) vertices.push([mesh.vertProperties[at], mesh.vertProperties[at + 1], mesh.vertProperties[at + 2]]);
  const faces: CylinderWrapInput["faces"] = [];
  for (let at = 0; at < mesh.triVerts.length; at += 3) faces.push([mesh.triVerts[at], mesh.triVerts[at + 1], mesh.triVerts[at + 2]]);
  solid.delete();
  return { vertices, faces };
}

/** A plate whose top and bottom are a grid of small triangles, as an image tool writes a lithophane layer. */
function griddedPlate(columns: number, rows: number, cell: number, thickness: number): CylinderWrapInput {
  const vertices: CylinderWrapInput["vertices"] = [];
  const faces: CylinderWrapInput["faces"] = [];
  const at = (level: number, i: number, j: number) => level * (columns + 1) * (rows + 1) + j * (columns + 1) + i;
  for (const y of [0, 1]) for (let j = 0; j <= rows; j += 1) for (let i = 0; i <= columns; i += 1) {
    vertices.push([i * cell, y ? thickness + 0.2 * Math.sin(i * 0.3) * Math.cos(j * 0.2) : 0, j * cell]);
  }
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

function together(bodies: CylinderWrapInput[], options: CylinderWrapOptions, solid = true) {
  const frame = joinWrapBounds(bodies.map((body) => meshWrapBounds(body)!))!;
  return bodies.map((body) => {
    const result = wrapMeshAroundCylinder(body, { ...options, frame }, solid ? solidWrapBender(runtime) : undefined);
    if ("error" in result) throw new Error(result.error);
    return result;
  });
}

/** Where the points of a wrapped body are: distance from the axis, angle in degrees, height in the scene. */
function reach(result: CylinderWrapResult) {
  const radii: number[] = [];
  const angles: number[] = [];
  const heights: number[] = [];
  for (let at = 0; at < result.positions.length; at += 3) {
    const [x, y, z] = result.positions.slice(at, at + 3);
    radii.push(Math.hypot(x, z));
    angles.push(Math.atan2(x, z) * 180 / Math.PI);
    heights.push(y + result.flatBottom);
  }
  const span = (values: number[]) => [values.reduce((a, b) => Math.min(a, b)), values.reduce((a, b) => Math.max(a, b))];
  return { radius: span(radii), angle: span(angles), height: span(heights) };
}

function volume(positions: ArrayLike<number>) {
  let sum = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = Array.from({ length: 9 }, (_, k) => positions[i + k]);
    sum += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return sum;
}

function openEdges(positions: number[]) {
  const point = (at: number) => `${positions[at].toFixed(6)},${positions[at + 1].toFixed(6)},${positions[at + 2].toFixed(6)}`;
  const count = new Map<string, number>();
  for (let i = 0; i < positions.length; i += 9) {
    const corners = [point(i), point(i + 3), point(i + 6)];
    corners.forEach((corner, index) => {
      const key = [corner, corners[(index + 1) % 3]].sort().join("|");
      count.set(key, (count.get(key) ?? 0) + 1);
    });
  }
  return [...count.values()].filter((value) => value !== 2).length;
}

/** Several bodies wrapped together keep their places to each other (Discussion #2976). */
describe("wrapping several bodies together", () => {
  it("keeps colour layers stacked: the upper one begins at the radius the lower one ends", () => {
    for (const solid of [true, false]) {
      const [lower, upper] = together([
        box({ x: [0, 60], y: [0, 1], z: [0, 20] }),
        box({ x: [0, 60], y: [1, 3], z: [0, 20] }),
      ], { diameter: 80 }, solid);
      expect(reach(lower).radius[1]).toBeCloseTo(41, 3);
      expect(reach(upper).radius[1]).toBeCloseTo(43, 3);
      // Chords between two cuts lie a hair inside the circle, the corners are on it.
      expect(reach(upper).radius[0]).toBeCloseTo(41, 1);
      reach(upper).angle.forEach((angle, index) => expect(angle).toBeCloseTo(reach(lower).angle[index], 3));
      expect(upper.flatCenter).toEqual(lower.flatCenter);
      expect(upper.thickness).toBe(3);
      expect([lower.outerRadius, upper.outerRadius]).toEqual([41, 43]);
    }
  });

  it("keeps letters side by side and at their own heights", () => {
    const [left, right] = together([
      box({ x: [0, 10], y: [0, 2], z: [0, 20] }),
      box({ x: [30, 40], y: [0, 2], z: [0, 5] }),
    ], { diameter: 80 });
    const degrees = (length: number) => length / 40 * 180 / Math.PI;
    expect(reach(left).angle[0]).toBeCloseTo(-degrees(20), 3);
    expect(reach(left).angle[1]).toBeCloseTo(-degrees(10), 3);
    expect(reach(right).angle[0]).toBeCloseTo(degrees(10), 3);
    expect(reach(left).height[0]).toBeCloseTo(0, 5);
    expect(reach(left).height[1]).toBeCloseTo(20, 5);
    // The short one lay at the back of the plate, so it stands at the top of the wall, on a bottom of its own.
    expect(right.flatBottom).toBeCloseTo(15, 6);
    expect(right.height).toBeCloseTo(5, 6);
    expect(reach(right).height[0]).toBeCloseTo(15, 5);
    expect(reach(right).height[1]).toBeCloseTo(20, 5);
  });

  it("keeps them together inward, standing and once around", () => {
    const [deep, shallow] = together([
      box({ x: [0, 60], y: [0, 1], z: [0, 20] }),
      box({ x: [0, 60], y: [1, 3], z: [0, 20] }),
    ], { diameter: 80, inward: true });
    expect(reach(shallow).radius[1]).toBeCloseTo(40.05, 3);
    expect(reach(deep).radius[1]).toBeCloseTo(reach(shallow).radius[0], 1);

    const [back, front] = together([
      box({ x: [0, 60], y: [5, 25], z: [0, 1] }),
      box({ x: [0, 60], y: [10, 20], z: [1, 3] }),
    ], { diameter: 80, standing: true });
    expect(reach(back).height[0]).toBeCloseTo(5, 5);
    expect(reach(back).height[1]).toBeCloseTo(25, 5);
    expect(reach(front).height[0]).toBeCloseTo(10, 5);
    expect(reach(front).height[1]).toBeCloseTo(20, 5);
    expect(reach(back).radius[1]).toBeCloseTo(41, 3);
    expect(reach(front).radius[1]).toBeCloseTo(43, 3);
    expect(front.flatCenter).toEqual(back.flatCenter);

    const [band, half] = together([
      box({ x: [0, 100], y: [0, 1], z: [0, 10] }),
      box({ x: [0, 50], y: [1, 2], z: [0, 10] }),
    ], { diameter: 0, fullCircle: true });
    expect(half.diameter).toBe(band.diameter);
    expect(band.diameter).toBeCloseTo(100 / Math.PI, 2);
    const inner = band.diameter / 2;
    expect(Math.abs(volume(half.positions) / (Math.PI * ((inner + 2) ** 2 - (inner + 1) ** 2) * 10 / 2) - 1)).toBeLessThan(2e-3);
    expect(openEdges(band.positions)).toBe(0);
    expect(openEdges(half.positions)).toBe(0);
  });

  it("measures length and thickness over all of them", () => {
    const bodies = [box({ x: [0, 20], y: [0, 2], z: [0, 5] }), box({ x: [80, 100], y: [0, 2], z: [0, 5] })];
    const frame = joinWrapBounds(bodies.map((body) => meshWrapBounds(body)!))!;
    expect(wrapMeshAroundCylinder(bodies[0], { diameter: 20 })).not.toHaveProperty("error");
    expect(wrapMeshAroundCylinder(bodies[0], { diameter: 20, frame })).toEqual({ error: "tooWide" });
  });
});

/** A lithophane layer with a flat gridded back took minutes, nearly all of it in the kernel's decompose() (Discussion #2976). */
describe("wrapping a finely gridded body", () => {
  it("gives a fine mesh closed, of the same volume and no heavier than the plain triangle cut", () => {
    const plate = griddedPlate(120, 60, 0.5, 1);
    expect(plate.faces.length).toBeGreaterThan(20_000);
    const withKernel = wrapMeshAroundCylinder(plate, { diameter: 80 }, solidWrapBender(runtime));
    const plain = wrapMeshAroundCylinder(plate, { diameter: 80 });
    if ("error" in withKernel || "error" in plain) throw new Error("not wrapped");
    expect(withKernel.positions.length).toBeLessThanOrEqual(plain.positions.length);
    expect(openEdges(withKernel.positions)).toBe(0);
    expect(Math.abs(volume(withKernel.positions) / volume(plain.positions) - 1)).toBeLessThan(1e-3);
  });

  /** The plain cut ran over the given corners, not the joined ones, and left hundreds of edges open (found in review). */
  it("closes a fine mesh whose touching corners lie a hair apart", () => {
    const plate = griddedPlate(120, 60, 0.5, 1);
    let seed = 7;
    const shift = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2e-5;
    const vertices: CylinderWrapInput["vertices"] = [];
    const faces: CylinderWrapInput["faces"] = [];
    // As a file gives it: three corners of its own per triangle, those of the side walls not quite in the same place.
    plate.faces.forEach((face, index) => {
      const wall = index >= 120 * 60 * 4;
      faces.push([vertices.length, vertices.length + 1, vertices.length + 2]);
      for (const corner of face) vertices.push(plate.vertices[corner].map((value) => value + (wall ? shift() : 0)) as [number, number, number]);
    });
    const result = wrapMeshAroundCylinder({ vertices, faces }, { diameter: 80 }, solidWrapBender(runtime));
    if ("error" in result) throw new Error(result.error);
    expect(openEdges(result.positions)).toBe(0);
  });

  it("still joins the ends of a fine mesh once around with the kernel", () => {
    const plate = griddedPlate(120, 60, 0.5, 1);
    const ring = wrapMeshAroundCylinder(plate, { diameter: 0, fullCircle: true }, solidWrapBender(runtime));
    const cut = wrapMeshAroundCylinder(plate, { diameter: 0, fullCircle: true });
    if ("error" in ring || "error" in cut) throw new Error("not wrapped");
    expect(ring.positions).not.toEqual(cut.positions);
    expect(Math.abs(volume(ring.positions) / volume(cut.positions) - 1)).toBeLessThan(3e-3);
  }, 30_000);

  /** Rounded points give the flat shells between hollow and outside a volume of their own, so it is their thickness that counts. */
  it("gives a hollow box as its outside and its hollow, whatever its sizes", () => {
    let seed = 11;
    const random = (from: number, to: number) => from + ((seed = (seed * 16807) % 2147483647) / 2147483647) * (to - from);
    const sizes = [{ size: [60, 8, 20], hollow: [50, 4, 12], at: [5, 2, 4], diameter: 80 }];
    while (sizes.length < 40) {
      const size = [random(20, 100), random(3, 12), random(8, 40)];
      const hollow = size.map((value) => value * random(0.3, 0.8));
      sizes.push({ size, hollow, at: size.map((value, axis) => (value - hollow[axis]) * random(0.2, 0.8)), diameter: random(40, 120) });
    }
    for (const { size, hollow, at, diameter } of sizes) {
      const outside = runtime.Manifold.cube(size as [number, number, number]);
      const inside = runtime.Manifold.cube(hollow as [number, number, number]).translate(at as [number, number, number]);
      const mesh = outside.subtract(inside).getMesh();
      const vertices: CylinderWrapInput["vertices"] = [];
      for (let k = 0; k < mesh.vertProperties.length; k += mesh.numProp) vertices.push([mesh.vertProperties[k], mesh.vertProperties[k + 1], mesh.vertProperties[k + 2]]);
      const faces: CylinderWrapInput["faces"] = [];
      for (let k = 0; k < mesh.triVerts.length; k += 3) faces.push([mesh.triVerts[k], mesh.triVerts[k + 1], mesh.triVerts[k + 2]]);
      const result = wrapMeshAroundCylinder({ vertices, faces }, { diameter }, solidWrapBender(runtime));
      if ("error" in result) throw new Error(result.error);
      expect(openEdges(result.positions), JSON.stringify({ size, hollow, at, diameter })).toBe(0);
    }
  }, 60_000);

  it("drops the shells without volume and keeps a hollow", () => {
    const solid = runtime.Manifold.cube([10, 10, 10]);
    const hollow = solid.subtract(runtime.Manifold.cube([4, 4, 4]).translate([3, 3, 3])).getMesh();
    const count = hollow.vertProperties.length / hollow.numProp;
    // Two triangles back to back: a shell without volume.
    const mesh = {
      numProp: 3,
      vertProperties: [...hollow.vertProperties, 20, 0, 0, 21, 0, 0, 20, 1, 0],
      triVerts: [...hollow.triVerts, count, count + 1, count + 2, count, count + 2, count + 1],
    };
    const kept = positionsWithoutFlatShells(mesh);
    expect(kept.length / 9).toBe(hollow.triVerts.length / 3);
    expect(volume(kept)).toBeCloseTo(1000 - 64, 3);
    // Nothing but flat shells: everything stays, rather than an empty body.
    expect(positionsWithoutFlatShells({ ...mesh, triVerts: mesh.triVerts.slice(-6) }).length).toBe(18);
  });
});
