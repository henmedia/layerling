import * as THREE from "three";
import type { ManifoldToplevel } from "manifold-3d";
import { MeshBVH } from "three-mesh-bvh";
import { EdgeTable } from "@/lib/edgeTable";
import { weldOnGrid } from "@/lib/gridWeld";
import type { Vec3 } from "@/lib/editorMeshCore";
import { noteManifoldFault } from "@/lib/manifoldHandle";

/*
 * Split by colour: a body with colours on its faces (painted in the editor, or a 3MF whose triangles carry colours) cut
 * into one closed solid per colour, so a printer with one nozzle and no filament changer prints each colour on its own
 * and the pieces are glued together again.
 *
 * The colours only lie on the surface; inside, which colour a point belongs to has to be made up. Here it belongs to the
 * colour of the surface nearest to it, as far as that colour's own depth (below): so the cut between two colours stands
 * square to the surface along the paint's edge, a painted head becomes the whole head, and a painted spot becomes a plug
 * of its own outline, set into the body. For each patch of one colour (faces joined by edges) the kernel's level set
 * draws the solid where
 *
 *   f(p) = min(depth - d_patch(p), d_rest(p) - d_patch(p)) > 0
 *
 * with d_patch the distance to the patch and d_rest the distance to the faces not handed out yet; the solid is then cut
 * out of the body, less what the patches before it took there, and what is left at the end is the body less all of them.
 * Patches handed out earlier count for neither, so two colours' common border is drawn
 * only once and no sliver of the one is left along the other. Outside, every piece is the body's own surface (it is cut
 * out of the body); only the seams inside come from the level set's grid, with their corners refined onto the true
 * border, so a seam on the surface follows the paint's edge within a fraction of a millimetre.
 *
 * The depth of a patch is half the side of a square of its area unless one is given: a letter or a thin line goes a
 * millimetre or two deep, an eye a few, a painted head as far as its middle. What is left at the end is the colour with
 * the most area. A patch too small or too thin for the grid to find is named in `fine`; its faces stay with the rest.
 */

type Solid = ReturnType<ManifoldToplevel["Manifold"]["cube"]>;
type Disposable = { delete?: () => void };

/** A closed mesh with a colour ("#rrggbb") on every face. */
export type ColorSplitMesh = { vertices: readonly Vec3[]; faces: readonly (readonly [number, number, number])[]; colors: readonly string[] };

/** How deep a colour goes into the body, in mm: 0 (the default) works it out for every patch from its size. */
export type ColorSplitOptions = { depth?: number };

export type ColorSplitPiece = { color: string; solid: Solid };

export type ColorSplitResult =
  | { pieces: ColorSplitPiece[]; base: string; fine: string[] }
  | { error: "oneColor" | "notClosed" | "empty" };

/** The depth the field takes, in mm: 0 is automatic. */
export const COLOR_SPLIT_DEPTH_MAX = 500;
/** The most colours one split makes pieces of: every one is a level set of its own. */
export const MAX_COLOR_SPLIT_COLORS = 16;
/** Corners closer than this, in mm, are one corner: the parts of an imported file meet a rounding apart. */
const WELD = 1e-4;
/** A patch smaller than this (mm²) is a speck: it stays with the rest and its colour is named as too fine. */
const MIN_PATCH_AREA = 0.2;
/** The automatic depth of a patch: half the side of a square of its area, within these bounds (mm). */
const AUTO_DEPTH_MIN = 0.8;
const AUTO_DEPTH_MAX = 60;
/** The grid of a patch's level set: about this many cells, finer up to MAX_CELLS for a thin patch, and these spacings (mm). */
const CELLS = 60_000;
const MAX_CELLS = 400_000;
const SPACING_MIN = 0.15;
const SPACING_MAX = 3;
/** Patches of one colour whose rooms overlap go into one level set; their reach stops growing past this many patches. */
const MAX_PATCHES_PER_SET = 64;

type Patch = { color: string; faces: number[]; area: number; box: THREE.Box3; depth: number };

