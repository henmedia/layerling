import type { Manifold, ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import type { BlendDetail } from "@/types/layerling";

/**
 * Blend (Discussion #2166): shapes that flow smoothly into each other, the smooth union of signed distances. The distance
 * to every part is sampled on a grid from the part's own mesh, the fields are joined with a polynomial smooth minimum and
 * `Manifold.levelSet` makes a body of them. A grid files every sharp edge down, so only its fill between the parts is used:
 * the result is the exact union of the parts plus that fill.
 */

/** Grid cells along the longest side. */
const CELLS: Record<BlendDetail, number> = { coarse: 50, medium: 75, fine: 110 };
/** With more points than this the cells get larger: memory and time. */
const MAX_GRID_POINTS = 4_000_000;

/** Polynomial smooth minimum (Inigo Quilez): the same as min(a, b) once they differ by more than k. */
export function smoothMin(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
}

type Grid = { min: [number, number, number]; cell: number; size: [number, number, number] };

/** How far outside a part its distance has to be right: the smooth minimum reaches 1.25 times the blend. */
const bandOf = (radius: number, cell: number) => 1.25 * radius + 3 * cell;

function gridRound(box: THREE.Box3, radius: number, detail: BlendDetail): Grid {
  const size = box.getSize(new THREE.Vector3()).toArray();
  let cell = Math.max(...size) / CELLS[detail];
  const pad = () => radius / 4 + 3 * cell;
  const count = () => size.map((length) => Math.ceil((length + 2 * pad()) / cell) + 1) as Grid["size"];
  while (count().reduce((a, b) => a * b, 1) > MAX_GRID_POINTS) cell *= 1.05;
  return { min: box.min.toArray().map((v) => v - pad()) as Grid["min"], cell, size: count() };
}

/**
 * The blended distances on the grid, negative inside. They are exact in a band round every surface only; further away they
 * are cut off at the band, which comes to the same for the smooth minimum. `zone` marks the points where a blend adds to it.
 */
function blendField(bvhs: MeshBVH[], radius: number, grid: Grid, zone: Uint8Array) {
  const [nx, ny, nz] = grid.size;
  const { cell } = grid;
  const band = bandOf(radius, cell);
  // Deeper than this it is inside whatever the other parts add.
  const deep = 3 * cell;
  const field = new Float32Array(nx * ny * nz).fill(Infinity);
  const at = (i: number, axis: number) => grid.min[axis] + i * cell;
  const point = new THREE.Vector3();
  const target = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 };
  const ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, 0, 1));
  const inside = new Uint8Array(nz);
  for (const bvh of bvhs) {
    const box = bvh.getBoundingBox(new THREE.Box3());
    const lo = box.min.toArray().map((v, axis) => Math.max(0, Math.floor((v - band - grid.min[axis]) / cell)));
    const hi = box.max.toArray().map((v, axis) => Math.min(grid.size[axis] - 1, Math.ceil((v + band - grid.min[axis]) / cell)));
    for (let j = lo[1]; j <= hi[1]; j += 1) {
      for (let i = lo[0]; i <= hi[0]; i += 1) {
        // Inside or out: one ray per column, an odd number of walls behind. A little off the grid, so it hits no edge.
        ray.origin.set(at(i, 0) + cell * 1.37e-4, at(j, 1) + cell * 2.71e-4, box.min.z - 1);
        const hits = bvh.raycast(ray, THREE.DoubleSide).map((hit) => hit.point.z).sort((a, b) => a - b);
        const walls = hits.filter((z, n) => n === 0 || z - hits[n - 1] > cell * 1e-6);
        let passed = 0;
        for (let k = 0; k < nz; k += 1) {
          while (passed < walls.length && walls[passed] < at(k, 2)) passed += 1;
          inside[k] = passed % 2;
        }
        for (let k = lo[2]; k <= hi[2]; k += 1) {
          const index = i + nx * (j + ny * k);
          const before = field[index];
          if (before <= -deep) continue;
          const limit = inside[k] ? deep : band;
          const distance = bvh.closestPointToPoint(point.set(at(i, 0), at(j, 1), at(k, 2)), target, 0, limit)?.distance ?? limit;
          const signed = inside[k] ? -distance : distance;
          field[index] = before === Infinity ? signed : smoothMin(before, signed, radius);
          if (before !== Infinity && Math.abs(before - signed) < radius) zone[index] = 1;
        }
      }
    }
  }
  for (let i = 0; i < field.length; i += 1) if (field[i] === Infinity) field[i] = band;
  return field;
}

