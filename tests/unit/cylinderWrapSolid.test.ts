import Module, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { CYLINDER_WRAP_INWARD_OVERSHOOT_MM, CYLINDER_WRAP_STEP_DEGREES, wrapMeshAroundCylinder, type CylinderWrapInput } from "@/lib/cylinderWrap";
import { solidWrapBender } from "@/lib/cylinderWrapSolid";
import { meshForShape } from "@/lib/editorMeshCore";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await Module();
  runtime.setup();
});

function shapeMesh(kind: string, fields: Partial<WorkplaneShape> = {}) {
  return meshForShape({ ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === kind)!, { x: 0, z: 0 }), ...fields } as WorkplaneShape);
}

function wrapped(mesh: CylinderWrapInput, diameter: number, inward: boolean, solid: boolean) {
  const result = wrapMeshAroundCylinder(mesh, { diameter, inward }, solid ? solidWrapBender(runtime) : undefined);
  if ("error" in result) throw new Error(result.error);
  return result;
}

function box(positions: number[]) {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (let index = 0; index < positions.length; index += 1) {
    low[index % 3] = Math.min(low[index % 3], positions[index]);
    high[index % 3] = Math.max(high[index % 3], positions[index]);
  }
  return [...low, ...high];
}

/** The directions from the axis the points lie in: one for each cut across the arc. */
function directions(positions: number[]) {
  const found = new Set<number>();
  for (let i = 0; i < positions.length; i += 3) found.add(Math.round(((Math.atan2(positions[i], positions[i + 2]) * 180) / Math.PI / CYLINDER_WRAP_STEP_DEGREES) * 100));
  return found.size;
}

/** Edges that are not shared by exactly two triangles, a point being a point to the micrometre. */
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

function signedVolume(positions: number[]) {
  let volume = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.slice(i, i + 9);
    volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return volume;
}

