import * as THREE from "three";
import type { ManifoldToplevel } from "manifold-3d";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { freeManifold, loadedManifoldRuntime, noteManifoldFault, requestManifoldRuntime } from "@/lib/manifoldHandle";
import { registerSessionCacheCleanup, trimByteLru } from "@/lib/sessionCacheRelease";
import { entryStairsLayout, type EntryStairsFields, type EntryStairsLayout } from "@/lib/entryStairs";

/**
 * The entry stairs' body (Discussion #2602). Every step, plank, stringer, post and handrail is a closed prism; the
 * pieces overlap where they meet, and once the kernel (Manifold) has loaded they are joined into one closed body, as a
 * printer and the editor's other tools want it. Before that, and where the kernel cannot be fetched (a unit test), the
 * pieces are drawn as they are.
 */

/** A side view: points with z (away from the wall) and y (up). */
export type EntryStairsProfile = { z: number; y: number }[];
type Profile = EntryStairsProfile;
/** One piece of the stairs: a side view pushed straight across from x0 to x1 (entryStairsSolid builds the same exactly). */
export type EntryStairsPrism = { profile: Profile; x0: number; x1: number };
/** A closed piece: its corners and its triangles (three corner numbers each), facing out. */
type Piece = { points: number[]; triangles: number[] };

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/**
 * A side view made a prism across from x0 to x1, its faces turned outwards. The outline is laid out in a frame turned
 * so that x becomes the prism's height (a rotation, so the faces keep facing out): the frame's (a, b, c) is (z, x, y).
 */
function extrude(profile: Profile, x0: number, x1: number): Piece {
  let plan = profile.map(({ z, y }) => ({ a: z, c: y }));
  let twice = 0;
  for (let i = 0; i < plan.length; i += 1) {
    const p = plan[i];
    const q = plan[(i + 1) % plan.length];
    twice += p.a * q.c - q.a * p.c;
  }
  if (twice < 0) plan = [...plan].reverse();
  const n = plan.length;
  const points: number[] = [];
  // The frame's (a, b, c) is the design's (z, x, y): each corner is written as (x, y, z) = (b, c, a).
  plan.forEach(({ a, c }) => points.push(x0, c, a));
  plan.forEach(({ a, c }) => points.push(x1, c, a));
  const triangles: number[] = [];
  const caps = THREE.ShapeUtils.triangulateShape(plan.map(({ a, c }) => new THREE.Vector2(a, c)), []);
  for (const [i, j, k] of caps) {
    // A triangle turning the outline's way (a towards c) faces towards -b, the bottom; the top is turned over.
    const pa = plan[i];
    const pb = plan[j];
    const pc = plan[k];
    const turn = (pb.a - pa.a) * (pc.c - pa.c) - (pb.c - pa.c) * (pc.a - pa.a);
    const [p, q, r] = turn > 0 ? [i, j, k] : [i, k, j];
    triangles.push(p, q, r, n + p, n + r, n + q);
  }
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    triangles.push(i, n + i, n + j, i, n + j, j);
  }
  return { points, triangles };
}

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): EntryStairsPrism {
  return { profile: [{ z: z0, y: y0 }, { z: z1, y: y0 }, { z: z1, y: y1 }, { z: z0, y: y1 }], x0, x1 };
}

/** A square bar from the middle of a to the middle of b in the side view, `side` thick, cut to z from 0 to `deep`. */
function beam(a: { z: number; y: number }, b: { z: number; y: number }, side: number, deep: number, x0: number, x1: number): EntryStairsPrism | null {
  const length = Math.hypot(b.z - a.z, b.y - a.y) || 1;
  const dz = (b.z - a.z) / length;
  const dy = (b.y - a.y) / length;
  const nz = -dy * (side / 2);
  const ny = dz * (side / 2);
  const inside = (z: number) => Math.min(deep, Math.max(0, z));
  // A bar thicker than the room under it would dip below the foot: its corners stay on or above the ground.
  const above = (y: number) => Math.max(0, y);
  const profile: Profile = [
    { z: inside(a.z + nz), y: above(a.y + ny) },
    { z: inside(b.z + nz), y: above(b.y + ny) },
    { z: inside(b.z - nz), y: above(b.y - ny) },
    { z: inside(a.z - nz), y: above(a.y - ny) },
  ];
  let area2 = 0;
  for (let i = 0; i < profile.length; i += 1) {
    const p = profile[i];
    const q = profile[(i + 1) % profile.length];
    area2 += p.z * q.y - q.z * p.y;
  }
  if (Math.abs(area2) <= 1e-9) return null;
  return { profile, x0, x1 };
}