/** The field between its points, and `outside` beyond the grid. */
function fieldAt(field: Float32Array, grid: Grid, outside: number) {
  const [nx, ny, nz] = grid.size;
  return (x: number, y: number, z: number) => {
    const fx = (x - grid.min[0]) / grid.cell, fy = (y - grid.min[1]) / grid.cell, fz = (z - grid.min[2]) / grid.cell;
    if (!(fx >= 0 && fy >= 0 && fz >= 0 && fx <= nx - 1 && fy <= ny - 1 && fz <= nz - 1)) return outside;
    const i = Math.min(Math.floor(fx), nx - 2), j = Math.min(Math.floor(fy), ny - 2), k = Math.min(Math.floor(fz), nz - 2);
    const u = fx - i, v = fy - j, w = fz - k;
    const row = (dj: number, dk: number) => {
      const index = i + nx * (j + dj + ny * (k + dk));
      return field[index] + (field[index + 1] - field[index]) * u;
    };
    const near = row(0, 0) + (row(1, 0) - row(0, 0)) * v;
    return near + (row(0, 1) + (row(1, 1) - row(0, 1)) * v - near) * w;
  };
}

/**
 * How far inside the blended surface the grid's body is laid, in cells. In the blend just enough for its fill to meet the
 * walls at an angle that joins cleanly; elsewhere a quarter of a cell, so that it does not run along a curved wall and
 * leave splinters there.
 */
const INSET = 0.05;
const FAR_INSET = 0.25;

/**
 * Every point of the grid's body moved onto the blended surface: in the blend with the distances from the meshes
 * themselves, elsewhere from the grid, where the union swallows it anyway. Two Newton steps do, as a point starts within
 * a cell of its place.
 */
function ontoSurface(vertices: Float32Array, stride: number, bvhs: MeshBVH[], radius: number, grid: Grid, sample: (x: number, y: number, z: number) => number, zone: Uint8Array) {
  const { cell } = grid;
  const band = bandOf(radius, cell);
  const [nx, ny] = grid.size;
  const p = new THREE.Vector3(), normal = new THREE.Vector3();
  const target = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 };
  const triangle = new THREE.Triangle();
  const signedDistance = (bvh: MeshBVH) => {
    const near = bvh.closestPointToPoint(p, target, 0, band);
    if (!near) return band;
    const index = bvh.geometry.index!;
    const corner = near.faceIndex * 3;
    triangle.setFromAttributeAndIndices(bvh.geometry.attributes.position, index.getX(corner), index.getX(corner + 1), index.getX(corner + 2)).getNormal(normal);
    return normal.dot(p) < normal.dot(near.point) ? -near.distance : near.distance;
  };
  const inZone = () => {
    const [i, j, k] = p.toArray().map((v, axis) => Math.floor((v - grid.min[axis]) / cell));
    for (let c = 0; c < 8; c += 1) if (zone[i + (c & 1) + nx * (j + ((c >> 1) & 1) + ny * (k + (c >> 2)))]) return true;
    return false;
  };
  const h = cell / 2;
  for (let i = 0; i < vertices.length; i += stride) {
    p.set(vertices[i], vertices[i + 1], vertices[i + 2]);
    const blended = inZone();
    for (let step = 0; step < (blended ? 2 : 1); step += 1) {
      let value = sample(p.x, p.y, p.z) + FAR_INSET * cell;
      if (blended) {
        const distances = bvhs.map(signedDistance);
        const joined = distances.reduce((a, b) => smoothMin(a, b, radius));
        // Where the blend adds nothing the union has the surface already; from there the fill comes up out of it gradually.
        const added = Math.min(1, (Math.min(...distances) - joined) / cell);
        value = joined + (FAR_INSET + (INSET - FAR_INSET) * added) * cell;
      }
      normal.set(
        sample(p.x + h, p.y, p.z) - sample(p.x - h, p.y, p.z),
        sample(p.x, p.y + h, p.z) - sample(p.x, p.y - h, p.z),
        sample(p.x, p.y, p.z + h) - sample(p.x, p.y, p.z - h),
      ).divideScalar(2 * h);
      const steep = normal.length();
      if (!(steep > 1e-3)) break;
      // At most half a cell at a time, so that a point beside a sharp edge does not shoot off.
      p.addScaledVector(normal, -THREE.MathUtils.clamp(value / steep, -h, h) / steep);
    }
    vertices[i] = p.x;
    vertices[i + 1] = p.y;
    vertices[i + 2] = p.z;
  }
}

