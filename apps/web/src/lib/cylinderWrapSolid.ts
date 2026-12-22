import type { ManifoldToplevel } from "manifold-3d";
import { cutAcrossArc, type CylinderWrapBender, type CylinderWrapVec3 } from "@/lib/cylinderWrap";
import { disposeManifold, meshDataToManifoldMesh } from "@/lib/editorBooleans";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { unionSplitManifoldComponents } from "@/lib/manifoldSplit";

type Solid = InstanceType<ManifoldToplevel["Manifold"]>;

/** How far a point may move when flat pieces are joined, at most, and as a share of the radius: far below the 0.015 % by which a strip's chord misses the circle. */
const MAX_TOLERANCE_MM = 2e-4;
const TOLERANCE_PER_RADIUS = 1e-5;
/** The bent body must have the volume of its strips, up to this share, or it is not taken. */
const MAX_VOLUME_CHANGE = 1e-3;

/**
 * A shell thinner than this in mm, twice its volume over its surface, is two skins back to back. They measure up to half
 * a millionth of a millimetre: the kernel gives its points out rounded, and the two skins are not cut into the same triangles.
 */
const FLAT_SHELL_THICKNESS = 1e-5;
/** The rounding of a point far from the middle, as a share of its distance: a flat shell out there looks thicker. */
const POINT_ROUNDING = 2 ** -23;

/**
 * The triangles of a mesh as a flat list, without its flat shells; all of them when it has no other. Counted here instead of with the kernel's decompose(), which builds a body for every shell: the layer of a
 * lithophane with a finely gridded flat back leaves so many flat shells that this took minutes (Discussion #2976).
 */
export function positionsWithoutFlatShells(
  mesh: { vertProperties: ArrayLike<number>; triVerts: ArrayLike<number>; numProp: number; mergeFromVert?: ArrayLike<number>; mergeToVert?: ArrayLike<number> },
): number[] {
  const { vertProperties, triVerts, numProp } = mesh;
  const parent = new Int32Array(Math.floor(vertProperties.length / numProp));
  for (let index = 0; index < parent.length; index += 1) parent[index] = index;
  const root = (index: number) => {
    let at = index;
    while (parent[at] !== at) {
      parent[at] = parent[parent[at]];
      at = parent[at];
    }
    return at;
  };
  const join = (a: number, b: number) => {
    const from = root(a);
    const to = root(b);
    if (from !== to) parent[Math.max(from, to)] = Math.min(from, to);
  };
  if (mesh.mergeFromVert && mesh.mergeToVert) {
    for (let index = 0; index < mesh.mergeFromVert.length; index += 1) join(mesh.mergeFromVert[index], mesh.mergeToVert[index]);
  }
  for (let index = 0; index + 2 < triVerts.length; index += 3) {
    join(triVerts[index], triVerts[index + 1]);
    join(triVerts[index], triVerts[index + 2]);
  }

  // Each shell measured from a point of its own, so a thin one far from the axis is not lost in rounding.
  const shells = new Map<number, { volume: number; area: number; reach: number }>();
  for (let index = 0; index + 2 < triVerts.length; index += 3) {
    const shell = root(triVerts[index]);
    const o = shell * numProp;
    const a = triVerts[index] * numProp;
    const b = triVerts[index + 1] * numProp;
    const c = triVerts[index + 2] * numProp;
    const ax = vertProperties[a] - vertProperties[o], ay = vertProperties[a + 1] - vertProperties[o + 1], az = vertProperties[a + 2] - vertProperties[o + 2];
    const bx = vertProperties[b] - vertProperties[o], by = vertProperties[b + 1] - vertProperties[o + 1], bz = vertProperties[b + 2] - vertProperties[o + 2];
    const cx = vertProperties[c] - vertProperties[o], cy = vertProperties[c + 1] - vertProperties[o + 1], cz = vertProperties[c + 2] - vertProperties[o + 2];
    let entry = shells.get(shell);
    if (!entry) shells.set(shell, entry = { volume: 0, area: 0, reach: 0 });
    entry.volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    entry.area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    entry.reach = Math.max(entry.reach, Math.abs(vertProperties[a]), Math.abs(vertProperties[a + 1]), Math.abs(vertProperties[a + 2]));
  }
  const real = new Set([...shells]
    .filter(([, { volume, area, reach }]) => Math.abs(volume) * 2 > area * Math.max(FLAT_SHELL_THICKNESS, reach * POINT_ROUNDING))
    .map(([shell]) => shell));
  const positions: number[] = [];
  for (let index = 0; index < triVerts.length; index += 1) {
    if (real.size && !real.has(root(triVerts[index]))) continue;
    const at = triVerts[index] * numProp;
    positions.push(vertProperties[at], vertProperties[at + 1], vertProperties[at + 2]);
  }
  return positions;
}

