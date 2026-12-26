import * as THREE from "three";
import type { ManifoldToplevel } from "manifold-3d";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { freeManifold, loadedManifoldRuntime, requestManifoldRuntime } from "@/lib/manifoldHandle";
import { registerSessionCacheCleanup, trimByteLru } from "@/lib/sessionCacheRelease";
import { cagedLadderLayout, type CagedLadderFields, type CagedLadderLayout } from "@/lib/cagedLadder";

/**
 * The caged ladder's body (Discussion #2571). Every rail, rung, bracket, hoop and bar is a closed prism; the pieces
 * overlap where they meet, and once the kernel (Manifold) has loaded they are joined into one closed body, as a
 * printer and the editor's other tools want it. Before that, and where the kernel cannot be fetched (a unit test), the
 * pieces are drawn as they are.
 */

type Plan = { x: number; z: number }[];
/**
 * One piece of the ladder standing from y0 to y1: an outline in the plan pushed up, or a hoop's band, whose round front
 * the mesh draws in chords and the exact body (cagedLadderSolid) as true half ellipses.
 */
export type CagedLadderPrism = { y0: number; y1: number } & ({ outline: Plan } | { hoop: NonNullable<CagedLadderLayout["cage"]>; thickness: number });
/** A closed piece: its corners and its triangles (three corner numbers each), facing out. */
type Piece = { points: number[]; triangles: number[] };

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** Twice the signed area of an outline in the plan (x, z). */
function area(plan: Plan) {
  let sum = 0;
  for (let i = 0; i < plan.length; i += 1) {
    const a = plan[i];
    const b = plan[(i + 1) % plan.length];
    sum += a.x * b.z - b.x * a.z;
  }
  return sum;
}

/** An outline in the plan made a prism from y0 to y1, its faces turned outwards. */
function prism(outline: Plan, y0: number, y1: number): Piece {
  const plan = area(outline) < 0 ? [...outline].reverse() : outline;
  const n = plan.length;
  const points: number[] = [];
  plan.forEach(({ x, z }) => points.push(x, y0, z));
  plan.forEach(({ x, z }) => points.push(x, y1, z));
  const triangles: number[] = [];
  const caps = THREE.ShapeUtils.triangulateShape(plan.map(({ x, z }) => new THREE.Vector2(x, z)), []);
  for (const [a, b, c] of caps) {
    // A triangle turning the plan's way (x towards z) faces down: the bottom as it is, the top turned over.
    const pa = plan[a];
    const pb = plan[b];
    const pc = plan[c];
    const turn = (pb.x - pa.x) * (pc.z - pa.z) - (pb.z - pa.z) * (pc.x - pa.x);
    const [p, q, r] = turn > 0 ? [a, b, c] : [a, c, b];
    triangles.push(p, q, r, n + p, n + r, n + q);
  }
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    triangles.push(i, n + i, n + j, i, n + j, j);
  }
  return { points, triangles };
}

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): CagedLadderPrism {
  return { outline: [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }], y0, y1 };
}

/** A square bar standing from y0 to y1, its middle at (x, z), turned by `angle` about y. */
function bar(x: number, z: number, side: number, angle: number, y0: number, y1: number): CagedLadderPrism {
  const h = side / 2;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const corners = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([u, v]) => ({ x: x + u * c + v * s, z: z - u * s + v * c }));
  // Cut at the wall: a thick bar near the back of a shallow cage would reach behind it.
  const clipped: Plan = [];
  corners.forEach((from, i) => {
    const to = corners[(i + 1) % corners.length];
    if (from.z >= 0) clipped.push(from);
    if (from.z * to.z < 0) {
      const t = from.z / (from.z - to.z);
      clipped.push({ x: from.x + (to.x - from.x) * t, z: 0 });
    }
  });
  return { outline: clipped.length >= 3 ? clipped : corners, y0, y1 };
}

/** One hoop's band in the plan: the centre line's legs and round front, made as wide as the hoop. */
export function hoopOutline(cage: NonNullable<CagedLadderLayout["cage"]>, hoop: number): Plan {
  const half = hoop / 2;
  const steps = 48;
  const side = (grow: number) => {
    const rx = Math.max(0.01, cage.arcRadiusX + grow);
    const rz = Math.max(0.01, cage.arcRadiusZ + grow);
    const legZ = Math.max(0, cage.legStart - half);
    const points: Plan = [{ x: -rx, z: legZ }];
    for (let i = 0; i <= steps; i += 1) {
      const angle = Math.PI - (Math.PI * i) / steps;
      points.push({ x: rx * Math.cos(angle), z: cage.arcStart + rz * Math.sin(angle) });
    }
    points.push({ x: rx, z: legZ });
    return points;
  };
  return [...side(half), ...side(-half).reverse()];
}

