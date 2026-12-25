import type { CrossSection, ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { loftBetween, planeAxes, signedArea, type Vec2 } from "@/lib/adapterBody";
import { disposeManifold, manifoldFromMeshData, manifoldMeshToPositions } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, type ManifoldSolid } from "@/lib/editorMeshCore";
import { noteManifoldFault } from "@/lib/manifoldHandle";
import type { ShellEdges, ShellSide, WorkplaneShape } from "@/types/layerling";

/**
 * Hollowing a mesh body level by level. The CAD kernel moves the faces of a body inward, and gives up where many slanted
 * triangles meet: an adapter from a round port to a square one, or a hull round a gear and a cylinder, cannot be hollowed
 * with it at any wall. Such a body is one closed outline at every level, though, from one flat end to the other. Each
 * outline is drawn in by the wall, and the passage runs from one to the next.
 *
 * The wall is measured square to the surface, so where the sides lean it is drawn in by more: nowhere thinner than asked
 * for, a little thicker where the side stands more upright than its neighbours at the same level.
 */

/** The first levels the body is cut at; more are added where the passage strays from the wall between two of them. */
const FIRST_LEVELS = 9;
const MAX_LEVELS = 65;
/** Levels this close, mm, are not divided further: where the inside changes at a stroke it takes a step. */
const SMALLEST_STEP = 0.1;
/** So near an end the cut is still the end's own outline. */
const END_DEPTH = 0.01;
/** The share of an end that has to be flat. */
const FLAT_SHARE = 0.95;
/** Sides flatter than this are no walls: the outline would have to be drawn in by many times the wall. */
const MAX_WIDENING = 4;
/** A wall is let through this much thinner than asked for between two levels, as a share of it. */
const THINNER = 0.05;
/** What may stay filled beside the inside at a level, as a share of it. */
const MAX_RESTS = 0.1;
const PAST_OPENING = 1;
/** In so many directions, up and down between level and square to the flattest side near by, the wall is measured. */
const NEAR_DIRECTIONS = 4;
/** An end counts as a side's while it leans no more than 60 degrees away from facing it, as with the kernel (cadShell.ts). */
const SLANTED_END_MIN_COSINE = 0.5;
/** So many flat faces of a slanted body, the largest ones, are looked at for its ends. */
const MOST_ENDS_TRIED = 64;

const AXES: ReadonlyArray<{ normal: readonly [number, number, number]; high: ShellSide; low: ShellSide }> = [
  { normal: [0, 1, 0], high: "top", low: "bottom" },
  { normal: [1, 0, 0], high: "right", low: "left" },
  { normal: [0, 0, 1], high: "front", low: "back" },
];

export type SectionShellResult = { positions: number[] } | { tooThick: true } | { cannot: true };