/** A closed body is wrapped strip by strip with the solid kernel: the same body in far fewer triangles (Discussion #1975). */
describe("wrapping with the solid kernel", () => {
  for (const [diameter, inward] of [[4, false], [20, false], [20, true], [50, false], [400, false]] as const) {
    it(`gives the same box on a wall of ${diameter} mm${inward ? ", engraved" : ""}, closed and in every strip`, () => {
      const mesh = shapeMesh("box", { width: diameter * 1.5, depth: 10, height: diameter > 10 ? 2 : 0.5 });
      const before = wrapped(mesh, diameter, inward, false);
      const after = wrapped(mesh, diameter, inward, true);
      expect(after.positions.length).toBeLessThan(before.positions.length);
      expect({ ...after, positions: null }).toEqual({ ...before, positions: null });
      const size = box(before.positions);
      box(after.positions).forEach((value, index) => expect(Math.abs(value - size[index])).toBeLessThan(5e-4));
      expect(Math.abs(signedVolume(after.positions) / signedVolume(before.positions) - 1)).toBeLessThan(1e-4);
      expect(directions(after.positions)).toBe(directions(before.positions));
      expect(openEdges(after.positions)).toBe(0);
    });
  }

  it("keeps a Patties plate at a few ten thousand triangles instead of hundreds of thousands", () => {
    const mesh = shapeMesh("patties");
    const before = wrapped(mesh, 50, false, false);
    const after = wrapped(mesh, 50, false, true);
    expect(before.positions.length / 9).toBeGreaterThan(500000);
    expect(after.positions.length / 9).toBeLessThan(30000);
    expect(Math.abs(signedVolume(after.positions) / signedVolume(before.positions) - 1)).toBeLessThan(1e-3);
    expect(openEdges(after.positions)).toBe(0);
  }, 60000);

  it("closes a body that goes once around into a ring", () => {
    const after = wrapped(shapeMesh("box", { width: 2 * Math.PI * 20 - 1e-6, depth: 10, height: 2 }), 40, false, true);
    expect(Math.abs(signedVolume(after.positions) / (Math.PI * (22 * 22 - 20 * 20) * 10) - 1)).toBeLessThan(2e-3);
  });

  function genus(positions: number[]) {
    const mesh = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(positions), triVerts: Uint32Array.from({ length: positions.length / 3 }, (_, index) => index) });
    mesh.merge();
    return runtime.Manifold.ofMesh(mesh).genus();
  }

  /** Once around on purpose (Discussion #2383): the ends no longer just touch, a slit between two faces, but join. */
  it("joins the ends of a body wrapped once around into one closed ring", () => {
    for (const inward of [false, true]) {
      const mesh = shapeMesh("box", { width: 100, depth: 10, height: 2 });
      const flat = wrapMeshAroundCylinder(mesh, { diameter: 0, inward, fullCircle: true });
      const ring = wrapMeshAroundCylinder(mesh, { diameter: 0, inward, fullCircle: true }, solidWrapBender(runtime));
      if ("error" in ring || "error" in flat) throw new Error("not wrapped");
      expect(ring.diameter).toBeCloseTo(100 / Math.PI, 2);
      expect(ring.diameter).toBeLessThan(100 / Math.PI);
      // The kernel took it: far fewer triangles than the cut triangle by triangle.
      expect(ring.positions.length).toBeLessThan(flat.positions.length);
      expect(shells(ring.positions)).toBe(1);
      expect(genus(ring.positions)).toBe(1);
      expect(openEdges(ring.positions)).toBe(0);
      // An engraving reaches a little beyond the wall, so a hole cuts through it.
      const inner = inward ? ring.diameter / 2 - 2 : ring.diameter / 2;
      const outer = inward ? ring.diameter / 2 + CYLINDER_WRAP_INWARD_OVERSHOOT_MM : ring.diameter / 2 + 2;
      expect(Math.abs(signedVolume(ring.positions) / (Math.PI * (outer * outer - inner * inner) * 10) - 1)).toBeLessThan(3e-3);
    }
    // Thick ends on a thin band: the overlap was more than the volume check allowed, and it fell back to the open cut (Antigravity).
    for (const [band, end] of [[[100, 1, 10], [2, 10, 20]], [[100, 0.2, 1], [1, 10, 20]]] as const) {
      const body = runtime.Manifold.cube([...band]).translate([-band[0] / 2, 0, -band[2] / 2])
        .add(runtime.Manifold.cube([...end]).translate([-band[0] / 2, 0, -end[2] / 2]))
        .add(runtime.Manifold.cube([...end]).translate([band[0] / 2 - end[0], 0, -end[2] / 2]));
      const flat = wrapMeshAroundCylinder(meshOf(body), { diameter: 0, fullCircle: true });
      const thick = wrapMeshAroundCylinder(meshOf(body), { diameter: 0, fullCircle: true }, solidWrapBender(runtime));
      if ("error" in thick || "error" in flat) throw new Error("not wrapped");
      expect(thick.positions.length).toBeLessThan(flat.positions.length / 10);
      expect(shells(thick.positions)).toBe(1);
      expect(genus(thick.positions)).toBe(1);
      expect(openEdges(thick.positions)).toBe(0);
    }
    // Ends of different shapes: an L whose foot lies at one end only.
    const l = runtime.Manifold.cube([80, 2, 10]).translate([-40, 0, -5]).add(runtime.Manifold.cube([10, 2, 10]).translate([-40, 0, 5]));
    const ring = wrapMeshAroundCylinder(meshOf(l), { diameter: 0, fullCircle: true }, solidWrapBender(runtime));
    if ("error" in ring) throw new Error(ring.error);
    expect(shells(ring.positions)).toBe(1);
    expect(genus(ring.positions)).toBe(1);
    expect(openEdges(ring.positions)).toBe(0);
  });

  it("wraps an open mesh triangle by triangle, as before", () => {
    const mesh = shapeMesh("box", { width: 20, depth: 10, height: 2 });
    const open = { vertices: mesh.vertices, faces: mesh.faces.slice(2) };
    expect(wrapped(open, 30, false, true).positions).toEqual(wrapped(open, 30, false, false).positions);
  });

  /** A kernel body as a welded mesh, x across the arc, y off the wall. */
  function meshOf(solid: InstanceType<ManifoldToplevel["Manifold"]>): CylinderWrapInput {
    const mesh = solid.getMesh();
    const vertices: CylinderWrapInput["vertices"] = [];
    for (let index = 0; index < mesh.vertProperties.length; index += mesh.numProp) vertices.push([mesh.vertProperties[index], mesh.vertProperties[index + 1], mesh.vertProperties[index + 2]]);
    const faces: CylinderWrapInput["faces"] = [];
    for (let index = 0; index < mesh.triVerts.length; index += 3) faces.push([mesh.triVerts[index], mesh.triVerts[index + 1], mesh.triVerts[index + 2]]);
    return { vertices, faces };
  }

  function shells(positions: number[]) {
    const mesh = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(positions), triVerts: Uint32Array.from({ length: positions.length / 3 }, (_, index) => index) });
    mesh.merge();
    return runtime.Manifold.ofMesh(mesh).decompose().length;
  }

  it("counts the overlap of a group of two bodies once", () => {
    const left = runtime.Manifold.cube([30, 2, 10]).translate([-25, 0, -5]);
    const right = runtime.Manifold.cube([30, 2, 10]).translate([-5, 0, -5]);
    const group = wrapped(meshOf(runtime.Manifold.compose([left, right])), 50, false, true);
    const joined = wrapped(meshOf(left.add(right)), 50, false, true);
    expect(Math.abs(signedVolume(group.positions) / signedVolume(joined.positions) - 1)).toBeLessThan(1e-3);
    expect(shells(group.positions)).toBe(1);
    expect(openEdges(group.positions)).toBe(0);
  });

  it("keeps a closed hollow inside a body", () => {
    const outer = runtime.Manifold.cube([40, 6, 10]).translate([-20, 0, -5]);
    const inner = runtime.Manifold.cube([30, 2, 6]).translate([-15, 2, -3]);
    const mesh = meshOf(outer.subtract(inner));
    const hollow = wrapped(mesh, 50, false, true);
    const before = wrapped(mesh, 50, false, false);
    expect(Math.abs(signedVolume(hollow.positions) / signedVolume(before.positions) - 1)).toBeLessThan(1e-3);
  });

  it("keeps the hollow of two overlapping bodies, one of them hollow", () => {
    const outer = runtime.Manifold.cube([30, 6, 10]).translate([-25, 0, -5]);
    const inner = runtime.Manifold.cube([10, 2, 6]).translate([-22, 2, -3]);
    const right = runtime.Manifold.cube([30, 6, 10]).translate([-5, 0, -5]);
    const group = wrapped(meshOf(runtime.Manifold.compose([outer.subtract(inner), right])), 50, false, true);
    const joined = wrapped(meshOf(outer.add(right).subtract(inner)), 50, false, true);
    expect(Math.abs(signedVolume(group.positions) / signedVolume(joined.positions) - 1)).toBeLessThan(1e-3);
  });

  /**
   * Joining the strips of a hollow body left flat shells without volume on the cuts, between the hollow and the outside:
   * ten shells instead of two for this box, and sixteen edges that belonged to four triangles.
   */
  it("gives a hollow body as its outside and its hollow, without flat shells on the cuts", () => {
    const outer = runtime.Manifold.cube([40, 6, 10]).translate([-20, 0, -5]);
    const inner = runtime.Manifold.cube([30, 2, 6]).translate([-15, 2, -3]);
    for (const inward of [false, true]) {
      const hollow = wrapped(meshOf(outer.subtract(inner)), 50, inward, true);
      expect(shells(hollow.positions)).toBe(2);
      expect(openEdges(hollow.positions)).toBe(0);
      if (!inward) expect(signedVolume(hollow.positions)).toBeCloseTo(2284.34, 1);
    }
    // A hollow sphere is cut through its round walls: the flat shells there have more than four triangles.
    const ball = wrapped(meshOf(runtime.Manifold.sphere(8, 48).subtract(runtime.Manifold.sphere(5, 48)).translate([0, 8, 0])), 60, false, true);
    expect(shells(ball.positions)).toBe(2);
    expect(openEdges(ball.positions)).toBe(0);
    // Next to a second body that overlaps the first: still one outside and one hollow.
    const group = wrapped(meshOf(runtime.Manifold.compose([outer.subtract(inner), runtime.Manifold.cube([20, 6, 10]).translate([12, 0, -5])])), 50, false, true);
    expect(shells(group.positions)).toBe(2);
    expect(openEdges(group.positions)).toBe(0);
  });

  it("leaves a body with a hole through it, a solid one and two apart as they were", () => {
    const plate = runtime.Manifold.cube([40, 6, 10]).translate([-20, 0, -5]);
    const through = wrapped(meshOf(plate.subtract(runtime.Manifold.cube([30, 10, 6]).translate([-15, -2, -3]))), 50, false, true);
    expect(through.positions.length / 9).toBe(672);
    expect(shells(through.positions)).toBe(1);
    expect(openEdges(through.positions)).toBe(0);
    expect(signedVolume(through.positions)).toBeCloseTo(1478.11, 1);
    const solid = wrapped(meshOf(plate), 50, false, true);
    expect(solid.positions.length / 9).toBe(372);
    expect(shells(solid.positions)).toBe(1);
    expect(openEdges(solid.positions)).toBe(0);
    const apart = wrapped(meshOf(runtime.Manifold.compose([runtime.Manifold.cube([10, 2, 10]).translate([-20, 0, -5]), runtime.Manifold.cube([10, 2, 10]).translate([5, 0, -5])])), 50, false, true);
    expect(apart.positions.length / 9).toBe(216);
    expect(shells(apart.positions)).toBe(2);
    expect(openEdges(apart.positions)).toBe(0);
  });
});