/** A part has a side of the box when it lies flat in it with at least this share of its own extent there. */
const FLAT_SHARE = 0.25;

/**
 * The sides of the box round all parts that two of them or more lie flat in, such as the plate they stand on, as planes
 * facing in. A smooth union bulges out of such a side where the parts meet; it has to stay flat, for the print.
 */
function sharedSides(bvhs: MeshBVH[], box: THREE.Box3) {
  const planes: { normal: [number, number, number]; offset: number }[] = [];
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const axis of [0, 1, 2]) for (const sign of [1, -1]) {
    const at = (sign > 0 ? box.max : box.min).getComponent(axis);
    const flat = bvhs.filter((bvh) => {
      const position = bvh.geometry.attributes.position, index = bvh.geometry.index!;
      const size = bvh.getBoundingBox(new THREE.Box3()).getSize(new THREE.Vector3());
      let area = 0;
      for (let i = 0; i < index.count; i += 3) {
        corners.forEach((corner, k) => corner.fromBufferAttribute(position, index.getX(i + k)));
        if (corners.every((corner) => Math.abs(corner.getComponent(axis) - at) < 1e-3)) area += new THREE.Triangle(...corners as [THREE.Vector3, THREE.Vector3, THREE.Vector3]).getArea();
      }
      return area >= FLAT_SHARE * size.x * size.y * size.z / size.getComponent(axis);
    });
    if (flat.length < 2) continue;
    const normal: [number, number, number] = [0, 0, 0];
    normal[axis] = -sign;
    planes.push({ normal, offset: -sign * at });
  }
  return planes;
}

/** The parts blended over `radius` mm into one body, which the caller deletes. A blend of parts out of reach is their union. */
export function blendSolids(runtime: ManifoldToplevel, parts: readonly Manifold[], radius: number, detail: BlendDetail): Manifold {
  const made: Manifold[] = [];
  const keep = (solid: Manifold) => {
    made.push(solid);
    return solid;
  };
  try {
    const bvhs = parts.map((part) => {
      const { vertProperties, numProp, triVerts } = part.getMesh();
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(numProp === 3 ? vertProperties : vertProperties.filter((_, i) => i % numProp < 3), 3));
      geometry.setIndex(new THREE.BufferAttribute(Uint32Array.from(triVerts), 1));
      return new MeshBVH(geometry);
    });
    const box = bvhs.reduce((all, bvh) => all.union(bvh.getBoundingBox(new THREE.Box3())), new THREE.Box3());
    const grid = gridRound(box, radius, detail);
    const zone = new Uint8Array(grid.size[0] * grid.size[1] * grid.size[2]);
    const sample = fieldAt(blendField(bvhs, radius, grid, zone), grid, bandOf(radius, grid.cell));
    const union = runtime.Manifold.union([...parts]);
    if (!zone.includes(1)) return union;
    keep(union);
    const max = grid.min.map((v, axis) => v + (grid.size[axis] - 1) * grid.cell) as Grid["min"];
    // Manifold counts inside as positive.
    const raw = keep(runtime.Manifold.levelSet(([x, y, z]) => -sample(x, y, z) - INSET * grid.cell, { min: grid.min, max }, grid.cell));
    // The grid lays the fill down in steps: every triangle in four and every point on the surface itself makes it smooth.
    const mesh = keep(keep(raw.simplify(grid.cell * 0.02)).refine(2)).getMesh();
    ontoSurface(mesh.vertProperties, mesh.numProp, bvhs, radius, grid, sample, zone);
    let fill = keep(new runtime.Manifold(mesh));
    for (const { normal, offset } of sharedSides(bvhs, box)) fill = keep(fill.trimByPlane(normal, offset));
    return union.add(fill);
  } finally {
    made.forEach((solid) => solid.delete());
  }
}
