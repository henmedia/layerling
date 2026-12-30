import * as THREE from "three";
import type { ManifoldToplevel } from "manifold-3d";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { freeManifold, loadedManifoldRuntime, noteManifoldFault, requestManifoldRuntime } from "@/lib/manifoldHandle";
import {
  DEFAULT_PANEL_SCALE_HEIGHT,
  type PanelScaleArc,
  type PanelScaleFields,
  type PanelScaleLayout,
  type PanelScaleTick,
} from "@/lib/panelScale";
import { panelScaleGlyphShapes, panelScaleResolvedLayout } from "@/lib/panelScaleText";
import { registerSessionCacheCleanup, trimByteLru } from "@/lib/sessionCacheRelease";
import { fontChangeCount, textFontsLoaded } from "@/lib/textFonts";

/**
 * Display mesh builder for the panel scale (Discussion #2731).
 *
 * Each tick is an extruded 4-corner prism; the optional connecting arc is a smooth annular sector/ring
 * prism joined with the ticks via Manifold so overlapping regions become one clean closed mesh.
 * Numbers are extruded from the font's outlines with upright XZ mapping (orientation-preserving).
 */

type Point3 = [number, number, number];
type IndexedMesh = { vertices: number[]; indices: number[] };

const CHORD_ERROR = 0.02;
const GLYPH_CURVE_SEGMENTS = 8;

function arcStepsFor(radius: number, sweepRad: number): number {
  const stepAngle = 2 * Math.acos(Math.max(0, 1 - CHORD_ERROR / Math.max(0.5, radius)));
  const raw = Math.ceil(sweepRad / Math.max(0.01, stepAngle));
  return Math.min(256, Math.max(12, raw));
}

/** Builds a closed prism standing on y = 0..height from 4 XZ corners with guaranteed outward normals. */
function tickMesh(tick: PanelScaleTick, height: number): IndexedMesh {
  const c = tick.corners;
  const area2 =
    (c[0].x * c[1].z - c[1].x * c[0].z) +
    (c[1].x * c[2].z - c[2].x * c[1].z) +
    (c[2].x * c[3].z - c[3].x * c[2].z) +
    (c[3].x * c[0].z - c[0].x * c[3].z);
  // In Y-up right-handed coordinates, (p1-p0)x(p2-p0) points +Y when area2 < 0 (clockwise looking from +Y).
  const ring = area2 < 0 ? c : [c[0], c[3], c[2], c[1]];
  const vertices: number[] = [];
  for (const p of ring) vertices.push(p.x, 0, p.z);
  for (const p of ring) vertices.push(p.x, height, p.z);
  const indices: number[] = [
    // Bottom (-Y)
    0, 2, 1,
    0, 3, 2,
    // Top (+Y)
    4, 5, 6,
    4, 6, 7,
  ];
  for (let i = 0; i < 4; i += 1) {
    const j = (i + 1) % 4;
    // Outward side quad: (i, i+4, j+4) and (i, j+4, j) — wait: verify with ring = [(0,0),(0,1),(1,1),(1,0)]:
    // edge 0->1 is (0,0,1), up is (0,h,0): (up)x(edge) = (0,h,0)x(0,0,1) = (h,0,0) = +X (inward!).
    // So (edge)x(up) = (0,0,1)x(0,h,0) = (-h,0,0) = -X (outward!).
    indices.push(i, j, j + 4, i, j + 4, i + 4);
  }
  return { vertices, indices };
}

