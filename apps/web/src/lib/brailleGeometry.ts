import * as THREE from "three";
import type { Manifold, ManifoldToplevel, Vec2 } from "manifold-3d";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { freeManifold, loadedManifoldRuntime, manifoldFaults, manifoldGaveUpOn, noteManifoldFault, requestManifoldRuntime } from "@/lib/manifoldHandle";
import { registerSessionCacheCleanup, trimByteLru } from "@/lib/sessionCacheRelease";
import { brailleLayout, brailleSettings, translateGrade2SyncIfLoaded, type BrailleFields, type BrailleLayout } from "@/lib/braille";

/*
 * Display and boolean mesh for the Braille shape (braille.ts).
 * When Manifold is loaded, builds a single watertight boolean union of the plate and revolved spherical-cap domes
 * (or the domes standing on y = 0 when plate is off), matching brickGeometry.ts.
 * Before Manifold loads (or in unit tests without WASM), builds the exact spherical-cap domes and plate directly
 * in Three.js so the dots are visible immediately with the exact same bounding box and volume.
 */

type Runtime = ManifoldToplevel;

const DOME_RADIAL_SEGMENTS = 24;
const DOME_FEW_RADIAL_SEGMENTS = 16;
const DOME_RINGS = 8;
const DOME_FEW_RINGS = 5;
const MANY_DOTS = 300;
const PLATE_OVERLAP = 0.02;

/** Counter-clockwise 2D half-profile (r >= 0, z) of one spherical-cap dome for Manifold.revolve. */
function domeHalfProfile(r: number, h: number, sphereR: number, rings: number, overlap: number): Vec2[] {
  const zc = h - sphereR;
  const a0 = Math.atan2(-zc, r);
  const a1 = Math.PI / 2;
  const pts: Vec2[] = [];
  if (overlap > 0) {
    pts.push([0, -overlap]);
    pts.push([r, -overlap]);
    pts.push([r, 0]);
  } else {
    pts.push([0, 0]);
    pts.push([r, 0]);
  }
  for (let i = 1; i < rings; i += 1) {
    const a = a0 + ((a1 - a0) * i) / rings;
    pts.push([Math.max(1e-6, sphereR * Math.cos(a)), zc + sphereR * Math.sin(a)]);
  }
  pts.push([0, h]);
  return pts;
}

/** Builds the watertight Braille body in Manifold's Z-up frame (y = -z of the editor's plan). */
export function brailleManifold(rt: Runtime, fields: BrailleFields): Manifold | null {
  const layout = brailleLayout(fields);
  const { settings, dots, dotBaseRadius, sphereRadius, width, depth, baseY } = layout;
  const created: { delete(): void }[] = [];
  const keep = <T extends { delete(): void }>(value: T): T => {
    created.push(value);
    return value;
  };
  try {
    const radial = dots.length > MANY_DOTS ? DOME_FEW_RADIAL_SEGMENTS : DOME_RADIAL_SEGMENTS;
    const rings = dots.length > MANY_DOTS ? DOME_FEW_RINGS : DOME_RINGS;
    const overlap = settings.braillePlate ? Math.min(PLATE_OVERLAP, settings.braillePlateThickness * 0.5) : 0;

    if (!settings.braillePlate && dots.length === 0) return null;

    const pieces: Manifold[] = [];
    if (settings.braillePlate) {
      pieces.push(
        keep(keep(rt.Manifold.cube([width, depth, settings.braillePlateThickness])).translate([-width / 2, -depth / 2, 0])),
      );
    }

    if (dots.length > 0) {
      const profile = domeHalfProfile(dotBaseRadius, settings.brailleDotHeight, sphereRadius, rings, overlap);
      const dome = keep(rt.Manifold.revolve([profile], radial));
      for (const dot of dots) {
        // Editor plan z (front = +z) maps to Manifold -y so rotate([-90, 0, 0]) restores (x, y, z).
        pieces.push(keep(dome.translate([dot.x, -dot.z, baseY])));
      }
    }

    if (pieces.length === 0) return null;
    if (pieces.length === 1) {
      const only = pieces[0];
      const idx = created.indexOf(only);
      if (idx >= 0) created.splice(idx, 1);
      return only;
    }
    return rt.Manifold.union(pieces);
  } finally {
    created.forEach(freeManifold);
  }
}