/** The ladder's pieces in its own frame: the wall at z = 0, the foot at y = 0, x from the middle. */
export function cagedLadderPrisms(layout: CagedLadderLayout): CagedLadderPrism[] {
  const s = layout.settings;
  const pieces: CagedLadderPrism[] = [];
  const outer = s.ladderWidth / 2;
  // A rail wider than the ladder stays inside its width.
  const rail = Math.min(s.ladderRail, s.ladderWidth);
  const railMiddle = outer - rail / 2;
  const railZ = (layout.railBack + layout.railFront) / 2;
  const mergedRails = rail * 2 >= s.ladderWidth - 1e-9;
  if (mergedRails) {
    pieces.push(box(-outer, outer, 0, layout.height, layout.railBack, layout.railFront));
  } else {
    for (const sign of [-1, 1]) {
      pieces.push(box(sign < 0 ? -outer : outer - rail, sign < 0 ? -outer + rail : outer, 0, layout.height, layout.railBack, layout.railFront));
    }
  }
  // Each rung reaches to the rails' middles, so it is joined into them, not only touching.
  const rung = s.ladderRung / 2;
  const rungZ = Math.min(rung, s.ladderRail / 2);
  if (!mergedRails) {
    for (const y of layout.rungs) pieces.push(box(-railMiddle, railMiddle, y - rung, y + rung, railZ - rungZ, railZ + rungZ));
  }
  // A bracket runs from the wall into the rail, as wide as the rail.
  const bracket = s.ladderBracketThickness / 2;
  for (const y of layout.brackets) {
    if (mergedRails) {
      pieces.push(box(-outer, outer, Math.max(0, y - bracket), Math.min(layout.height, y + bracket), 0, railZ));
    } else {
      for (const sign of [-1, 1]) {
        const x0 = sign < 0 ? -outer : outer - rail;
        // Never below the foot or above the top, however thick it is.
        pieces.push(box(x0, x0 + rail, Math.max(0, y - bracket), Math.min(layout.height, y + bracket), 0, railZ));
      }
    }
  }
  const cage = layout.cage;
  if (cage) {
    const hoop = s.ladderHoopThickness / 2;
    for (const y of cage.hoops) {
      pieces.push({ hoop: cage, thickness: s.ladderHoopThickness, y0: y - hoop, y1: y + hoop });
      // Arms from the rails' middles out to the legs hold the hoop on the ladder.
      for (const sign of [-1, 1]) {
        const a = sign * railMiddle;
        const b = sign * (cage.halfWidth + hoop);
        pieces.push(box(Math.min(a, b), Math.max(a, b), y - hoop, y + hoop, Math.max(0, railZ - hoop), Math.max(railZ + hoop, cage.legStart + hoop)));
      }
    }
    const low = cage.hoops[0] - hoop;
    const high = cage.hoops[cage.hoops.length - 1] + hoop;
    for (const at of cage.bars) pieces.push(bar(at.x, at.z, s.ladderBarThickness, at.angle, low, high));
  }
  return pieces;
}

function ladderPieces(layout: CagedLadderLayout): Piece[] {
  return cagedLadderPrisms(layout).map((piece) => prism("outline" in piece ? piece.outline : hoopOutline(piece.hoop, piece.thickness), piece.y0, piece.y1));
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

const LADDER_JOINED_CACHE_SIZE = 24;
const LADDER_JOINED_CACHE_BYTES = 16 * 1024 * 1024;
let ladderJoinedCache = new WeakMap<ManifoldToplevel, Map<string, Float32Array | null>>();

export function clearCagedLadderCache() {
  ladderJoinedCache = new WeakMap();
}
registerSessionCacheCleanup(clearCagedLadderCache);

function ladderCacheKey(layout: CagedLadderLayout) {
  return JSON.stringify([layout.height, layout.settings]);
}

type Sized = CagedLadderFields & { width?: number; depth?: number; height: number; size?: number };

/** How the pieces' own frame goes into the shape's: x * sx, y as it is, (z - shift) * sz. */
export function cagedLadderPlacement(layout: CagedLadderLayout, shape: { width?: number; depth?: number; size?: number }) {
  const ratio = (box: number | undefined, own: number) => (finite(box) && box > 0 && own > 0 ? box / own : 1);
  return { sx: ratio(shape.width ?? shape.size, layout.width), sz: ratio(shape.depth ?? shape.size, layout.depth), shift: layout.depth / 2 };
}

/**
 * The ladder's triangles in the shape's frame, nine numbers each: standing on y = 0, centred in x and z, the wall
 * towards -z. Its height is the box's; a box wider or deeper than the settings give stretches it.
 */
export function cagedLadderTriangles(shape: Sized): Float32Array {
  const layout = cagedLadderLayout(shape.height, shape);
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
    let byKey = ladderJoinedCache.get(runtime);
    if (!byKey) {
      byKey = new Map();
      ladderJoinedCache.set(runtime, byKey);
    }
    const key = ladderCacheKey(layout);
    let cached = byKey.get(key);
    if (cached !== undefined) {
      byKey.delete(key);
      byKey.set(key, cached);
    } else {
      cached = joined(runtime, ladderPieces(layout));
      byKey.set(key, cached);
      trimByteLru(byKey, LADDER_JOINED_CACHE_SIZE, LADDER_JOINED_CACHE_BYTES, (entry) => entry?.byteLength ?? 0);
    }
    base = cached ?? loose(ladderPieces(layout));
  } else {
    base = loose(ladderPieces(layout));
  }
  const { sx, sz, shift } = cagedLadderPlacement(layout, shape);
  const positions = new Float32Array(base.length);
  for (let i = 0; i < base.length; i += 3) {
    positions[i] = base[i] * sx;
    positions[i + 1] = base[i + 1];
    positions[i + 2] = (base[i + 2] - shift) * sz;
  }
  return positions;
}

/** The ladder as the view draws it, and the mesh the editor's other tools take (editorMeshCore). */
export function createCagedLadderGeometry(shape: Sized): THREE.BufferGeometry {
  const raw = new THREE.BufferGeometry();
  raw.setAttribute("position", new THREE.Float32BufferAttribute(cagedLadderTriangles(shape), 3));
  const geometry = toCreasedNormals(raw, THREE.MathUtils.degToRad(30));
  raw.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
