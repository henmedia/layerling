import * as THREE from "three";
import type { Manifold, ManifoldToplevel } from "manifold-3d";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { freeManifold, loadedManifoldRuntime, noteManifoldFault, requestManifoldRuntime } from "@/lib/manifoldHandle";
import { registerSessionCacheCleanup, trimByteLru } from "@/lib/sessionCacheRelease";
import { fontChangeCount, textFontsLoaded } from "@/lib/textFonts";
import { wheelKeysOf, wheelSettings, type WheelFields, type WheelKind } from "@/lib/modelWheel";
import { rimPlan, tyreGlyphPoints, tyrePlan, type RimPlan, type TyreGlyph, type TyrePlan, type WheelPrism } from "@/lib/modelWheelPlan";
import { WHEEL_CHORD_ERROR, WHEEL_TURN_STEPS, wheelChainPoints, type WheelSegment } from "@/lib/modelWheelProfile";
import { tyreTextGlyphs } from "@/lib/modelWheelText";

/**
 * The meshes of a tyre and a rim (modelWheel.ts, Discussion #2875), built from their plan (modelWheelPlan.ts): every
 * cross-section turned round the axle into a closed ring, the tread's blocks cut from the tread's ring, the windows and
 * holes cut from the rim, all joined into one closed body by the kernel (Manifold).
 *
 * Before the kernel has loaded, and where it cannot be fetched (a unit test), the tyre is drawn smooth without its
 * tread and the rim without its windows and holes.
 */

type Soup = { vertices: number[]; triangles: number[] };

/** Round the axle in this many steps, a multiple of four so the body is as wide and as deep as its circle. */
function turnSteps(radius: number) {
  const step = 2 * Math.acos(Math.max(0, 1 - WHEEL_CHORD_ERROR / Math.max(radius, 0.1)));
  return Math.min(WHEEL_TURN_STEPS, Math.max(48, 4 * Math.ceil((2 * Math.PI) / step / 4)));
}

/** Six times the volume a closed mesh encloses, negative when its triangles face inwards. */
function signedVolume({ vertices, triangles }: Soup) {
  let sum = 0;
  for (let index = 0; index < triangles.length; index += 3) {
    const [a, b, c] = [triangles[index] * 3, triangles[index + 1] * 3, triangles[index + 2] * 3];
    sum += vertices[a] * (vertices[b + 1] * vertices[c + 2] - vertices[b + 2] * vertices[c + 1])
      - vertices[a + 1] * (vertices[b] * vertices[c + 2] - vertices[b + 2] * vertices[c])
      + vertices[a + 2] * (vertices[b] * vertices[c + 1] - vertices[b + 1] * vertices[c]);
  }
  return sum;
}

function facingOut(soup: Soup): Soup {
  if (signedVolume(soup) >= 0) return soup;
  const { triangles } = soup;
  for (let index = 0; index < triangles.length; index += 3) [triangles[index + 1], triangles[index + 2]] = [triangles[index + 2], triangles[index + 1]];
  return soup;
}

/** A closed cross-section turned once round the axle (y): a point (u, r) at the angle a lies at (r cos a, u, r sin a). */
function turned(loop: readonly WheelSegment[], steps: number): Soup {
  const outline = wheelChainPoints(loop);
  if (outline.length > 1 && Math.hypot(outline[0].u - outline[outline.length - 1].u, outline[0].r - outline[outline.length - 1].r) < 1e-7) outline.pop();
  const vertices: number[] = [];
  const triangles: number[] = [];
  // A point on the axle is one corner, any other a ring of them.
  const first = outline.map((point) => {
    const at = vertices.length / 3;
    if (point.r < 1e-7) vertices.push(0, point.u, 0);
    else for (let step = 0; step < steps; step += 1) vertices.push(point.r * Math.cos((2 * Math.PI * step) / steps), point.u, point.r * Math.sin((2 * Math.PI * step) / steps));
    return { at, ring: point.r >= 1e-7 };
  });
  outline.forEach((_, index) => {
    const [a, b] = [first[index], first[(index + 1) % outline.length]];
    for (let step = 0; step < steps; step += 1) {
      const next = (step + 1) % steps;
      if (a.ring && b.ring) triangles.push(a.at + step, b.at + step, b.at + next, a.at + step, b.at + next, a.at + next);
      else if (a.ring) triangles.push(a.at + step, b.at, a.at + next);
      else if (b.ring) triangles.push(a.at, b.at + step, b.at + next);
    }
  });
  return facingOut({ vertices, triangles });
}