/**
 * From this many triangles on, a mesh whose triangles are mostly narrower than a strip is left to the triangle cut: it
 * hardly makes more of them, and the kernel's strips would take ten times as long for the same (Discussion #2976).
 */
const FINE_MESH_TRIANGLES = 20_000;
const FINE_MESH_GROWTH = 3;

/** Whether the cut triangle by triangle, at most FINE_MESH_GROWTH times the triangles, does as well as the kernel. */
function fineForTriangleCut(vertices: readonly (readonly number[])[], faces: readonly (readonly number[])[], step: number) {
  if (faces.length < FINE_MESH_TRIANGLES) return false;
  let pieces = 0;
  for (const [a, b, c] of faces) {
    const x1 = vertices[a][0], x2 = vertices[b][0], x3 = vertices[c][0];
    // Every cut across a triangle makes at most two more of it.
    pieces += 1 + 2 * Math.max(0, Math.floor(Math.max(x1, x2, x3) / step) - Math.ceil(Math.min(x1, x2, x3) / step) + 1);
  }
  return pieces <= faces.length * FINE_MESH_GROWTH;
}

/** The corners of the kernel's mesh, each once, and its triangles. */
function weldedMesh(solid: Solid) {
  const { vertProperties, triVerts, numProp, mergeFromVert, mergeToVert } = solid.getMesh();
  const same = new Map<number, number>();
  for (let index = 0; index < (mergeFromVert?.length ?? 0); index += 1) same.set(mergeFromVert[index], mergeToVert[index]);
  const vertices: CylinderWrapVec3[] = [];
  for (let at = 0; at + 2 < vertProperties.length; at += numProp) vertices.push([vertProperties[at], vertProperties[at + 1], vertProperties[at + 2]]);
  const corner = (index: number) => same.get(index) ?? index;
  const faces: [number, number, number][] = [];
  for (let at = 0; at + 2 < triVerts.length; at += 3) faces.push([corner(triVerts[at]), corner(triVerts[at + 1]), corner(triVerts[at + 2])]);
  return { vertices, faces };
}

/**
 * Bends a closed body strip by strip with the solid kernel: cut across the arc into strips by halving, each strip
 * bent, and the strips joined again. Cutting triangle by triangle made the long triangles of a plate with many
 * holes into very many: a Patties plate of 8,672 went to 656,052 (Discussion #1975), this way to 16,106 and
 * faster. Answers null when the kernel does not take the mesh (an open imported one) or the result does not check out;
 * the triangle cut then does it as before.
 */
