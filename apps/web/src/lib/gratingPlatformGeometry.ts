import * as THREE from "three";
import type { CrossSection, Manifold, ManifoldToplevel } from "manifold-3d";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { freeManifold, loadedManifoldRuntime, requestManifoldRuntime } from "@/lib/manifoldHandle";
import { registerSessionCacheCleanup, trimByteLru } from "@/lib/sessionCacheRelease";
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

const TINY = 1e-9;

function uncovered(from: number, to: number, spans: [number, number][]): [number, number][] {
  const sorted = [...spans].sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  let at = from;
  for (const [a, b] of sorted) {
    if (a > at + TINY) out.push([at, Math.min(a, to)]);
    at = Math.max(at, b);
    if (at >= to) break;
  }
  if (to > at + TINY) out.push([at, to]);
  return out.filter(([a, b]) => b - a > TINY);
}

function uniqueSortedCoords(values: number[]): number[] {
  values.sort((a, b) => a - b);
  const out: number[] = [];
  for (const v of values) {
    if (!out.length || v - out[out.length - 1] > TINY) out.push(v);
  }
  return out;
}

function markSpans(coords: number[], flag: Uint8Array, from: number, to: number) {
  for (let i = 0; i < coords.length - 1; i += 1) {
    const mid = (coords[i] + coords[i + 1]) / 2;
    if (mid > from && mid < to) flag[i] = 1;
  }
}

/**
 * Exact watertight indexed mesh of the rectilinear grating deck (frame + bars + cross bars, and optional relief
 * backing) in Manifold's Z-up frame (X = x, Y = -z, Z = y). Avoids Clipper2 cleaning and 2D earcut triangulation of
 * 10,000+ rectangular holes while emitting zero internal or coplanar faces.
 */
function buildDeckGridMesh(runtime: ManifoldToplevel, layout: GratingPlatformLayout) {
  const s = layout.settings;
  const top = s.platformThickness;
  const halfL = s.platformLength / 2;
  const halfW = s.platformWidth / 2;
  const inner = layout.inner;
  const floor = layout.backing > 0 ? layout.backing : 0;

  const xVals = [-halfL, halfL];
  const zVals = [-halfW, halfW];
  if (inner) {
    xVals.push(inner.x0, inner.x1);
    zVals.push(inner.z0, inner.z1);
    for (const bar of layout.bars) {
      xVals.push(Math.max(-halfL, bar.x0), Math.min(halfL, bar.x1));
      zVals.push(Math.max(-halfW, bar.z0), Math.min(halfW, bar.z1));
    }
    for (const bar of layout.crossBars) {
      xVals.push(Math.max(-halfL, bar.x0), Math.min(halfL, bar.x1));
      zVals.push(Math.max(-halfW, bar.z0), Math.min(halfW, bar.z1));
    }
  }
  const xs = uniqueSortedCoords(xVals);
  const zs = uniqueSortedCoords(zVals);
  const nx = xs.length - 1;
  const nz = zs.length - 1;
  if (nx <= 0 || nz <= 0 || top <= TINY) return null;

  const solid = new Uint8Array(nx * nz);
  if (!inner) {
    solid.fill(1);
  } else {
    const alongX = s.platformBarsAlong === "length";
    const frameX = new Uint8Array(nx);
    const frameZ = new Uint8Array(nz);
    markSpans(xs, frameX, -halfL, inner.x0);
    markSpans(xs, frameX, inner.x1, halfL);
    markSpans(zs, frameZ, -halfW, inner.z0);
    markSpans(zs, frameZ, inner.z1, halfW);
    const barAcross = new Uint8Array(alongX ? nz : nx);
    const barAlong = new Uint8Array(alongX ? nx : nz);
    for (const bar of layout.bars) {
      if (alongX) markSpans(zs, barAcross, bar.z0, bar.z1);
      else markSpans(xs, barAcross, bar.x0, bar.x1);
    }
    for (const bar of layout.crossBars) {
      if (alongX) markSpans(xs, barAlong, bar.x0, bar.x1);
      else markSpans(zs, barAlong, bar.z0, bar.z1);
    }
    for (let iz = 0; iz < nz; iz += 1) {
      for (let ix = 0; ix < nx; ix += 1) {
        if (frameX[ix] || frameZ[iz] || (alongX ? barAcross[iz] || barAlong[ix] : barAcross[ix] || barAlong[iz])) {
          solid[iz * nx + ix] = 1;
        }
      }
    }
  }

  // Levels: 0 = 0 (bottom), 1 = floor (relief recessed top), 2 = top.
  const strideZ = nx + 1;
  const strideL = (nx + 1) * (nz + 1);
  const vertIds = new Int32Array(3 * strideL).fill(-1);
  const verts: number[] = [];
  const tris: number[] = [];
  const v = (ix: number, iz: number, level: number): number => {
    const key = level * strideL + iz * strideZ + ix;
    let id = vertIds[key];
    if (id === -1) {
      id = verts.length / 3;
      vertIds[key] = id;
      // Z-up frame: (X, Y, Z) = (x, -z, y)
      const y = level === 0 ? 0 : level === 1 ? floor : top;
      verts.push(xs[ix], -zs[iz], y);
    }
    return id;
  };
  // Outward quad winding in (X, Y, Z) = (x, -z, y) where Y = -z decreases as iz increases.
  const quad = (a: number, b: number, c: number, d: number) => {
    tris.push(a, b, c, a, c, d);
  };
  const cellTopLevel = (ix: number, iz: number) => {
    if (ix < 0 || ix >= nx || iz < 0 || iz >= nz) return 0;
    return solid[iz * nx + ix] ? 2 : floor > 0 ? 1 : 0;
  };

  for (let iz = 0; iz < nz; iz += 1) {
    for (let ix = 0; ix < nx; ix += 1) {
      const h = cellTopLevel(ix, iz);
      if (h === 0) continue;
      // Top (+Z) and bottom (-Z) faces
      quad(v(ix, iz, h), v(ix, iz + 1, h), v(ix + 1, iz + 1, h), v(ix + 1, iz, h));
      quad(v(ix, iz, 0), v(ix + 1, iz, 0), v(ix + 1, iz + 1, 0), v(ix, iz + 1, 0));
      // Walls where this cell rises above its 4 neighbours
      const hNegZ = cellTopLevel(ix, iz - 1);
      if (h > hNegZ) quad(v(ix + 1, iz, hNegZ), v(ix, iz, hNegZ), v(ix, iz, h), v(ix + 1, iz, h));
      const hPosZ = cellTopLevel(ix, iz + 1);
      if (h > hPosZ) quad(v(ix, iz + 1, hPosZ), v(ix + 1, iz + 1, hPosZ), v(ix + 1, iz + 1, h), v(ix, iz + 1, h));
      const hNegX = cellTopLevel(ix - 1, iz);
      if (h > hNegX) quad(v(ix, iz, hNegX), v(ix, iz + 1, hNegX), v(ix, iz + 1, h), v(ix, iz, h));
      const hPosX = cellTopLevel(ix + 1, iz);
      if (h > hPosX) quad(v(ix + 1, iz + 1, hPosX), v(ix + 1, iz, hPosX), v(ix + 1, iz, h), v(ix + 1, iz + 1, h));
    }
  }
  if (!tris.length) return null;
  return new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(verts), triVerts: Uint32Array.from(tris) });
}

