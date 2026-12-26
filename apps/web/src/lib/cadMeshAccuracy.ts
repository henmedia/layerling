import type { Mesh, OcctKernel, ShapeHandle } from "occt-wasm";
import type { CadModifierDeflection } from "@/lib/cadModifierTypes";
import { isCadModifierWasmMemoryFault } from "@/lib/cadModifierRuntime";
import { EdgeTable } from "@/lib/edgeTable";

/**
 * Surface kinds the edge tool meshes with the looser angle of a small
 * treatment without checking: measured against the exact faces, their meshes
 * stayed within the chord limit with it wherever they did with the old angle
 * (fillets and chamfers on boxes, cylinders, cones, glyphs, the crescent and
 * the heart). Not measured to be so: a sphere of 10 mm radius strays 0.02 mm
 * at a 0.01 mm limit with either angle, and a lofted B-spline strayed
 * 0.032 mm with the old angle and 0.038 mm with the looser one at a 0.025 mm
 * limit - B-spline faces are too slow to project for a check on every
 * preview, and the glyph outlines this change is for stay within it.
 *
 * A torus is not on the list: across a fillet round a circular edge OCCT's
 * rows follow the angle, and a 0.1 mm fillet round a 6 mm cylinder strayed
 * 0.031 mm at a 0.01 mm limit - so torus faces, and any kind not listed, are
 * checked.
 */
export const UNCHECKED_SURFACE_TYPES: ReadonlySet<string> = new Set(["plane", "cylinder", "cone", "sphere", "bspline", "extrusion"]);

/**
 * A triangle's centroid is checked against this share of the chord limit.
 * Over 87 torus fillets (three qualities, cylinder radii 0.6 to 20 mm,
 * fillets 0.05 to 0.8 mm) the worst centroid was never below 0.86 of the
 * worst centroid or edge midpoint, so checking centroids at 0.75 catches
 * every mesh whose edges stray - at a quarter of the projections.
 */
const CENTROID_SHARE = 0.75;

type TessellateOptions = { linearDeflection: number; angularDeflection: number };

function optionsFor(deflection: CadModifierDeflection): TessellateOptions {
  return { linearDeflection: deflection.linear, angularDeflection: deflection.angular };
}

/** WebAssembly out of memory or trapped: the kernel is lost and must be restarted, so such an error is never caught here. */
function isWasmMemoryFault(error: unknown) {
  return isCadModifierWasmMemoryFault(error instanceof Error ? error.message : String(error ?? ""), error instanceof Error ? error.name : "");
}

function releaseAll(cad: OcctKernel, handles: ShapeHandle[]) {
  handles.forEach((handle) => {
    try {
      cad.release(handle);
    } catch (error) {
      if (isWasmMemoryFault(error)) throw error;
    }
  });
}

/** How many samples of an offset surface are taken each way to start from (nearSurfacePoint). */
const NEAR_SAMPLES = 24;
/** How many steps towards the point beneath are tried before the kernel is asked. */
const NEAR_STEPS = 6;

type Vec = { x: number; y: number; z: number };

/**
 * Whether a point lies within `limit` of a face's surface, told from points of that surface alone: any one that near
 * proves it, so a yes is as good as the kernel's own nearest point, and a no only says that the kernel has to be asked.
 * On an offset surface, which an egg or a head grown by the kernel has, the kernel takes 5 to 7 ms for one projection
 * and 0.01 ms for one point of the surface: the 5,000 triangles of an egg took it half a minute.
 */