/** The stairs' pieces in their own frame: the wall at z = 0, the foot at y = 0, the clear width's middle at x = 0. */
export function entryStairsPrisms(layout: EntryStairsLayout): EntryStairsPrism[] {
  const s = layout.settings;
  const pieces: EntryStairsPrism[] = [];
  const rise = s.stairsRise;
  const landing = s.stairsLanding;
  if (s.stairsStyle === "wood") {
    const plank = Math.min(s.stairsPlank, rise);
    // The treads and the landing reach halfway into the stringers, so they are joined into them.
    const into = s.stairsStringer / 2;
    const x0 = layout.left - into;
    const x1 = layout.right + into;
    for (const tread of layout.treads) pieces.push(box(x0, x1, Math.max(0, tread.top - plank), tread.top, tread.back, tread.front));
    pieces.push(box(x0, x1, rise - plank, rise, 0, landing));
    // Each stringer is a board from the ground up to the treads' nosings and the landing, flat on the ground to print.
    const lowest = layout.treads[0];
    const side: Profile = lowest
      ? [{ z: 0, y: 0 }, { z: lowest.front, y: 0 }, { z: lowest.front, y: lowest.top }, { z: landing, y: rise }, { z: 0, y: rise }]
      : [{ z: 0, y: 0 }, { z: landing, y: 0 }, { z: landing, y: rise }, { z: 0, y: rise }];
    pieces.push({ profile: side, x0: layout.left - s.stairsStringer, x1: layout.left });
    pieces.push({ profile: side, x0: layout.right, x1: layout.right + s.stairsStringer });
  } else {
    // Solid concrete: the landing and each step reach down to the ground and back to the wall, as wide as the railings.
    const x0 = layout.left - layout.leftExtra;
    const x1 = layout.right + layout.rightExtra;
    pieces.push(box(x0, x1, 0, rise, 0, landing));
    for (const tread of layout.treads) pieces.push(box(x0, x1, 0, tread.top, 0, tread.front));
  }
  if (layout.railSides.length && layout.posts.length) {
    const rail = s.stairsRailThickness;
    const height = s.stairsRailHeight;
    const half = rail / 2;
    for (const middle of layout.railSides) {
      const x0 = middle - half;
      const x1 = middle + half;
      // The posts start a little inside the step or the stringer below them, so they are joined to it.
      const deep = layout.projection;
      for (const post of layout.posts) pieces.push(box(x0, x1, Math.max(0, post.base - half), post.base + height, Math.max(0, post.z - half), Math.min(deep, post.z + half)));
      // The handrail's middle lies half its thickness below the posts' tops: down the flight, then level to the wall.
      const top = (post: { z: number; base: number }) => ({ z: post.z, y: post.base + height - half });
      const landingPost = layout.posts[layout.treads.length];
      const lowest = layout.posts[0];
      // It ends in the middle of the lowest post and of the landing's: further on it would reach past the stairs' front
      // or rise above the level rail.
      if (layout.treads.length) {
        const railBeam = beam(top(lowest), top(landingPost), rail, deep, x0, x1);
        if (railBeam) pieces.push(railBeam);
      }
      pieces.push(box(x0, x1, Math.max(0, rise + height - rail), rise + height, 0, Math.min(deep, landingPost.z + half)));
    }
  }
  return pieces;
}

function stairsPieces(layout: EntryStairsLayout): Piece[] {
  return entryStairsPrisms(layout).map((prism) => extrude(prism.profile, prism.x0, prism.x1));
}

/**
 * From 13 risers on, unioning dozens of coplanar concrete step and railing prisms directly in 3D leaves sliver edges
 * that turn into closed internal cavities once the written-out Float32 mesh is re-welded by booleans or slicers.
 * Joining every group of prisms that share the same [x0, x1] slab in 2D via CrossSection first collapses all concrete
 * steps into one stepped profile (like modelPartSolid.ts) and each railing into one clean side profile, leaving at most
 * a handful of solids for the 3D union. Fewer risers stay on the original path so existing meshes remain bit-identical.
 */