function manifoldTriangles(rt: Runtime, fields: BrailleFields): Float32Array | null {
  const what = () => `braille:${JSON.stringify(fields)}`;
  if (manifoldFaults() > 0 && manifoldGaveUpOn(what())) return null;
  let body: Manifold | null = null;
  let turned: Manifold | null = null;
  try {
    body = brailleManifold(rt, fields);
    if (!body) return null;
    turned = body.rotate([-90, 0, 0]);
    if (turned.status() !== "NoError" || turned.isEmpty()) return null;
    const mesh = turned.getMesh();
    const out = new Float32Array(mesh.triVerts.length * 3);
    for (let i = 0; i < mesh.triVerts.length; i += 1) {
      const at = mesh.triVerts[i] * mesh.numProp;
      out[i * 3] = mesh.vertProperties[at];
      out[i * 3 + 1] = mesh.vertProperties[at + 1];
      out[i * 3 + 2] = mesh.vertProperties[at + 2];
    }
    return out;
  } catch (error) {
    noteManifoldFault(error, what());
    return null;
  } finally {
    freeManifold(turned);
    freeManifold(body);
  }
}

/** Direct Three.js triangles (spherical cap domes + optional plate box), used before Manifold loads or in unit tests. */
function directBrailleTriangles(layout: BrailleLayout): Float32Array {
  const { settings, dots, dotBaseRadius, sphereRadius, width, depth, baseY } = layout;
  if (!settings.braillePlate && dots.length === 0) return new Float32Array(0);
  const h = settings.brailleDotHeight;
  const radial = dots.length > MANY_DOTS ? DOME_FEW_RADIAL_SEGMENTS : DOME_RADIAL_SEGMENTS;
  const rings = dots.length > MANY_DOTS ? DOME_FEW_RINGS : DOME_RINGS;

  // Build one dome's non-indexed triangles centred at (0, 0, 0), standing on y = 0.
  const yc = h - sphereRadius;
  const a0 = Math.atan2(-yc, dotBaseRadius);
  const a1 = Math.PI / 2;
  const ringRadii: number[] = [];
  const ringYs: number[] = [];
  for (let i = 0; i < rings; i += 1) {
    const a = a0 + ((a1 - a0) * i) / rings;
    ringRadii.push(i === 0 ? dotBaseRadius : sphereRadius * Math.cos(a));
    ringYs.push(i === 0 ? 0 : yc + sphereRadius * Math.sin(a));
  }
  const cos = new Float64Array(radial);
  const sin = new Float64Array(radial);
  for (let s = 0; s < radial; s += 1) {
    const theta = (2 * Math.PI * s) / radial;
    cos[s] = Math.cos(theta);
    sin[s] = Math.sin(theta);
  }

  // Per dome: bottom fan (radial tris) + (rings - 1) quads (2 * radial tris each) + apex fan (radial tris).
  const trisPerDome = radial * (2 * rings);
  const plateTris = settings.braillePlate ? 12 : 0;
  const out = new Float32Array((plateTris + dots.length * trisPerDome) * 9);
  let ptr = 0;

  const pushTri = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number) => {
    out[ptr++] = ax; out[ptr++] = ay; out[ptr++] = az;
    out[ptr++] = bx; out[ptr++] = by; out[ptr++] = bz;
    out[ptr++] = cx; out[ptr++] = cy; out[ptr++] = cz;
  };

  if (settings.braillePlate) {
    const boxH = settings.braillePlateThickness;
    const box = new THREE.BoxGeometry(width, boxH, depth).toNonIndexed();
    box.translate(0, boxH / 2, 0);
    const arr = box.getAttribute("position").array as ArrayLike<number>;
    for (let i = 0; i < arr.length; i += 1) out[ptr++] = arr[i];
    box.dispose();
  }

  for (const dot of dots) {
    const cx = dot.x;
    const cz = dot.z;
    // Bottom disk facing -Y.
    for (let s = 0; s < radial; s += 1) {
      const next = (s + 1) % radial;
      pushTri(
        cx, baseY, cz,
        cx + dotBaseRadius * cos[s], baseY, cz + dotBaseRadius * sin[s],
        cx + dotBaseRadius * cos[next], baseY, cz + dotBaseRadius * sin[next],
      );
    }
    // Spherical cap side rings (outward CCW from outside: next -> s going up, since +Z = sin, +X = cos).
    for (let rIdx = 0; rIdx < rings - 1; rIdx += 1) {
      const r0 = ringRadii[rIdx];
      const y0 = baseY + ringYs[rIdx];
      const r1 = ringRadii[rIdx + 1];
      const y1 = baseY + ringYs[rIdx + 1];
      for (let s = 0; s < radial; s += 1) {
        const next = (s + 1) % radial;
        const x00 = cx + r0 * cos[s], z00 = cz + r0 * sin[s];
        const x01 = cx + r0 * cos[next], z01 = cz + r0 * sin[next];
        const x10 = cx + r1 * cos[s], z10 = cz + r1 * sin[s];
        const x11 = cx + r1 * cos[next], z11 = cz + r1 * sin[next];
        pushTri(x00, y0, z00, x10, y1, z10, x11, y1, z11);
        pushTri(x00, y0, z00, x11, y1, z11, x01, y0, z01);
      }
    }
    // Top cap fan to apex.
    const rTop = ringRadii[rings - 1];
    const yTop = baseY + ringYs[rings - 1];
    const yApex = baseY + h;
    for (let s = 0; s < radial; s += 1) {
      const next = (s + 1) % radial;
      pushTri(
        cx + rTop * cos[s], yTop, cz + rTop * sin[s],
        cx, yApex, cz,
        cx + rTop * cos[next], yTop, cz + rTop * sin[next],
      );
    }
  }

  return out;
}