/** The triangles of the body hollowed this way, in world coordinates; `cannot` where it is no body of one outline per level. */
export async function sectionShellPositions(
  shape: WorkplaneShape,
  thickness: number,
  open: readonly ShellSide[],
  edges: ShellEdges = "round",
  floor: number | null = null,
  given?: ManifoldToplevel,
): Promise<SectionShellResult> {
  const cannot = { cannot: true } as const;
  // Closed all round, the body may stand along any axis. A floor of its own is the bottom's, so it needs the upright one.
  const axes = AXES.filter(({ high, low }) => open.every((side) => side === high || side === low) && (floor === null || low === "bottom"));
  if (!axes.length || !(thickness > 0)) return cannot;
  const runtime = given ?? await getManifoldRuntime();
  const solids: ManifoldSolid[] = [];
  const sections: CrossSection[] = [];
  const keep = (solid: ManifoldSolid) => {
    solids.push(solid);
    return solid;
  };
  const keepSection = (section: CrossSection) => {
    sections.push(section);
    return section;
  };
  try {
    const body = keep(manifoldFromMeshData(runtime, meshForShape(shape)));
    if (body.status() !== "NoError" || body.isEmpty()) return cannot;
    /** The body turned so that `normal` points up, as slice() cuts level; null where it has no flat end on both sides that way. */
    const standing = (normal: THREE.Vector3) => {
      const { u, v } = planeAxes(normal);
      const turned = keep(body.transform([u.x, v.x, normal.x, 0, u.y, v.y, normal.y, 0, u.z, v.z, normal.z, 0, 0, 0, 0, 1]));
      const box = turned.boundingBox();
      const [low, high] = [box.min[2], box.max[2]];
      const walls = wallLeans(turned, low, high);
      if (!(walls.flatLow > 0 && walls.flatHigh > 0)) return null;
      const cut = (level: number) => {
        const section = keepSection(turned.slice(Math.min(high - END_DEPTH, Math.max(low + END_DEPTH, level))));
        return { section, loops: (section.toPolygons() as Vec2[][]).filter((loop) => loop.length > 2 && Math.abs(signedArea(loop)) > 1e-3) };
      };
      if (walls.flatLow < cut(low).section.area() * FLAT_SHARE || walls.flatHigh < cut(high).section.area() * FLAT_SHARE) return null;
      return { normal, u, v, turned, low, high, walls, cut };
    };
    let axis = axes[0];
    let stood: ReturnType<typeof standing> = null;
    for (const candidate of axes) {
      stood = standing(new THREE.Vector3(...candidate.normal));
      axis = candidate;
      if (stood) break;
    }
    // Turned out of the axes, or made between two bodies that are: its ends are the flat faces that look that way most.
    for (const candidate of stood ? [] : axes) {
      axis = candidate;
      for (const normal of slantedEnds(body, new THREE.Vector3(...candidate.normal))) {
        stood = standing(normal);
        if (stood) break;
      }
      if (stood) break;
    }
    if (!stood) return cannot;
    const { normal, u, v, turned, low, high, walls, cut } = stood;
    const from = open.includes(axis.low) ? low : low + (axis.low === "bottom" && floor !== null ? floor : thickness);
    const to = open.includes(axis.high) ? high : high - thickness;
    if (!(to - from > 0.1)) return { tooThick: true };

    /**
     * `section` without what lies nearer than `wall` to the sides at the levels round it. Where the sides curve or lean
     * differently above and below, the outline of one level alone says too little about how thick the wall is there.
     */
    const clearOfSides = (section: CrossSection, level: number, wall: number) => {
      const flattest = walls.wideningNear(level, wall);
      // No side near by leans more than at this level: the outline drawn in for that lean is far enough from all of them.
      if (flattest <= walls.wideningAt(level) * 1.01) return section;
      const around = Array.from({ length: NEAR_DIRECTIONS }, (_, i) => wall * Math.sin(Math.acos(1 / flattest) * (i + 1) / NEAR_DIRECTIONS))
        .flatMap((away) => [level - away, level + away]);
      let clear = section;
      for (const near of [...around, low, high]) {
        const away = Math.abs(near - level);
        if (near < low || near > high || away >= wall) continue;
        // The cut of a fine mesh has a point at every triangle: far more than the offset needs.
        clear = keepSection(clear.intersect(keepSection(keepSection(cut(near).section.simplify(0.005)).offset(-Math.sqrt(wall * wall - away * away), "Round", 2, 48))));
      }
      return clear;
    };

    /** The outline of the inside at a level, or why there is none. */
    const inside = (level: number): Vec2[] | "tooThick" | "cannot" => {
      const { section, loops } = cut(level);
      if (loops.length !== 1) return "cannot";
      const widening = walls.wideningAt(level);
      if (!(widening <= MAX_WIDENING)) return "cannot";
      const drawnIn = keepSection(clearOfSides(keepSection(section.offset(-thickness * widening, edges === "sharp" ? "Miter" : "Round", 2, 48)), level, thickness).simplify(0.01));
      const left = (drawnIn.toPolygons() as Vec2[][]).filter((loop) => loop.length > 2 && signedArea(loop) > 0.05);
      if (!left.length) return "tooThick";
      // Small rests, such as the middle of each tooth of a gear, stay filled; a body cut in halves needs a thinner wall.
      const largest = left.reduce((best, loop) => (signedArea(loop) > signedArea(best) ? loop : best));
      const rests = left.reduce((sum, loop) => sum + signedArea(loop), 0) - signedArea(largest);
      return rests < signedArea(largest) * MAX_RESTS ? largest : "tooThick";
    };
    const at = (loop: readonly Vec2[], level: number) => loop.map(([x, y]) => new THREE.Vector3(x, y, level));
    const up = new THREE.Vector3(0, 0, 1);
    const down = new THREE.Vector3(0, 0, -1);
    const between = (a: { level: number; loop: Vec2[] }, b: { level: number; loop: Vec2[] }) =>
      keep(loftBetween(runtime, at(a.loop, a.level), at(b.loop, b.level), up, down, 0, 0));

    const levels: Array<{ level: number; loop: Vec2[] }> = [];
    for (let i = 0; i < FIRST_LEVELS; i += 1) {
      const level = from + (to - from) * i / (FIRST_LEVELS - 1);
      const loop = inside(level);
      if (loop === "tooThick") return { tooThick: true };
      if (loop === "cannot") return cannot;
      levels.push({ level, loop });
    }
    const pieces: ManifoldSolid[] = [];
    for (let i = 0; i + 1 < levels.length;) {
      const [a, b] = [levels[i], levels[i + 1]];
      const piece = between(a, b);
      // Half way between two levels the passage has to leave the wall it leaves at them.
      const middle = (a.level + b.level) / 2;
      const { section, loops } = cut(middle);
      if (loops.length !== 1) return cannot;
      const leastWall = thickness * (1 - THINNER);
      const allowed = clearOfSides(keepSection(section.offset(-leastWall * Math.min(walls.wideningAt(middle), MAX_WIDENING), "Round", 2, 48)), middle, leastWall);
      const strays = keepSection(keepSection(piece.slice(middle)).subtract(allowed)).area();
      if (strays <= 0.05 * thickness) {
        pieces.push(piece);
        i += 1;
        continue;
      }
      if (b.level - a.level <= SMALLEST_STEP) {
        // The inside changes at a stroke here: in the teeth of a gear it ends where a tooth gets too narrow for it.
        // Between these two levels only what lies inside on both is taken out.
        const both = keepSection(keepSection(new runtime.CrossSection([a.loop], "NonZero")).intersect(keepSection(new runtime.CrossSection([b.loop], "NonZero"))));
        const step = keepSection(both.intersect(allowed));
        if (!(step.area() > 0.05)) return cannot;
        pieces.push(keep(keep(step.extrude(b.level - a.level)).translate([0, 0, a.level])));
        i += 1;
        continue;
      }
      if (levels.length >= MAX_LEVELS) return cannot;
      const loop = inside(middle);
      if (typeof loop === "string") return loop === "tooThick" ? { tooThick: true } : cannot;
      levels.splice(i + 1, 0, { level: middle, loop });
    }
    if (from === low) pieces.push(between({ ...levels[0], level: low - PAST_OPENING }, levels[0]));
    if (to === high) pieces.push(between(levels[levels.length - 1], { ...levels[levels.length - 1], level: high + PAST_OPENING }));
    const cavity = keep(runtime.Manifold.union(pieces));
    const cutOut = keep(turned.subtract(cavity));
    const found = cutOut.decompose();
    solids.push(...found);
    // Where two pieces of the passage meet, rounding can leave a splinter of no volume: it is no part of the body.
    const parts = found.filter((part) => Math.abs(part.volume()) > 1e-6);
    // A closed cavity is a surface of its own inside the one body, which decompose counts as well.
    const bodies = parts.filter((part) => part.volume() > 0).length;
    if (cutOut.status() !== "NoError" || bodies !== 1 || !(cutOut.volume() < turned.volume() - 1e-3)) return cannot;
    const back = (solid: ManifoldSolid) => manifoldMeshToPositions(keep(solid.transform([u.x, u.y, u.z, 0, v.x, v.y, v.z, 0, normal.x, normal.y, normal.z, 0, 0, 0, 0, 1])).getMesh());
    // Part by part where a splinter is left out: Manifold.compose would drop a closed cavity, which is a part turned inward.
    return { positions: parts.length === found.length ? back(cutOut) : parts.map(back).flat() };
  } catch (error) {
    if (noteManifoldFault(error)) throw error;
    return cannot;
  } finally {
    solids.forEach(disposeManifold);
    sections.forEach(disposeManifold);
  }
}

