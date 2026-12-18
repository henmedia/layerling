import * as THREE from "three";
import type { ManifoldToplevel } from "manifold-3d";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { loadedManifoldRuntime, requestManifoldRuntime } from "@/lib/manifoldHandle";
import { gratingPlatformLayout, type GratingPlatformBox, type GratingPlatformFields, type GratingPlatformLayout } from "@/lib/gratingPlatform";

/**
 * The grating platform's body (Discussion #2637). The frame, every bar, the backing of a relief and every post, rail and
 * toe plate is a box; the boxes overlap where they meet, and once the kernel (Manifold) has loaded they are joined into
 * one closed body, as a printer and the editor's other tools want it. Before that, and where the kernel cannot be
 * fetched (a unit test), the boxes are drawn as they are.
 */

/** A closed piece: its corners and its triangles (three corner numbers each), facing out. */
type Piece = { points: number[]; triangles: number[] };

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** The corners are numbered x + 2y + 4z (each 0 or 1); every face's two triangles turn anticlockwise seen from outside. */
const BOX_TRIANGLES = [0, 4, 6, 0, 6, 2, 1, 3, 7, 1, 7, 5, 0, 1, 5, 0, 5, 4, 2, 6, 7, 2, 7, 3, 0, 2, 3, 0, 3, 1, 4, 5, 7, 4, 7, 6];

function box(plan: GratingPlatformBox, y0: number, y1: number): Piece {
  const points: number[] = [];
  for (const z of [plan.z0, plan.z1]) for (const y of [y0, y1]) for (const x of [plan.x0, plan.x1]) points.push(x, y, z);
  return { points, triangles: BOX_TRIANGLES };
}

/** The platform's pieces in its own frame: the deck's middle at x = z = 0, its underside at y = 0. */
function platformPieces(layout: GratingPlatformLayout): Piece[] {
  const s = layout.settings;
  const pieces: Piece[] = [];
  const top = s.platformThickness;
  const halfL = s.platformLength / 2;
  const halfW = s.platformWidth / 2;
  const deck = { x0: -halfL, x1: halfL, z0: -halfW, z1: halfW };
  const inner = layout.inner;
  if (!inner) {
    // The frame fills the deck: a solid plate.
    pieces.push(box(deck, 0, top));
  } else {
    // A relief's backing lies under the whole deck; the bars stand on it up to the top, so the slots between are its depth.
    if (layout.backing > 0) pieces.push(box(deck, 0, layout.backing));
    pieces.push(box({ ...deck, z1: inner.z0 }, 0, top));
    pieces.push(box({ ...deck, z0: inner.z1 }, 0, top));
    pieces.push(box({ x0: -halfL, x1: inner.x0, z0: inner.z0, z1: inner.z1 }, 0, top));
    pieces.push(box({ x0: inner.x1, x1: halfL, z0: inner.z0, z1: inner.z1 }, 0, top));
    for (const bar of [...layout.bars, ...layout.crossBars]) pieces.push(box(bar, 0, top));
  }
  const rail = s.platformRailThickness;
  const crown = top + s.platformRailHeight;
  for (const run of layout.runs) {
    // The posts stand on the frame from the deck's underside, so they are joined to it.
    for (const post of run.posts) pieces.push(box(post, 0, crown));
    // A rail thicker than the railing is high stays within it: never below the floor nor above the posts.
    pieces.push(box(run.box, Math.max(0, crown - rail), crown));
    if (s.platformMidrail) {
      const middle = top + s.platformRailHeight / 2;
      pieces.push(box(run.box, Math.max(top, middle - rail / 2), Math.min(crown, middle + rail / 2)));
    }
    if (s.platformToePlate) pieces.push(box(run.box, 0, Math.min(crown, top + s.platformToeHeight)));
  }
  return pieces;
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
      } catch {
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
  } catch {
    return null;
  } finally {
    made.forEach((value) => value.delete());
  }
}

function loose(pieces: Piece[]) {
  const out: number[] = [];
  for (const piece of pieces) {
    for (const corner of piece.triangles) out.push(piece.points[corner * 3], piece.points[corner * 3 + 1], piece.points[corner * 3 + 2]);
  }
  return Float32Array.from(out);
}

const GRATING_JOINED_CACHE_SIZE = 24;
const gratingJoinedCache = new WeakMap<ManifoldToplevel, Map<string, Float32Array | null>>();

function gratingCacheKey(layout: GratingPlatformLayout) {
  return JSON.stringify(layout.settings);
}

type Sized = GratingPlatformFields & { width?: number; depth?: number; height?: number; size?: number };

/** How far a box larger or smaller than the settings give stretches the platform along x, y and z. */
export function gratingPlatformStretch(layout: GratingPlatformLayout, shape: Sized) {
  // The size the settings give, from the layout already made (laying it out again would cost a second pass).
  const natural = { width: layout.settings.platformLength, depth: layout.settings.platformWidth, height: layout.height };
  const ratio = (box: number | undefined, own: number) => (finite(box) && box > 0 && own > 0 ? box / own : 1);
  return { sx: ratio(shape.width ?? shape.size, natural.width), sy: ratio(shape.height, natural.height), sz: ratio(shape.depth ?? shape.size, natural.depth) };
}

/**
 * The platform's triangles in the shape's frame, nine numbers each: standing on y = 0, centred in x and z. A box larger
 * or smaller than the settings give stretches it.
 */
export function gratingPlatformTriangles(shape: Sized): Float32Array {
  const layout = gratingPlatformLayout(shape);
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
    let byKey = gratingJoinedCache.get(runtime);
    if (!byKey) {
      byKey = new Map();
      gratingJoinedCache.set(runtime, byKey);
    }
    const key = gratingCacheKey(layout);
    let cached = byKey.get(key);
    if (cached !== undefined) {
      byKey.delete(key);
      byKey.set(key, cached);
    } else {
      cached = joined(runtime, platformPieces(layout));
      byKey.set(key, cached);
      while (byKey.size > GRATING_JOINED_CACHE_SIZE) byKey.delete(byKey.keys().next().value!);
    }
    base = cached ?? loose(platformPieces(layout));
  } else {
    base = loose(platformPieces(layout));
  }
  const { sx, sy, sz } = gratingPlatformStretch(layout, shape);
  const positions = new Float32Array(base.length);
  for (let i = 0; i < base.length; i += 3) {
    positions[i] = base[i] * sx;
    positions[i + 1] = base[i + 1] * sy;
    positions[i + 2] = base[i + 2] * sz;
  }
  return positions;
}

/** The platform as the view draws it, and the mesh the editor's other tools take (editorMeshCore). */
export function createGratingPlatformGeometry(shape: Sized): THREE.BufferGeometry {
  const raw = new THREE.BufferGeometry();
  raw.setAttribute("position", new THREE.Float32BufferAttribute(gratingPlatformTriangles(shape), 3));
  const geometry = toCreasedNormals(raw, THREE.MathUtils.degToRad(30));
  raw.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
