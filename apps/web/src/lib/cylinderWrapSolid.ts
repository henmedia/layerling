import type { ManifoldToplevel } from "manifold-3d";
import { cutAcrossArc, cutAcrossArcByStrips, wrapMeshAroundCylinder, type CylinderWrapBender, type CylinderWrapVec3 } from "@/lib/cylinderWrap";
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
  const triCount = Math.floor(triVerts.length / 3);
  if (triCount === 0) return [];
  const vertCount = Math.floor(vertProperties.length / numProp);
  // Resolve mergeFromVert/mergeToVert so triangles across a merged edge stay in the same shell, while edge-based
  // grouping below still keeps flat shells that only touch a real shell at a pinch vertex separate.
  let canon: Int32Array | null = null;
  if (mesh.mergeFromVert && mesh.mergeToVert && mesh.mergeFromVert.length) {
    canon = new Int32Array(vertCount);
    for (let index = 0; index < vertCount; index += 1) canon[index] = index;
    const canonRoot = (index: number) => {
      let at = index;
      while (canon![at] !== at) {
        canon![at] = canon![canon![at]];
        at = canon![at];
      }
      return at;
    };
    for (let index = 0; index < mesh.mergeFromVert.length; index += 1) {
      const from = canonRoot(mesh.mergeFromVert[index]);
      const to = canonRoot(mesh.mergeToVert[index]);
      if (from !== to) canon[Math.max(from, to)] = Math.min(from, to);
    }
    for (let index = 0; index < vertCount; index += 1) canon[index] = canonRoot(index);
  }
  const parent = new Int32Array(triCount);
  for (let index = 0; index < triCount; index += 1) parent[index] = index;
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
  // Group triangles by shared edges (not shared vertices), so a flat shell touching a real shell at a pinch vertex stays separate.
  const edgeOwner = new Map<number, number>();
  const linkEdge = (u: number, v: number, tri: number) => {
    const a = canon ? canon[u] : u;
    const b = canon ? canon[v] : v;
    const key = a < b ? a * vertCount + b : b * vertCount + a;
    const owner = edgeOwner.get(key);
    if (owner === undefined) edgeOwner.set(key, tri);
    else join(owner, tri);
  };
  for (let tri = 0; tri < triCount; tri += 1) {
    const base = tri * 3;
    const v0 = triVerts[base], v1 = triVerts[base + 1], v2 = triVerts[base + 2];
    linkEdge(v0, v1, tri);
    linkEdge(v1, v2, tri);
    linkEdge(v2, v0, tri);
  }

  // Each shell measured from a point of its own, so a thin one far from the axis is not lost in rounding.
  const shells = new Map<number, { volume: number; area: number; reach: number }>();
  for (let tri = 0; tri < triCount; tri += 1) {
    const shell = root(tri);
    const base = tri * 3;
    const o = triVerts[shell * 3] * numProp;
    const a = triVerts[base] * numProp;
    const b = triVerts[base + 1] * numProp;
    const c = triVerts[base + 2] * numProp;
    const ox = vertProperties[o], oy = vertProperties[o + 1], oz = vertProperties[o + 2];
    const ax = vertProperties[a] - ox, ay = vertProperties[a + 1] - oy, az = vertProperties[a + 2] - oz;
    const bx = vertProperties[b] - ox, by = vertProperties[b + 1] - oy, bz = vertProperties[b + 2] - oz;
    const cx = vertProperties[c] - ox, cy = vertProperties[c + 1] - oy, cz = vertProperties[c + 2] - oz;
    let entry = shells.get(shell);
    if (!entry) shells.set(shell, entry = { volume: 0, area: 0, reach: 0 });
    entry.volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    entry.area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    entry.reach = Math.max(
      entry.reach,
      Math.abs(vertProperties[a]), Math.abs(vertProperties[a + 1]), Math.abs(vertProperties[a + 2]),
      Math.abs(vertProperties[b]), Math.abs(vertProperties[b + 1]), Math.abs(vertProperties[b + 2]),
      Math.abs(vertProperties[c]), Math.abs(vertProperties[c + 1]), Math.abs(vertProperties[c + 2]),
    );
  }
  const real = new Set([...shells]
    .filter(([, { volume, area, reach }]) => Math.abs(volume) * 2 > area * Math.max(FLAT_SHELL_THICKNESS, reach * POINT_ROUNDING))
    .map(([shell]) => shell));
  const positions: number[] = [];
  for (let tri = 0; tri < triCount; tri += 1) {
    if (real.size && !real.has(root(tri))) continue;
    const base = tri * 3;
    const a = triVerts[base] * numProp;
    const b = triVerts[base + 1] * numProp;
    const c = triVerts[base + 2] * numProp;
    positions.push(
      vertProperties[a], vertProperties[a + 1], vertProperties[a + 2],
      vertProperties[b], vertProperties[b + 1], vertProperties[b + 2],
      vertProperties[c], vertProperties[c + 1], vertProperties[c + 2],
    );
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

/** The cuts right through between two places: one along a corner or an edge makes no more triangles. */
function cutsBetween(from: number, to: number, step: number) {
  return Math.max(0, Math.ceil(Math.max(from, to) / step - 1e-9) - Math.floor(Math.min(from, to) / step + 1e-9) - 1);
}

/** The cuts right through the faces, counted for each face. */
function cutsAcross(vertices: readonly CylinderWrapVec3[], faces: readonly [number, number, number][], step: number) {
  let cuts = 0;
  for (const [a, b, c] of faces) {
    const x1 = vertices[a][0], x2 = vertices[b][0], x3 = vertices[c][0];
    cuts += cutsBetween(Math.min(x1, x2, x3), Math.max(x1, x2, x3), step);
  }
  return cuts;
}

/**
 * The triangle cut of a fine mesh. In one with long triangles (a plate with many holes) it makes many times the pieces it needs,
 * and the kernel took up to twenty seconds to take them together again: past twice as many the cut goes strip by strip.
 */
function cutFineMesh(vertices: CylinderWrapVec3[], faces: readonly [number, number, number][], step: number, first: number, last: number) {
  const corners = vertices.length;
  const pieces = cutAcrossArc(vertices, faces, step, first, last, (faces.length + 2 * cutsAcross(vertices, faces, step)) * 2);
  if (pieces) return pieces;
  vertices.length = corners;
  return cutAcrossArcByStrips(vertices, faces, step, first, last);
}

/**
 * A bumpy body is left to the triangle cut up to this growth, and once around too: its strips meet in sections of very many
 * corners, and joining them took half a minute. A flat one with long triangles (a plate with many holes, a text) has plain
 * sections: its strips join in a few seconds and stay light, while its triangle cut came out a third heavier and took up to 68
 * seconds instead of 4.
 */
const BUMPY_MESH_GROWTH = 8;
/** A body is bumpy when at least this share of its cuts goes through edges between faces that do not lie in one plane. */
const BUMPY_CUT_SHARE = 0.3;
const SAME_PLANE_COSINE = 1 - 1e-6;

/** Whether a mesh, each corner once, is fine and bumpy enough for the cut triangle by triangle. */
function bumpyForTriangleCut({ vertices, faces }: { vertices: readonly CylinderWrapVec3[]; faces: readonly [number, number, number][] }, step: number) {
  if (faces.length < FINE_MESH_TRIANGLES) return false;
  const cuts = cutsAcross(vertices, faces, step);
  if (!cuts || faces.length + 2 * cuts > faces.length * BUMPY_MESH_GROWTH) return false;

  const normals = new Float64Array(faces.length * 3);
  const firstFace = new Map<number, number>();
  let bumpyCuts = 0;
  for (let index = 0; index < faces.length; index += 1) {
    const face = faces[index];
    const a = vertices[face[0]], b = vertices[face[1]], c = vertices[face[2]];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz);
    if (!(length > 0)) continue;
    normals[index * 3] = nx / length;
    normals[index * 3 + 1] = ny / length;
    normals[index * 3 + 2] = nz / length;
    for (let side = 0; side < 3; side += 1) {
      const from = face[side], to = face[(side + 1) % 3];
      const key = Math.min(from, to) * vertices.length + Math.max(from, to);
      const other = firstFace.get(key);
      if (other === undefined) {
        firstFace.set(key, index);
        continue;
      }
      const cosine = (normals[other * 3] * nx + normals[other * 3 + 1] * ny + normals[other * 3 + 2] * nz) / length;
      if (cosine < SAME_PLANE_COSINE) bumpyCuts += cutsBetween(vertices[from][0], vertices[to][0], step);
    }
  }
  return bumpyCuts >= cuts * BUMPY_CUT_SHARE;
}

