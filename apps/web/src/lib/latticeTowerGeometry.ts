import * as THREE from "three";
import type { ManifoldToplevel } from "manifold-3d";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { latticeTowerLayout, type LatticeTowerFields, type LatticeTowerLayout, type LatticeTowerRod } from "@/lib/latticeTower";
import { freeManifold, loadedManifoldRuntime, noteManifoldFault, requestManifoldRuntime } from "@/lib/manifoldHandle";
import { registerSessionCacheCleanup, trimByteLru } from "@/lib/sessionCacheRelease";

/**
 * The lattice tower's mesh (Discussion #3211). Every leg, brace, pin, plate and rib is a closed convex piece; they
 * overlap where they meet, and once the kernel (Manifold) has loaded they are joined into one closed body and the holes
 * for the pins, the bolts and the pipe are cut from it. Before that, and where the kernel cannot be fetched (a unit
 * test), the pieces are drawn as they are, without the holes.
 */

type Point = [number, number, number];
/** A convex outline and the same outline pushed on: the corners of both ends, in the same order. */
type Piece = { from: Point[]; to: Point[] };

/** How far a chord may lie off its arc, in millimetres. */
const CHORD_ERROR = 0.02;

/** The sides of a round piece: a multiple of four, so that it is as wide and as deep as its circle. */
function sidesOf(radius: number) {
  const step = 2 * Math.acos(Math.max(0, 1 - CHORD_ERROR / radius));
  return Math.min(64, Math.max(16, 4 * Math.ceil((2 * Math.PI) / step / 4)));
}

function rodPiece({ from, to, radius, level }: LatticeTowerRod): Piece {
  const along = new THREE.Vector3(to.x - from.x, to.y - from.y, to.z - from.z).normalize();
  // A leaning leg cut level has the rings of an upright one, its far ring moved aside.
  if (level) along.set(0, 1, 0);
  const upright = Math.abs(along.y) > 1 - 1e-9;
  // Across the rod: along x and z on an upright one, level and square to the rod on any other.
  const across = upright ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0).cross(along).normalize();
  const third = along.clone().cross(across);
  const sides = sidesOf(radius);
  // Upright legs keep their exact ±radius extents. A level brace is turned by half a step, which keeps its lowest and
  // highest edge off the legs' flat ends where no bare leg is asked for; a slanted one by a part that is no simple
  // fraction, so that no edge of it runs into an edge of the brace it crosses or meets. Either would leave bodies that
  // only touch along an edge (measured over 224 towers: none left).
  const phase = upright ? 0 : Math.abs(along.y) < 1e-9 ? 0.5 : 0.37;
  const ring = (middle: LatticeTowerRod["from"]) => Array.from({ length: sides }, (_, i): Point => {
    const turn = (2 * Math.PI * (i + phase)) / sides;
    const [c, s] = [radius * Math.cos(turn), radius * Math.sin(turn)];
    return [middle.x + across.x * c + third.x * s, middle.y + across.y * c + third.y * s, middle.z + across.z * c + third.z * s];
  });
  return { from: ring(from), to: ring(to) };
}

function platePiece(plate: NonNullable<LatticeTowerLayout["plate"]>): Piece {
  const { corners, radius, height } = plate;
  const outline: { x: number; z: number }[] = [];
  corners.forEach((corner, index) => {
    if (radius <= 0) {
      outline.push(corner);
      return;
    }
    // The corners run round the tower from the front left; each edge's outer side is where its normal points.
    const before = corners[(index + corners.length - 1) % corners.length];
    const after = corners[(index + 1) % corners.length];
    const normal = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.atan2(b.x - a.x, -(b.z - a.z));
    const start = normal(before, corner);
    let turn = normal(corner, after) - start;
    if (turn > 0) turn -= 2 * Math.PI;
    // A multiple of four, so that a point lies where the plate is widest.
    const steps = 4 * Math.ceil((sidesOf(radius) * -turn) / (8 * Math.PI));
    for (let i = 0; i <= steps; i += 1) {
      const angle = start + (turn * i) / steps;
      outline.push({ x: corner.x + radius * Math.cos(angle), z: corner.z + radius * Math.sin(angle) });
    }
  });
  return { from: outline.map(({ x, z }) => [x, 0, z]), to: outline.map(({ x, z }) => [x, height, z]) };
}

/** A rib's side view: down the collar, along the plate and back up from its tip. */
export function latticeTowerRibOutline(rib: LatticeTowerLayout["ribs"][number], plateTop: number) {
  return [
    { ...rib.from, y: rib.bottom },
    { ...rib.to, y: rib.bottom },
    { ...rib.to, y: plateTop },
    { ...rib.from, y: rib.top },
  ];
}

/** Half a rib's thickness across it. */
export function latticeTowerRibSide(rib: LatticeTowerLayout["ribs"][number]) {
  const length = Math.hypot(rib.to.x - rib.from.x, rib.to.z - rib.from.z);
  return { x: (-(rib.to.z - rib.from.z) / length) * (rib.thickness / 2), z: ((rib.to.x - rib.from.x) / length) * (rib.thickness / 2) };
}