/** A prism of the plan: its convex outline at both ends. */
function prismSoup({ origin, across, along, normal, outline, from, to }: WheelPrism): Soup {
  const vertices: number[] = [];
  for (const height of [from, to]) for (const [a, b] of outline) for (let axis = 0; axis < 3; axis += 1) vertices.push(origin[axis] + across[axis] * a + along[axis] * b + normal[axis] * height);
  const count = outline.length;
  const triangles: number[] = [];
  for (let index = 1; index + 1 < count; index += 1) triangles.push(0, index + 1, index, count, count + index, count + index + 1);
  for (let index = 0; index < count; index += 1) {
    const next = (index + 1) % count;
    triangles.push(index, next, count + next, index, count + next, count + index);
  }
  return facingOut({ vertices, triangles });
}

function soupTriangles({ vertices, triangles }: Soup, into: number[]) {
  for (const corner of triangles) into.push(vertices[corner * 3], vertices[corner * 3 + 1], vertices[corner * 3 + 2]);
}

type Flat = [number, number];

function flatArea(points: Flat[]) {
  let twice = 0;
  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length];
    twice += point[0] * next[1] - next[0] * point[1];
  });
  return twice / 2;
}

/** An outline's corners running counter-clockwise, or clockwise for a hole. */
function wound(points: Flat[], hole: boolean): Flat[] {
  return flatArea(points) > 0 === !hole ? points : [...points].reverse();
}

/** The corners of an outline of the wheel's face (lines and arcs), drawn in straight pieces. */
function outlinePoints(outline: readonly WheelSegment[]): Flat[] {
  const points = wheelChainPoints(outline, WHEEL_CHORD_ERROR / 2).map((point): Flat => [point.u, point.r]);
  if (points.length > 1 && Math.hypot(points[0][0] - points[points.length - 1][0], points[0][1] - points[points.length - 1][1]) < 1e-7) points.pop();
  return points;
}

class Builder {
  private made: { delete(): void }[] = [];
  constructor(readonly runtime: ManifoldToplevel) {}

  keep<T extends { delete(): void }>(value: T): T {
    this.made.push(value);
    return value;
  }

  body(soup: Soup): Manifold {
    const mesh = new this.runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(soup.vertices), triVerts: Uint32Array.from(soup.triangles) });
    return this.keep(this.runtime.Manifold.ofMesh(mesh));
  }

  /** What of a body lies on the side of every plane its normal points to; the whole body without planes. */
  trimmed(body: Manifold, keep?: WheelPrism["keep"]): Manifold {
    return (keep ?? []).reduce((left, { point, normal }) => this.keep(left.trimByPlane(normal, point[0] * normal[0] + point[1] * normal[1] + point[2] * normal[2])), body);
  }

  /** Outlines in the wheel's face (x, z), holes among them, pushed along the axle from one height to the other. */
  pushed(outlines: Flat[][], from: number, to: number): Manifold {
    // The kernel pushes along z from the plane of x and y: turned a quarter about x, its y becomes the wheel's z and the push runs down the axle.
    const flat = this.keep(this.runtime.Manifold.extrude(outlines, to - from));
    const stood = this.keep(flat.rotate([90, 0, 0]));
    return this.keep(stood.translate([0, to, 0]));
  }

  /** `count` copies round the axle, the first turned by `turn`: a copy at the angle a has gone from +x towards +z. */
  round(body: Manifold, count: number, turn = 0): Manifold[] {
    return Array.from({ length: count }, (_, index) => {
      const angle = turn + (2 * Math.PI * index) / count;
      return Math.abs(angle) < 1e-12 ? body : this.keep(body.rotate([0, (-angle * 180) / Math.PI, 0]));
    });
  }

  union(bodies: Manifold[]): Manifold {
    return bodies.length === 1 ? bodies[0] : this.keep(this.runtime.Manifold.union(bodies));
  }

  free() {
    this.made.forEach((value) => freeManifold(value));
    this.made = [];
  }
}