/** Signed volume of an indexed closed mesh, to verify Manifold.ofMesh did not collapse geometry. */
function indexedVolume(vertices: readonly CylinderWrapVec3[], faces: readonly [number, number, number][]) {
  let sum = 0;
  for (const [a, b, c] of faces) {
    const [ax, ay, az] = vertices[a];
    const [bx, by, bz] = vertices[b];
    const [cx, cy, cz] = vertices[c];
    sum += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return sum;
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
      // A plain group of overlapping or face-touching solids holds several shells: bent as they are, an overlap counts
      // twice and touching faces leave an internal double skin. Only take the union when volume shrinks or surface area
      // drops without growing volume, so disjoint shells and loose inward cavities stay (#1781).
      const normalized = unionSplitManifoldComponents(runtime, raw);
      normalized.created.forEach(keep);
      const merged = normalized.solid;
      const rawVolume = raw.volume();
      let flat = raw;
      let overlapped = false;
      if (merged && merged !== raw && merged.status() === "NoError" && !merged.isEmpty()) {
        const mergedVolume = merged.volume();
        const shrankVolume = rawVolume - mergedVolume > Math.abs(rawVolume) * 1e-9;
        const removedDoubleSkin = !shrankVolume
          && mergedVolume <= rawVolume + Math.abs(rawVolume) * 1e-9
          && raw.surfaceArea() - merged.surfaceArea() > raw.surfaceArea() * 1e-9;
        if (shrankVolume || removedDoubleSkin) flat = merged;
        overlapped = shrankVolume;
      }
      // A point of a cut lies on it exactly, so neighbouring strips meet in the same places.
      const snap = Math.min(1e-5, step * 1e-3);
      const onCut = (x: number) => {
        const cut = Math.round(x / step) * step;
        return Math.abs(x - cut) < snap ? cut : x;
      };
      const tolerance = Math.min(MAX_TOLERANCE_MM, Math.max(0.1, innerRadius) * TOLERANCE_PER_RADIUS);

      /** Bends one fine Manifold solid via cutAcrossArc without 0.0001 mm merge. */
      const bendFinePiece = (piece: Solid, from: number, to: number): { solid: Solid; volume: number } | null => {
        const fine = weldedMesh(piece);
        for (const vertex of fine.vertices) vertex[0] = onCut(vertex[0]);
        const pieces = cutFineMesh(fine.vertices, fine.faces, step, from, to);
        const bentVertices = fine.vertices.map(bend);
        const expected = indexedVolume(bentVertices, pieces);
        if (!(expected > 0)) return null;
        const vertProperties = new Float32Array(bentVertices.length * 3);
        for (let i = 0; i < bentVertices.length; i += 1) {
          vertProperties[i * 3] = bentVertices[i][0];
          vertProperties[i * 3 + 1] = bentVertices[i][1];
          vertProperties[i * 3 + 2] = bentVertices[i][2];
        }
        const triVerts = new Uint32Array(pieces.length * 3);
        for (let i = 0; i < pieces.length; i += 1) {
          triVerts[i * 3] = pieces[i][0];
          triVerts[i * 3 + 1] = pieces[i][1];
          triVerts[i * 3 + 2] = pieces[i][2];
        }
        const cutMesh = keep(new runtime.Mesh({ numProp: 3, vertProperties, triVerts, tolerance: 0 }));
        const cut = keep(runtime.Manifold.ofMesh(cutMesh));
        if (cut.status() !== "NoError" || cut.isEmpty()) return null;
        const cutVolume = cut.volume();
        if (!(cutVolume > 0) || Math.abs(cutVolume - expected) > expected * MAX_VOLUME_CHANGE) return null;
        return { solid: cut, volume: expected };
      };

      // Finely gridded meshes without overlaps: cut triangle by triangle on the kernel's welded mesh. Once around,
      // split once at x = 0 into two non-self-intersecting halves and join the two bent halves instead of 180 strips.
      const own = flat === raw ? { vertices, faces } : weldedMesh(flat);
      if (!overlapped && ((!fullCircle && fineForTriangleCut(own.vertices, own.faces, step)) || bumpyForTriangleCut(weldedMesh(flat), step))) {
        if (!fullCircle) {
          const bentFine = bendFinePiece(flat, first, last);
          if (bentFine) {
            const light = keep(bentFine.solid.simplify(tolerance));
            if (light.status() === "NoError" && !light.isEmpty() && Math.abs(light.volume() - bentFine.volume) <= bentFine.volume * MAX_VOLUME_CHANGE) {
              return positionsWithoutFlatShells(light.getMesh());
            }
          }
        } else {
          const [rightHalf, leftHalf] = flat.splitByPlane([1, 0, 0], 0);
          keep(rightHalf);
          keep(leftHalf);
          if (leftHalf.isEmpty() || rightHalf.isEmpty()) {
            const sole = leftHalf.isEmpty() ? rightHalf : leftHalf;
            const bentSole = bendFinePiece(sole, first, last);
            if (bentSole) {
              const light = keep(bentSole.solid.simplify(tolerance));
              if (light.status() === "NoError" && !light.isEmpty() && Math.abs(light.volume() - bentSole.volume) <= bentSole.volume * MAX_VOLUME_CHANGE) {
                return positionsWithoutFlatShells(light.getMesh());
              }
            }
          } else {
            const bentLeft = bendFinePiece(leftHalf, first, 0);
            const bentRight = bendFinePiece(rightHalf, 0, last);
            if (bentLeft && bentRight) {
              const expected = bentLeft.solid.volume() + bentRight.solid.volume() - keep(bentLeft.solid.intersect(bentRight.solid)).volume();
              const joined = keep(runtime.Manifold.union([bentLeft.solid, bentRight.solid]));
              const light = keep(joined.simplify(tolerance));
              if (expected > 0 && light.status() === "NoError" && !light.isEmpty() && Math.abs(light.volume() - expected) <= expected * MAX_VOLUME_CHANGE) {
                return positionsWithoutFlatShells(light.getMesh());
              }
            }
          }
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
      } else if (fullCircle && bent.length > 1) {
        for (let i = 0; i < bent.length; i += 1) {
          for (let j = i + 1; j < bent.length; j += 1) {
            volume -= keep(bent[i].intersect(bent[j])).volume();
          }
        }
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

/**
 * Wraps with the kernel. When its memory gives out on the way, the plain cut does it, as without a kernel, and the
 * caller hears that the kernel is lost.
 */
export function wrapMeshWithKernel(
  input: Parameters<typeof wrapMeshAroundCylinder>[0],
  options: Parameters<typeof wrapMeshAroundCylinder>[1],
  runtime: ManifoldToplevel | null,
  onKernelLost: () => void,
) {
  if (runtime) {
    try {
      return wrapMeshAroundCylinder(input, options, solidWrapBender(runtime));
    } catch (error) {
      if (!isKernelMemoryFault(error)) throw error;
      onKernelLost();
    }
  }
  return wrapMeshAroundCylinder(input, options);
}