function nearSurfacePoint(cad: OcctKernel, face: ShapeHandle, limit: number): (point: Vec) => boolean {
  const { uMin, uMax, vMin, vMax } = cad.uvBounds(face);
  const width = uMax - uMin;
  const height = vMax - vMin;
  if (!(width > 0 && height > 0 && Number.isFinite(width) && Number.isFinite(height))) return () => false;
  // Never past the face's own range: a surface may run on there where it has nothing to do with the face.
  const at = (u: number, v: number) => cad.pointOnSurface(face, u, v);
  const samples: Array<{ u: number; v: number; at: Vec }> = [];
  // In the middle of its cell each: at a pole every u is the same point, and none says which way to go.
  for (let i = 0; i < NEAR_SAMPLES; i += 1) {
    for (let j = 0; j < NEAR_SAMPLES; j += 1) {
      const u = uMin + (width * (i + 0.5)) / NEAR_SAMPLES;
      const v = vMin + (height * (j + 0.5)) / NEAR_SAMPLES;
      samples.push({ u, v, at: at(u, v) });
    }
  }
  const away = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  // A hair inside the limit, so rounding never says yes where the kernel would say no.
  const near = limit * 0.999;
  const du = width * 1e-5;
  const dv = height * 1e-5;
  return (point) => {
    let best = samples[0];
    let distance = Infinity;
    for (const sample of samples) {
      const from = away(sample.at, point);
      if (from < distance) {
        distance = from;
        best = sample;
      }
    }
    let { u, v, at: here } = best;
    for (let step = 0; step < NEAR_STEPS && distance > near; step += 1) {
      // The derivatives from a step to the side, back from the upper end of the range.
      const su = u + du > uMax ? -du : du;
      const sv = v + dv > vMax ? -dv : dv;
      const pu = at(u + su, v);
      const pv = at(u, v + sv);
      const a = { x: (pu.x - here.x) / su, y: (pu.y - here.y) / su, z: (pu.z - here.z) / su };
      const b = { x: (pv.x - here.x) / sv, y: (pv.y - here.y) / sv, z: (pv.z - here.z) / sv };
      const r = { x: point.x - here.x, y: point.y - here.y, z: point.z - here.z };
      const aa = a.x * a.x + a.y * a.y + a.z * a.z;
      const bb = b.x * b.x + b.y * b.y + b.z * b.z;
      const ab = a.x * b.x + a.y * b.y + a.z * b.z;
      const ar = a.x * r.x + a.y * r.y + a.z * r.z;
      const br = b.x * r.x + b.y * r.y + b.z * r.z;
      const det = aa * bb - ab * ab;
      // At a pole the surface does not move along u at all.
      const flat = !(det > 1e-12 * aa * bb);
      const mu = flat ? 0 : (ar * bb - br * ab) / det;
      const mv = flat ? (bb > 0 ? br / bb : 0) : (br * aa - ar * ab) / det;
      const nextU = Math.min(uMax, Math.max(uMin, u + mu));
      const nextV = Math.min(vMax, Math.max(vMin, v + mv));
      const next = at(nextU, nextV);
      const reached = away(next, point);
      if (!(reached < distance)) break;
      u = nextU;
      v = nextV;
      here = next;
      distance = reached;
    }
    return distance <= near;
  };
}

/** The same, a surface that gives no point there counted as no answer: the kernel's own projection has the last word. */
function nearSurfaceTest(cad: OcctKernel, face: ShapeHandle, limit: number): (point: Vec) => boolean {
  const asked = <T>(ask: () => T, none: T): T => {
    try {
      return ask();
    } catch (error) {
      if (isWasmMemoryFault(error)) throw error;
      return none;
    }
  };
  const near = asked<((point: Vec) => boolean) | null>(() => nearSurfacePoint(cad, face, limit), null);
  return (point) => near !== null && asked(() => near(point), false);
}

/**
 * Whether the mesh just stored on `shape` (by cad.tessellate with `options`)
 * strays from a face whose kind is not in UNCHECKED_SURFACE_TYPES: any
 * triangle centroid further than CENTROID_SHARE of the chord limit from its
 * own face.
 */