const STEPPED_SLICE_MIN_RISERS = 13;

function joinedBySlice(runtime: ManifoldToplevel, prisms: EntryStairsPrism[]): Float32Array | null {
  if (typeof runtime.CrossSection !== "function") return null;
  const made: { delete(): void }[] = [];
  try {
    const groups = new Map<string, { x0: number; x1: number; polys: [number, number][][] }>();
    for (const prism of prisms) {
      if (prism.x1 - prism.x0 <= 1e-9) continue;
      let poly: [number, number][] = prism.profile.map(({ z, y }) => [z, y]);
      let twice = 0;
      for (let i = 0; i < poly.length; i += 1) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        twice += a[0] * b[1] - b[0] * a[1];
      }
      if (Math.abs(twice) <= 1e-9) continue;
      if (twice < 0) poly = poly.reverse();
      const key = `${prism.x0}:${prism.x1}`;
      let group = groups.get(key);
      if (!group) {
        group = { x0: prism.x0, x1: prism.x1, polys: [] };
        groups.set(key, group);
      }
      group.polys.push(poly);
    }
    const solids = [];
    for (const { x0, x1, polys } of groups.values()) {
      const slices = polys.map((poly) => {
        // Map (z, y) -> (-z, y) and reverse to keep CCW orientation so the extrude+transform below has determinant +1.
        const cs = new runtime.CrossSection([poly.map(([z, y]): [number, number] => [-z, y]).reverse()]);
        made.push(cs);
        return cs;
      });
      const union2d = slices.length === 1 ? slices[0] : runtime.CrossSection.union(slices);
      if (slices.length > 1) made.push(union2d);
      const extruded = union2d.extrude(x1 - x0);
      made.push(extruded);
      // Map (u, v, w) = (-z, y, x - x0) -> (x0 + w, v, -u) = (x, y, z).
      const solid = extruded.transform([
        0, 0, -1, 0,
        0, 1, 0, 0,
        1, 0, 0, 0,
        x0, 0, 0, 1,
      ]);
      made.push(solid);
      if (solid.status() === "NoError" && !solid.isEmpty()) solids.push(solid);
    }
    if (!solids.length) return null;
    const body = solids.length === 1 ? solids[0] : runtime.Manifold.union(solids);
    if (solids.length > 1) made.push(body);
    const mesh = body.getMesh();
    const out = new Float32Array(mesh.triVerts.length * 3);
    for (let i = 0; i < mesh.triVerts.length; i += 1) {
      const at = mesh.triVerts[i] * mesh.numProp;
      out[i * 3] = mesh.vertProperties[at];
      out[i * 3 + 1] = mesh.vertProperties[at + 1];
      out[i * 3 + 2] = mesh.vertProperties[at + 2];
    }
    return out;
  } catch (error) {
    noteManifoldFault(error);
    return null;
  } finally {
    made.forEach((value) => freeManifold(value));
  }
}

/** The pieces joined into one body by the kernel, nine numbers per triangle; null when it refuses them. */
function joined(runtime: ManifoldToplevel, pieces: Piece[]): Float32Array | null {
  const made: { delete(): void }[] = [];
  try {
    const solids = [];
    for (const piece of pieces) {
      const mesh = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(piece.points), triVerts: Uint32Array.from(piece.triangles) });
      try {
        const solid = runtime.Manifold.ofMesh(mesh);
        made.push(solid);
        if (solid.status() === "NoError" && !solid.isEmpty()) solids.push(solid);
      } catch (error) {
        noteManifoldFault(error);
        // A piece the kernel refuses is left out of the joined body.
      }
    }
    if (!solids.length) return null;
    const body = runtime.Manifold.union(solids);
    made.push(body);
    const mesh = body.getMesh();
    const out = new Float32Array(mesh.triVerts.length * 3);
    for (let i = 0; i < mesh.triVerts.length; i += 1) {
      const at = mesh.triVerts[i] * mesh.numProp;
      out[i * 3] = mesh.vertProperties[at];
      out[i * 3 + 1] = mesh.vertProperties[at + 1];
      out[i * 3 + 2] = mesh.vertProperties[at + 2];
    }
    return out;
  } catch (error) {
    noteManifoldFault(error);
    return null;
  } finally {
    made.forEach((value) => freeManifold(value));
  }
}