/** The colour of every face lower case, and the corners joined where they meet a rounding apart. */
function weldedMesh(mesh: ColorSplitMesh) {
  const { ids, first, count } = weldOnGrid(mesh.vertices, WELD);
  const vertices: Vec3[] = new Array(count);
  for (let i = 0; i < count; i += 1) {
    const vertex = mesh.vertices[first[i]];
    vertices[i] = [vertex[0], vertex[1], vertex[2]];
  }
  const faces: [number, number, number][] = [];
  const colors: string[] = [];
  for (let face = 0; face < mesh.faces.length; face += 1) {
    const [a, b, c] = mesh.faces[face];
    const i = ids[a], j = ids[b], k = ids[c];
    if (i === j || j === k || k === i) continue;
    faces.push([i, j, k]);
    colors.push((mesh.colors[face] ?? "").toLowerCase());
  }
  return { vertices, faces, colors };
}

function triangleArea(a: Vec3, b: Vec3, c: Vec3) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
}

/** The faces of one colour joined by an edge, each with its area, box and depth. */
export function colorPatches(mesh: ColorSplitMesh, depth = 0): Patch[] {
  const { vertices, faces, colors } = mesh;
  const faceCount = faces.length;
  const parent = new Int32Array(faceCount);
  for (let face = 0; face < faceCount; face += 1) parent[face] = face;
  const find = (face: number): number => {
    while (parent[face] !== face) {
      parent[face] = parent[parent[face]];
      face = parent[face];
    }
    return face;
  };
  const edges = new EdgeTable(faceCount * 3);
  const firstFace = new Int32Array(edges.capacity);
  for (let face = 0; face < faceCount; face += 1) {
    const corners = faces[face];
    for (let side = 0; side < 3; side += 1) {
      const a = corners[side], b = corners[(side + 1) % 3];
      const slot = edges.slot(a, b);
      if (edges.added) {
        firstFace[slot] = face;
      } else {
        const other = firstFace[slot];
        if (colors[other] === colors[face]) {
          parent[find(face)] = find(other);
        }
      }
    }
  }
  const byRoot = new Map<number, Patch>();
  const cornerPoint = new THREE.Vector3();
  for (let face = 0; face < faceCount; face += 1) {
    const [a, b, c] = faces[face];
    const root = find(face);
    let patch = byRoot.get(root);
    if (!patch) {
      patch = { color: colors[face], faces: [], area: 0, box: new THREE.Box3(), depth: 0 };
      byRoot.set(root, patch);
    }
    patch.faces.push(face);
    const va = vertices[a], vb = vertices[b], vc = vertices[c];
    patch.area += triangleArea(va, vb, vc);
    patch.box.expandByPoint(cornerPoint.set(va[0], va[1], va[2]));
    patch.box.expandByPoint(cornerPoint.set(vb[0], vb[1], vb[2]));
    patch.box.expandByPoint(cornerPoint.set(vc[0], vc[1], vc[2]));
  }
  const patches = [...byRoot.values()];
  patches.forEach((patch) => {
    patch.depth = depth > 0 ? Math.min(depth, COLOR_SPLIT_DEPTH_MAX) : Math.min(AUTO_DEPTH_MAX, Math.max(AUTO_DEPTH_MIN, Math.sqrt(patch.area) / 2));
  });
  return patches;
}

/** The colours of a mesh with the area each covers, the most first. */
export function colorAreas(mesh: ColorSplitMesh) {
  const areas = new Map<string, number>();
  mesh.faces.forEach(([a, b, c], face) => {
    const color = (mesh.colors[face] ?? "").toLowerCase();
    areas.set(color, (areas.get(color) ?? 0) + triangleArea(mesh.vertices[a], mesh.vertices[b], mesh.vertices[c]));
  });
  return [...areas.entries()].sort((left, right) => right[1] - left[1]).map(([color, area]) => ({ color, area }));
}