export function cadMeshStraysFromFaces(cad: OcctKernel, shape: ShapeHandle, options: TessellateOptions): boolean {
  const limit = options.linearDeflection * CENTROID_SHARE;
  const faces = cad.getSubShapes(shape, "face");
  try {
    for (const face of faces) {
      const surface = cad.surfaceType(face);
      if (UNCHECKED_SURFACE_TYPES.has(surface)) continue;
      // The face keeps the triangulation the whole shape just got.
      const { positions, indices, triangleCount } = cad.tessellate(face, options);
      const near = surface === "offset" ? nearSurfaceTest(cad, face, limit) : null;
      for (let triangle = 0; triangle < triangleCount; triangle += 1) {
        const a = indices[triangle * 3] * 3;
        const b = indices[triangle * 3 + 1] * 3;
        const c = indices[triangle * 3 + 2] * 3;
        const x = (positions[a] + positions[b] + positions[c]) / 3;
        const y = (positions[a + 1] + positions[b + 1] + positions[c + 1]) / 3;
        const z = (positions[a + 2] + positions[b + 2] + positions[c + 2]) / 3;
        if (near?.({ x, y, z })) continue;
        const projected = cad.projectPointOnFace(face, { x, y, z });
        if (Math.hypot(projected.x - x, projected.y - y, projected.z - z) > limit) return true;
      }
    }
    return false;
  } finally {
    releaseAll(cad, faces);
  }
}

/**
 * The angle limits tried, one after the other, when even the angle every
 * treatment got before the loosening leaves a mesh that strays. A 0.5 mm
 * fillet round a 60 mm cylinder strays 0.124 mm at 0.16 (five times its
 * 0.025 mm chord limit - OCCT lets one triangle span most of the quarter
 * arc), 0.008 mm at 0.1 and 0.002 mm at 0.05. Each step costs triangles
 * (5,912, 8,564 and 32,756 for that body), so a step is only taken for a
 * mesh that still strays after the one before it.
 */
const TIGHTER_ANGLES = [0.1, 0.05];

/** A tighter angle is not taken when it would leave a body with more triangles than this. */
export const MAX_REFINED_TRIANGLES = 400_000;

type MeshedBody = { components: ShapeHandle[]; result: ShapeHandle; deflection: CadModifierDeflection; mesh: Mesh };

/** Fresh copies of the components (OCCT keeps a triangulation a shape already has, a copy has none), meshed with `deflection`. */
function meshCopies(cad: OcctKernel, components: ShapeHandle[], deflection: CadModifierDeflection): MeshedBody {
  const fresh: ShapeHandle[] = [];
  let freshResult: ShapeHandle | null = null;
  try {
    components.forEach((component) => fresh.push(cad.copy(component)));
    freshResult = fresh.length === 1 ? fresh[0] : cad.makeCompound(fresh);
    const mesh = cad.tessellate(freshResult, optionsFor(deflection));
    return { components: fresh, result: freshResult, deflection, mesh };
  } catch (error) {
    if (freshResult !== null && fresh.length > 1) releaseAll(cad, [freshResult]);
    releaseAll(cad, fresh);
    throw error;
  }
}

function releaseMeshed(cad: OcctKernel, body: MeshedBody) {
  if (body.components.length > 1) releaseAll(cad, [body.result]);
  releaseAll(cad, body.components);
}