/** The directions of the body's largest flat faces that look towards or away from `side`, the ones most in line with it first. */
function slantedEnds(solid: ManifoldSolid, side: THREE.Vector3): THREE.Vector3[] {
  const { triVerts, vertProperties, numProp } = solid.getMesh();
  const point = (index: number) => new THREE.Vector3().fromArray(vertProperties, triVerts[index] * numProp);
  const faces = new Map<string, THREE.Vector3>();
  for (let i = 0; i < triVerts.length; i += 3) {
    const a = point(i);
    // As long as the triangle is large, so the large ones set the direction.
    const across = point(i + 1).sub(a).cross(point(i + 2).sub(a));
    const size = across.length();
    if (size < 1e-9 || Math.abs(across.dot(side)) < SLANTED_END_MIN_COSINE * size) continue;
    if (across.dot(side) < 0) across.negate();
    const key = [across.x, across.y, across.z].map((value) => Math.round(value / size * 1000)).join();
    const same = faces.get(key);
    if (same) same.add(across);
    else faces.set(key, across);
  }
  return [...faces.values()]
    .sort((p, q) => q.lengthSq() - p.lengthSq())
    .slice(0, MOST_ENDS_TRIED)
    .map((face) => face.normalize())
    .sort((p, q) => q.dot(side) - p.dot(side));
}