/**
 * Fast builder for new grating platforms (`platformV2: true`): builds the rectilinear grating deck directly as a
 * watertight indexed mesh (no Clipper2 / earcut over 10,000+ holes) and extrudes each railing run from a 2D
 * CrossSection. Built in Manifold's Z-up frame (X = x, Y = -z, Z = y) and rotated back to Y-up at the end.
 * Returns null if the kernel refuses it.
 */
function joinedCrossSection(runtime: ManifoldToplevel, layout: GratingPlatformLayout): Float32Array | null {
  const made: { delete(): void }[] = [];
  const keep = <T extends { delete(): void }>(value: T): T => {
    made.push(value);
    return value;
  };
  try {
    const s = layout.settings;
    const top = s.platformThickness;
    const solids: Manifold[] = [];
    const deckMesh = buildDeckGridMesh(runtime, layout);
    if (!deckMesh) return null;
    if (!layout.runs.length) {
      // Fast path without any railings: emit the exact watertight grid triangles directly without Manifold CSG.
      const out = new Float32Array(deckMesh.triVerts.length * 3);
      for (let i = 0; i < deckMesh.triVerts.length; i += 1) {
        const at = deckMesh.triVerts[i] * deckMesh.numProp;
        // Map Z-up (X, Y, Z) = (x, -z, y) directly back to Y-up (x, y, z) = (X, Z, -Y).
        out[i * 3] = deckMesh.vertProperties[at];
        out[i * 3 + 1] = deckMesh.vertProperties[at + 2];
        out[i * 3 + 2] = -deckMesh.vertProperties[at + 1];
      }
      return out;
    }
    const deck = keep(runtime.Manifold.ofMesh(deckMesh));
    if (deck.status() !== "NoError" || deck.isEmpty()) return null;
    solids.push(deck);
    const rail = s.platformRailThickness;
    const crown = top + s.platformRailHeight;
    const onSolidFrame = !layout.inner || rail <= s.platformFrame + TINY;
    for (const run of layout.runs) {
      const alongX = run.edge === "front" || run.edge === "back";
      const thick = alongX ? run.box.z1 - run.box.z0 : run.box.x1 - run.box.x0;
      const a0 = alongX ? run.box.x0 : -run.box.z1;
      const a1 = alongX ? run.box.x1 : -run.box.z0;
      if (a1 - a0 <= TINY || thick <= TINY || crown <= TINY) continue;
      const yBars: [number, number][] = [[Math.max(0, crown - rail), crown]];
      if (s.platformMidrail) {
        const middle = top + s.platformRailHeight / 2;
        const lo = Math.max(top, middle - rail / 2);
        const hi = Math.min(crown, middle + rail / 2);
        if (hi > lo + TINY) yBars.push([lo, hi]);
      }
      if (s.platformToePlate) {
        const hi = Math.min(crown, top + s.platformToeHeight);
        if (hi > TINY) yBars.push([0, hi]);
      } else if (onSolidFrame) {
        yBars.push([0, top]);
      }
      const postU = run.posts.map((post) => (alongX ? [post.x0, post.x1] : [-post.z1, -post.z0]) as [number, number]);
      const openY = uncovered(0, crown, yBars);
      const openU = uncovered(a0, a1, postU);
      let sec: CrossSection;
      if (!openY.length || !openU.length) {
        sec = keep(new runtime.CrossSection([[[a0, 0], [a1, 0], [a1, crown], [a0, crown]]], "NonZero"));
      } else if (openY[0][0] > TINY) {
        const contours: [number, number][][] = [[[a0, 0], [a1, 0], [a1, crown], [a0, crown]]];
        for (const [y0, y1] of openY) {
          for (const [g0, g1] of openU) contours.push([[g0, y0], [g0, y1], [g1, y1], [g1, y0]]);
        }
        sec = keep(new runtime.CrossSection(contours, "NonZero"));
      } else if (openU[0][0] > a0 + TINY && openU[openU.length - 1][1] < a1 - TINY) {
        const yLow = openY[0][1];
        const outer: [number, number][] = [[a0, 0]];
        for (const [g0, g1] of openU) outer.push([g0, 0], [g0, yLow], [g1, yLow], [g1, 0]);
        outer.push([a1, 0], [a1, crown], [a0, crown]);
        const contours: [number, number][][] = [outer];
        for (const [y0, y1] of openY.slice(1)) {
          for (const [g0, g1] of openU) contours.push([[g0, y0], [g0, y1], [g1, y1], [g1, y0]]);
        }
        sec = keep(new runtime.CrossSection(contours, "NonZero"));
      } else {
        const rects: CrossSection[] = [];
        for (const [y0, y1] of yBars) {
          rects.push(keep(new runtime.CrossSection([[[a0, y0], [a1, y0], [a1, y1], [a0, y1]]], "NonZero")));
        }
        for (const [p0, p1] of postU) {
          rects.push(keep(new runtime.CrossSection([[[p0, 0], [p1, 0], [p1, crown], [p0, crown]]], "NonZero")));
        }
        sec = keep(runtime.CrossSection.union(rects));
      }
      if (alongX) {
        solids.push(keep(keep(keep(runtime.Manifold.extrude(sec, thick)).rotate([90, 0, 0])).translate([0, -run.box.z0, 0])));
      } else {
        solids.push(keep(keep(keep(runtime.Manifold.extrude(sec, thick)).rotate([90, 0, 90])).translate([run.box.x0, 0, 0])));
      }
    }
    if (!solids.length) return null;
    const united = solids.length === 1 ? solids[0] : keep(runtime.Manifold.union(solids));
    const body = keep(united.rotate([-90, 0, 0]));
    if (body.status() !== "NoError" || body.isEmpty()) return null;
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

const GRATING_JOINED_CACHE_SIZE = 24;
const GRATING_JOINED_CACHE_BYTES = 16 * 1024 * 1024;
let gratingJoinedCache = new WeakMap<ManifoldToplevel, Map<string, Float32Array | null>>();

export function clearGratingPlatformCache() {
  gratingJoinedCache = new WeakMap();
}
registerSessionCacheCleanup(clearGratingPlatformCache);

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
      cached = layout.settings.platformV2
        ? joinedCrossSection(runtime, layout) ?? joined(runtime, platformPieces(layout))
        : joined(runtime, platformPieces(layout));
      byKey.set(key, cached);
      trimByteLru(byKey, GRATING_JOINED_CACHE_SIZE, GRATING_JOINED_CACHE_BYTES, (entry) => entry?.byteLength ?? 0);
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