/** Builds a closed annular sector (or full 360 deg ring) prism on y = 0..height with outward normals. */
function arcMesh(arc: PanelScaleArc, height: number): IndexedMesh {
  const sweep = arc.fullCircle ? Math.PI * 2 : arc.endAngle - arc.startAngle;
  const steps = arcStepsFor(arc.outerRadius, sweep);
  const count = arc.fullCircle ? steps : steps + 1;
  const vertices: number[] = [];
  const indices: number[] = [];

  // Layout of vertex indices per ring station i (0..count-1):
  // 4*i + 0: inner bottom, 4*i + 1: outer bottom, 4*i + 2: inner top, 4*i + 3: outer top
  for (let i = 0; i < count; i += 1) {
    const a = arc.fullCircle ? (i / steps) * Math.PI * 2 : arc.startAngle + (sweep * i) / steps;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const ix = arc.cx + arc.innerRadius * ca;
    const iz = arc.cz + arc.innerRadius * sa;
    const ox = arc.cx + arc.outerRadius * ca;
    const oz = arc.cz + arc.outerRadius * sa;
    vertices.push(ix, 0, iz, ox, 0, oz, ix, height, iz, ox, height, oz);
  }

  for (let i = 0; i < steps; i += 1) {
    const next = arc.fullCircle ? (i + 1) % steps : i + 1;
    const ib0 = 4 * i;
    const ob0 = 4 * i + 1;
    const it0 = 4 * i + 2;
    const ot0 = 4 * i + 3;
    const ib1 = 4 * next;
    const ob1 = 4 * next + 1;
    const it1 = 4 * next + 2;
    const ot1 = 4 * next + 3;

    // Top (+Y)
    indices.push(it0, it1, ot1, it0, ot1, ot0);
    // Bottom (-Y)
    indices.push(ib0, ob1, ib1, ib0, ob0, ob1);
    // Outer wall (radially outward)
    indices.push(ob0, ot0, ot1, ob0, ot1, ob1);
    // Inner wall (radially inward)
    indices.push(ib0, ib1, it1, ib0, it1, it0);
  }

  if (!arc.fullCircle) {
    // Start cap (at i = 0, outward normal = -tangent)
    indices.push(0, 2, 3, 0, 3, 1);
    // End cap (at i = count - 1, outward normal = +tangent)
    const e = 4 * (count - 1);
    indices.push(e, e + 1, e + 3, e, e + 3, e + 2);
  }

  return { vertices, indices };
}

function appendIndexed(target: number[], mesh: IndexedMesh) {
  const { vertices, indices } = mesh;
  for (let i = 0; i < indices.length; i += 1) {
    const base = indices[i] * 3;
    target.push(vertices[base], vertices[base + 1], vertices[base + 2]);
  }
}