function meshTriangles(body: Manifold): Float32Array | null {
  if (body.status() !== "NoError" || body.isEmpty()) return null;
  const mesh = body.getMesh();
  const out = new Float32Array(mesh.triVerts.length * 3);
  for (let index = 0; index < mesh.triVerts.length; index += 1) {
    const at = mesh.triVerts[index] * mesh.numProp;
    for (let axis = 0; axis < 3; axis += 1) out[index * 3 + axis] = mesh.vertProperties[at + axis];
  }
  return out;
}

/** A letter as the kernel takes it: its outline counter-clockwise, its holes clockwise. */
function glyphOutlines(glyph: TyreGlyph): Flat[][] {
  return glyph.map((loop, index) => wound(tyreGlyphPoints(loop), index > 0)).filter((points) => points.length >= 3);
}

/**
 * The steps a tyre and its rim are turned in: the same for both, by the tyre's size, which both know. So the tyre's bore
 * and the rim's seat have their corners at the same places, and a tyre asked for without play lies on its rim. Each
 * turned by its own size, the two had different corners on the same circle and ran through each other between them.
 */
function wheelSteps(plan: TyrePlan | RimPlan) {
  // A rim asked for larger than its tyre is turned by its own size.
  return turnSteps(Math.max(plan.settings.wheelDiameter / 2, "features" in plan ? plan.diameter / 2 : 0));
}

function joinedTyre(runtime: ManifoldToplevel, plan: TyrePlan, glyphs: readonly TyreGlyph[]): Float32Array | null {
  const build = new Builder(runtime);
  try {
    const steps = wheelSteps(plan);
    const parts: Manifold[] = [build.body(turned(plan.body, steps))];
    for (const ring of plan.rings) {
      const whole = build.body(turned(ring.loop, steps));
      if (ring.tools) {
        const pitch = build.keep(whole.intersect(build.union(ring.tools.map((tool) => build.trimmed(build.body(prismSoup(tool)), tool.keep)))));
        if (!pitch.isEmpty()) parts.push(...build.round(pitch, ring.repeat ?? 1));
      } else if (ring.text) {
        const letters = glyphs.map(glyphOutlines).filter((outlines) => outlines.length > 0);
        if (!letters.length || !plan.text) continue;
        // One line is cut from the ring; the second line of that side and both lines of the other side are the same piece turned.
        const line = build.keep(whole.intersect(build.union(letters.map((outlines) => build.pushed(outlines, plan.text!.from, plan.text!.to)))));
        if (line.isEmpty()) continue;
        const side = plan.text.twice ? [line, build.keep(line.rotate([0, 180, 0]))] : [line];
        parts.push(...side, ...(plan.text.inner ? side.map((piece) => build.keep(piece.rotate([0, 0, 180]))) : []));
      } else parts.push(whole);
    }
    return meshTriangles(build.union(parts));
  } catch (error) {
    noteManifoldFault(error);
    return null;
  } finally {
    build.free();
  }
}

function joinedRim(runtime: ManifoldToplevel, plan: RimPlan): Float32Array | null {
  const build = new Builder(runtime);
  try {
    const steps = wheelSteps(plan);
    const solid: Manifold[] = plan.body.map((loop) => build.body(turned(loop, steps)));
    const cuts: Manifold[] = [];
    for (const feature of plan.features) {
      const one = build.pushed([wound(outlinePoints(feature.outline), false)], feature.from, feature.to);
      (feature.cut ? cuts : solid).push(...build.round(one, feature.count, feature.turn));
    }
    let body = build.union(solid);
    if (cuts.length) body = build.keep(body.subtract(build.union(cuts)));
    return meshTriangles(body);
  } catch (error) {
    noteManifoldFault(error);
    return null;
  } finally {
    build.free();
  }
}

/** Without the kernel: the cross-sections turned and laid into each other, no tread, no writing, no windows. */
function loose(loops: readonly (readonly WheelSegment[])[], radius: number): Float32Array {
  const out: number[] = [];
  const steps = turnSteps(radius);
  for (const loop of loops) soupTriangles(turned(loop, steps), out);
  return Float32Array.from(out);
}