const BRAILLE_CACHE_SIZE = 32;
const BRAILLE_CACHE_BYTES = 16 * 1024 * 1024;
let brailleCache = new WeakMap<ManifoldToplevel, Map<string, Float32Array | null>>();

export function clearBrailleGeometryCache() {
  brailleCache = new WeakMap();
}
registerSessionCacheCleanup(clearBrailleGeometryCache);

type Sized = BrailleFields & { width?: number; depth?: number; height?: number; size?: number };

/** Triangles for the braille shape in its own frame (Y-up, standing on y = 0, centred in x and z). */
export function brailleTriangles(shape: Sized): Float32Array {
  const settings = brailleSettings(shape);
  const layout = brailleLayout(settings);
  if (!settings.braillePlate && layout.dots.length === 0) return new Float32Array(0);
  let runtime = loadedManifoldRuntime();
  if (!runtime) {
    try {
      requestManifoldRuntime();
    } catch {
      // Where Manifold cannot be fetched (unit tests), the direct spherical-cap mesh is used.
    }
    runtime = null;
  }
  let base: Float32Array;
  if (runtime) {
    // A Grade 2 shape without stored brailleCells falls back to Grade 1 before liblouis loads; never cache that
    // transient fallback under settings alone, or later calls after liblouis loads keep returning the Grade 1 mesh.
    const unresolvedGrade2 = settings.brailleGrade === "grade2" && settings.brailleCells === undefined;
    const liveGrade2Cells = unresolvedGrade2 ? translateGrade2SyncIfLoaded(settings.brailleText)?.cells : undefined;
    if (unresolvedGrade2 && liveGrade2Cells === undefined) {
      base = manifoldTriangles(runtime, settings) ?? directBrailleTriangles(layout);
    } else {
      let byKey = brailleCache.get(runtime);
      if (!byKey) {
        byKey = new Map();
        brailleCache.set(runtime, byKey);
      }
      const cacheSettings = liveGrade2Cells !== undefined ? { ...settings, brailleCells: liveGrade2Cells } : settings;
      const key = JSON.stringify(cacheSettings);
      let cached = byKey.get(key);
      if (cached !== undefined) {
        byKey.delete(key);
        byKey.set(key, cached);
      } else {
        cached = manifoldTriangles(runtime, cacheSettings);
        // Given up for the view, it is no answer to what is kept.
        if (cached || manifoldFaults() === 0) byKey.set(key, cached);
        trimByteLru(byKey, BRAILLE_CACHE_SIZE, BRAILLE_CACHE_BYTES, (entry) => entry?.byteLength ?? 0);
      }
      base = cached ?? directBrailleTriangles(layout);
    }
  } else {
    base = directBrailleTriangles(layout);
  }
  return base.slice();
}

/** Three.js BufferGeometry for the viewport and editorMeshCore. */
export function createBrailleGeometry(shape: Sized): THREE.BufferGeometry {
  const raw = new THREE.BufferGeometry();
  raw.setAttribute("position", new THREE.Float32BufferAttribute(brailleTriangles(shape), 3));
  const geometry = toCreasedNormals(raw, THREE.MathUtils.degToRad(35));
  raw.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