/** Joins the connecting arc and all ticks via Manifold into one clean watertight mesh. */
function joinedArcAndTicks(runtime: ManifoldToplevel, layout: PanelScaleLayout): Float32Array | null {
  const made: { delete(): void }[] = [];
  try {
    const parts: IndexedMesh[] = [];
    if (layout.arc) parts.push(arcMesh(layout.arc, layout.height));
    for (const tick of layout.ticks) parts.push(tickMesh(tick, layout.height));
    const bodies = parts.map((part) => {
      const m = new runtime.Mesh({
        numProp: 3,
        vertProperties: Float32Array.from(part.vertices),
        triVerts: Uint32Array.from(part.indices),
      });
      const body = runtime.Manifold.ofMesh(m);
      made.push(body);
      return body;
    });
    const union = runtime.Manifold.union(bodies);
    made.push(union);
    if (union.status() !== "NoError" || union.isEmpty()) return null;
    const mesh = union.getMesh();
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

const extrudedGlyphCache = new WeakMap<THREE.Shape, Float32Array>();

function unitGlyphPositions(glyph: THREE.Shape): Float32Array {
  const cached = extrudedGlyphCache.get(glyph);
  if (cached) return cached;
  const geo = new THREE.ExtrudeGeometry(glyph, {
    depth: 1,
    bevelEnabled: false,
    curveSegments: GLYPH_CURVE_SEGMENTS,
  });
  const pos = geo.getAttribute("position");
  const idx = geo.getIndex();
  const count = idx ? idx.count : pos.count;
  const verts = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const vi = idx ? idx.getX(i) : i;
    verts[i * 3] = pos.getX(vi);
    verts[i * 3 + 1] = pos.getY(vi);
    verts[i * 3 + 2] = pos.getZ(vi);
  }
  geo.dispose();
  extrudedGlyphCache.set(glyph, verts);
  return verts;
}

/** Extrudes every label glyph directly into upright XZ triangles on y = 0..height. */
function glyphTriangles(layout: PanelScaleLayout): number[] {
  const out: number[] = [];
  const mappedGlyphs = panelScaleGlyphShapes(layout);
  if (mappedGlyphs.length === 0) return out;
  const pt = new THREE.Vector2();
  const topY = Math.fround(layout.height);
  for (const { glyph, map } of mappedGlyphs) {
    const verts = unitGlyphPositions(glyph);
    for (let i = 0; i < verts.length; i += 3) {
      pt.set(verts[i], verts[i + 1]);
      const mapped = map(pt);
      // ExtrudeGeometry extrudes in +Z [0..height]. Mapping (gx, gy, gz) -> (mapped.x, gz, mapped.z)
      // has positive Jacobian determinant (s^2 > 0), preserving outward triangle winding.
      out.push(mapped.x, verts[i + 2] === 0 ? 0 : topY, mapped.z);
    }
  }
  return out;
}

function buildBaseTriangles(layout: PanelScaleLayout): Float32Array {
  let markTriangles: Float32Array | null = null;
  if (layout.arc) {
    const runtime = loadedManifoldRuntime();
    if (!runtime) {
      try {
        requestManifoldRuntime();
      } catch {
        // Unit test without WASM fetch: fall back to loose meshes.
      }
    } else {
      markTriangles = joinedArcAndTicks(runtime, layout);
    }
  }
  const extra: number[] = [];
  if (!markTriangles) {
    if (layout.arc) appendIndexed(extra, arcMesh(layout.arc, layout.height));
    for (const tick of layout.ticks) appendIndexed(extra, tickMesh(tick, layout.height));
  }
  const letters = glyphTriangles(layout);
  const totalLen = (markTriangles ? markTriangles.length : extra.length) + letters.length;
  const out = new Float32Array(totalLen);
  let offset = 0;
  if (markTriangles) {
    out.set(markTriangles, 0);
    offset = markTriangles.length;
  } else {
    out.set(extra, 0);
    offset = extra.length;
  }
  if (letters.length > 0) out.set(letters, offset);
  return out;
}

const SCALE_CACHE_SIZE = 128;
const SCALE_CACHE_BYTES = 64 * 1024 * 1024;
let scaleCache = new Map<string, Float32Array>();

export function clearPanelScaleCache() {
  scaleCache = new Map();
}
registerSessionCacheCleanup(clearPanelScaleCache);

type Sized = PanelScaleFields & { width?: number; depth?: number; height?: number; size?: number };

/** Returns all triangles of the panel scale in its centered local frame, stretched to its box if resized. */
export function panelScaleTriangles(shape: Sized): Float32Array {
  const height = typeof shape.height === "number" && Number.isFinite(shape.height) && shape.height > 0
    ? shape.height
    : DEFAULT_PANEL_SCALE_HEIGHT;
  const layout = panelScaleResolvedLayout(shape, height);
  const joinable = Boolean(layout.arc && loadedManifoldRuntime());
  const key = JSON.stringify({
    s: layout.settings,
    h: layout.height,
    f: textFontsLoaded() ? fontChangeCount() : -1,
    m: joinable ? 1 : 0,
  });
  let base = scaleCache.get(key);
  if (!base) {
    base = buildBaseTriangles(layout);
    // The kernel broke down while joining: the marks came out side by side, which is not to be kept as the joined body.
    if (!joinable || loadedManifoldRuntime()) {
      scaleCache.set(key, base);
      trimByteLru(scaleCache, SCALE_CACHE_SIZE, SCALE_CACHE_BYTES, (entry) => entry.byteLength);
    }
  } else {
    scaleCache.delete(key);
    scaleCache.set(key, base);
  }

  const ratio = (box: number | undefined, own: number) =>
    typeof box === "number" && Number.isFinite(box) && box > 0 && own > 0 ? box / own : 1;
  const sx = ratio(shape.width ?? shape.size, layout.width);
  const sy = 1; // layout was already built at `height`
  const sz = ratio(shape.depth ?? shape.size, layout.depth);
  if (Math.abs(sx - 1) < 1e-9 && Math.abs(sz - 1) < 1e-9) return base;
  const scale: Point3 = [sx, sy, sz];
  const stretched = new Float32Array(base.length);
  for (let i = 0; i < base.length; i += 1) stretched[i] = base[i] * scale[i % 3];
  return stretched;
}

/** Three.js BufferGeometry of the panel scale for viewport rendering and mesh tools. */
export function createPanelScaleGeometry(shape: Sized): THREE.BufferGeometry {
  const raw = new THREE.BufferGeometry();
  raw.setAttribute("position", new THREE.Float32BufferAttribute(panelScaleTriangles(shape), 3));
  const geometry = toCreasedNormals(raw, THREE.MathUtils.degToRad(30));
  if (geometry !== raw) raw.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