/** Whether a mesh has an edge that is not shared by exactly two triangles, its corners compared as they are. */
export function cadMeshHasOpenEdges(mesh: Pick<Mesh, "positions" | "indices" | "triangleCount">): boolean {
  // Every face brings its own copies of the corners on its edges: one number per distinct point first. The points
  // are told apart as a text of their three numbers told them apart - every digit counts, -0 is 0, NaN meets NaN -
  // but in flat tables: the text and a Map entry per point and per edge took most of the time on a large mesh.
  const positions = mesh.positions;
  const vertexPoint = new Int32Array(positions.length / 3);
  const total = vertexPoint.length;
  let capacity = 4;
  while (capacity < total * 2) capacity <<= 1;
  const mask = capacity - 1;
  const table = new Int32Array(capacity).fill(-1);
  for (let vertex = 0; vertex < total; vertex += 1) {
    const x = positions[vertex * 3];
    const y = positions[vertex * 3 + 1];
    const z = positions[vertex * 3 + 2];
    let hash = Math.imul(exactNumberHash(x), 0x9e3779b1);
    hash = Math.imul(hash ^ exactNumberHash(y), 0x85ebca6b);
    hash = Math.imul(hash ^ exactNumberHash(z), 0xc2b2ae35);
    hash ^= hash >>> 16;
    hash = Math.imul(hash, 0x85ebca6b);
    hash ^= hash >>> 13;
    hash &= mask;
    for (;;) {
      const entry = table[hash];
      if (entry === -1) {
        table[hash] = vertex;
        vertexPoint[vertex] = vertex;
        break;
      }
      if (sameExactNumber(positions[entry * 3], x) && sameExactNumber(positions[entry * 3 + 1], y) && sameExactNumber(positions[entry * 3 + 2], z)) {
        vertexPoint[vertex] = entry;
        break;
      }
      hash = (hash + 1) & mask;
    }
  }
  // An edge is whole when exactly two triangles use it: `single` counts the edges used once so far.
  const edges = new EdgeTable(mesh.triangleCount * 3);
  const uses = new Uint8Array(edges.capacity);
  let single = 0;
  for (let triangle = 0; triangle < mesh.triangleCount; triangle += 1) {
    for (let side = 0; side < 3; side += 1) {
      const a = vertexPoint[mesh.indices[triangle * 3 + side]];
      const b = vertexPoint[mesh.indices[triangle * 3 + ((side + 1) % 3)]];
      const slot = edges.slot(a, b);
      const count = uses[slot] + 1;
      // A third triangle at an edge: it can never come back to two.
      if (count > 2) return true;
      uses[slot] = count;
      single += count === 1 ? 1 : -1;
    }
  }
  return single !== 0;
}

const exactNumberBits = new Float64Array(1);
const exactNumberWords = new Uint32Array(exactNumberBits.buffer);

/** A hash of a number as it is, every bit of it: -0 as 0 and every NaN alike, as their texts are alike. */
function exactNumberHash(value: number) {
  if (value !== value) return 0x7fc00000;
  exactNumberBits[0] = value + 0;
  return exactNumberWords[0] ^ Math.imul(exactNumberWords[1], 0x27d4eb2f);
}

function sameExactNumber(a: number, b: number) {
  return a === b || (a !== a && b !== b);
}

/** How closely the faces are sewn together again; a looser sewing left the same gaps in #651. */
const RESEW_TOLERANCE = 1e-6;

/**
 * The components sewn together again from copies of their faces and meshed with `deflection`, or null when
 * that changes their volume or does not close the mesh either.
 */
function resewnCopies(cad: OcctKernel, components: ShapeHandle[], deflection: CadModifierDeflection): MeshedBody | null {
  const sewn: ShapeHandle[] = [];
  let sewnResult: ShapeHandle | null = null;
  try {
    for (const component of components) {
      const faces = cad.getSubShapes(component, "face");
      const copies: ShapeHandle[] = [];
      let solid: ShapeHandle;
      try {
        faces.forEach((face) => copies.push(cad.copy(face)));
        solid = cad.sewAndSolidify(copies, RESEW_TOLERANCE);
      } finally {
        // The copies too: the sewn solid holds its faces itself, the handles only took kernel memory.
        releaseAll(cad, [...faces, ...copies]);
      }
      sewn.push(solid);
      const before = cad.getVolume(component);
      if (!cad.isValid(solid) || Math.abs(cad.getVolume(solid) - before) > Math.max(1e-6, Math.abs(before) * 1e-7)) throw new Error("resewn body differs");
    }
    sewnResult = sewn.length === 1 ? sewn[0] : cad.makeCompound(sewn);
    const mesh = cad.tessellate(sewnResult, optionsFor(deflection));
    if (cadMeshHasOpenEdges(mesh)) throw new Error("resewn mesh still open");
    return { components: sewn, result: sewnResult, deflection, mesh };
  } catch (error) {
    if (sewnResult !== null && sewn.length > 1) releaseAll(cad, [sewnResult]);
    releaseAll(cad, sewn);
    // A kernel out of memory is restarted by the worker, not passed off as a mesh that stays open.
    if (isWasmMemoryFault(error)) throw error;
    return null;
  }
}