const WHEEL_CACHE_SIZE = 24;
const WHEEL_CACHE_BYTES = 128 * 1024 * 1024;
let wheelCache = new WeakMap<ManifoldToplevel, Map<string, Float32Array | null>>();

export function clearWheelCache() {
  wheelCache = new WeakMap();
}
registerSessionCacheCleanup(clearWheelCache);

type Sized = WheelFields & { width?: number; depth?: number; height?: number; size?: number };

/** What a tyre's mesh depends on besides its settings: whether the letters of its writing are there yet. */
export function tyreTextState(fields: WheelFields): number {
  return typeof fields.tyreText === "string" && !fields.tyreText.trim() ? 0 : textFontsLoaded() ? fontChangeCount() : -1;
}

/**
 * A tyre's or a rim's triangles in the shape's frame, nine numbers each: lying on y = 0 with the axle up, centred in x
 * and z, stretched to its box.
 */
export function wheelTriangles(kind: WheelKind, shape: Sized): Float32Array {
  const plan = kind === "tyre" ? tyrePlan(shape) : rimPlan(shape);
  const runtime = loadedManifoldRuntime();
  if (!runtime) {
    try {
      requestManifoldRuntime();
    } catch {
      // Where the kernel cannot be fetched (a unit test), the rings stay as they are.
    }
  }
  let base: Float32Array | null | undefined;
  if (runtime) {
    let byKey = wheelCache.get(runtime);
    if (!byKey) {
      byKey = new Map();
      wheelCache.set(runtime, byKey);
    }
    const settings = wheelSettings(shape);
    const key = JSON.stringify([kind, kind === "tyre" ? tyreTextState(settings) : 0, ...wheelKeysOf(kind).map((name) => settings[name])]);
    base = byKey.get(key);
    if (base === undefined) base = kind === "tyre" ? joinedTyre(runtime, plan as TyrePlan, tyreTextGlyphs((plan as TyrePlan).text)) : joinedRim(runtime, plan as RimPlan);
    byKey.delete(key);
    // What the kernel broke down on is not kept: it comes back whole with the next kernel.
    if (base || loadedManifoldRuntime() === runtime) byKey.set(key, base);
    trimByteLru(byKey, WHEEL_CACHE_SIZE, WHEEL_CACHE_BYTES, (entry) => entry?.byteLength ?? 0);
  }
  base ??= kind === "tyre" ? loose([(plan as TyrePlan).body, ...(plan as TyrePlan).rings.filter((ring) => !ring.tools && !ring.text).map((ring) => ring.loop)], plan.diameter / 2) : loose((plan as RimPlan).body, plan.diameter / 2);
  const lift = plan.middle;
  const ratio = (box: number | undefined, own: number) => (typeof box === "number" && Number.isFinite(box) && box > 0 && own > 0 ? box / own : 1);
  const scale = [ratio(shape.width ?? shape.size, plan.diameter), ratio(shape.height, plan.height), ratio(shape.depth ?? shape.size, plan.diameter)];
  const out = new Float32Array(base.length);
  for (let index = 0; index < base.length; index += 1) out[index] = (index % 3 === 1 ? base[index] + lift : base[index]) * scale[index % 3];
  return out;
}

function geometryOf(triangles: Float32Array): THREE.BufferGeometry {
  const raw = new THREE.BufferGeometry();
  raw.setAttribute("position", new THREE.Float32BufferAttribute(triangles, 3));
  const geometry = toCreasedNormals(raw, THREE.MathUtils.degToRad(30));
  if (geometry !== raw) raw.dispose();
  geometry.computeBoundingBox();
  return geometry;
}

/** The tyre as the view draws it, and the mesh the editor's other tools take (editorMeshCore). */
export function createTyreGeometry(shape: Sized): THREE.BufferGeometry {
  return geometryOf(wheelTriangles("tyre", shape));
}

/** The rim as the view draws it, and the mesh the editor's other tools take. */
export function createRimGeometry(shape: Sized): THREE.BufferGeometry {
  return geometryOf(wheelTriangles("rim", shape));
}