/** How far the sides lean at each level, and how much of both ends is flat. */
function wallLeans(solid: ManifoldSolid, low: number, high: number) {
  const mesh = solid.getMesh();
  const { triVerts, vertProperties, numProp } = mesh;
  const bands = 128;
  const widest = new Float64Array(bands).fill(1);
  let flatLow = 0;
  let flatHigh = 0;
  const point = (index: number) => {
    const at = triVerts[index] * numProp;
    return [vertProperties[at], vertProperties[at + 1], vertProperties[at + 2]] as const;
  };
  const bandOf = (level: number) => Math.min(bands - 1, Math.max(0, Math.floor((level - low) / (high - low) * bands)));
  for (let i = 0; i < triVerts.length; i += 3) {
    const [a, b, c] = [point(i), point(i + 1), point(i + 2)];
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const length = Math.hypot(nx, ny, nz);
    if (length < 1e-9) continue;
    const [bottom, top] = [Math.min(a[2], b[2], c[2]), Math.max(a[2], b[2], c[2])];
    if (Math.abs(nz) > 0.9999 * length) {
      if (top < low + END_DEPTH) flatLow += length / 2;
      else if (bottom > high - END_DEPTH) flatHigh += length / 2;
    }
    if (top - bottom < 1e-4) continue;
    const widening = length / Math.max(1e-12, Math.hypot(nx, ny));
    for (let band = bandOf(bottom); band <= bandOf(top); band += 1) widest[band] = Math.max(widest[band], widening);
  }
  return {
    flatLow, flatHigh,
    wideningAt: (level: number) => widest[bandOf(level)],
    wideningNear: (level: number, reach: number) => Math.max(...widest.subarray(bandOf(level - reach), bandOf(level + reach) + 1)),
  };
}