export function solidWrapBender(runtime: ManifoldToplevel): CylinderWrapBender {
  return ({ vertices, faces, step, first, last, innerRadius, bend, fullCircle }) => {
    const created: unknown[] = [];
    const keep = <T>(value: T) => {
      created.push(value);
      return value;
    };
    let memoryFault = false;
    try {
      const source = keep(meshDataToManifoldMesh(runtime, { name: "wrapped", vertices, faces }));
      // The helper's own tolerance is meant for booleans; on a small radius it would join the strips themselves.
      source.tolerance = 0;
      const raw = keep(runtime.Manifold.ofMesh(source));
      if (raw.status() !== "NoError" || raw.isEmpty()) return null;
      // A plain group of overlapping solids holds several intersecting shells: bent as they are, the overlap counts
      // twice. Only take the union when it actually shrinks the volume, so a loose inward shell stays (#1781).
      const normalized = unionSplitManifoldComponents(runtime, raw);
      normalized.created.forEach(keep);
      const merged = normalized.solid;
      const rawVolume = raw.volume();
      const flat = merged && merged !== raw && merged.status() === "NoError" && !merged.isEmpty() && rawVolume - merged.volume() > Math.abs(rawVolume) * 1e-9 ? merged : raw;
      // A point of a cut lies on it exactly, so neighbouring strips meet in the same places.
      const snap = Math.min(1e-5, step * 1e-3);
      const onCut = (x: number) => {
        const cut = Math.round(x / step) * step;
        return Math.abs(x - cut) < snap ? cut : x;
      };
      const tolerance = Math.min(MAX_TOLERANCE_MM, Math.max(0.1, innerRadius) * TOLERANCE_PER_RADIUS);

      // Once around, the ends have to be joined, and an overlap in the body has to be cut away: only the strips do that.
      if (!fullCircle && flat === raw && fineForTriangleCut(vertices, faces, step)) {
        // The kernel's mesh, not the given one: it has joined corners that lie a hair apart, which the cut would leave open.
        const fine = weldedMesh(raw);
        for (const vertex of fine.vertices) vertex[0] = onCut(vertex[0]);
        const pieces = cutAcrossArc(fine.vertices, fine.faces, step, first, last);
        const cutMesh = keep(meshDataToManifoldMesh(runtime, { name: "wrapped", vertices: fine.vertices.map(bend), faces: pieces }));
        cutMesh.tolerance = 0;
        const cut = keep(runtime.Manifold.ofMesh(cutMesh));
        if (cut.status() === "NoError" && !cut.isEmpty()) {
          const light = keep(cut.simplify(tolerance));
          const volume = cut.volume();
          if (volume > 0 && light.status() === "NoError" && Math.abs(light.volume() - volume) <= volume * MAX_VOLUME_CHANGE) return positionsWithoutFlatShells(light.getMesh());
        }
      }

      const strips: Solid[] = [];
      const halve = (body: Solid, from: number, to: number) => {
        if (body.isEmpty()) return;
        if (from > to) {
          strips.push(body);
          return;
        }
        const middle = Math.floor((from + to) / 2);
        const [above, below] = body.splitByPlane([1, 0, 0], middle * step);
        keep(above);
        keep(below);
        halve(below, from, middle - 1);
        halve(above, middle + 1, to);
      };
      halve(flat, first, last);

      const bent = strips.map((strip) => keep(strip.warp((point) => {
        const [x, y, z] = bend([onCut(point[0]), point[1], point[2]]);
        point[0] = x;
        point[1] = y;
        point[2] = z;
      })));
      let volume = bent.reduce((sum, strip) => sum + strip.volume(), 0);
      // Once around (Discussion #2383), the last strip runs a hair into the first, and joined that overlap counts once.
      // A band with thick ends lost more than the allowed share to it and fell back to the open cut (Antigravity).
      // The overlap (a ten-thousandth of the length) is less than a strip, but the strip at each end may be a sliver
      // narrower than it, cut where the body ends just past a cut: two strips at each end hold it.
      if (fullCircle && bent.length > 3) {
        const head = keep(runtime.Manifold.union(bent.slice(0, 2)));
        const tail = keep(runtime.Manifold.union(bent.slice(-2)));
        volume -= keep(head.intersect(tail)).volume();
      }
      const joined = keep(runtime.Manifold.union(bent));
      const body = keep(joined.simplify(tolerance));
      if (body.status() !== "NoError" || body.isEmpty() || !(volume > 0) || Math.abs(body.volume() - volume) > volume * MAX_VOLUME_CHANGE) return null;

      // Joining the strips of a body with a hollow leaves flat shells without volume on the cuts, two skins back to back
      // between the hollow and the outside: their edges then belong to four triangles. Only the shells with a thickness
      // are given out, each as it is: a hollow is a shell of its own with a negative volume and has to stay one.
      return positionsWithoutFlatShells(body.getMesh());
    } catch (error) {
      if (isKernelMemoryFault(error)) {
        memoryFault = true;
        throw error;
      }
      return null;
    } finally {
      for (const value of [...new Set(created)].reverse()) {
        try {
          disposeManifold(value);
        } catch (disposeError) {
          if (!memoryFault && isKernelMemoryFault(disposeError)) throw disposeError;
        }
      }
    }
  };
}