function loose(pieces: Piece[]) {
  const out: number[] = [];
  for (const piece of pieces) {
    for (const corner of piece.triangles) out.push(piece.points[corner * 3], piece.points[corner * 3 + 1], piece.points[corner * 3 + 2]);
  }
  return Float32Array.from(out);
}

type Sized = EntryStairsFields & { width?: number; depth?: number; height?: number; size?: number };

/**
 * How the pieces' own frame goes into the shape's: (x - middle) * sx, y * sy, (z - shift) * sz. A box larger or smaller
 * than the settings give stretches them; a railing on one side only moves the body's middle off the clear width's.
 */
export function entryStairsPlacement(layout: EntryStairsLayout, shape: Sized) {
  const natural = { width: layout.totalWidth, depth: layout.projection, height: layout.height };
  const ratio = (box: number | undefined, own: number) => (finite(box) && box > 0 && own > 0 ? box / own : 1);
  return {
    sx: ratio(shape.width ?? shape.size, natural.width),
    sy: ratio(shape.height, natural.height),
    sz: ratio(shape.depth ?? shape.size, natural.depth),
    middle: (layout.left - layout.leftExtra + layout.right + layout.rightExtra) / 2,
    shift: natural.depth / 2,
  };
}

const STAIRS_JOINED_CACHE_SIZE = 24;
const STAIRS_JOINED_CACHE_BYTES = 96 * 1024 * 1024;
let stairsJoinedCache = new WeakMap<ManifoldToplevel, Map<string, Float32Array | null>>();

export function clearEntryStairsCache() {
  stairsJoinedCache = new WeakMap();
}
registerSessionCacheCleanup(clearEntryStairsCache);

function stairsCacheKey(layout: EntryStairsLayout) {
  return JSON.stringify(layout.settings);
}

/**
 * The stairs' triangles in the shape's frame, nine numbers each: standing on y = 0, centred in x and z, the wall
 * towards -z. A box larger or smaller than the settings give stretches them.
 */
export function entryStairsTriangles(shape: Sized): Float32Array {
  const layout = entryStairsLayout(shape);
  let runtime = loadedManifoldRuntime();
  if (!runtime) {
    try {
      requestManifoldRuntime();
    } catch {
      // Where the kernel cannot be fetched (a unit test), the pieces stay as they are.
    }
    runtime = null;
  }
  let base: Float32Array;
  if (runtime) {
    let byKey = stairsJoinedCache.get(runtime);
    if (!byKey) {
      byKey = new Map();
      stairsJoinedCache.set(runtime, byKey);
    }
    const key = stairsCacheKey(layout);
    let cached = byKey.get(key);
    if (cached !== undefined) {
      byKey.delete(key);
      byKey.set(key, cached);
    } else {
      cached = (layout.settings.stairsRisers >= STEPPED_SLICE_MIN_RISERS ? joinedBySlice(runtime, entryStairsPrisms(layout)) : null)
        ?? joined(runtime, stairsPieces(layout));
      byKey.set(key, cached);
      trimByteLru(byKey, STAIRS_JOINED_CACHE_SIZE, STAIRS_JOINED_CACHE_BYTES, (entry) => entry?.byteLength ?? 0);
    }
    base = cached ?? loose(stairsPieces(layout));
  } else {
    base = loose(stairsPieces(layout));
  }
  const { sx, sy, sz, middle, shift } = entryStairsPlacement(layout, shape);
  const positions = new Float32Array(base.length);
  for (let i = 0; i < base.length; i += 3) {
    positions[i] = (base[i] - middle) * sx;
    positions[i + 1] = base[i + 1] * sy;
    positions[i + 2] = (base[i + 2] - shift) * sz;
  }
  return positions;
}

/** The stairs as the view draws them, and the mesh the editor's other tools take (editorMeshCore). */
export function createEntryStairsGeometry(shape: Sized): THREE.BufferGeometry {
  const raw = new THREE.BufferGeometry();
  raw.setAttribute("position", new THREE.Float32BufferAttribute(entryStairsTriangles(shape), 3));
  const geometry = toCreasedNormals(raw, THREE.MathUtils.degToRad(30));
  raw.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