/** What is joined, and what is cut from it, in the part's own frame. */
function towerPieces(layout: LatticeTowerLayout) {
  const solid: Piece[] = layout.rods.map(rodPiece);
  if (layout.plate) solid.push(platePiece(layout.plate));
  for (const corners of layout.strips) solid.push(platePiece({ corners, radius: 0, height: layout.height }));
  for (const rib of layout.ribs) {
    const side = latticeTowerRibSide(rib);
    const outline = latticeTowerRibOutline(rib, layout.plate!.height);
    solid.push({ from: outline.map(({ x, y, z }) => [x - side.x, y, z - side.z]), to: outline.map(({ x, y, z }) => [x + side.x, y, z + side.z]) });
  }
  return { solid, holes: layout.holes.map(rodPiece) };
}

/** A piece's triangles as corner numbers, facing out: the first end's corners, then the second's. */
function pieceTriangles({ from, to }: Piece) {
  const n = from.length;
  const [a, b] = [new THREE.Vector3(...from[0]), new THREE.Vector3(...from[1])];
  // The outline is convex, so the turn at any corner tells which way round it runs.
  const c = new THREE.Vector3(...from[Math.floor((n + 1) / 2)]);
  const turn = b.sub(a).cross(c.sub(a)).dot(new THREE.Vector3(...to[0]).sub(a));
  const triangles: number[] = [];
  const add = (p: number, q: number, r: number) => (turn > 0 ? triangles.push(p, q, r) : triangles.push(p, r, q));
  for (let i = 1; i + 1 < n; i += 1) {
    add(0, i + 1, i);
    add(n, n + i, n + i + 1);
  }
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    add(i, j, n + j);
    add(i, n + j, n + i);
  }
  return triangles;
}

/** The pieces joined and the holes cut by the kernel, nine numbers per triangle; null when it refuses them. */
function joined(runtime: ManifoldToplevel, layout: LatticeTowerLayout): Float32Array | null {
  const made: { delete(): void }[] = [];
  try {
    const { solid, holes } = towerPieces(layout);
    const bodies = (pieces: Piece[]) => pieces.map((piece) => {
      const mesh = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from([...piece.from, ...piece.to].flat()), triVerts: Uint32Array.from(pieceTriangles(piece)) });
      const body = runtime.Manifold.ofMesh(mesh);
      made.push(body);
      return body;
    });
    let body = runtime.Manifold.union(bodies(solid));
    made.push(body);
    if (holes.length) {
      const cutter = runtime.Manifold.union(bodies(holes));
      made.push(cutter);
      body = body.subtract(cutter);
      made.push(body);
    }
    if (body.status() !== "NoError" || body.isEmpty()) return null;
    const mesh = body.getMesh();
    const out = new Float32Array(mesh.triVerts.length * 3);
    for (let i = 0; i < mesh.triVerts.length; i += 1) {
      const at = mesh.triVerts[i] * mesh.numProp;
      for (let axis = 0; axis < 3; axis += 1) out[i * 3 + axis] = mesh.vertProperties[at + axis];
    }
    return out;
  } catch (error) {
    noteManifoldFault(error);
    return null;
  } finally {
    made.forEach((value) => freeManifold(value));
  }
}

function loose(layout: LatticeTowerLayout) {
  const out: number[] = [];
  for (const piece of towerPieces(layout).solid) {
    const points = [...piece.from, ...piece.to];
    for (const corner of pieceTriangles(piece)) out.push(...points[corner]);
  }
  return Float32Array.from(out);
}

const TOWER_CACHE_SIZE = 24;
const TOWER_CACHE_BYTES = 96 * 1024 * 1024;
let towerCache = new WeakMap<ManifoldToplevel, Map<string, Float32Array | null>>();

export function clearLatticeTowerCache() {
  towerCache = new WeakMap();
}
registerSessionCacheCleanup(clearLatticeTowerCache);

type Sized = LatticeTowerFields & { width?: number; depth?: number; height?: number; size?: number };

/** The part's triangles in the shape's frame, nine numbers each: standing on y = 0, centred in x and z, stretched to its box. */
export function latticeTowerTriangles(shape: Sized): Float32Array {
  const layout = latticeTowerLayout(shape);
  const runtime = loadedManifoldRuntime();
  if (!runtime) {
    try {
      requestManifoldRuntime();
    } catch {
      // Where the kernel cannot be fetched (a unit test), the pieces stay as they are.
    }
  }
  let base: Float32Array | null | undefined;
  if (runtime) {
    let byKey = towerCache.get(runtime);
    if (!byKey) {
      byKey = new Map();
      towerCache.set(runtime, byKey);
    }
    const key = JSON.stringify(layout.settings);
    base = byKey.get(key);
    if (base === undefined) base = joined(runtime, layout);
    byKey.delete(key);
    byKey.set(key, base);
    trimByteLru(byKey, TOWER_CACHE_SIZE, TOWER_CACHE_BYTES, (entry) => entry?.byteLength ?? 0);
  }
  base ??= loose(layout);
  const ratio = (box: number | undefined, own: number) => (typeof box === "number" && Number.isFinite(box) && box > 0 ? box / own : 1);
  const scale = [ratio(shape.width ?? shape.size, layout.width), ratio(shape.height, layout.height), ratio(shape.depth ?? shape.size, layout.depth)];
  return base.map((value, index) => value * scale[index % 3]);
}

/** The part as the view draws it, and the mesh the editor's other tools take (editorMeshCore). */
export function createLatticeTowerGeometry(shape: Sized): THREE.BufferGeometry {
  const raw = new THREE.BufferGeometry();
  raw.setAttribute("position", new THREE.Float32BufferAttribute(latticeTowerTriangles(shape), 3));
  const geometry = toCreasedNormals(raw, THREE.MathUtils.degToRad(30));
  raw.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