/** A tree over some faces, for the nearest point; `faceDepth` gives each of its triangles the depth of its patch. */
function faceTree(mesh: { vertices: Vec3[]; faces: [number, number, number][] }, faces: readonly number[]) {
  if (!faces.length) return null;
  const positions = new Float32Array(faces.length * 9);
  faces.forEach((face, at) => {
    mesh.faces[face].forEach((corner, k) => positions.set(mesh.vertices[corner], at * 9 + k * 3));
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  // Indirect: a hit's face is the face's place in `faces`, so its patch's depth can be looked up.
  return { tree: new MeshBVH(geometry, { indirect: true }), geometry };
}

function boxVolume(box: THREE.Box3) {
  const size = box.getSize(new THREE.Vector3());
  return Math.max(size.x, 1e-6) * Math.max(size.y, 1e-6) * Math.max(size.z, 1e-6);
}

/** Patches of one colour whose rooms (their box widened by their depth) overlap, in the order of the smallest first. */
function patchSets(patches: Patch[]) {
  const sets: Patch[][] = [];
  const room = (patch: Patch) => patch.box.clone().expandByScalar(patch.depth);
  for (const patch of [...patches].sort((left, right) => left.area - right.area)) {
    const own = room(patch);
    const set = sets.find((candidate) => candidate[0].color === patch.color && candidate.length < MAX_PATCHES_PER_SET && candidate.some((other) => room(other).intersectsBox(own)));
    if (set) set.push(patch);
    else sets.push([patch]);
  }
  return sets;
}

/** The grid spacing for a level set over `box`: about CELLS cells, finer for a thin patch, within the bounds. */
export function colorSplitSpacing(box: THREE.Box3, thinnest: number) {
  const volume = boxVolume(box);
  const usual = Math.cbrt(volume / CELLS);
  const finest = Math.cbrt(volume / MAX_CELLS);
  return Math.min(SPACING_MAX, Math.max(SPACING_MIN, finest, Math.min(usual, thinnest / 2)));
}

/** The body the mesh closes, or null when it is not closed. */
function bodyOf(runtime: ManifoldToplevel, mesh: { vertices: Vec3[]; faces: [number, number, number][] }, created: Disposable[]) {
  const vertProperties = new Float32Array(mesh.vertices.length * 3);
  mesh.vertices.forEach((vertex, at) => vertProperties.set(vertex, at * 3));
  const triVerts = new Uint32Array(mesh.faces.length * 3);
  mesh.faces.forEach((face, at) => triVerts.set(face, at * 3));
  const kernelMesh = new runtime.Mesh({ numProp: 3, vertProperties, triVerts });
  created.push(kernelMesh as unknown as Disposable);
  kernelMesh.merge();
  try {
    const body = runtime.Manifold.ofMesh(kernelMesh);
    created.push(body);
    return body.status() === "NoError" && body.numTri() > 0 && body.volume() > 0 ? body : null;
  } catch (error) {
    if (noteManifoldFault(error)) throw error;
    return null;
  }
}

/**
 * Rebuilds a solid from decomposed shell components while keeping internal cavities (negative-volume shells).
 * `Manifold.compose` discards standalone negative-volume shells, which silently fills hollow colour pieces solid.
 */
function composePreservingCavities(runtime: ManifoldToplevel, parts: readonly Solid[]): Solid {
  if (!parts.some((part) => part.volume() < 0)) return runtime.Manifold.compose([...parts]);
  const meshes: Array<ReturnType<Solid["getMesh"]>> = [];
  let combined: InstanceType<ManifoldToplevel["Mesh"]> | null = null;
  try {
    let totalVerts = 0;
    let totalTris = 0;
    for (const part of parts) {
      const mesh = part.getMesh();
      meshes.push(mesh);
      totalVerts += mesh.vertProperties.length / mesh.numProp;
      totalTris += mesh.triVerts.length;
    }
    const vertProperties = new Float32Array(totalVerts * 3);
    const triVerts = new Uint32Array(totalTris);
    let vertOffset = 0;
    let triOffset = 0;
    for (const mesh of meshes) {
      const count = mesh.vertProperties.length / mesh.numProp;
      const { numProp } = mesh;
      for (let i = 0; i < count; i += 1) {
        const src = i * numProp;
        const dst = (vertOffset + i) * 3;
        vertProperties[dst] = mesh.vertProperties[src];
        vertProperties[dst + 1] = mesh.vertProperties[src + 1];
        vertProperties[dst + 2] = mesh.vertProperties[src + 2];
      }
      for (let i = 0; i < mesh.triVerts.length; i += 1) triVerts[triOffset + i] = mesh.triVerts[i] + vertOffset;
      vertOffset += count;
      triOffset += mesh.triVerts.length;
    }
    combined = new runtime.Mesh({ numProp: 3, vertProperties, triVerts });
    return runtime.Manifold.ofMesh(combined);
  } finally {
    meshes.forEach((mesh) => (mesh as Disposable).delete?.());
    (combined as Disposable | null)?.delete?.();
  }
}

/** Assigns each negative-volume cavity shell to the smallest positive-volume body whose box encloses it. */
function assignCavitiesToBodies(bodies: readonly Solid[], cavities: readonly Solid[]): Map<Solid, Solid[]> {
  const map = new Map<Solid, Solid[]>();
  const ranked = bodies
    .map((body) => ({ body, vol: body.volume(), box: body.boundingBox() }))
    .sort((a, b) => a.vol - b.vol);
  for (const cavity of cavities) {
    const cVol = -cavity.volume();
    const cBox = cavity.boundingBox();
    const holder = ranked.find(
      ({ vol, box }) =>
        vol > cVol &&
        box.min[0] <= cBox.min[0] + 1e-4 && box.max[0] >= cBox.max[0] - 1e-4 &&
        box.min[1] <= cBox.min[1] + 1e-4 && box.max[1] >= cBox.max[1] - 1e-4 &&
        box.min[2] <= cBox.min[2] + 1e-4 && box.max[2] >= cBox.max[2] - 1e-4,
    );
    if (!holder) continue;
    const list = map.get(holder.body);
    if (list) list.push(cavity);
    else map.set(holder.body, [cavity]);
  }
  return map;
}

/**
 * The body of `mesh` cut into a solid per colour (see the top of this file), the colour with the most area last: what is
 * left of the body. Every solid made, kept or not, is put in `created` for the caller to free.
 */
export function splitSolidByColors(runtime: ManifoldToplevel, input: ColorSplitMesh, options: ColorSplitOptions, created: Disposable[]): ColorSplitResult {
  const mesh = weldedMesh(input);
  if (!mesh.faces.length) return { error: "empty" };
  const areas = colorAreas(mesh);
  if (areas.length < 2) return { error: "oneColor" };
  const body = bodyOf(runtime, mesh, created);
  if (!body) return { error: "notClosed" };
  const base = areas[0].color;
  const order = areas.slice(1, MAX_COLOR_SPLIT_COLORS).map((entry) => entry.color);
  const patches = colorPatches(mesh, options.depth ?? 0);
  const fine = new Set<string>(areas.slice(MAX_COLOR_SPLIT_COLORS).map((entry) => entry.color));
  const handedOut = new Set<Patch>();
  const kept = patches.filter((patch) => {
    if (patch.color === base || !order.includes(patch.color)) return false;
    if (patch.area >= MIN_PATCH_AREA) return true;
    fine.add(patch.color);
    // A speck counts for neither side, as a patch handed out does: the faces round it decide where it goes.
    handedOut.add(patch);
    return false;
  });
  const bodyBox = new THREE.Box3();
  mesh.vertices.forEach((vertex) => bodyBox.expandByPoint(new THREE.Vector3(...vertex)));
  const madeOf = new Map<string, Solid[]>();
  // What each set took, with its box (a hair larger, for solids that only touch), in the order they were handed out.
  const takenSoFar: { solid: Solid; box: THREE.Box3 }[] = [];
  const boxOf = (solid: Solid) => {
    const { min, max } = solid.boundingBox();
    return new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max)).expandByScalar(1e-3);
  };
  let rest = body;
  const point = new THREE.Vector3();
  const hit = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 };

  for (const set of patchSets(kept)) {
    const color = set[0].color;
    const ownFaces = set.flatMap((patch) => patch.faces);
    const ownDepth = set.flatMap((patch) => patch.faces.map(() => patch.depth));
    set.forEach((patch) => handedOut.add(patch));
    const otherFaces = patches.filter((patch) => !handedOut.has(patch)).flatMap((patch) => patch.faces);
    const own = faceTree(mesh, ownFaces);
    const others = faceTree(mesh, otherFaces);
    if (!own) continue;
    const deepest = Math.max(...set.map((patch) => patch.depth));
    const thinnest = Math.min(...set.map((patch) => patch.depth));
    const room = new THREE.Box3();
    set.forEach((patch) => room.union(patch.box.clone().expandByScalar(patch.depth)));
    room.intersect(bodyBox.clone().expandByScalar(1e-3));
    const spacing = colorSplitSpacing(room, thinnest);
    room.expandByScalar(2 * spacing);
    const reach = 3 * spacing;
    const field = (at: readonly number[]) => {
      point.set(at[0], at[1], at[2]);
      const near = own.tree.closestPointToPoint(point, hit, 0, deepest + reach);
      if (!near) return -reach;
      const toOwn = near.distance;
      const depth = ownDepth[near.faceIndex];
      const far = toOwn + reach;
      const toRest = others ? (others.tree.closestPointToPoint(point, hit, 0, far)?.distance ?? far) : far;
      return Math.max(-reach, Math.min(reach, depth - toOwn, toRest - toOwn));
    };
    let region: Solid;
    try {
      region = runtime.Manifold.levelSet(field, { min: room.min.toArray(), max: room.max.toArray() }, spacing, 0, spacing / 10);
    } finally {
      own.geometry.dispose();
      others?.geometry.dispose();
    }
    created.push(region);
    if (region.isEmpty()) {
      fine.add(color);
      continue;
    }
    // What this set may take: the body within its region, less what the sets before it took there. Only those whose
    // boxes reach into the region count, and the body is cut down to the region first: taking each set out of the whole
    // rest in turn made the rest ever larger, and forty painted dots ran the kernel out of memory.
    const regionBox = boxOf(region);
    let piece = body.intersect(region);
    created.push(piece);
    const before = takenSoFar.filter((entry) => entry.box.intersectsBox(regionBox)).map((entry) => entry.solid);
    if (before.length) {
      const earlier = before.length === 1 ? before[0] : runtime.Manifold.union(before);
      if (earlier !== before[0]) created.push(earlier);
      piece = piece.subtract(earlier);
      created.push(piece);
    }
    // Slivers the grid leaves along a border stay with the rest: an island far smaller than the patch's own solid.
    // Negative-volume shells are internal cavities of a hollow body, never slivers: keep them with their enclosing body.
    const islands = piece.decompose();
    created.push(...islands);
    const total = islands.reduce((sum, island) => sum + island.volume(), 0);
    const minIsland = Math.min(spacing ** 3, total * 0.02);
    const cavities = islands.filter((island) => island.volume() < 0);
    let solids: Solid[];
    if (cavities.length === 0) {
      solids = islands.filter((island) => island.volume() > minIsland);
    } else {
      const bodies = islands.filter((island) => island.volume() > 0);
      const owned = assignCavitiesToBodies(bodies, cavities);
      const keptBodies = bodies.filter((island) => {
        const net = island.volume() + (owned.get(island)?.reduce((sum, c) => sum + c.volume(), 0) ?? 0);
        return net > minIsland;
      });
      solids = keptBodies.flatMap((island) => [island, ...(owned.get(island) ?? [])]);
    }
    if (!solids.length) {
      fine.add(color);
      continue;
    }
    const taken = solids.length === islands.length ? piece : composePreservingCavities(runtime, solids);
    if (taken !== piece) created.push(taken);
    takenSoFar.push({ solid: taken, box: boxOf(taken) });
    madeOf.set(color, [...(madeOf.get(color) ?? []), taken]);
  }
  // The rest: the body less everything taken, in one go.
  if (takenSoFar.length) {
    const all = takenSoFar.length === 1 ? takenSoFar[0].solid : runtime.Manifold.union(takenSoFar.map((entry) => entry.solid));
    if (all !== takenSoFar[0].solid) created.push(all);
    rest = body.subtract(all);
    created.push(rest);
  }

  // Of the rest, slivers left between two colours' solids join the colour they touch.
  const pieces: ColorSplitPiece[] = order.filter((color) => madeOf.has(color)).map((color) => {
    const parts = madeOf.get(color)!;
    const solid = parts.length === 1 ? parts[0] : runtime.Manifold.compose(parts);
    if (parts.length > 1) created.push(solid);
    return { color, solid };
  });
  const restIslands = rest.decompose();
  created.push(...restIslands);
  const restCavities = restIslands.filter((island) => island.volume() < 0);
  const restBodies = restCavities.length === 0 ? restIslands : restIslands.filter((island) => island.volume() > 0);
  if (restBodies.length > 1) {
    const ownedCavities = restCavities.length ? assignCavitiesToBodies(restBodies, restCavities) : null;
    const netVolume = (island: Solid) => island.volume() + (ownedCavities?.get(island)?.reduce((sum, c) => sum + c.volume(), 0) ?? 0);
    const largest = Math.max(...restBodies.map(netVolume));
    const pieceBoxes = pieces.map((piece) => {
      const other = piece.solid.boundingBox();
      return new THREE.Box3(new THREE.Vector3(...other.min), new THREE.Vector3(...other.max));
    });
    const extras = new Map<number, Solid[]>();
    const keep: Solid[] = [];
    let moved = false;
    for (const island of restBodies) {
      const volume = netVolume(island);
      const ownCavities = ownedCavities?.get(island);
      const box = island.boundingBox();
      const islandBox = new THREE.Box3(new THREE.Vector3(...box.min), new THREE.Vector3(...box.max)).expandByScalar(1e-3);
      const touchedIndex = volume > 0 && volume < largest * 0.01 && !ownCavities?.length
        ? pieceBoxes.findIndex((otherBox) => islandBox.intersectsBox(otherBox))
        : -1;
      if (touchedIndex >= 0) {
        moved = true;
        const list = extras.get(touchedIndex);
        if (list) list.push(island);
        else extras.set(touchedIndex, [island]);
        pieceBoxes[touchedIndex].expandByPoint(new THREE.Vector3(...box.min)).expandByPoint(new THREE.Vector3(...box.max));
      } else {
        keep.push(island);
        if (ownCavities) keep.push(...ownCavities);
      }
    }
    for (const [index, islands] of extras) {
      const piece = pieces[index];
      const joined = islands.length === 1 ? piece.solid.add(islands[0]) : runtime.Manifold.union([piece.solid, ...islands]);
      created.push(joined);
      piece.solid = joined;
    }
    // All islands kept: `rest` stays the very handle it was, which is in `created` already (a second push would let it go twice).
    if (moved) {
      rest = composePreservingCavities(runtime, keep);
      created.push(rest);
    }
  }
  if (!rest.isEmpty()) pieces.push({ color: base, solid: rest });
  // A colour with a piece is not too fine, even if one of its specks was.
  pieces.forEach((piece) => fine.delete(piece.color));
  if (pieces.length < 2) return { error: "oneColor" };
  return { pieces, base, fine: [...fine] };
}