/**
 * A treated body whose mesh came out with gaps, meshed again from its faces sewn together anew (#651):
 * a 1 mm fillet at the corner of a pocket left the two faces along one fillet edge meshed each with its own
 * points, so the body showed hollow in the section view and the next cut stopped at "Not manifold". The
 * exact body was valid; sewing its faces again at a fine tolerance gave the same body with a closed mesh.
 * The body passed in is released when it is replaced; a mesh that stays open is kept as it was.
 */
function closedMeshBody(cad: OcctKernel, body: MeshedBody): MeshedBody {
  if (!cadMeshHasOpenEdges(body.mesh)) return body;
  const resewn = resewnCopies(cad, body.components, body.deflection);
  if (!resewn) return body;
  releaseMeshed(cad, body);
  return resewn;
}

/**
 * Meshes a treated body with `deflection` - unless the mesh strays from a
 * checked face and the angle can still be tightened: then fresh
 * copies of the components are meshed with `capped`, which is what every
 * treatment got before the angle loosened. If that mesh still strays, the
 * angle is tightened further (TIGHTER_ANGLES) until it does not, as long as
 * the body stays under MAX_REFINED_TRIANGLES. The components passed in are
 * released when they are replaced; the caller owns whatever comes back.
 * A mesh with gaps is closed afterwards where sewing the faces again can (closedMeshBody).
 */
export function meshTreatedBody(cad: OcctKernel, components: ShapeHandle[], result: ShapeHandle, deflection: CadModifierDeflection, capped: CadModifierDeflection): MeshedBody {
  return closedMeshBody(cad, accurateMeshBody(cad, components, result, deflection, capped));
}

function accurateMeshBody(cad: OcctKernel, components: ShapeHandle[], result: ShapeHandle, deflection: CadModifierDeflection, capped: CadModifierDeflection): MeshedBody {
  const mesh = cad.tessellate(result, optionsFor(deflection));
  const kept = { components, result, deflection, mesh };
  // A treatment already at the old angle is checked too (#1947): a 1.5 mm fillet round a 190 mm ring, at 0.16 from the
  // start, had triangles spanning the whole quarter arc 0.27 mm below the torus, and only a tighter angle closes that.
  const angles = capped.angular < deflection.angular
    ? [capped.angular, ...TIGHTER_ANGLES.filter((angular) => angular < capped.angular)]
    : TIGHTER_ANGLES.filter((angular) => angular < deflection.angular);
  if (angles.length === 0) return kept;
  const straysWith = (body: { result: ShapeHandle }, options: CadModifierDeflection) => {
    try {
      return cadMeshStraysFromFaces(cad, body.result, optionsFor(options));
    } catch (error) {
      if (isWasmMemoryFault(error)) throw error;
      // A face the check cannot measure counts as straying.
      return true;
    }
  };
  if (!straysWith(kept, deflection)) return kept;
  let current: MeshedBody | null = null;
  for (const angular of angles) {
    let next: MeshedBody;
    try {
      next = meshCopies(cad, components, { linear: capped.linear, angular });
    } catch (error) {
      if (isWasmMemoryFault(error)) {
        if (current) releaseMeshed(cad, current);
        throw error;
      }
      // The treatment itself succeeded; keep the mesh it has rather than fail it.
      break;
    }
    if (current && next.mesh.triangleCount > MAX_REFINED_TRIANGLES) {
      releaseMeshed(cad, next);
      break;
    }
    if (current) releaseMeshed(cad, current);
    current = next;
    // The last angle is kept whether its mesh strays or not: nothing hangs on the answer, which took half a minute on an egg.
    if (angular === angles[angles.length - 1] || !straysWith(next, next.deflection)) break;
  }
  if (!current) return kept;
  if (components.length > 1) releaseAll(cad, [result]);
  releaseAll(cad, components);
  return current;
}