/**
 * A body cut flat along slabs (Discussion #2833), as a body painted with height bands alone is (paintBandSlabs): every
 * slab takes the body within it, less what the slabs laid after it take there, as a later band paints over an earlier
 * one; what no slab reaches is `baseColor`, the body's own. The pieces of one colour are joined. Null when the body is
 * not closed or the slabs leave fewer than two colours: then the level sets cut it as any painted body.
 */
export function splitSolidAlongSlabs(runtime: ManifoldToplevel, input: ColorSplitMesh, baseColor: string, slabs: readonly ColorSplitPiece[], created: Disposable[]): ColorSplitResult | null {
  const mesh = weldedMesh(input);
  if (!mesh.faces.length || !slabs.length) return null;
  const body = bodyOf(runtime, mesh, created);
  if (!body) return null;
  const union = (solids: Solid[]) => {
    const joined = solids.length === 1 ? solids[0] : runtime.Manifold.union(solids);
    if (joined !== solids[0]) created.push(joined);
    return joined;
  };
  const byColor = new Map<string, Solid[]>();
  const keep = (color: string, solid: Solid) => {
    if (solid.isEmpty() || solid.volume() <= 1e-9) return;
    byColor.set(color, [...(byColor.get(color) ?? []), solid]);
  };
  slabs.forEach((slab, at) => {
    let own = body.intersect(slab.solid);
    created.push(own);
    const later = slabs.slice(at + 1).map((entry) => entry.solid);
    if (later.length) {
      own = own.subtract(union(later));
      created.push(own);
    }
    keep(slab.color.toLowerCase(), own);
  });
  const rest = body.subtract(union(slabs.map((slab) => slab.solid)));
  created.push(rest);
  const base = baseColor.toLowerCase();
  keep(base, rest);
  const pieces: ColorSplitPiece[] = [...byColor.entries()].map(([color, solids]) => ({ color, solid: union(solids) }));
  if (pieces.length < 2) return null;
  return { pieces, base, fine: [] };
}

/**
 * Several bodies, each closed by itself (a green box set on a red one, a lid on its box): every body keeps its own shape
 * and is cut by its own paint only. Read as one mesh, the faces where two bodies touch would lie inside it and count as
 * paint: the level sets would draw a jagged seam between them and push the one colour into the other (Discussion #2798).
 * So a body of one colour is a piece of that colour as it is, a painted one is cut as splitSolidByColors cuts it, and the
 * pieces of one colour are joined. Where bodies of two colours overlap, the colour with less area keeps the overlap, as a
 * painted spot is cut out of what is round it; the colour with the most area is what is left. Null when a body is not
 * closed by itself, as the parts of a coloured 3MF (one open shell per colour): those close only together, as one mesh.
 */
export function splitBodiesByColors(runtime: ManifoldToplevel, inputs: readonly ColorSplitMesh[], options: ColorSplitOptions, created: Disposable[]): ColorSplitResult | null {
  if (inputs.length < 2) return null;
  const regions: ColorSplitPiece[] = [];
  const areas = new Map<string, number>();
  const fine = new Set<string>();
  for (const input of inputs) {
    const mesh = weldedMesh(input);
    if (!mesh.faces.length) continue;
    const body = bodyOf(runtime, mesh, created);
    if (!body) return null;
    const own = colorAreas(mesh);
    own.forEach((entry) => areas.set(entry.color, (areas.get(entry.color) ?? 0) + entry.area));
    if (own.length < 2) {
      regions.push({ color: own[0].color, solid: body });
      continue;
    }
    const cut = splitSolidByColors(runtime, input, options, created);
    if ("error" in cut) {
      // All its paint too fine to cut: the body stays whole, in the colour with the most area.
      own.slice(1).forEach((entry) => fine.add(entry.color));
      regions.push({ color: own[0].color, solid: body });
      continue;
    }
    regions.push(...cut.pieces);
    cut.fine.forEach((color) => fine.add(color));
  }
  const ranked = [...areas.entries()].sort((left, right) => right[1] - left[1]).map(([color]) => color);
  if (ranked.length < 2) return { error: "oneColor" };
  const base = ranked[0];
  // Past the most colours one split makes, a colour joins the colour with the most area, as its paint does in one body.
  const order = ranked.slice(1, MAX_COLOR_SPLIT_COLORS);
  ranked.slice(MAX_COLOR_SPLIT_COLORS).forEach((color) => fine.add(color));
  const colorOf = (color: string) => (order.includes(color) ? color : base);
  const grouped = new Map<string, Solid[]>();
  for (const region of regions) {
    const color = colorOf(region.color);
    const list = grouped.get(color);
    if (list) list.push(region.solid);
    else grouped.set(color, [region.solid]);
  }
  const joined = new Map<string, Solid>();
  for (const [color, list] of grouped) {
    if (list.length === 1) {
      joined.set(color, list[0]);
      continue;
    }
    const both = runtime.Manifold.union(list);
    created.push(both);
    joined.set(color, both);
  }
  // The colour with the least area first: what it covers is taken out of every colour after it.
  const solids = new Map<string, Solid>();
  let taken: Solid | null = null;
  for (const color of [...order].reverse().concat(base)) {
    const whole = joined.get(color);
    if (!whole) continue;
    let own = whole;
    if (taken) {
      own = whole.subtract(taken);
      created.push(own);
      const grown: Solid = taken.add(whole);
      created.push(grown);
      taken = grown;
    } else {
      taken = whole;
    }
    if (!own.isEmpty()) solids.set(color, own);
  }
  const pieces = [...order, base].filter((color) => solids.has(color)).map((color) => ({ color, solid: solids.get(color)! }));
  pieces.forEach((piece) => fine.delete(piece.color));
  if (pieces.length < 2) return { error: "oneColor" };
  return { pieces, base, fine: [...fine] };
}
