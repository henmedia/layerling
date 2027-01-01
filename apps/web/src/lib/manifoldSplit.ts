import type { ManifoldToplevel, Mat4 } from "manifold-3d";
import type { MeshData } from "@/lib/editorMeshCore";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { freeManifold } from "@/lib/manifoldHandle";
import { composePreservingCavities, hasThickness } from "@/lib/manifoldSkin";
import { MORE_SHAKES, SHAKES, shakenMesh } from "@/lib/touchingShells";
import type { SplitFitDivider } from "@/lib/splitFit";
import { BREAKAWAY_BASE, breakawayNubSize, breakawayNubSpan, breakawayPlateSize, breakawaySocketDiameter } from "@/lib/breakawayBase";
import {
  connectorEndPlay,
  CONNECTOR_FLOOR_SKIN,
  CONNECTOR_WALL,
  alongTongues,
  connectorChamfer,
  connectorHoleRadius,
  connectorPlacement,
  dovetailChamfer,
  dovetailGrooveDepth,
  dovetailTopWidth,
  dowelLength,
  filamentDowelEdgeMargin,
  filamentDowels,
  fromSplitFrame,
  lipWidthFor,
  MAX_LIP_WIDTH,
  MIN_CONNECTOR_DEPTH,
  MIN_LIP_WIDTH,
  MIN_TEETH_THICKNESS,
  fromTongues,
  orderedPieces,
  placeConnectorsAtSpots,
  placeConnectorsOnPiece,
  placeSplitDovetails,
  placeSnapsAtSpots,
  placeSnapsOnPiece,
  placeTeethOnPiece,
  snapFinAngle,
  snapUprightAngle,
  snapFinMeasures,
  SNAP_MOUTH_CHAMFER,
  SNAP_ROOT_GUSSET,
  SNAP_TIP,
  closeSplitTongues,
  teethClearanceShift,
  uprightTongueAngle,
  plugHeight,
  splitMagnetPocket,
  splitPlaneFrame,
  toSplitFrame,
  type SectionRing,
  splitSpotsOnPlane,
  spotsOnPiece,
  type SplitConnectorOptions,
  type SplitConnectorTally,
  type SplitPlaneFrame,
  type SplitTeethPiece,
  type SplitTongue,
} from "@/lib/splitConnectors";

export type ManifoldSolid = ReturnType<ManifoldToplevel["Manifold"]["cube"]>;

/** The same surface facing the other way: a cavity turned into the solid that fills it. */
function invertedManifold(runtime: ManifoldToplevel, source: ManifoldSolid) {
  const mesh = source.getMesh();
  let inverted: InstanceType<ManifoldToplevel["Mesh"]> | null = null;
  try {
    const triVerts = Uint32Array.from(mesh.triVerts);
    for (let index = 0; index < triVerts.length; index += 3) {
      const second = triVerts[index + 1];
      triVerts[index + 1] = triVerts[index + 2];
      triVerts[index + 2] = second;
    }
    inverted = new runtime.Mesh({ numProp: mesh.numProp, vertProperties: mesh.vertProperties, triVerts });
    return runtime.Manifold.ofMesh(inverted);
  } finally {
    (mesh as { delete?: () => void }).delete?.();
    (inverted as { delete?: () => void } | null)?.delete?.();
  }
}

type ManifoldBox = ReturnType<ManifoldSolid["boundingBox"]>;
/** A cavity turned into the solid that fills it, and the skins it lies in, the smallest first. */
type PileCavity = { fill: ManifoldSolid; volume: number; box: ManifoldBox; skins: PileSkin[] };
/** An outward-facing body of the pile, and the cavities that are cut from it. */
type PileSkin = { solid: ManifoldSolid; volume: number; box: ManifoldBox; own: PileCavity[] };

/** How far (mm) a cavity's box may stick out of its skin's box; the kernel decides then. */
const CAVITY_BOX_ROOM = 1e-4;
/** This share of a cavity may be missing in a skin and it still lies in it; less than this in common is nothing. */
const CAVITY_SHARE = 1e-4;
/** Two cavities with more than this share in common lap over one another: in one skin the one would be filled there. */
const CAVITY_LAP = 1e-9;
/** So many moves for one cavity may be taken back and tried anew on another way; 53 were the most in millions of piles. */
const PLACE_MOVES = 1_000;

function boxHolds(outer: ManifoldBox, inner: ManifoldBox) {
  return [0, 1, 2].every((axis) => outer.min[axis] <= inner.min[axis] + CAVITY_BOX_ROOM && outer.max[axis] >= inner.max[axis] - CAVITY_BOX_ROOM);
}

function boxesLap(a: ManifoldBox, b: ManifoldBox) {
  return a.min[0] < b.max[0] && b.min[0] < a.max[0] && a.min[1] < b.max[1] && b.min[1] < a.max[1] && a.min[2] < b.max[2] && b.min[2] < a.max[2];
}

function isSolid(solid: ManifoldSolid) {
  return solid.status() === "NoError" && solid.numTri() > 0;
}

/** Volume and surface alike: a body more or less changes the surface, however small it is beside the rest. */
function sameFigures(volumeA: number, areaA: number, volumeB: number, areaB: number) {
  return Math.abs(volumeA - volumeB) <= Math.abs(volumeB) * 1e-9 && Math.abs(areaA - areaB) <= areaB * 1e-9;
}

function commonVolume(a: ManifoldSolid, b: ManifoldSolid) {
  const common = a.intersect(b);
  try {
    return common.status() === "NoError" ? common.volume() : 0;
  } finally {
    common.delete();
  }
}

/** Those of the cavities that lie in the skin. All are tried at once, and halved only when some lie in it and some do not. */
function cavitiesInSkin(runtime: ManifoldToplevel, skin: ManifoldSolid, cavities: readonly PileCavity[]): PileCavity[] {
  if (!cavities.length) return [];
  const smallest = cavities.reduce((least, cavity) => Math.min(least, cavity.volume), Infinity);
  const together = cavities.length === 1 ? cavities[0].fill : runtime.Manifold.union(cavities.map((cavity) => cavity.fill));
  try {
    const common = commonVolume(skin, together);
    if (together.volume() - common <= smallest * CAVITY_SHARE) return [...cavities];
    if (cavities.length === 1 || common <= smallest * CAVITY_SHARE) return [];
  } finally {
    if (cavities.length > 1) together.delete();
  }
  const half = Math.ceil(cavities.length / 2);
  return [...cavitiesInSkin(runtime, skin, cavities.slice(0, half)), ...cavitiesInSkin(runtime, skin, cavities.slice(half))];
}

/**
 * `cut` is the pile as it was always joined: all bodies in one, all cavities out of it. That takes a body away that lies
 * loose in a cavity of another one, or the end of one that reaches into it (GP33: 416 instead of 524 mm3). When the pile
 * holds such a body, each cavity is cut from a skin of its own before the bodies are joined; which skin does not matter,
 * as long as the cavity lies in it and no other cavity cut from it laps over this one (a hollow body lying twice on
 * itself would come out filled otherwise). Without such a body `cut` is the answer, with its triangles in their order:
 * edges and faces of saved designs are counted in it.
 */
function keepBodiesInCavities(
  runtime: ManifoldToplevel,
  source: ManifoldSolid,
  bodies: readonly ManifoldSolid[],
  fills: readonly ManifoldSolid[],
  cut: ManifoldSolid,
  created: ManifoldSolid[],
): ManifoldSolid {
  const keep = (solid: ManifoldSolid) => {
    created.push(solid);
    return solid;
  };
  const cutHolds = isSolid(cut);
  if (!cutHolds && source.volume() < 0) {
    // The whole mesh is inside out, its cavities are the bodies: joined the right way round and turned back.
    const turned = keep(invertedManifold(runtime, source));
    const joined = unionSplitManifoldComponents(runtime, turned);
    created.push(...joined.created);
    if (!joined.solid) return cut;
    if (joined.solid === turned || sameFigures(joined.solid.volume(), joined.solid.surfaceArea(), turned.volume(), turned.surfaceArea())) return source;
    return keep(invertedManifold(runtime, joined.solid));
  }

  const skins: PileSkin[] = bodies.map((solid) => ({ solid, volume: solid.volume(), box: solid.boundingBox(), own: [] }));
  const cavities: PileCavity[] = fills.map((fill) => ({ fill, volume: fill.volume(), box: fill.boundingBox(), skins: [] }));
  if (cutHolds) {
    // Only the body around a cavity comes near it: nothing can lie in it.
    if (cavities.every((cavity) => skins.filter((skin) => boxesLap(skin.box, cavity.box)).length <= 1)) return cut;
    // Nothing was taken away.
    const volume = skins.reduce((sum, skin) => sum + skin.volume, 0) - cavities.reduce((sum, cavity) => sum + cavity.volume, 0);
    const area = [...bodies, ...fills].reduce((sum, piece) => sum + piece.surfaceArea(), 0);
    if (sameFigures(cut.volume(), cut.surfaceArea(), volume, area)) return cut;
  }

  for (const skin of [...skins].sort((a, b) => a.volume - b.volume)) {
    const near = cavities.filter((cavity) => skin.volume > cavity.volume * (1 + 1e-9) && boxHolds(skin.box, cavity.box));
    for (const cavity of cavitiesInSkin(runtime, skin.solid, near)) cavity.skins.push(skin);
  }
  const known = new Map<PileCavity, Map<PileCavity, boolean>>();
  const lapOver = (a: PileCavity, b: PileCavity) => {
    if (!boxesLap(a.box, b.box)) return false;
    let laps = known.get(a)?.get(b) ?? known.get(b)?.get(a);
    if (laps === undefined) {
      laps = commonVolume(a.fill, b.fill) > Math.min(a.volume, b.volume) * CAVITY_LAP;
      known.set(a, (known.get(a) ?? new Map<PileCavity, boolean>()).set(b, laps));
    }
    return laps;
  };
  /**
   * Gives a cavity a skin of its own; one that is in the way there moves on to another of its skins. Every cavity tries
   * each skin once (`tried`), and those being placed on the way here (`placing`) are not moved again. When a move leads
   * nowhere, what was tried after it (`moves`) is open again to the next one, up to PLACE_MOVES: from then on each skin
   * is tried once and for all, so a pile without a way out ends too.
   */
  const place = (cavity: PileCavity, tried: Map<PileCavity, Set<PileSkin>>, moves: Array<[Set<PileSkin>, PileSkin]>, count: { moves: number }, placing: ReadonlySet<PileCavity>): boolean => {
    // An empty skin first: nothing has to be cut to see that the cavity fits there.
    const free = cavity.skins.find((skin) => !skin.own.length) ?? cavity.skins.find((skin) => !skin.own.some((other) => lapOver(cavity, other)));
    if (free) {
      free.own = [...free.own, cavity];
      return true;
    }
    const seen = tried.get(cavity) ?? new Set<PileSkin>();
    tried.set(cavity, seen);
    const onTheWay = new Set(placing).add(cavity);
    for (const skin of cavity.skins) {
      if (seen.has(skin)) continue;
      const inTheWay = skin.own.filter((other) => lapOver(cavity, other));
      if (inTheWay.some((other) => placing.has(other))) continue;
      seen.add(skin);
      count.moves += 1;
      const made = moves.push([seen, skin]);
      const before = skins.map((entry) => entry.own);
      skin.own = [...skin.own.filter((other) => !inTheWay.includes(other)), cavity];
      if (inTheWay.every((other) => place(other, tried, moves, count, onTheWay))) return true;
      skins.forEach((entry, index) => { entry.own = before[index]; });
      if (count.moves < PLACE_MOVES) moves.splice(made).forEach(([of, tryout]) => of.delete(tryout));
    }
    return false;
  };
  for (const cavity of [...cavities].sort((a, b) => a.skins.length - b.skins.length)) {
    if (cavity.skins.length && !place(cavity, new Map(), [], { moves: 0 }, new Set())) cavity.skins[0].own = [...cavity.skins[0].own, cavity];
  }

  const without = (solid: ManifoldSolid, holes: readonly PileCavity[]) => {
    if (!holes.length) return solid;
    const hole = holes.length === 1 ? holes[0].fill : keep(runtime.Manifold.union(holes.map((cavity) => cavity.fill)));
    return keep(solid.subtract(hole));
  };
  const hollowed = skins.map((skin) => without(skin.solid, skin.own));
  if (hollowed.some((solid) => solid.status() !== "NoError")) return cut;
  const parts = hollowed.filter(isSolid);
  if (!parts.length) return cut;
  const joined = parts.length === 1 ? parts[0] : keep(runtime.Manifold.union(parts));
  // A cavity in no single body lies across several that overlap (or is a loose shell turned inside out): cut from all.
  const whole = without(joined, cavities.filter((cavity) => !cavity.skins.length));
  if (!isSolid(whole)) return cut;
  return cutHolds && sameFigures(whole.volume(), whole.surfaceArea(), cut.volume(), cut.surfaceArea()) ? cut : whole;
}

/** How much (part of the whole) joining shells may change the volume before it is held against what they have in common (as READ_VOLUME_LOSS). */
const UNION_VOLUME_LOSS = 1e-4;
/** Above this many triangles, or pairs of bodies whose boxes overlap, the join is not looked at: the look takes as long as the join itself and more. */
const MAX_UNION_LOOK_FACES = 50_000;
const MAX_UNION_LOOK_PAIRS = 200;

/** `solid` with its points moved by up to `shake`, each part of its surface still known by its colour; null where the kernel does not take it. */
function shakenSolid(runtime: ManifoldToplevel, solid: ManifoldSolid, shake: number): ManifoldSolid | null {
  const mesh = solid.getMesh();
  let middled: ManifoldSolid | null = null;
  let read: InstanceType<ManifoldToplevel["Mesh"]> | null = null;
  try {
    const { numProp, numVert, triVerts, runIndex, runOriginalID, mergeFromVert, mergeToVert } = mesh;
    const vertProperties = mesh.vertProperties.slice();
    const vertices: MeshData["vertices"] = Array.from({ length: numVert }, (_, index) => [vertProperties[index * numProp], vertProperties[index * numProp + 1], vertProperties[index * numProp + 2]]);
    const moved = shakenMesh({ name: "union", vertices, faces: [] }, shake);
    moved.mesh.vertices.forEach((point, index) => vertProperties.set(point, index * numProp));
    read = new runtime.Mesh({ numProp, vertProperties, triVerts, runIndex, runOriginalID, mergeFromVert, mergeToVert });
    read.tolerance = 0;
    middled = runtime.Manifold.ofMesh(read);
    return middled.status() === "NoError" ? middled.translate(moved.middle) : null;
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    return null;
  } finally {
    freeManifold(middled);
    freeManifold(read);
    freeManifold(mesh);
  }
}

/**
 * The bodies joined. Where turned bodies touch, the kernel may drop a piece or add one (GP56-10). Joined they hold no more
 * than all of them together, and no less than that without what each two have in common: when that is not so, they are
 * joined again with their points moved by a hair.
 */
function unionBodiesWhole(runtime: ManifoldToplevel, bodies: readonly ManifoldSolid[], created: ManifoldSolid[]): ManifoldSolid {
  const solid = runtime.Manifold.union(bodies as ManifoldSolid[]);
  created.push(solid);
  if (!isSolid(solid)) return solid;
  const sum = bodies.reduce((total, body) => total + body.volume(), 0);
  const enough = Math.max(0.05, Math.abs(sum) * UNION_VOLUME_LOSS);
  const missing = sum - solid.volume();
  if (Math.abs(missing) <= enough || bodies.reduce((total, body) => total + body.numTri(), 0) > MAX_UNION_LOOK_FACES) return solid;

  const boxes = bodies.map((body) => body.boundingBox());
  const pairs: { one: number; other: number; lap: number }[] = [];
  for (let one = 0; one < bodies.length; one += 1) {
    for (let other = one + 1; other < bodies.length; other += 1) {
      if (!boxesLap(boxes[one], boxes[other])) continue;
      if (pairs.length === MAX_UNION_LOOK_PAIRS) return solid;
      const lap = [0, 1, 2].reduce((size, axis) => size * (Math.min(boxes[one].max[axis], boxes[other].max[axis]) - Math.max(boxes[one].min[axis], boxes[other].min[axis])), 1);
      pairs.push({ one, other, lap });
    }
  }
  // The largest first: mostly a few of them already account for what is missing.
  pairs.sort((a, b) => b.lap - a.lap);
  let shared = 0;
  for (const { one, other } of pairs) {
    shared += commonVolume(bodies[one], bodies[other]);
    if (missing > 0 && missing <= shared + enough) return solid;
  }
  const offBy = (volume: number) => Math.max(0, volume - sum, sum - shared - volume);
  const off = offBy(solid.volume());
  if (off <= enough) return solid;

  let best = solid;
  let bestOff = off / 2;
  for (const shake of [...SHAKES, ...MORE_SHAKES]) {
    const shaken: ManifoldSolid[] = [];
    try {
      for (const body of bodies) {
        const moved = shakenSolid(runtime, body, shake);
        if (!moved) break;
        shaken.push(moved);
      }
      if (shaken.length < bodies.length) continue;
      const joined = runtime.Manifold.union(shaken);
      const joinedOff = isSolid(joined) ? offBy(joined.volume()) : Infinity;
      if (joinedOff >= bestOff) {
        freeManifold(joined);
        continue;
      }
      created.push(joined);
      best = joined;
      bestOff = joinedOff;
      if (bestOff <= enough) break;
    } finally {
      for (const body of shaken) freeManifold(body);
    }
  }
  return best;
}

/**
 * Merges overlapping bodies into one before a split. A closed hollow comes
 * apart into its outer skin and an inward-facing cavity; a union would fill
 * that cavity, so only the outward-facing bodies are united and the cavities
 * are cut back out afterwards. A body lying in such a cavity stays
 * (keepBodiesInCavities).
 *
 * Skins without thickness left in an imported mesh (#2510: a painted roof of 111,000 triangles with nine flat pieces
 * thinner than a micrometre beside it) are neither bodies nor cavities: united with the body they held the kernel
 * for more than ten minutes, and the export of the roof with six pin holes gave up after three. They stay in the
 * mesh as they were, and a cut through it takes a quarter of a second.
 */
export function unionSplitManifoldComponents(runtime: ManifoldToplevel, source: ManifoldSolid) {
  const components = source.decompose();
  const created: ManifoldSolid[] = [...components];
  try {
    const solidPieces = components.filter(hasThickness);
    const bodies = solidPieces.filter((component) => component.volume() > 0);
    const cavities = solidPieces.filter((component) => component.volume() < 0);
    if (bodies.length <= 1) {
      return { solid: source, created: components };
    }

    let solid = unionBodiesWhole(runtime, bodies, created);
    if (cavities.length > 0) {
      const filled: ManifoldSolid[] = [];
      for (const cavity of cavities) {
        const inverted = invertedManifold(runtime, cavity);
        created.push(inverted);
        filled.push(inverted);
      }
      const cavitySolid = filled.length === 1 ? filled[0] : runtime.Manifold.union(filled);
      if (filled.length > 1) created.push(cavitySolid);
      solid = solid.subtract(cavitySolid);
      created.push(solid);
      solid = keepBodiesInCavities(runtime, source, bodies, filled, solid, created);
    }
    return {
      solid: isSolid(solid) ? solid : null,
      created,
    };
  } catch (error) {
    // What was made never reaches the caller's list when a step fails: it is freed here.
    new Set(created).forEach((value) => value.delete());
    throw error;
  }
}

/** A solid with its bodies that lie in each other joined to one, or as it is where the join would not hold less (normalizedMeshManifold in editorBooleans.ts). What is made goes into `created`. */
export function withShellsJoined(runtime: ManifoldToplevel, solid: ManifoldSolid, created: ManifoldSolid[]): ManifoldSolid {
  const normalized = unionSplitManifoldComponents(runtime, solid);
  created.push(...normalized.created);
  const joined = normalized.solid;
  if (!joined || joined === solid) return solid;
  const volume = solid.volume();
  return volume - joined.volume() > Math.abs(volume) * 1e-9 ? joined : solid;
}

/** A corner this close to the plane (mm) lies on it. */
const ON_PLANE = 1e-4;
/** How far each half is cut clear of a face lying on the plane (mm), then moved back. */
const CLEAR_OF_FACE = 1e-3;

/**
 * Splits a solid by a plane. A face lying exactly on the plane - the top of a
 * lid's plate under its rim, cut at the plate's thickness (#1263) - goes to one
 * half as a sheet without thickness, and where that sheet touches the half's
 * own surface it stays joined to it: the rim comes out with a flat brim as wide
 * as the plate, which dropSplitSlivers cannot take off. So when corners lie on
 * the plane, each half is cut a hair clear of it on its own side, where no face
 * lies, and its cut face is moved back onto the plane. Elsewhere it is the
 * plain split.
 */
export function splitByPlaneClearOfFaces(solid: ManifoldSolid, normal: [number, number, number], position: number): [ManifoldSolid, ManifoldSolid] {
  const length = Math.hypot(...normal);
  const unit: [number, number, number] = [normal[0] / length, normal[1] / length, normal[2] / length];
  // As in Manifold's own splitByPlane, `position` is the distance along the normal, whatever its length.
  const offset = position;
  const height = (x: number, y: number, z: number) => unit[0] * x + unit[1] * y + unit[2] * z - offset;
  const mesh = solid.getMesh();
  let touches = false;
  try {
    for (let index = 0; index + 2 < mesh.vertProperties.length && !touches; index += mesh.numProp) {
      touches = Math.abs(height(mesh.vertProperties[index], mesh.vertProperties[index + 1], mesh.vertProperties[index + 2])) < ON_PLANE;
    }
  } finally {
    (mesh as { delete?: () => void }).delete?.();
  }
  if (!touches) return solid.splitByPlane(normal, position);

  // What is alive here and not yet handed back: freed when a later step fails.
  const alive = new Set<ManifoldSolid>();
  const free = (value: ManifoldSolid) => {
    alive.delete(value);
    value.delete();
  };
  try {
    // Each half from its own cut; the other half of that cut is not needed.
    const [positiveCut, abovePositive] = solid.splitByPlane(unit, offset + CLEAR_OF_FACE);
    alive.add(positiveCut).add(abovePositive);
    const [belowNegative, negativeCut] = solid.splitByPlane(unit, offset - CLEAR_OF_FACE);
    alive.add(belowNegative).add(negativeCut);
    free(abovePositive);
    free(belowNegative);
    const backOnto = (cut: ManifoldSolid, at: number) => {
      const moved = cut.warp((vertex) => {
        if (Math.abs(height(vertex[0], vertex[1], vertex[2]) - at) > ON_PLANE / 10) return;
        vertex[0] -= unit[0] * at;
        vertex[1] -= unit[1] * at;
        vertex[2] -= unit[2] * at;
      });
      alive.add(moved);
      free(cut);
      return moved;
    };
    const halves: [ManifoldSolid, ManifoldSolid] = [backOnto(positiveCut, CLEAR_OF_FACE), backOnto(negativeCut, -CLEAR_OF_FACE)];
    alive.clear();
    return halves;
  } catch (error) {
    alive.forEach((value) => value.delete());
    throw error;
  }
}

/** Thinner than this (in mm, roughly volume over half the surface) a piece is a skin, not a body. */
const SLIVER_THICKNESS = 1e-5;

/**
 * Drops the zero-thickness skins a cut leaves behind. A plane lying exactly on
 * a face - as one laid on a picked face does - hands that face to one half as
 * a flat sheet of its own. Cavities count by their size too, so a hollowed
 * half keeps them.
 */
export function dropSplitSlivers(runtime: ManifoldToplevel, half: ManifoldSolid) {
  const components = half.decompose();
  try {
    const kept = components.filter((component) => Math.abs(component.volume()) * 2 > component.surfaceArea() * SLIVER_THICKNESS);
    if (kept.length === components.length) {
      return { solid: half, created: components };
    }
    if (kept.length === 0) {
      return { solid: null, created: components };
    }
    const solid = composePreservingCavities(runtime, kept);
    return { solid, created: [...components, solid] };
  } catch (error) {
    // The pieces never reach the caller's list when a step fails: they are freed here.
    components.forEach((component) => component.delete());
    throw error;
  }
}

type Disposable = { delete?: () => void };
type FramePoint = [number, number];

/** How far from the plane each half's section is read, in mm: inside the half, clear of its cut face. */
const SECTION_STEP = 0.01;
/** How many sides the holes, pegs and pins have. */
const CONNECTOR_SIDES = 48;
/** The chamfer round a hole's mouth, in mm, so a first layer that spread on the plate does not narrow it. */
const HOLE_MOUTH_CHAMFER = 0.4;
/** How far a hole's cutter reaches out past the cut face, and a peg's foot into its half, in mm, so no skin is left. */
const CONNECTOR_OVERLAP = 0.5;
/** How much wall a hole needs beside it all the way down, beyond its radius, in mm. */
const HOLE_SIDE_WALL = CONNECTOR_WALL / 2;
/** How much of a hole's probe must lie in its half for the hole to fit there. */
const PROBE_INSIDE = 0.99;
/** Loose dowels stand beside the body, this far from it and from one another, so many to a row, in mm. */
const PIN_SPACING = 5;
const PIN_GAP = 3;
const PINS_PER_ROW = 5;
/** A pin's axis (z as it is made) stood up along the scene's y. */
const PIN_UPRIGHT: Mat4 = [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1];

export type SplitConnectorPlan = {
  frame: SplitPlaneFrame;
  position: number;
  /** Where the connectors go, in the plane's frame. */
  points: FramePoint[];
  /** A dovetail's tongues instead (splitConnectors.ts); none for dowels and plugs. */
  tongues: SplitTongue[];
  /**
   * The size a dovetail's tongues were given and whether they run across where lengthwise was asked, when the face had
   * no room for them as set (placeSplitDovetails, Discussion #2129); the split makes them so.
   */
  dovetail?: { dovetailWidth: number; dovetailDepth: number; turned: boolean; upright?: boolean };
  /**
   * A dovetail whose tongues stand on the half on the plus side and whose grooves go into the other (planSplitDovetails,
   * Discussion #2695): `frame` and `position` are then those of the plane turned round, so the plan reads as ever with the
   * halves the other way round.
   */
  swapped?: boolean;
  /** The lips instead (planSplitLips): each cut face's bore and how wide its ring is. */
  lips?: SplitLip[];
  /** Interlocking teeth instead (planSplitTeeth): one row per piece of the cut face that has room. */
  teeth?: SplitTeethPiece[];
  /** All cut-face pieces when there are more than one, so each toothed piece's mask stays clear of the others. */
  teethFaces?: ReadonlyArray<readonly SectionRing[]>;
  /** Index of each `teeth` entry into `teethFaces` (parallel to `teeth`), so `applySplitTeeth` never subtracts a piece from its own territory. */
  teethFaceIndices?: number[];
  /** Grip fins instead (splitConnectors.ts): `points` are their middles, the fins run `angle` degrees from u towards v, `upright` up a standing face. */
  snaps?: { angle: number; upright: boolean };
  tally: SplitConnectorTally;
};

/** A lip on one cut face: the holes of the face as outlines of their own, in the plane's frame, the ring's width and its recess depth. */
export type SplitLip = { bore: SectionRing[]; width: number; depth: number };

/**
 * The cut face as separate pieces, each its outline and holes in the plane's frame: where both halves have material, a
 * hair either side of the plane. A connector needs both - a plane laid on a step's face meets one half wider than the
 * other, and only what they share is face against face.
 */
export function splitCutFacePieces(runtime: ManifoldToplevel, positive: ManifoldSolid, negative: ManifoldSolid, frame: SplitPlaneFrame, position: number, created: Disposable[], dividers: readonly SplitFitDivider[] = []) {
  const toFrame = toSplitFrame(frame);
  // Each is listed as it is made, here and below, so a failure in the next step leaves none behind.
  const above = positive.transform(toFrame);
  created.push(above);
  const below = negative.transform(toFrame);
  created.push(below);
  const upper = above.slice(position + SECTION_STEP);
  created.push(upper);
  const lower = below.slice(position - SECTION_STEP);
  created.push(lower);
  const whole = runtime.CrossSection.intersection(upper, lower);
  created.push(whole);
  const face = withoutDividerStrips(runtime, whole, frame, position, dividers, created);
  const pieces = face.decompose();
  created.push(...pieces);
  return pieces.filter((piece) => piece.area() > 1e-6).map((piece) => piece.toPolygons() as SectionRing[]);
}

/** Half the width of the strip a divider takes off a cut face when its connectors need no clearance from it, in mm: enough to part the face. */
const DIVIDER_HALF_WIDTH = SECTION_STEP / 2;

/**
 * A cut face with a strip taken off along each divider (splitFit.ts): where a crossing plane of Split to fit meets the
 * face, `clear` either side of it. The face then comes apart into the pieces the crossing planes will leave of it, and
 * each gets its connectors of its own, kept from the strip's edge as from any edge, so no peg stands where the next cut
 * goes and no hole reaches the holes of the crossing cut. A divider parallel to the face does not meet it.
 */
function withoutDividerStrips(runtime: ManifoldToplevel, face: CrossSectionSolid, frame: SplitPlaneFrame, position: number, dividers: readonly SplitFitDivider[], created: Disposable[]) {
  // An empty face has endless bounds and nothing to keep clear of (the halves do not meet at the plane).
  if (!dividers.length || face.isEmpty()) return face;
  const dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const bounds = face.bounds();
  // How far from the frame's origin the face reaches: a strip as long as that either side of its foot crosses all of it.
  const faceReach = Math.hypot(Math.max(Math.abs(bounds.min[0]), Math.abs(bounds.max[0])), Math.max(Math.abs(bounds.min[1]), Math.abs(bounds.max[1])));
  if (!Number.isFinite(faceReach)) return face;
  const strips: [number, number][][] = [];
  for (const divider of dividers) {
    const length = Math.hypot(divider.normal[0], divider.normal[1], divider.normal[2]);
    if (!(length > 0)) continue;
    const normal = divider.normal.map((value) => value / length);
    // The divider in the face's frame: (alongU, alongV) . (a, b) = target, a line across the face.
    const alongU = dot(normal, frame.u);
    const alongV = dot(normal, frame.v);
    const across = Math.hypot(alongU, alongV);
    if (across < 1e-9) continue;
    const target = divider.position / length - position * dot(normal, frame.n);
    const [du, dv] = [alongU / across, alongV / across];
    const distance = target / across;
    // The strip is as wide as the clearance either side of the line, measured in the face, where the divider meets it slanted.
    const half = Math.max(DIVIDER_HALF_WIDTH, divider.clear / across);
    const reach = faceReach + Math.abs(distance) + 10;
    const [cu, cv] = [du * distance, dv * distance];
    const [tu, tv] = [-dv, du];
    strips.push([
      [cu - tu * reach - du * half, cv - tv * reach - dv * half],
      [cu + tu * reach - du * half, cv + tv * reach - dv * half],
      [cu + tu * reach + du * half, cv + tv * reach + dv * half],
      [cu - tu * reach + du * half, cv - tv * reach + dv * half],
    ]);
  }
  if (!strips.length) return face;
  const cutters = new runtime.CrossSection(strips, "NonZero");
  created.push(cutters);
  const parted = face.subtract(cutters);
  created.push(parted);
  return parted;
}

/** A round solid about the frame's z axis, from its profile: radius and height pairs, counter-clockwise. */
function revolved(runtime: ManifoldToplevel, profile: FramePoint[], created: Disposable[]) {
  const solid = runtime.Manifold.revolve([profile], CONNECTOR_SIDES);
  created.push(solid);
  return solid;
}

/** A hole's cutter in the frame, from the plane (z 0) into the half above it, with its chamfered mouth. */
function holeCutter(runtime: ManifoldToplevel, options: SplitConnectorOptions, created: Disposable[]) {
  const radius = connectorHoleRadius(options);
  // A hole for filament is small and stands close to the edge of a thin plate: half the chamfer keeps its mouth inside.
  const chamfer = filamentDowels(options) ? HOLE_MOUTH_CHAMFER / 2 : HOLE_MOUTH_CHAMFER;
  const mouth = radius + chamfer + CONNECTOR_OVERLAP;
  return revolved(runtime, [[0, -CONNECTOR_OVERLAP], [mouth, -CONNECTOR_OVERLAP], [radius, chamfer], [radius, options.depth], [0, options.depth]], created);
}

/**
 * A magnet's pocket in the frame, from the plane into the half above it: the pocket the magnet sits in, a narrow
 * chamfer at its mouth (less than a dowel hole's, the pocket of a small magnet is small), and below it the glue well,
 * narrower, so the magnet rests on the ledge between them (magnetPocket.ts).
 */
function magnetCutter(runtime: ManifoldToplevel, options: SplitConnectorOptions, created: Disposable[]) {
  const pocket = splitMagnetPocket(options);
  const radius = pocket.pocketDiameter / 2;
  const chamfer = Math.min(HOLE_MOUTH_CHAMFER, radius * 0.15);
  const mouth = radius + chamfer + CONNECTOR_OVERLAP;
  const profile: FramePoint[] = [[0, -CONNECTOR_OVERLAP], [mouth, -CONNECTOR_OVERLAP], [radius, chamfer], [radius, pocket.pocketDepth]];
  if (pocket.wellDepth > 0) profile.push([pocket.wellDiameter / 2, pocket.pocketDepth], [pocket.wellDiameter / 2, pocket.totalDepth]);
  profile.push([0, pocket.totalDepth]);
  return revolved(runtime, profile, created);
}

/** A plug's peg in the frame, standing up from the plane with its foot in the half below and its end chamfered. */
function plugPeg(runtime: ManifoldToplevel, options: SplitConnectorOptions, created: Disposable[]) {
  const radius = options.diameter / 2;
  const height = plugHeight(options);
  const chamfer = connectorChamfer(options.diameter);
  return revolved(runtime, [[0, -CONNECTOR_OVERLAP], [radius, -CONNECTOR_OVERLAP], [radius, height - chamfer], [radius - chamfer, height], [0, height]], created);
}

/** A loose dowel standing on z 0, chamfered at both ends. */
function dowelPin(runtime: ManifoldToplevel, options: SplitConnectorOptions, created: Disposable[]) {
  const radius = options.diameter / 2;
  const length = dowelLength(options);
  const chamfer = connectorChamfer(options.diameter);
  return revolved(runtime, [[0, 0], [radius - chamfer, 0], [radius, chamfer], [radius, length - chamfer], [radius - chamfer, length], [0, length]], created);
}

function unionOf(runtime: ManifoldToplevel, solids: ManifoldSolid[], created: Disposable[]) {
  if (solids.length === 1) return solids[0];
  const union = runtime.Manifold.union(solids);
  created.push(union);
  return union;
}

/**
 * How far a cut's connectors may reach into each half along the normal, mm (Infinity: as far as the half goes).
 * `keepSides` holds a dovetail's tongues on the half on the minus side (planSplitDovetails): Split to fit counts each
 * piece's length with them there (splitFit.ts).
 */
export type SplitConnectorRoom = { above: number; below: number; keepSides?: boolean };

/**
 * The room for the connectors of the cut at `position` when the body is cut into pieces at all of `positions` (parallel
 * planes, Discussion #2244): half the way to the next plane on either side, so the holes, grooves and recesses of two
 * neighbouring cuts never reach into each other or through the next plane, and the preview, planning each plane on the
 * whole body, finds what the split finds cutting the pieces one by one (Antigravity round 30, 6).
 */
export function splitConnectorRoom(position: number, positions: readonly number[]): SplitConnectorRoom {
  let above = Infinity;
  let below = Infinity;
  for (const other of positions) {
    const gap = other - position;
    if (gap > 1e-9) above = Math.min(above, gap / 2);
    else if (gap < -1e-9) below = Math.min(below, -gap / 2);
  }
  return { above, below };
}

/** A half cut back to its room: what lies further from the plane than `reach` along `towards` (+1 above, -1 below) is dropped. */
function halfWithinRoom(half: ManifoldSolid, normal: readonly [number, number, number], position: number, reach: number, towards: 1 | -1, created: Disposable[]) {
  if (!Number.isFinite(reach)) return half;
  const length = Math.hypot(normal[0], normal[1], normal[2]) || 1;
  const away: [number, number, number] = [(-towards * normal[0]) / length, (-towards * normal[1]) / length, (-towards * normal[2]) / length];
  // Keeps the side `away` points to: towards * (n . x) <= towards * position + reach.
  const trimmed = half.trimByPlane(away, -(towards * position + reach));
  created.push(trimmed);
  return trimmed;
}

/**
 * Where the connectors go on the cut face of these two halves (splitConnectors.ts), with those left out where a half is
 * too thin for its hole: a hole, a little wall beside it and a skin below its floor must lie in the half. A plug's peg
 * stands out of its half and needs only the face. With `room` (a cut into several pieces) a half counts only as far as
 * its room reaches. With `dividers` (Split to fit, splitFit.ts) the face is parted where the crossing cuts will go, and
 * the connectors keep clear of them. Spots set by hand (`options.spots`, Discussion #2695) put the connectors of the piece
 * they lie on there, each still checked for room in its half; Split to fit leaves them aside, its planes are the plate's.
 */
export function planSplitConnectors(runtime: ManifoldToplevel, wholePositive: ManifoldSolid, wholeNegative: ManifoldSolid, normal: readonly [number, number, number], position: number, options: SplitConnectorOptions, created: Disposable[], room?: SplitConnectorRoom, dividers?: readonly SplitFitDivider[]): SplitConnectorPlan {
  const frame = splitPlaneFrame(normal);
  const pieces = splitCutFacePieces(runtime, wholePositive, wholeNegative, frame, position, created, dividers);
  // Plugs, dovetails and lips go into the half above only: the neighbouring cut's peg, tongue or lip stands out of
  // the same slice instead of into it, so this cut's recess may take the slice all the way, not half (round 31).
  const oneSided = options.kind === "plugs" || options.kind === "dovetail" || options.kind === "lip" || options.kind === "snaps";
  const positive = room ? halfWithinRoom(wholePositive, normal, position, oneSided ? room.above * 2 : room.above, 1, created) : wholePositive;
  const negative = room ? halfWithinRoom(wholeNegative, normal, position, room.below, -1, created) : wholeNegative;
  const handSpots = dividers?.length ? [] : splitSpotsOnPlane(options.spots ?? [], frame, position, room);
  if (options.kind === "dovetail") return planSplitDovetails(runtime, positive, negative, frame, position, pieces, options, created, room, handSpots);
  if (options.kind === "lip") return planSplitLips(runtime, positive, frame, position, pieces, options, created);
  if (options.kind === "teeth") return planSplitTeeth(runtime, positive, negative, frame, position, pieces, options, created);
  const magnets = options.kind === "magnets";
  const basePlacement = connectorPlacement(options);
  const toFrame = toSplitFrame(frame);
  // A magnet's pocket must lie in its half with a wall beside it and a skin below; its glue well may open into a hollow.
  const pocket = magnets ? splitMagnetPocket(options) : null;
  // A filament dowel keeps less: the room it was placed with on the cut face, all the way down (Discussion #1986).
  const probeRadius = filamentDowels(options) ? filamentDowelEdgeMargin() : (pocket ? pocket.pocketDiameter / 2 : connectorHoleRadius(options)) + HOLE_SIDE_WALL;
  // Grip fins run one way on the whole face: up it when it stands, its long way otherwise.
  const snaps = options.kind === "snaps" ? { angle: snapFinAngle(frame, pieces), upright: snapUprightAngle(frame) !== null } : null;
  const probeLength = (snaps ? snapFinMeasures(options).slotDepth : pocket ? pocket.pocketDepth : options.depth) + CONNECTOR_FLOOR_SKIN;
  const probe = snaps ? snapSlotProbe(runtime, options, snaps.angle, probeLength, created) : runtime.Manifold.cylinder(probeLength, probeRadius, probeRadius, CONNECTOR_SIDES);
  if (!snaps) created.push(probe);
  const placeOn = (rings: readonly SectionRing[], avoid?: Array<{ x: number; y: number }>) => snaps
    ? placeSnapsOnPiece(rings, { ...options, ...(avoid ? { avoid } : {}) }, snaps.angle)
    : placeConnectorsOnPiece(rings, avoid ? { ...basePlacement, avoid, avoidRadius: probeRadius * 3 } : basePlacement);
  const placeAt = (rings: readonly SectionRing[], own: ReadonlyArray<[number, number]>) => snaps
    ? placeSnapsAtSpots(rings, own, options, snaps.angle)
    : placeConnectorsAtSpots(rings, own, basePlacement);
  const framedPositive = positive.transform(toFrame);
  created.push(framedPositive);
  const framedNegative = negative.transform(toFrame);
  created.push(framedNegative);
  // A half that does not reach far enough from the plane holds no probe, whatever the spot: no boolean needed to see it.
  const reaches = (framed: ManifoldSolid, upward: boolean) => {
    const box = framed.boundingBox();
    return upward ? box.max[2] - (position + SECTION_STEP) >= PROBE_INSIDE * probeLength - 1e-3 : position - SECTION_STEP - box.min[2] >= PROBE_INSIDE * probeLength - 1e-3;
  };
  // A snap's slot cavity and dimples are asked for on their own as well, in the half with the slot.
  const dimples = snaps ? snapDimpleProbe(runtime, options, snaps.angle, created) : null;
  const slotBody = snaps ? snapSlotBodyProbe(runtime, options, snaps.angle, created) : null;
  const fits = (framed: ManifoldSolid, upward: boolean, spots: ReadonlyArray<readonly [number, number]>) => {
    if (!spots.length) return [];
    if (!reaches(framed, upward)) return spots.map(() => false);
    const probes = spots.map(([a, b]) => {
      const placedProbe = probe.translate([a, b, upward ? position + SECTION_STEP : position - SECTION_STEP - probeLength]);
      created.push(placedProbe);
      return placedProbe;
    });
    const inside = framed.intersect(unionOf(runtime, probes, created));
    created.push(inside);
    return probes.map((each, index) => {
      const kept = inside.intersect(each);
      created.push(kept);
      if (kept.volume() < PROBE_INSIDE * each.volume()) return false;
      if (!upward) return true;
      if (slotBody) {
        const body = slotBody.translate([spots[index][0], spots[index][1], position]);
        created.push(body);
        const heldBody = framed.intersect(body);
        created.push(heldBody);
        if (body.volume() - heldBody.volume() > SNAP_SLOT_OUTSIDE_MAX) return false;
      }
      if (!dimples) return true;
      const room = dimples.translate([spots[index][0], spots[index][1], position]);
      created.push(room);
      const held = framed.intersect(room);
      created.push(held);
      return held.volume() >= SNAP_DIMPLE_INSIDE * room.volume();
    });
  };
  const bothHalves = options.kind === "dowels" || magnets;
  const points: Array<[number, number]> = [];
  let tooSmall = 0;
  let tooThin = 0;
  const ordered = orderedPieces(pieces);
  // A half too short for the probe anywhere leaves nothing to try again: no retries then (Discussion #2609, round 2).
  const canReach = reaches(framedPositive, true) && (!bothHalves || reaches(framedNegative, false));
  // Piece by piece: where a connector does not fit its half, the next try spreads them over the spots that do, and the best
  // try is kept (Discussion #2609: two dowels side by side where both halves are thick, not one above the other with the
  // upper one in a thin place). A piece whose connectors all fit is not touched by what happens on another.
  let spotsOnFace = 0;
  let spotsWithoutRoom = 0;
  for (const rings of ordered) {
    const own = spotsOnPiece(rings, handSpots);
    if (own.length) {
      // Set by hand: only where they were set, each kept where its half has room for it (Discussion #2695).
      const asked = placeAt(rings, own);
      spotsOnFace += own.length;
      spotsWithoutRoom += own.length - asked.length;
      if (!asked.length) continue;
      if (!canReach) {
        tooThin += asked.length;
        continue;
      }
      const above = fits(framedPositive, true, asked);
      const below = bothHalves ? fits(framedNegative, false, asked) : above.map(() => true);
      const kept = asked.filter((_, index) => above[index] && below[index]);
      points.push(...kept);
      tooThin += asked.length - kept.length;
      continue;
    }
    let spots = placeOn(rings);
    if (!spots.length) {
      tooSmall += 1;
      continue;
    }
    const asked = spots.length;
    if (!canReach) {
      tooThin += asked;
      continue;
    }
    const avoid: Array<{ x: number; y: number }> = [];
    let best: Array<[number, number]> = [];
    for (let round = 0; round < 8 && spots.length; round += 1) {
      const above = fits(framedPositive, true, spots);
      const below = bothHalves ? fits(framedNegative, false, spots) : above.map(() => true);
      const kept = spots.filter((_, index) => above[index] && below[index]);
      if (kept.length > best.length) best = kept;
      if (kept.length === spots.length || best.length >= asked) break;
      spots.forEach(([x, y], index) => {
        if (!(above[index] && below[index])) avoid.push({ x, y });
      });
      spots = placeOn(rings, avoid);
    }
    points.push(...best);
    tooThin += asked - best.length;
  }
  return {
    frame,
    position,
    points,
    tongues: [],
    ...(snaps ? { snaps } : {}),
    tally: { placed: points.length, faces: ordered.length, tooSmall, tooThin, ...(options.spots?.length ? { spotsOnFace, spotsWithoutRoom } : {}) },
  };
}

/** How far a bump's cap reaches into its fin, and a dimple's into the slot, so no skin is left between them, in mm. */
const SNAP_BUMP_SINK = 0.05;

/** A ball for a bump or its dimple, turned with the fins so that a corner of its mesh is the bump's top: its height is then exact whichever way the fins run. */
function snapBall(runtime: ManifoldToplevel, radius: number, angle: number, created: Disposable[]) {
  const ball = runtime.Manifold.sphere(radius, CONNECTOR_SIDES);
  created.push(ball);
  const turned = ball.rotate([0, 0, angle]);
  created.push(turned);
  return turned;
}

/** A point `s` along and `t` across grip fins running `angle`, `z` above the frame's origin plane, about the frame's origin. */
function snapPoint(angle: number, s: number, t: number, z: number): [number, number, number] {
  const [a, b] = fromTongues(angle, s, t);
  return [a, b, z];
}

/**
 * The room a snap's slot needs in its half, about the origin, from z 0 up: the slot, its dimples, a wall beside them and
 * a skin over its floor, narrowing along the fins as the slot does. The fins press outwards on the slot's walls, so the
 * wall beside a dimple is kept whole, not the thin one a loose dowel's hole may have.
 */
function snapSlotProbe(runtime: ManifoldToplevel, options: SplitConnectorOptions, angle: number, length: number, created: Disposable[]) {
  const measures = snapFinMeasures(options);
  const halfT = measures.slotWidth / 2 + measures.dimpleReach + HOLE_SIDE_WALL;
  const foot = measures.slotLength / 2 + HOLE_SIDE_WALL;
  const top = Math.max(SNAP_TIP / 2, foot - length);
  const probe = runtime.Manifold.hull([foot, -foot].flatMap((s) => [halfT, -halfT].map((t) => snapPoint(angle, s, t, 0)))
    .concat([top, -top].flatMap((s) => [halfT, -halfT].map((t) => snapPoint(angle, s, t, length)))));
  created.push(probe);
  return probe;
}

/**
 * The room a snap's two dimples need in its half, about the origin, z from the cut face: each dimple with the wall
 * beside it and round it. Asked for apart from the slot's room and almost to the last cubic millimetre
 * (SNAP_DIMPLE_INSIDE): a dimple is so small beside its slot that a hollow could take all of it within the share the
 * slot's room may lie outside the half.
 */
function snapDimpleProbe(runtime: ManifoldToplevel, options: SplitConnectorOptions, angle: number, created: Disposable[]) {
  const measures = snapFinMeasures(options);
  const round = measures.dimpleEdge + HOLE_SIDE_WALL;
  const middle = measures.bumpAt + measures.seat;
  const boxes = [1, -1].map((side) => {
    const from = (side * measures.slotWidth) / 2;
    const to = from + side * (measures.dimpleReach + HOLE_SIDE_WALL);
    const box = runtime.Manifold.hull([from, to].flatMap((t) => [round, -round].flatMap((s) => [middle - round, middle + round].map((z) => snapPoint(angle, s, t, z)))));
    created.push(box);
    return box;
  });
  return unionOf(runtime, boxes, created);
}

/** The share of a dimple's room that must lie in the half (snapDimpleProbe). */
const SNAP_DIMPLE_INSIDE = 0.999;

/** Most of a snap's actual slot cavity that may lie outside the half (mm³): prevents a deep tapered tip from breaching a channel or wall within snapSlotProbe's 1 % volume tolerance. */
const SNAP_SLOT_OUTSIDE_MAX = 1e-3;

/** The actual slot cavity above the cut face (SECTION_STEP to slotDepth), checked on its own so no channel or stepped wall behind the tip can be breached by snapSlotCutter. */
function snapSlotBodyProbe(runtime: ManifoldToplevel, options: SplitConnectorOptions, angle: number, created: Disposable[]) {
  const measures = snapFinMeasures(options);
  const halfT = measures.slotWidth / 2;
  const mouth = measures.slotLength / 2;
  const startS = mouth - SECTION_STEP;
  const floor = mouth - measures.slotDepth;
  const body = runtime.Manifold.hull([halfT, -halfT].flatMap((t) => [
    snapPoint(angle, startS, t, SECTION_STEP), snapPoint(angle, -startS, t, SECTION_STEP),
    snapPoint(angle, floor, t, measures.slotDepth), snapPoint(angle, -floor, t, measures.slotDepth),
  ]));
  created.push(body);
  return body;
}

/**
 * One snap's two fins about the origin, standing up from z 0 with their foot in the half below: each a trapezoid along
 * the fins, a gusset at its root on both sides, and a bump on its outer side - the cap of a ball that stands out of it.
 */
function snapFins(runtime: ManifoldToplevel, options: SplitConnectorOptions, angle: number, created: Disposable[]) {
  const measures = snapFinMeasures(options);
  const footHalf = measures.foot / 2;
  const [acrossA, acrossB] = fromTongues(angle, 0, 1);
  const parts: ManifoldSolid[] = [];
  for (const side of [1, -1]) {
    const outer = (side * measures.width) / 2;
    const inner = outer - side * measures.thickness;
    // The fin: its foot carries the slopes on down into its own half, so the hull stays the trapezoid.
    const fin = runtime.Manifold.hull([outer, inner].flatMap((t) => [
      snapPoint(angle, footHalf + CONNECTOR_OVERLAP, t, -CONNECTOR_OVERLAP), snapPoint(angle, -footHalf - CONNECTOR_OVERLAP, t, -CONNECTOR_OVERLAP),
      snapPoint(angle, SNAP_TIP / 2, t, measures.depth), snapPoint(angle, -SNAP_TIP / 2, t, measures.depth),
    ]));
    created.push(fin);
    parts.push(fin);
    // The gussets at the root, where a fin breaks first: within the slot's mouth chamfer outside, in the gap inside.
    const gusset = Math.min(SNAP_ROOT_GUSSET, (measures.gap - 0.2) / 2);
    const wide = [outer + side * gusset, inner - side * gusset];
    const root = runtime.Manifold.hull([
      ...wide.flatMap((t) => [snapPoint(angle, footHalf + CONNECTOR_OVERLAP, t, -CONNECTOR_OVERLAP), snapPoint(angle, -footHalf - CONNECTOR_OVERLAP, t, -CONNECTOR_OVERLAP), snapPoint(angle, footHalf, t, 0), snapPoint(angle, -footHalf, t, 0)]),
      ...[outer, inner].flatMap((t) => [snapPoint(angle, footHalf - gusset, t, gusset), snapPoint(angle, -footHalf + gusset, t, gusset)]),
    ]);
    created.push(root);
    parts.push(root);
    // The bump: a ball whose cap stands the bump's height out of the fin's outer side, the rest of it cut away.
    const placed = snapBall(runtime, measures.bumpSphere, angle, created)
      .translate(snapPoint(angle, 0, outer + side * (measures.bumpHeight - measures.bumpSphere), measures.bumpAt));
    created.push(placed);
    const cap = placed.trimByPlane([side * acrossA, side * acrossB, 0], Math.abs(outer) - SNAP_BUMP_SINK);
    created.push(cap);
    parts.push(cap);
  }
  return unionOf(runtime, parts, created);
}

/**
 * One snap's slot about the origin, from the plane (z 0) into the half above: as long as the fins' foot at the mouth and
 * narrowing with them, a chamfer along its mouth that leads the fins in, and a dimple in each wall for a fin's bump.
 */
function snapSlotCutter(runtime: ManifoldToplevel, options: SplitConnectorOptions, angle: number, created: Disposable[]) {
  const measures = snapFinMeasures(options);
  const halfT = measures.slotWidth / 2;
  const mouth = measures.slotLength / 2;
  const floor = mouth - measures.slotDepth;
  const [acrossA, acrossB] = fromTongues(angle, 0, 1);
  const slot = runtime.Manifold.hull([halfT, -halfT].flatMap((t) => [
    snapPoint(angle, mouth + CONNECTOR_OVERLAP, t, -CONNECTOR_OVERLAP), snapPoint(angle, -mouth - CONNECTOR_OVERLAP, t, -CONNECTOR_OVERLAP),
    snapPoint(angle, floor, t, measures.slotDepth), snapPoint(angle, -floor, t, measures.slotDepth),
  ]));
  created.push(slot);
  const wideT = halfT + SNAP_MOUTH_CHAMFER + CONNECTOR_OVERLAP;
  const lead = runtime.Manifold.hull([
    ...[wideT, -wideT].flatMap((t) => [snapPoint(angle, mouth + CONNECTOR_OVERLAP, t, -CONNECTOR_OVERLAP), snapPoint(angle, -mouth - CONNECTOR_OVERLAP, t, -CONNECTOR_OVERLAP)]),
    ...[halfT, -halfT].flatMap((t) => [snapPoint(angle, mouth - SNAP_MOUTH_CHAMFER, t, SNAP_MOUTH_CHAMFER), snapPoint(angle, -mouth + SNAP_MOUTH_CHAMFER, t, SNAP_MOUTH_CHAMFER)]),
  ]);
  created.push(lead);
  const parts: ManifoldSolid[] = [slot, lead];
  // The dimples: the bumps' balls, a little larger and deeper in the slot by the seat, where they reach past its walls. A
  // bump so comes to rest on its dimple's edge towards the mouth, the fin still bent by the preload (snapFinMeasures).
  for (const side of [1, -1]) {
    const outer = (side * measures.width) / 2;
    const placed = snapBall(runtime, measures.dimpleSphere, angle, created)
      .translate(snapPoint(angle, 0, outer + side * (measures.bumpHeight - measures.bumpSphere), measures.bumpAt + measures.seat));
    created.push(placed);
    const cap = placed.trimByPlane([side * acrossA, side * acrossB, 0], Math.abs(outer) + measures.clearance - SNAP_BUMP_SINK);
    created.push(cap);
    parts.push(cap);
  }
  return unionOf(runtime, parts, created);
}

/*
 * A lip (Discussion #2181) is made from the cut face itself: the holes of a piece are its bore, and the ring lies
 * between the bore and an outline `width` further out. On the half named with a minus it stands out of the cut face,
 * with a step at its tip that leads it in; the other half gets the recess, wider by the clearance, deeper by the end
 * play, with a wider mouth. Inside the bore nothing changes. A piece without a hole has no lip.
 */

/** How far a miter's corner may reach out, in offsets: a sharp corner of a box stays sharp, a needle's does not run off. */
const LIP_MITER = 2;
/** The step at a lip's tip and at its recess's mouth, in mm: how far in and how deep. */
const LIP_LEAD = 0.3;
const LIP_LEAD_DEPTH = 0.4;
/** Corners of a grown outline closer to its line than this are dropped, in mm. */
const LIP_OUTLINE_TOLERANCE = 0.002;
/** How far the recess reaches into the empty bore, in mm, so no skin is left standing between them. */
const LIP_BORE_OVERLAP = 0.01;
/** The thinnest wall is looked for up to this, in mm: far more than any lip is wide. */
const LIP_WALL_SEARCH = 2 * MAX_LIP_WIDTH + 2;
/** How far apart (mm) the plus half is sliced along the recess depth to check that the outer wall stays thick enough. */
const LIP_WALL_SAMPLE_STEP = 1;
/** Maximum number of vertex-derived sample heights added inside the recess band so preview stays fast on fine meshes. */
const LIP_MAX_VERTEX_SAMPLES = 32;
/** Minimum gap (mm) between two distinct vertex Z levels considered separate. */
const LIP_Z_BUCKET = 1e-3;
/** Precision (mm) when rounding an automatically shallowed lip depth down so it stays within the safe range. */
const LIP_DEPTH_STEP = 0.1;
/** With automatic lip width, prefer keeping at least this lip width (mm) down to PREFERRED_AUTO_LIP_DEPTH before thinning further. */
const PREFERRED_AUTO_LIP_WIDTH = 1.2;
const PREFERRED_AUTO_LIP_DEPTH = 3;
/** Minimum dot product between an outward bore ray and a slice edge's outward normal for an exit to count as an outer wall rather than an opening's side wall (~53°, so square-tube 45° miter corners at ~0.71 still count). */
const LIP_OPEN_EXIT_DOT_MIN = 0.6;

const ringArea = (ring: SectionRing) => ring.reduce((sum, [x, y], index) => {
  const [nx, ny] = ring[(index + 1) % ring.length];
  return sum + x * ny - nx * y;
}, 0) / 2;

type CrossSectionSolid = InstanceType<ManifoldToplevel["CrossSection"]>;
type BoreRay = { origin: readonly [number, number]; dir: FramePoint };

/** Whether `grown` lies wholly inside `against` (up to sliver tolerance). */
function staysInsideSection(grown: CrossSectionSolid, against: CrossSectionSolid) {
  const past = grown.subtract(against);
  try {
    return past.area() <= 1e-4;
  } finally {
    past.delete();
  }
}

/**
 * The thinnest wall of a piece round its bore, in mm, up to LIP_WALL_SEARCH: how far the bore's outline can move out
 * before it passes `around`.
 */
function thinnestWallBetween(around: CrossSectionSolid, inner: CrossSectionSolid) {
  const stays = (distance: number) => {
    const grown = inner.offset(distance, "Miter", LIP_MITER);
    try {
      return staysInsideSection(grown, around);
    } finally {
      grown.delete();
    }
  };
  let low = 0;
  let high = LIP_WALL_SEARCH;
  if (stays(high)) return high;
  for (let step = 0; step < 18; step += 1) {
    const middle = (low + high) / 2;
    if (stays(middle)) low = middle;
    else high = middle;
  }
  return low;
}

/**
 * Outward rays from each CCW bore ring, parameterized directly in offset-distance mm: unit normals along edges and
 * miter bisectors at sharp convex corners. Used only on slices where a through-opening (window, hole, slot) opens the
 * ring so `inner` is no longer enclosed by the filled outer polygon.
 */
function boreOutwardRays(bore: SectionRing[]): BoreRay[][] {
  return bore.map((ring) => {
    const rays: BoreRay[] = [];
    const count = ring.length;
    if (count < 3) return rays;
    const edgeNormals: FramePoint[] = [];
    for (let index = 0; index < count; index += 1) {
      const [ax, ay] = ring[index];
      const [bx, by] = ring[(index + 1) % count];
      const dx = bx - ax;
      const dy = by - ay;
      const len = Math.hypot(dx, dy);
      if (len < 1e-6) {
        edgeNormals.push([0, 0]);
        continue;
      }
      const nx = dy / len;
      const ny = -dx / len;
      edgeNormals.push([nx, ny]);
      const segments = Math.max(1, Math.ceil(len / 1.0));
      for (let step = 0; step < segments; step += 1) {
        const frac = (step + 0.5) / segments;
        rays.push({ origin: [ax + dx * frac, ay + dy * frac], dir: [nx, ny] });
      }
    }
    for (let index = 0; index < count; index += 1) {
      const prev = edgeNormals[(index + count - 1) % count];
      const next = edgeNormals[index];
      if ((prev[0] === 0 && prev[1] === 0) || (next[0] === 0 && next[1] === 0)) continue;
      const dot = prev[0] * next[0] + prev[1] * next[1];
      const cross = prev[0] * next[1] - prev[1] * next[0];
      if (cross > 1e-3 && dot < 0.99) {
        const denom = 1 + dot;
        if (denom > 1e-6) {
          let mx = (prev[0] + next[0]) / denom;
          let my = (prev[1] + next[1]) / denom;
          const mLen = Math.hypot(mx, my);
          if (mLen > LIP_MITER) {
            mx = (mx / mLen) * LIP_MITER;
            my = (my / mLen) * LIP_MITER;
          }
          rays.push({ origin: ring[index], dir: [mx, my] });
        }
      }
    }
    return rays;
  });
}

/**
 * Thinnest wall remaining on a slice with a through-opening. Rays that pass through an opening (no solid wall in
 * `[0, maxSearch]`, or exiting through an opening's side wall rather than an outward-facing outer edge) are ignored;
 * if any bore ring has no outward outer-wall hit on any ray (e.g. roof or shrunk inside bore), returns 0.
 */
function openSliceWallThickness(rings: SectionRing[], rayGroups: BoreRay[][], maxSearch: number): number {
  if (rings.length === 0) return 0;
  let thinnest = maxSearch;
  const hits: { t: number; dot: number }[] = [];
  for (const rays of rayGroups) {
    let solidRays = 0;
    for (const { origin: [px, py], dir: [vx, vy] } of rays) {
      const dirLenSq = vx * vx + vy * vy;
      const dirLen = Math.sqrt(dirLenSq);
      hits.length = 0;
      for (const ring of rings) {
        const count = ring.length;
        for (let index = 0; index < count; index += 1) {
          const [ax, ay] = ring[index];
          const [bx, by] = ring[(index + 1) % count];
          const ca = vx * (ay - py) - vy * (ax - px);
          const cb = vx * (by - py) - vy * (bx - px);
          if ((ca <= 0 && cb > 0) || (cb <= 0 && ca > 0)) {
            const dx = bx - ax;
            const dy = by - ay;
            const edgeLen = Math.hypot(dx, dy);
            const frac = ca / (ca - cb);
            const ix = ax + frac * dx - px;
            const iy = ay + frac * dy - py;
            hits.push({
              t: (ix * vx + iy * vy) / dirLenSq,
              dot: edgeLen > 0 && dirLen > 0 ? (cb - ca) / (dirLen * edgeLen) : 0,
            });
          }
        }
      }
      if (hits.length < 2) continue;
      hits.sort((a, b) => a.t - b.t);
      let found: number | null = null;
      for (let index = 0; index + 1 < hits.length; index += 2) {
        const start = hits[index].t;
        const exit = hits[index + 1];
        if (exit.t <= 1e-4) continue;
        if (start >= maxSearch) break;
        if (exit.t - Math.max(0, start) <= 1e-4) continue;
        // Exits through an opening's side wall face sideways relative to the ray, not outward like an outer wall.
        if (exit.dot >= LIP_OPEN_EXIT_DOT_MIN) found = exit.t;
        break;
      }
      if (found === null) continue;
      solidRays += 1;
      if (found < thinnest) thinnest = found;
    }
    if (solidRays === 0) return 0;
  }
  return thinnest;
}

/**
 * Candidate sample heights (offset above `position`) inside `(SECTION_STEP, maxBand)`. Combines the 1 mm baseline grid
 * with vertex heights and midpoints between consecutive vertex heights so narrow grooves cannot slip between slices,
 * while capping vertex-derived samples on fine meshes so preview stays responsive.
 */
function lipBandOffsets(framed: ManifoldSolid, position: number, maxBand: number): number[] {
  const result = new Set<number>();
  const add = (offset: number) => {
    if (offset > SECTION_STEP + 1e-4 && offset < maxBand - 1e-4) {
      result.add(Math.round(offset * 1000) / 1000);
    }
  };
  if (maxBand <= SECTION_STEP + 1e-4) return [];
  const gridSteps = Math.max(1, Math.ceil((maxBand - SECTION_STEP) / LIP_WALL_SAMPLE_STEP));
  for (let index = 1; index < gridSteps; index += 1) {
    add(SECTION_STEP + ((maxBand - SECTION_STEP) * index) / gridSteps);
  }
  const mesh = framed.getMesh();
  const rawLevels: number[] = [];
  try {
    const { vertProperties, numProp } = mesh;
    const minZ = position + SECTION_STEP;
    const maxZ = position + maxBand;
    for (let index = 2; index < vertProperties.length; index += numProp) {
      const z = vertProperties[index];
      if (z >= minZ - LIP_Z_BUCKET && z <= maxZ + LIP_Z_BUCKET) {
        rawLevels.push(z - position);
      }
    }
  } finally {
    (mesh as { delete?: () => void }).delete?.();
  }
  if (rawLevels.length > 0) {
    rawLevels.sort((a, b) => a - b);
    const levels: number[] = [];
    for (const level of rawLevels) {
      if (levels.length === 0 || level - levels[levels.length - 1] > LIP_Z_BUCKET) {
        levels.push(level);
      }
    }
    const candidates: number[] = [];
    let previous = SECTION_STEP;
    for (const level of levels) {
      if (level > previous + LIP_Z_BUCKET) candidates.push((previous + level) / 2);
      if (level > SECTION_STEP + LIP_Z_BUCKET && level < maxBand - LIP_Z_BUCKET) candidates.push(level);
      previous = Math.max(previous, level);
    }
    if (maxBand > previous + LIP_Z_BUCKET) candidates.push((previous + maxBand) / 2);

    if (candidates.length <= LIP_MAX_VERTEX_SAMPLES) {
      for (const offset of candidates) add(offset);
    } else {
      // Uniformly cover the band in Z so dense vertex clusters cannot starve other heights.
      const span = maxBand - SECTION_STEP;
      for (let bin = 0; bin < LIP_MAX_VERTEX_SAMPLES; bin += 1) {
        const target = SECTION_STEP + ((bin + 0.5) * span) / LIP_MAX_VERTEX_SAMPLES;
        let low = 0;
        let high = candidates.length - 1;
        while (low < high) {
          const mid = (low + high) >> 1;
          if (candidates[mid] < target) low = mid + 1;
          else high = mid;
        }
        const pick = low > 0 && Math.abs(candidates[low - 1] - target) < Math.abs(candidates[low] - target) ? candidates[low - 1] : candidates[low];
        add(pick);
      }
    }
  }
  return [...result].sort((a, b) => a - b);
}

/** Largest depth in `[minDepth, maxDepth]` (rounded down to `LIP_DEPTH_STEP`) for which `fits` holds, or null. */
function searchMaxLipDepth(minDepth: number, maxDepth: number, fits: (depth: number) => boolean): number | null {
  if (fits(maxDepth)) return maxDepth;
  if (maxDepth <= minDepth + 1e-9 || !fits(minDepth)) return null;
  let low = minDepth;
  let high = maxDepth;
  for (let step = 0; step < 10; step += 1) {
    const middle = (low + high) / 2;
    if (fits(middle)) low = middle;
    else high = middle;
  }
  let rounded = Math.max(minDepth, Math.floor(low / LIP_DEPTH_STEP + 1e-9) * LIP_DEPTH_STEP);
  const nextStep = Math.round((rounded + LIP_DEPTH_STEP) * 10) / 10;
  if (nextStep <= maxDepth + 1e-9 && fits(nextStep)) rounded = nextStep;
  return Math.round(rounded * 10) / 10;
}

function planSplitLips(runtime: ManifoldToplevel, positive: ManifoldSolid, frame: SplitPlaneFrame, position: number, pieces: SectionRing[][], options: SplitConnectorOptions, created: Disposable[]): SplitConnectorPlan {
  const framed = positive.transform(toSplitFrame(frame));
  created.push(framed);
  const reach = framed.boundingBox().max[2] - position;
  const bandOffsets = lipBandOffsets(framed, position, Math.min(reach, options.depth + CONNECTOR_FLOOR_SKIN));
  const sideOffsetsFor = (depth: number) => {
    const offsets = [depth];
    for (let index = bandOffsets.length - 1; index >= 0; index -= 1) {
      const offset = bandOffsets[index];
      if (offset > SECTION_STEP + 1e-4 && offset < depth - 1e-4) offsets.push(offset);
    }
    offsets.push(SECTION_STEP);
    return offsets;
  };
  const floorOffsetsFor = (depth: number) => {
    const top = Math.max(depth, depth + CONNECTOR_FLOOR_SKIN - SECTION_STEP);
    const offsets = [top];
    for (let index = bandOffsets.length - 1; index >= 0; index -= 1) {
      const offset = bandOffsets[index];
      if (offset > depth + 1e-4 && offset < top - 1e-4) offsets.push(offset);
    }
    offsets.push(depth + CONNECTOR_FLOOR_SKIN / 2);
    return offsets;
  };
  // Filled outer silhouette of the plus half at height `z` (holes ignored so an expanding bore never masks the outer wall).
  const outerCache = new Map<number, { section: CrossSectionSolid; rings: SectionRing[] }>();
  const outerAt = (z: number) => {
    const key = Math.round(z * 1000);
    const cached = outerCache.get(key);
    if (cached) return cached;
    const slice = framed.slice(z);
    let rings: SectionRing[];
    let section: CrossSectionSolid;
    try {
      rings = (slice.toPolygons() as SectionRing[]).filter((ring) => ringArea(ring) > 0);
      section = new runtime.CrossSection(rings as [number, number][][], "Positive");
    } finally {
      slice.delete();
    }
    created.push(section);
    const entry = { section, rings };
    outerCache.set(key, entry);
    return entry;
  };
  const lips: SplitLip[] = [];
  let tooSmall = 0;
  let tooThin = 0;
  let shallowest: number | undefined;
  const minWidth = options.lipWidth > 0 ? options.lipWidth : MIN_LIP_WIDTH;
  for (const rings of pieces) {
    const outer = rings.find((ring) => ringArea(ring) > 0);
    // A hole runs the other way round than its piece; turned about it is the outline of the bore.
    const bore = rings.filter((ring) => ringArea(ring) < 0).map((ring) => [...ring].reverse() as unknown as SectionRing);
    if (!outer || !bore.length) {
      tooSmall += 1;
      continue;
    }
    const around = new runtime.CrossSection([outer as [number, number][]], "Positive");
    created.push(around);
    const inner = new runtime.CrossSection(bore as [number, number][][], "Positive");
    created.push(inner);
    const cutFaceWall = thinnestWallBetween(around, inner);
    const cutFaceWidth = lipWidthFor(cutFaceWall, options);
    if (cutFaceWidth === null) {
      tooSmall += 1;
      continue;
    }
    let rayGroups: BoreRay[][] | null = null;
    const openWallCache = new Map<number, number>();
    const openWallAt = (z: number, entry: { rings: SectionRing[] }) => {
      const key = Math.round(z * 1000);
      const cached = openWallCache.get(key);
      if (cached !== undefined) return cached;
      if (!rayGroups) rayGroups = boreOutwardRays(bore);
      const measured = openSliceWallThickness(entry.rings, rayGroups, cutFaceWall);
      openWallCache.set(key, measured);
      return measured;
    };
    const sliceFits = (z: number, requiredWall: number, requiredGrown: CrossSectionSolid) => {
      const entry = outerAt(z);
      if (staysInsideSection(requiredGrown, entry.section)) return true;
      // Closed ring without a through-opening: the outer wall truly narrowed past `requiredGrown`.
      if (staysInsideSection(inner, entry.section)) return false;
      // Open slice (window/hole/slot through the wall, or roof/shrunk): ignore openings and measure remaining wall.
      return openWallAt(z, entry) >= requiredWall - 1e-4;
    };
    const makeFits = (sideWall: number, floorWall: number) => {
      const sideGrown = inner.offset(sideWall, "Miter", LIP_MITER);
      created.push(sideGrown);
      const floorGrown = inner.offset(floorWall, "Miter", LIP_MITER);
      created.push(floorGrown);
      return (depth: number) => {
        if (depth + CONNECTOR_FLOOR_SKIN > reach + 1e-6) return false;
        for (const offset of sideOffsetsFor(depth)) {
          if (!sliceFits(position + offset, sideWall, sideGrown)) return false;
        }
        for (const offset of floorOffsetsFor(depth)) {
          if (!sliceFits(position + offset, floorWall, floorGrown)) return false;
        }
        return true;
      };
    };

    const widthAtDepth = (depth: number) => {
      let sideEnvelope = around;
      let openSideWall = cutFaceWall;
      for (const offset of sideOffsetsFor(depth)) {
        const z = position + offset;
        const entry = outerAt(z);
        if (staysInsideSection(sideEnvelope, entry.section)) continue;
        if (staysInsideSection(inner, entry.section)) {
          sideEnvelope = sideEnvelope.intersect(entry.section);
          created.push(sideEnvelope);
        } else {
          openSideWall = Math.min(openSideWall, openWallAt(z, entry));
        }
      }
      const closedSideWall = sideEnvelope === around ? cutFaceWall : thinnestWallBetween(sideEnvelope, inner);
      const wallSide = Math.min(closedSideWall, openSideWall);
      const fromSide = lipWidthFor(wallSide, options);
      if (fromSide === null) return null;
      const recessGrown = inner.offset(fromSide + options.clearance, "Miter", LIP_MITER);
      created.push(recessGrown);
      let floorEnvelope: CrossSectionSolid | null = null;
      let openFloorWall = cutFaceWall;
      for (const offset of floorOffsetsFor(depth)) {
        const z = position + offset;
        const entry = outerAt(z);
        if (staysInsideSection(recessGrown, entry.section)) continue;
        if (staysInsideSection(inner, entry.section)) {
          floorEnvelope = floorEnvelope ? floorEnvelope.intersect(entry.section) : entry.section;
          if (floorEnvelope !== entry.section) created.push(floorEnvelope);
        } else {
          openFloorWall = Math.min(openFloorWall, openWallAt(z, entry));
        }
      }
      const closedFloorWall = floorEnvelope ? thinnestWallBetween(floorEnvelope, inner) : cutFaceWall;
      const wallFloor = Math.min(closedFloorWall, openFloorWall);
      if (wallFloor >= fromSide + options.clearance - 1e-4) return fromSide;
      return lipWidthFor(Math.min(wallSide, wallFloor + MIN_LIP_WIDTH), options);
    };

    const minSideWall = minWidth + options.clearance + MIN_LIP_WIDTH;
    const minFloorWall = minWidth + options.clearance;
    let depth: number | null = null;
    if (options.lipWidth === 0) {
      const preferredWidth = Math.min(PREFERRED_AUTO_LIP_WIDTH, cutFaceWidth);
      const preferredMinDepth = Math.min(PREFERRED_AUTO_LIP_DEPTH, options.depth);
      const preferredSideWall = Math.min(cutFaceWall, Math.max(minSideWall, 2 * preferredWidth + options.clearance - 1e-4));
      const preferredFloorWall = Math.min(cutFaceWall, Math.max(preferredWidth + options.clearance, 2 * preferredWidth + options.clearance - MIN_LIP_WIDTH) - 1e-4);
      depth = searchMaxLipDepth(preferredMinDepth, options.depth, makeFits(preferredSideWall, preferredFloorWall));
    }
    if (depth === null) {
      depth = searchMaxLipDepth(MIN_CONNECTOR_DEPTH, options.depth, makeFits(minSideWall, minFloorWall));
    }
    const width = depth !== null ? widthAtDepth(depth) : null;
    if (depth === null || width === null) {
      tooThin += 1;
      continue;
    }
    lips.push({ bore, width, depth });
    if (depth < options.depth - 1e-6) {
      shallowest = shallowest === undefined ? depth : Math.min(shallowest, depth);
    }
  }
  return {
    frame,
    position,
    points: [],
    tongues: [],
    lips,
    tally: { placed: lips.length, faces: pieces.length, tooSmall, tooThin, ...(shallowest !== undefined ? { lipDepth: shallowest } : {}) },
  };
}

/** The ring between the bore, shrunk by `into`, and the bore grown by `out`. */
function lipRing(runtime: ManifoldToplevel, lip: SplitLip, out: number, into: number, created: Disposable[]) {
  const bore = new runtime.CrossSection(lip.bore as [number, number][][], "Positive");
  created.push(bore);
  const offset = bore.offset(out, "Miter", LIP_MITER);
  created.push(offset);
  // An offset leaves corners a few thousandths apart; as walls they would be slivers.
  const grown = offset.simplify(LIP_OUTLINE_TOLERANCE);
  created.push(grown);
  const held = into > 0 ? bore.offset(-into, "Miter", LIP_MITER) : bore;
  if (held !== bore) created.push(held);
  const ring = grown.subtract(held);
  created.push(ring);
  return ring;
}

/** The outlines of the lips on the plane, in the plane's frame, for the preview. */
export function lipOutlines(runtime: ManifoldToplevel, plan: SplitConnectorPlan, created: Disposable[]) {
  return (plan.lips ?? []).flatMap((lip) => lipRing(runtime, lip, lip.width, 0, created).toPolygons() as SectionRing[]);
}

function applySplitLips(runtime: ManifoldToplevel, positive: ManifoldSolid, negative: ManifoldSolid, plan: SplitConnectorPlan, options: SplitConnectorOptions, created: Disposable[], whole?: ManifoldSolid) {
  const toWorld = fromSplitFrame(plan.frame);
  const slab = (ring: ReturnType<typeof lipRing>, from: number, to: number) => {
    const body = ring.extrude(to - from);
    created.push(body);
    const placed = body.translate([0, 0, plan.position + from]);
    created.push(placed);
    const moved = placed.transform(toWorld);
    created.push(moved);
    return moved;
  };
  const endPlay = connectorEndPlay(options.clearance);
  const recessInto = options.clearance + LIP_BORE_OVERLAP;
  const stands: ManifoldSolid[] = [];
  const recesses: ManifoldSolid[] = [];
  for (const lip of plan.lips ?? []) {
    const height = lip.depth - endPlay;
    const lead = Math.min(LIP_LEAD, lip.width / 3);
    stands.push(
      slab(lipRing(runtime, lip, lip.width, LIP_BORE_OVERLAP, created), -CONNECTOR_OVERLAP, height - LIP_LEAD_DEPTH),
      slab(lipRing(runtime, lip, lip.width - lead, LIP_BORE_OVERLAP, created), height - LIP_LEAD_DEPTH - CONNECTOR_OVERLAP, height),
    );
    recesses.push(
      slab(lipRing(runtime, lip, lip.width + options.clearance, recessInto, created), -CONNECTOR_OVERLAP, lip.depth),
      slab(lipRing(runtime, lip, lip.width + options.clearance + lead, recessInto, created), -CONNECTOR_OVERLAP, LIP_LEAD_DEPTH),
    );
  }
  // Cut out of the other half, so only where the body has material: a lip stops at a hole in the wall, follows a wall
  // that leans, and takes the bore's own faces - its rings reach a hair into the bore, so no two faces lie on each other.
  // Cut by the whole body, not the plus half, the rings keep their foot in the minus half they join: cut back to the
  // plane, the two faces met exactly there, and on a tilted cut the half came out as the body and hollow shells of no
  // volume between them (Antigravity round 39).
  const kept = unionOf(runtime, stands, created).intersect(whole ?? positive);
  created.push(kept);
  const joined = negative.add(kept);
  created.push(joined);
  const cut = positive.subtract(unionOf(runtime, recesses, created));
  created.push(cut);
  return { positive: cut, negative: joined, pins: null };
}

/*
 * The dovetail's solids, made in the plane's frame. A tongue is a straight prism along its stretch, its section a
 * trapezoid in t (across) and z (out of the cut face): its width at the face, widening by the flanks' angle to its top,
 * with a foot reaching into its own half so the two join without a skin. Its ends are chamfered all round - the top and
 * both flanks - so whichever end leads finds the groove. With `dovetailChamfers` switched off, neither the tongue's ends nor
 * the groove's mouth are chamfered, so the joint closes flush (Discussion #2258). The groove is the tongue grown by the clearance: each flank
 * moved out square to itself, the floor the end play deeper, a chamfered mouth at the cut face as round a dowel's hole,
 * and it runs right through the other half, so the halves slide together from either side.
 */

/** A point at `s` along and `t` across the tongues, `z` out of the cut face, in the plane's frame. */
function tonguePoint(tongue: SplitTongue, position: number, s: number, t: number, z: number): [number, number, number] {
  const [a, b] = fromTongues(tongue.angle, s, tongue.offset + t);
  return [a, b, position + z];
}

/**
 * A tongue's stretch, chamfered at both ends: the hull of its full section a chamfer in from each end, and its section
 * shrunk by the chamfer at the ends. An end given in `onward` is not chamfered but carried on that far past the stretch
 * at its full section, to be trimmed to the other half later (tongueEndsGoingOn).
 */
function tongueSolid(runtime: ManifoldToplevel, tongue: SplitTongue, [start, end]: FramePoint, position: number, options: SplitConnectorOptions, created: Disposable[], onward: { start: number; end: number } = { start: 0, end: 0 }) {
  const slope = Math.tan((options.dovetailAngle * Math.PI) / 180);
  const inward = 1 / Math.cos((options.dovetailAngle * Math.PI) / 180);
  const half = options.dovetailWidth / 2;
  const depth = options.dovetailDepth;
  const chamfer = Math.min(dovetailChamfer(options), (end - start) / 4);
  // Half-widths at the foot and the top, and the top's height, of the full section and of it shrunk square to every side.
  // The foot carries the flanks on down into the tongue's own half, so the section stays a trapezoid and its hull true.
  const full = { foot: half - CONNECTOR_OVERLAP * slope, top: half + depth * slope, height: depth };
  const shrunk = { foot: full.foot - chamfer * inward, top: half + (depth - chamfer) * slope - chamfer * inward, height: depth - chamfer };
  const section = (s: number, measures: typeof full) => [
    tonguePoint(tongue, position, s, -measures.foot, -CONNECTOR_OVERLAP),
    tonguePoint(tongue, position, s, measures.foot, -CONNECTOR_OVERLAP),
    tonguePoint(tongue, position, s, -measures.top, measures.height),
    tonguePoint(tongue, position, s, measures.top, measures.height),
  ];
  // Without a chamfer an end is simply the full section there, square to the stretch (Discussion #2258).
  const squareEnd = (s: number) => section(s, full);
  const first = onward.start > 0 ? section(start - onward.start, full) : chamfer > 0 ? [...section(start, shrunk), ...section(start + chamfer, full)] : squareEnd(start);
  const last = onward.end > 0 ? section(end + onward.end, full) : chamfer > 0 ? [...section(end - chamfer, full), ...section(end, shrunk)] : squareEnd(end);
  const solid = runtime.Manifold.hull([...first, ...last]);
  created.push(solid);
  return solid;
}

/** How much of the probe past a stretch's end must lie in the other half for the tongue to go on there. */
const GOES_ON_SHARE = 1e-3;

/**
 * Which ends of a tongue's stretch the other half goes on past, over the tongue (Discussion #1658). A ramp cut upright
 * across its slope rises above the cut face's top edge: the groove runs on up through the slope, and a tongue ending
 * square at the face's edge left a step in the slope above it, as deep as the tongue over the slope. There the tongue is
 * carried on and trimmed to the other half, so its end follows the slope. Where the other half ends at the face's edge,
 * as at the side of a box, or leans in, the end keeps its chamfer. The probe is the tongue's box its depth past the end.
 */
function tongueEndsGoingOn(runtime: ManifoldToplevel, framedPositive: ManifoldSolid, tongue: SplitTongue, [start, end]: FramePoint, position: number, options: SplitConnectorOptions, created: Disposable[]) {
  const half = dovetailTopWidth(options) / 2;
  const goesOn = (from: number, to: number) => {
    const probe = tongueBox(runtime, tongue, position, [from, to], half, SECTION_STEP, options.dovetailDepth, created);
    const inside = framedPositive.intersect(probe);
    created.push(inside);
    return inside.volume() > GOES_ON_SHARE * probe.volume();
  };
  return { start: goesOn(start - options.dovetailDepth, start), end: goesOn(end, end + options.dovetailDepth) };
}

/**
 * A tongue's groove from `start` to `end` along it: its section in t and z, as a polygon pushed along s. Each flank is
 * the tongue's moved out by the clearance square to it; the mouth at the cut face is chamfered and reaches past the face
 * into the tongue's half, so no skin is left.
 */
function grooveSolid(runtime: ManifoldToplevel, tongue: SplitTongue, start: number, end: number, position: number, options: SplitConnectorOptions, created: Disposable[]) {
  const radians = (options.dovetailAngle * Math.PI) / 180;
  const slope = Math.tan(radians);
  const flank = (z: number) => options.dovetailWidth / 2 + z * slope + options.clearance / Math.cos(radians);
  const floor = dovetailGrooveDepth(options);
  // The mouth's chamfer at 45 degrees from the face, out to where it meets the flank. With the chamfers switched off the
  // flanks run straight on to the face, so the joint closes flush there as well (Discussion #2258).
  const section = options.dovetailChamfers === false
    ? new runtime.CrossSection([[
      [-flank(-CONNECTOR_OVERLAP), -CONNECTOR_OVERLAP], [flank(-CONNECTOR_OVERLAP), -CONNECTOR_OVERLAP], [flank(floor), floor], [-flank(floor), floor],
    ]])
    : (() => {
      const meet = HOLE_MOUTH_CHAMFER / (1 + slope);
      const mouth = flank(0) + HOLE_MOUTH_CHAMFER + CONNECTOR_OVERLAP;
      return new runtime.CrossSection([[
        [-mouth, -CONNECTOR_OVERLAP], [mouth, -CONNECTOR_OVERLAP], [flank(meet), meet], [flank(floor), floor], [-flank(floor), floor], [-flank(meet), meet],
      ]]);
    })();
  created.push(section);
  const pushed = runtime.Manifold.extrude(section, end - start);
  created.push(pushed);
  // The section's x is t and its y is z, the push s: turned onto the tongue and moved to its stretch and the plane.
  const [cos, sin] = fromTongues(tongue.angle, 1, 0);
  const [offsetA, offsetB] = fromTongues(tongue.angle, start, tongue.offset);
  const placed = pushed.transform([-sin, cos, 0, 0, 0, 0, 1, 0, cos, sin, 0, 0, offsetA, offsetB, position, 1]);
  created.push(placed);
  return placed;
}

/** A box `start` to `end` along a tongue, `half` either side of its middle line, `bottom` to `top` out of the cut face, in the plane's frame. */
function tongueBox(runtime: ManifoldToplevel, tongue: SplitTongue, position: number, [start, end]: FramePoint, half: number, bottom: number, top: number, created: Disposable[]) {
  const corners = [start, end].flatMap((s) => [-half, half].flatMap((t) => [bottom, top].map((z) => tonguePoint(tongue, position, s, t, z))));
  const box = runtime.Manifold.hull(corners);
  created.push(box);
  return box;
}

/**
 * Where a dovetail's tongues go on the cut face (splitConnectors.ts), with those left out where the other half is too thin
 * for the groove: along the middle half of the tongue's hold, its groove, a little wall beside it and a skin above its
 * floor must lie in that half - not to its ends, where a side of the body that leans over the face would leave the probe
 * sticking out. The tongue stands on its own half and needs only the face.
 *
 * The tongues stand on the half on the minus side and their grooves go into the other, unless the half on the minus side
 * has room for more of the grooves: then the sides change for this cut (Discussion #2695). A part thickened where it is
 * cut, as a lid with pads under each cut, has its pads towards the middle piece at both cuts, so with the sides fixed one
 * cut kept all its tongues and the other lost those whose grooves fell beside the pads. The plan is then in the frame of
 * the plane turned round - its v and normal reversed, so the tongues lie in the same place - and says `swapped`. In a cut
 * into several pieces (`room`) the sides change only where the half on the minus side has room, within its share of the
 * slice, for a groove as deep as set: the cut before may groove the same slice from its other end, up to that deep. With
 * `room.keepSides` (Split to fit) they never change.
 */
function planSplitDovetails(runtime: ManifoldToplevel, positive: ManifoldSolid, negative: ManifoldSolid, frame: SplitPlaneFrame, position: number, pieces: SectionRing[][], options: SplitConnectorOptions, created: Disposable[], room?: SplitConnectorRoom, spots: readonly FramePoint[] = []): SplitConnectorPlan {
  const placed = placeSplitDovetails(pieces, options, uprightTongueAngle(frame), spots);
  // A closed end cuts the tongues back here, in the plane's own frame, so the same end is closed whichever half gets the
  // grooves (Discussion #2695); a tongue it leaves no stretch counts as one the face had no room for.
  const closed = closeSplitTongues(placed.tongues, frame, options);
  const found = { ...placed, tongues: closed, tooSmall: placed.tooSmall + placed.tongues.length - closed.length };
  const measures = { ...options, dovetailWidth: found.dovetailWidth, dovetailDepth: found.dovetailDepth };
  const half = dovetailTopWidth(measures) / 2 + options.clearance / Math.cos((options.dovetailAngle * Math.PI) / 180) + HOLE_SIDE_WALL;
  const height = dovetailGrooveDepth(measures) + CONNECTOR_FLOOR_SKIN;
  /** The tongues whose grooves have room in `grooved`, the half on the plus side of `on` at `at`. */
  const roomFor = (grooved: ManifoldSolid, on: SplitPlaneFrame, at: number, tongues: SplitTongue[]) => {
    if (!tongues.length) return tongues;
    const framed = grooved.transform(toSplitFrame(on));
    created.push(framed);
    return tongues.filter((tongue) => {
      const [start, end] = tongue.hold;
      const quarter = (end - start) / 4;
      const probe = tongueBox(runtime, tongue, at, [start + quarter, end - quarter], half, SECTION_STEP, SECTION_STEP + height, created);
      const inside = framed.intersect(probe);
      created.push(inside);
      return inside.volume() >= PROBE_INSIDE * probe.volume();
    });
  };
  let plan = { frame, position, tongues: roomFor(positive, frame, position, found.tongues), swapped: false };
  const mayChange = !room?.keepSides && SECTION_STEP + dovetailGrooveDepth(options) + CONNECTOR_FLOOR_SKIN <= (room?.below ?? Infinity);
  if (plan.tongues.length < found.tongues.length && mayChange) {
    const turned = turnedSplitFrame(frame);
    const swapped = { frame: turned, position: -position, tongues: roomFor(negative, turned, -position, found.tongues.map(turnedTongue)), swapped: true };
    if (swapped.tongues.length > plan.tongues.length) plan = swapped;
  }
  return {
    frame: plan.frame,
    position: plan.position,
    points: [],
    tongues: plan.tongues,
    dovetail: { dovetailWidth: found.dovetailWidth, dovetailDepth: found.dovetailDepth, turned: found.turned, upright: found.upright },
    ...(plan.swapped ? { swapped: true } : {}),
    tally: { placed: plan.tongues.length, faces: found.faces, tooSmall: found.tooSmall, tooThin: found.tongues.length - plan.tongues.length, ...(options.spots?.length ? { spotsOnFace: placed.spotsOnFace ?? 0, spotsWithoutRoom: placed.spotsWithoutRoom ?? 0 } : {}) },
  };
}

/** The plane's frame turned round: the same u, v and normal reversed, so a point keeps its place with its v and its height negated. */
function turnedSplitFrame({ u, v, n }: SplitPlaneFrame): SplitPlaneFrame {
  return { u, v: [-v[0], -v[1], -v[2]], n: [-n[0], -n[1], -n[2]] };
}

/** A tongue in the turned frame (turnedSplitFrame): the same stretches along it, its angle and its offset across negated. */
function turnedTongue(tongue: SplitTongue): SplitTongue {
  return { ...tongue, angle: tongue.angle === 0 ? 0 : -tongue.angle, offset: tongue.offset === 0 ? 0 : -tongue.offset };
}

/**
 * A dovetail made: the tongues joined to the half on the minus side of the plane, and their grooves cut through the
 * other. A tongue's top is kept within the other half - where that half is narrower above the cut than the face, its ends
 * follow its surface, and where it goes on past the face over the tongue, as up a ramp, the tongue goes on with it
 * (tonguesGoingOn) - and its foot within its own half, where that one leans in below the face. The groove runs straight through the other half along the tongue, but only through the part of it
 * that holds the tongue: where a cut through two legs lines a tongue up with the other leg, that leg keeps its material,
 * as each stump slides on by itself. Only when both halves are one body each, and so must slide together, do the grooves
 * run through all of the other half.
 */
function applySplitDovetails(runtime: ManifoldToplevel, positive: ManifoldSolid, negative: ManifoldSolid, plan: SplitConnectorPlan, options: SplitConnectorOptions, created: Disposable[]) {
  const toFrame = toSplitFrame(plan.frame);
  const framedPositive = positive.transform(toFrame);
  created.push(framedPositive);
  let tongues = unionOf(runtime, plan.tongues.flatMap((tongue) => tongue.segments.map((segment) => tongueSolid(runtime, tongue, segment, plan.position, options, created))), created);
  const above = tongues.trimByPlane([0, 0, 1], plan.position);
  created.push(above);
  const outside = above.subtract(framedPositive);
  created.push(outside);
  if (outside.volume() > 1e-6) {
    tongues = tongues.subtract(outside);
    created.push(tongues);
  }
  // Its foot, below the plane, stays within its own half: where that half leans in under the face (a box stood on its
  // edge, a chamfer), the foot's ends stood out of it as thin flaps at the ends of the face (Discussion #1451).
  const framedNegative = negative.transform(toFrame);
  created.push(framedNegative);
  const below = tongues.trimByPlane([0, 0, -1], -plan.position);
  created.push(below);
  const outsideBelow = below.subtract(framedNegative);
  created.push(outsideBelow);
  if (outsideBelow.volume() > 1e-6) {
    tongues = tongues.subtract(outsideBelow);
    created.push(tongues);
  }
  // The grooves through the whole other half, from one side of its box to the other along the tongues.
  const box = framedPositive.boundingBox();
  const reach = Math.hypot(box.max[0] - box.min[0], box.max[1] - box.min[1]) / 2 + 1;
  const middle: FramePoint = [(box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2];
  // A closed end's groove stops the end play past the tongue's end, so the edge of the face there stays whole (Discussion #2695).
  const endPlay = connectorEndPlay(options.clearance);
  const grooves = unionOf(runtime, plan.tongues.map((tongue) => {
    const [along] = alongTongues(tongue.angle, middle);
    const start = tongue.closed?.side === "start" ? tongue.closed.at - endPlay : along - reach;
    const end = tongue.closed?.side === "end" ? tongue.closed.at + endPlay : along + reach;
    return grooveSolid(runtime, tongue, start, end, plan.position, options, created);
  }), created);
  // Only the stretches of the half the tongues lie in: the groove's other pieces, in parts of the half they never reach, stay.
  const cut = framedPositive.intersect(grooves);
  created.push(cut);
  const parts = cut.decompose();
  created.push(...parts);
  const holding = parts.filter((part) => {
    if (parts.length === 1) return true;
    const meets = part.intersect(tongues);
    created.push(meets);
    return meets.volume() > 1e-6;
  });
  const oneBody = (solid: ManifoldSolid) => {
    const bodies = solid.decompose();
    created.push(...bodies);
    return bodies.filter((body) => body.volume() > 0 && hasThickness(body)).length === 1;
  };
  const throughAll = holding.length === parts.length || (oneBody(positive) && oneBody(negative));
  // The holding parts joined once, for the cut and for the tongues' room alike.
  const held = throughAll ? null : unionOf(runtime, holding, created);
  const grooved = framedPositive.subtract(held ?? grooves);
  created.push(grooved);
  const cleanedGrooved = dropSplitSlivers(runtime, grooved);
  created.push(...cleanedGrooved.created);
  tongues = tonguesGoingOn(runtime, plan, framedPositive, framedNegative, tongues, held ?? cut, reach, options, created);
  const toWorld = fromSplitFrame(plan.frame);
  const cutPositive = (cleanedGrooved.solid ?? grooved).transform(toWorld);
  created.push(cutPositive);
  // Join in the plane's frame where `tongues` was trimmed against `framedNegative`: transforming `tongues` back to
  // world space first introduces floating-point drift on angled cuts, turning the trimmed foot into zero-volume sliver
  // shells and non-manifold edges on `negative.add(movedTongues)`. Drop any remaining zero-thickness skin from
  // coplanar trimmed faces on angled walls.
  const joinedFramed = framedNegative.add(tongues);
  created.push(joinedFramed);
  const cleaned = dropSplitSlivers(runtime, joinedFramed);
  created.push(...cleaned.created);
  const joined = (cleaned.solid ?? joinedFramed).transform(toWorld);
  created.push(joined);
  return { positive: cutPositive, negative: joined, pins: null };
}

/**
 * The tongues again, carried on past the ends of their stretches where the other half goes on over them
 * (tongueEndsGoingOn, Discussion #1658), and trimmed: above the plane to what the grooves took out of the other half
 * (`taken`), so a tongue never reaches into material left whole, below it to its own half. Of what is left, only the
 * bodies that meet the tongues as they were stay: a tongue carried on out of the other half and into it again elsewhere
 * would leave a loose piece there. Where no end goes on, the tongues stay as they were.
 */
function tonguesGoingOn(runtime: ManifoldToplevel, plan: SplitConnectorPlan, framedPositive: ManifoldSolid, framedNegative: ManifoldSolid, tongues: ManifoldSolid, taken: ManifoldSolid, reach: number, options: SplitConnectorOptions, created: Disposable[]) {
  // A closed end is never carried on: it stops short of the face's edge on purpose (Discussion #2695).
  const ends = plan.tongues.map((tongue) => tongue.segments.map((segment) => {
    const goesOn = tongueEndsGoingOn(runtime, framedPositive, tongue, segment, plan.position, options, created);
    const closedHere = (side: "start" | "end") => tongue.closed?.side === side && Math.abs(segment[side === "start" ? 0 : 1] - tongue.closed.at) < 1e-6;
    return { start: goesOn.start && !closedHere("start"), end: goesOn.end && !closedHere("end") };
  }));
  if (!ends.some((segments) => segments.some((end) => end.start || end.end))) return tongues;
  const far = 2 * reach;
  const carried = unionOf(runtime, plan.tongues.flatMap((tongue, index) => tongue.segments.map((segment, part) => {
    const { start, end } = ends[index][part];
    // Across an inside corner a stretch goes on into the next one: no further than the tongue's closed end, so that the
    // groove's end play stays there.
    const onTo = (side: "start" | "end", from: number) => (tongue.closed?.side === side ? Math.min(far, Math.abs(tongue.closed.at - from)) : far);
    return tongueSolid(runtime, tongue, segment, plan.position, options, created, { start: start ? onTo("start", segment[0]) : 0, end: end ? onTo("end", segment[1]) : 0 });
  })), created);
  const room = runtime.Manifold.union([taken, framedNegative]);
  created.push(room);
  const trimmed = carried.intersect(room);
  created.push(trimmed);
  const bodies = trimmed.decompose();
  created.push(...bodies);
  const kept = bodies.filter((body) => {
    const meets = body.intersect(tongues);
    created.push(meets);
    return meets.volume() > 1e-6;
  });
  return kept.length ? unionOf(runtime, kept, created) : tongues;
}

/**
 * The connectors made: the holes cut into the halves, a plug's pegs joined to the half on the minus side of the plane
 * (they point along its normal into the other half), and a dowel's loose pins - none where the dowels are pieces of
 * filament. The pins stand upright beside `beside`
 * (the body's box) on its floor, in rows: standing, they print round in the layers as their holes do in a half laid on
 * its cut face, and as the fit test's pin does, so the printer's play holds for them; a chamfer at each end takes the
 * first layer's spread and finds the hole.
 */
/** The size a plan's dovetail tongues were given, where the face made them smaller than set; nothing otherwise. */
export function dovetailSizeOf(plan: Pick<SplitConnectorPlan, "dovetail">) {
  return plan.dovetail ? { dovetailWidth: plan.dovetail.dovetailWidth, dovetailDepth: plan.dovetail.dovetailDepth } : {};
}

/**
 * Unions a connector solid whose foot reaches `-CONNECTOR_OVERLAP` below `plan.position` onto `negative`.
 * When the entire foot stays inside `negative`, takes the original direct `negative.add(moved)` path so thick
 * halves stay bit-identical. When part of the foot protrudes past a thin wall, internal cavity, or undercut behind
 * the cut face, trims only the connector in the cut frame (leaving a `SECTION_STEP / 2` clearance inside `negative`
 * so the trimmed foot never grazes `negative`'s back face after transforming back) and joins with
 * `negative.add(trimmed.transform(toWorld))` so `negative`'s own vertices stay untouched without a frame round-trip
 * or running `dropSplitSlivers` over the minus half.
 */
function joinConnectorWithFootTrim(
  runtime: ManifoldToplevel,
  negative: ManifoldSolid,
  connectorsInFrame: ManifoldSolid,
  plan: Pick<SplitConnectorPlan, "frame" | "position">,
  toWorld: Mat4,
  created: Disposable[],
): ManifoldSolid {
  const framedNegative = negative.transform(toSplitFrame(plan.frame));
  created.push(framedNegative);
  const below = connectorsInFrame.trimByPlane([0, 0, -1], -plan.position);
  created.push(below);
  const outsideBelow = below.subtract(framedNegative);
  created.push(outsideBelow);
  let connector = connectorsInFrame;
  if (outsideBelow.volume() > 1e-6) {
    const footClearance = SECTION_STEP / 2;
    const shiftedNegative = framedNegative.translate([0, 0, footClearance]);
    created.push(shiftedNegative);
    const box = connectorsInFrame.boundingBox();
    const rawAbove = runtime.Manifold.cube([
      box.max[0] - box.min[0] + 2,
      box.max[1] - box.min[1] + 2,
      Math.max(1, box.max[2] - plan.position + 1),
    ]);
    created.push(rawAbove);
    const aboveBox = rawAbove.translate([box.min[0] - 1, box.min[1] - 1, plan.position]);
    created.push(aboveBox);
    const keep = aboveBox.add(shiftedNegative);
    created.push(keep);
    let trimmed = connectorsInFrame.intersect(keep);
    created.push(trimmed);
    const trimmedBelow = trimmed.trimByPlane([0, 0, -1], -plan.position);
    created.push(trimmedBelow);
    if (trimmedBelow.volume() <= 1e-6) {
      const flush = connectorsInFrame.subtract(outsideBelow);
      created.push(flush);
      trimmed = flush;
    } else {
      const stillOutside = trimmedBelow.subtract(framedNegative);
      created.push(stillOutside);
      if (stillOutside.volume() > 1e-6) {
        const tighter = trimmed.subtract(stillOutside);
        created.push(tighter);
        trimmed = tighter;
      }
    }
    const cleaned = dropSplitSlivers(runtime, trimmed);
    created.push(...cleaned.created);
    connector = cleaned.solid ?? trimmed;
  }
  const moved = connector.transform(toWorld);
  created.push(moved);
  const joined = negative.add(moved);
  created.push(joined);
  return joined;
}

export function applySplitConnectors(
  runtime: ManifoldToplevel,
  positive: ManifoldSolid,
  negative: ManifoldSolid,
  plan: SplitConnectorPlan,
  options: SplitConnectorOptions,
  beside: { min: readonly number[]; max: readonly number[] },
  created: Disposable[],
  whole?: ManifoldSolid,
): { positive: ManifoldSolid; negative: ManifoldSolid; pins: ManifoldSolid | null } {
  if (options.kind === "dovetail") {
    if (!plan.tongues.length) return { positive, negative, pins: null };
    // A plan with the sides changed (planSplitDovetails) is in the turned frame, where the halves are the other way round.
    if (!plan.swapped) return applySplitDovetails(runtime, positive, negative, plan, { ...options, ...dovetailSizeOf(plan) }, created);
    const made = applySplitDovetails(runtime, negative, positive, plan, { ...options, ...dovetailSizeOf(plan) }, created);
    return { positive: made.negative, negative: made.positive, pins: null };
  }
  if (options.kind === "lip") return plan.lips?.length ? applySplitLips(runtime, positive, negative, plan, options, created, whole) : { positive, negative, pins: null };
  if (options.kind === "teeth") return plan.teeth?.length ? applySplitTeeth(runtime, positive, negative, plan, created, whole) : { positive, negative, pins: null };
  if (!plan.points.length || options.kind === "none") return { positive, negative, pins: null };
  const toWorld = fromSplitFrame(plan.frame);
  const world = (solids: ManifoldSolid[]) => {
    const moved = unionOf(runtime, solids, created).transform(toWorld);
    created.push(moved);
    return moved;
  };
  if (options.kind === "snaps") {
    // The fins stand on the half on the minus side and their slots go into the other, as a plug's peg and hole do.
    const angle = plan.snaps?.angle ?? 0;
    const placeInFrame = (solid: ManifoldSolid) => unionOf(runtime, plan.points.map(([a, b]) => {
      const placed = solid.translate([a, b, plan.position]);
      created.push(placed);
      return placed;
    }), created);
    const slotCutters = placeInFrame(snapSlotCutter(runtime, options, angle, created)).transform(toWorld);
    created.push(slotCutters);
    const slotted = positive.subtract(slotCutters);
    created.push(slotted);
    const fins = placeInFrame(snapFins(runtime, options, angle, created));
    // Keep the fins' root foot (below the cut plane) inside the minus half so it never pokes through a thin wall,
    // an internal cavity, or a sharply undercut edge behind the cut face (like applySplitDovetails, Discussion #1451).
    const finned = joinConnectorWithFootTrim(runtime, negative, fins, plan, toWorld, created);
    return { positive: slotted, negative: finned, pins: null };
  }
  const cutter = options.kind === "magnets" ? magnetCutter(runtime, options, created) : holeCutter(runtime, options, created);
  const placedAbove = plan.points.map(([a, b]) => {
    const placed = cutter.translate([a, b, plan.position]);
    created.push(placed);
    return placed;
  });
  const cutPositive = positive.subtract(world(placedAbove));
  created.push(cutPositive);
  if (options.kind === "plugs") {
    const peg = plugPeg(runtime, options, created);
    const pegs = plan.points.map(([a, b]) => {
      const placed = peg.translate([a, b, plan.position]);
      created.push(placed);
      return placed;
    });
    const joined = joinConnectorWithFootTrim(runtime, negative, unionOf(runtime, pegs, created), plan, toWorld, created);
    return { positive: cutPositive, negative: joined, pins: null };
  }
  const mirrored = cutter.mirror([0, 0, 1]);
  created.push(mirrored);
  const placedBelow = plan.points.map(([a, b]) => {
    const placed = mirrored.translate([a, b, plan.position]);
    created.push(placed);
    return placed;
  });
  const cutNegative = negative.subtract(world(placedBelow));
  created.push(cutNegative);
  // Magnets are bought, not printed: the two pockets face each other and nothing stands beside the halves.
  if (options.kind === "magnets") return { positive: cutPositive, negative: cutNegative, pins: null };
  // Filament dowels are cut from the spool, not printed: only the holes are made (Discussion #1986).
  if (filamentDowels(options)) return { positive: cutPositive, negative: cutNegative, pins: null };
  const pin = dowelPin(runtime, options, created).transform(PIN_UPRIGHT);
  created.push(pin);
  const radius = options.diameter / 2;
  const pitch = options.diameter + PIN_GAP;
  const lift = options.dowelBase ? BREAKAWAY_BASE.lift : 0;
  const spots = plan.points.map((_, index): [number, number] => [
    beside.max[0] + PIN_SPACING + radius + (index % PINS_PER_ROW) * pitch,
    beside.min[2] + radius + Math.floor(index / PINS_PER_ROW) * pitch,
  ]);
  const pins = spots.map(([x, z]) => {
    const placed = pin.translate([x, beside.min[1] + lift, z]);
    created.push(placed);
    return placed;
  });
  if (options.dowelBase) pins.push(dowelBreakawayBase(runtime, options, spots, beside.min[1], created));
  const allPins = unionOf(runtime, pins, created);
  return { positive: cutPositive, negative: cutNegative, pins: allPins };
}

/**
 * The loose dowels' breakaway base (breakawayBase.ts), on the floor at `floorY` under the dowels standing at `spots`
 * (x and z): one plate under all of them, as close as they stand their own plates would run into each other, with a
 * socket round each dowel's foot and the nub it stands on, reaching into the socket's floor and into the dowel. The
 * dowels go up by the base's lift; with them it is one body.
 */
function dowelBreakawayBase(runtime: ManifoldToplevel, options: SplitConnectorOptions, spots: ReadonlyArray<readonly [number, number]>, floorY: number, created: Disposable[]) {
  const { height, floor } = BREAKAWAY_BASE;
  const reach = breakawayPlateSize(options.diameter) / 2;
  const xs = spots.map(([x]) => x);
  const zs = spots.map(([, z]) => z);
  const minX = Math.min(...xs) - reach;
  const minZ = Math.min(...zs) - reach;
  const box = runtime.Manifold.cube([Math.max(...xs) + reach - minX, height, Math.max(...zs) + reach - minZ]);
  created.push(box);
  const plate = box.translate([minX, floorY, minZ]);
  created.push(plate);
  const socketRadius = breakawaySocketDiameter(options.diameter) / 2;
  const socket = revolved(runtime, [[0, floor], [socketRadius, floor], [socketRadius, height + CONNECTOR_OVERLAP], [0, height + CONNECTOR_OVERLAP]], created).transform(PIN_UPRIGHT);
  created.push(socket);
  const sockets = spots.map(([x, z]) => {
    const placed = socket.translate([x, floorY, z]);
    created.push(placed);
    return placed;
  });
  const cut = plate.subtract(unionOf(runtime, sockets, created));
  created.push(cut);
  const nubSize = breakawayNubSize(options.diameter, connectorChamfer(options.diameter));
  const span = breakawayNubSpan();
  const nub = runtime.Manifold.cube([nubSize, span.top - span.bottom, nubSize], true);
  created.push(nub);
  const nubs = spots.map(([x, z]) => {
    const placed = nub.translate([x, floorY + (span.top + span.bottom) / 2, z]);
    created.push(placed);
    return placed;
  });
  return unionOf(runtime, [cut, ...nubs], created);
}

/*
 * Interlocking teeth (Discussion #2800): each qualifying piece of the cut face becomes an alternating row of triangle
 * or square teeth along its long way, symmetric across the cut plane (+/- teethDepth / 2) and straight through the
 * piece's thickness. Both halves are intersected with complementary wave half-spaces shifted inward by half the
 * clearance per side, so mating flanks and tips keep an exact gap of `clearance` and both halves stay closed meshes.
 */

function planSplitTeeth(
  runtime: ManifoldToplevel,
  positive: ManifoldSolid,
  negative: ManifoldSolid,
  frame: SplitPlaneFrame,
  position: number,
  pieces: SectionRing[][],
  options: SplitConnectorOptions,
  created: Disposable[],
): SplitConnectorPlan {
  const ordered = orderedPieces(pieces);
  const toFrame = toSplitFrame(frame);
  const framedPositive = positive.transform(toFrame);
  created.push(framedPositive);
  const framedNegative = negative.transform(toFrame);
  created.push(framedNegative);
  const posReach = framedPositive.boundingBox().max[2] - position;
  const negReach = position - framedNegative.boundingBox().min[2];
  const sliceCache = new Map<string, CrossSectionSolid>();
  const sliceAt = (side: "pos" | "neg", z: number) => {
    const key = `${side}:${Math.round(z * 1000)}`;
    const cached = sliceCache.get(key);
    if (cached) return cached;
    const slice = (side === "pos" ? framedPositive : framedNegative).slice(z);
    created.push(slice);
    sliceCache.set(key, slice);
    return slice;
  };
  const teeth: SplitTeethPiece[] = [];
  const teethFaceIndices: number[] = [];
  let placed = 0;
  let tooSmall = 0;
  let tooThin = 0;
  for (let faceIndex = 0; faceIndex < ordered.length; faceIndex += 1) {
    const rings = ordered[faceIndex];
    // The row on the whole face, without straight ends: what the halves' height is measured against.
    const bare = placeTeethOnPiece(rings, { ...options, teethEdge: 0 });
    let piece = placeTeethOnPiece(rings, options);
    if (!bare || !piece) {
      tooSmall += 1;
      continue;
    }
    const needFor = (placed: SplitTeethPiece) => {
      const pitch = (placed.sMax - placed.sMin) / placed.count;
      return placed.depth / 2 + teethClearanceShift(pitch, placed.depth, placed.clearance, placed.shape) + CONNECTOR_FLOOR_SKIN;
    };
    // Both halves must stand a tooth's height above and below the plane where a tooth goes: at the rim of a round part
    // they do not, so the row stops where they are tall enough and the ends stay straight (Discussion #2800).
    const sectionOf = (placed: SplitTeethPiece, need: number) => {
      const pieceSection = new runtime.CrossSection(placed.rings as [number, number][][], "EvenOdd");
      created.push(pieceSection);
      const above = pieceSection.intersect(sliceAt("pos", position + need));
      created.push(above);
      const below = pieceSection.intersect(sliceAt("neg", position - need));
      created.push(below);
      return { above, below };
    };
    let need = needFor(piece);
    const bareNeed = needFor(bare);
    // ... and keep at least a wall's thickness beyond the tooth floor, so no thin wedge of a half is left at the rim.
    // When both halves do not share the extra rim margin (e.g. a tilted thin body), fall back to the bare tooth height
    // so teeth still stop where either half runs out.
    const overlapSpanAt = (at: number): [number, number] | null => {
      if (posReach < at - 1e-3 || negReach < at - 1e-3) return null;
      const { above, below } = sectionOf(bare, at);
      const inner = above.intersect(below);
      created.push(inner);
      let lo = Number.POSITIVE_INFINITY;
      let hi = Number.NEGATIVE_INFINITY;
      for (const ring of inner.toPolygons()) {
        for (const point of ring) {
          const s = alongTongues(bare.angle, point as [number, number])[0];
          if (s < lo) lo = s;
          if (s > hi) hi = s;
        }
      }
      return hi > lo ? [lo, hi] : null;
    };
    const span = overlapSpanAt(bareNeed + MIN_TEETH_THICKNESS) ?? overlapSpanAt(bareNeed);
    if (span && (span[0] > bare.sMin + 0.05 || span[1] < bare.sMax - 0.05)) {
      const trimmed = placeTeethOnPiece(rings, options, span);
      if (!trimmed) {
        tooSmall += 1;
        continue;
      }
      piece = trimmed;
      need = needFor(piece);
    }
    if (posReach < need - 1e-3 || negReach < need - 1e-3) {
      tooThin += 1;
      continue;
    }
    const { above, below } = sectionOf(piece, need);
    const both = above.intersect(below);
    created.push(both);
    if (both.area() <= 1e-3) {
      tooThin += 1;
      continue;
    }
    teeth.push(piece);
    teethFaceIndices.push(faceIndex);
    placed += piece.count;
  }
  return {
    frame,
    position,
    points: [],
    tongues: [],
    teeth,
    ...(ordered.length > 1 ? { teethFaces: ordered, teethFaceIndices } : {}),
    tally: { placed, faces: ordered.length, tooSmall, tooThin },
  };
}

/**
 * A wave half-space solid in the plane's frame for one toothed piece: using the wave shifted for `side`, keeps
 * everything above the wave when `keepAbove` is true, or everything below it when false.
 */
function teethHalfSpace(
  runtime: ManifoldToplevel,
  piece: SplitTeethPiece,
  position: number,
  side: "positive" | "negative",
  keepAbove: boolean,
  zBottom: number,
  zTop: number,
  marginS: number,
  tStart: number,
  tEnd: number,
  created: Disposable[],
) {
  const { sMin, sMax, count, shape, depth, clearance } = piece;
  const pitch = (sMax - sMin) / count;
  const half = depth / 2;
  const sLeft = sMin - marginS;
  const sRight = sMax + marginS;
  const wave: FramePoint[] = [];
  if (shape === "triangle") {
    const dz = teethClearanceShift(pitch, depth, clearance, "triangle");
    const shift = side === "positive" ? dz : -dz;
    wave.push([sLeft, position + shift], [sMin, position + shift]);
    for (let index = 0; index < count; index += 1) {
      wave.push([sMin + (index + 0.25) * pitch, position + half + shift]);
      wave.push([sMin + (index + 0.75) * pitch, position - half + shift]);
    }
    wave.push([sMax, position + shift], [sRight, position + shift]);
  } else {
    const finger = pitch / 2;
    const hc = clearance / 2;
    const high = position + half + (side === "positive" ? hc : -hc);
    const low = position - half + (side === "positive" ? hc : -hc);
    // A row that stops short of the face's own end (rim of a round part, straight ends) steps back to the flat plane
    // there, each half's wall inset by half the clearance like the inner ones (Discussion #2800).
    const flat = position + (side === "positive" ? hc : -hc);
    if (piece.flatStart) {
      const sAt = side === "positive" ? sMin - hc : sMin + hc;
      wave.push([sLeft, flat], [sAt, flat], [sAt, high]);
    } else {
      wave.push([sLeft, high]);
    }
    for (let step = 1; step < count * 2; step += 1) {
      const sEdge = sMin + step * finger;
      const goingDown = step % 2 === 1;
      // Positive's odd fingers shrink inward (+hc on left, -hc on right); negative's even fingers shrink inward (-hc on right, +hc on left).
      const sAt = side === "positive"
        ? (goingDown ? sEdge + hc : sEdge - hc)
        : (goingDown ? sEdge - hc : sEdge + hc);
      wave.push([sAt, goingDown ? high : low], [sAt, goingDown ? low : high]);
    }
    if (piece.flatEnd) {
      const sAt = side === "positive" ? sMax - hc : sMax + hc;
      wave.push([sAt, low], [sAt, flat], [sRight, flat]);
    } else {
      wave.push([sRight, low]);
    }
  }
  // Counter-clockwise polygon in (s, z) so the extrusion has positive volume.
  const polygon: FramePoint[] = keepAbove
    ? [...wave, [sRight, zTop], [sLeft, zTop]]
    : [[sLeft, zBottom], [sRight, zBottom], ...[...wave].reverse()];
  const section = new runtime.CrossSection([polygon], "Positive");
  created.push(section);
  const extruded = runtime.Manifold.extrude(section, tEnd - tStart);
  created.push(extruded);
  // Map (x=s, y=z, z_extrude=tEnd-t) -> (u, v, z) with det = +1.
  const [cos, sin] = fromTongues(piece.angle, 1, 0);
  const placed = extruded.transform([
    cos, sin, 0, 0,
    0, 0, 1, 0,
    sin, -cos, 0, 0,
    -tEnd * sin, tEnd * cos, 0, 1,
  ]);
  created.push(placed);
  return placed;
}

/** Drops any new disconnected positive-volume splinters left wholly inside the tooth band on a curved or thin edge. */
function dropToothSplinters(
  runtime: ManifoldToplevel,
  half: ManifoldSolid,
  original: ManifoldSolid,
  side: "positive" | "negative",
  position: number,
  maxBand: number,
  created: Disposable[],
) {
  const origComponents = original.decompose();
  created.push(...origComponents);
  const inBand = (component: ManifoldSolid) => {
    const box = component.boundingBox();
    return side === "positive" ? box.max[2] <= position + maxBand + 1e-3 : box.min[2] >= position - maxBand - 1e-3;
  };
  const origHasBandPiece = origComponents.some((component) => component.volume() > 0 && hasThickness(component) && inBand(component));
  const components = half.decompose();
  created.push(...components);
  const kept = components.filter((component) => {
    if (Math.abs(component.volume()) * 2 <= component.surfaceArea() * SLIVER_THICKNESS) return false;
    if (!origHasBandPiece && component.volume() > 0 && inBand(component)) return false;
    return true;
  });
  if (kept.length === components.length || kept.length === 0) return half;
  const composed = composePreservingCavities(runtime, kept);
  created.push(composed);
  return composed;
}

function applySplitTeeth(
  runtime: ManifoldToplevel,
  positive: ManifoldSolid,
  negative: ManifoldSolid,
  plan: SplitConnectorPlan,
  created: Disposable[],
  whole?: ManifoldSolid,
) {
  const teeth = plan.teeth ?? [];
  if (!teeth.length) return { positive, negative, pins: null };
  const toFrame = toSplitFrame(plan.frame);
  const toWorld = fromSplitFrame(plan.frame);
  const framedPositive = positive.transform(toFrame);
  created.push(framedPositive);
  const framedNegative = negative.transform(toFrame);
  created.push(framedNegative);
  const combined = whole ?? positive.add(negative);
  if (combined !== whole) created.push(combined);
  const framedWhole = combined.transform(toFrame);
  created.push(framedWhole);
  const box = framedWhole.boundingBox();
  const reach = Math.hypot(box.max[0] - box.min[0], box.max[1] - box.min[1]) + 10;
  const zBottom = box.min[2] - 10;
  const zTop = box.max[2] + 10;
  const maxBand = teeth.reduce((best, piece) => {
    const pitch = (piece.sMax - piece.sMin) / piece.count;
    return Math.max(best, piece.depth / 2 + teethClearanceShift(pitch, piece.depth, piece.clearance, piece.shape));
  }, 0);

  // Apply each piece's tooth wave only within its own territory inside the tooth band (grown by maxBand so up to 45°
  // leaning walls stay inside), leaving overhanging flanges, side arms, and other cut-face pieces cleanly split on the
  // flat plane.
  const bandHalf = maxBand + 1;
  const bandLow = plan.position - bandHalf;
  const bandHigh = plan.position + bandHalf;
  const allFaces = plan.teethFaces ?? teeth.map((piece) => piece.rings);
  const faceSections = allFaces.map((rings) => {
    const section = new runtime.CrossSection(rings as [number, number][][], "EvenOdd");
    created.push(section);
    return section;
  });
  const territories: CrossSectionSolid[] = [];
  let claimed: CrossSectionSolid | null = null;
  for (let pieceIndex = 0; pieceIndex < teeth.length; pieceIndex += 1) {
    const piece = teeth[pieceIndex];
    const ownSection = new runtime.CrossSection(piece.rings as [number, number][][], "EvenOdd");
    created.push(ownSection);
    const grown = ownSection.offset(maxBand, "Miter", LIP_MITER);
    created.push(grown);
    let territory = grown;
    const ownFaceIndex = plan.teethFaceIndices ? plan.teethFaceIndices[pieceIndex] : pieceIndex;
    const others = faceSections.filter((_, index) => index !== ownFaceIndex);
    if (others.length) {
      const otherUnion = others.length === 1 ? others[0] : runtime.CrossSection.union(others);
      if (otherUnion !== others[0]) created.push(otherUnion);
      const keepClear = otherUnion.offset(0.1, "Miter", LIP_MITER);
      created.push(keepClear);
      territory = territory.subtract(keepClear);
      created.push(territory);
    }
    if (claimed) {
      territory = territory.subtract(claimed);
      created.push(territory);
    }
    territories.push(territory);
    claimed = claimed ? claimed.add(territory) : territory;
    if (claimed !== territory) created.push(claimed);
  }

  const boxSolid = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
    const cube = runtime.Manifold.cube([x1 - x0, y1 - y0, z1 - z0]);
    created.push(cube);
    const moved = cube.translate([x0, y0, z0]);
    created.push(moved);
    return moved;
  };
  const [bx0, by0] = [box.min[0] - 10, box.min[1] - 10];
  const [bx1, by1] = [box.max[0] + 10, box.max[1] + 10];
  const territoryBands = territories.map((section) => {
    const extruded = runtime.Manifold.extrude(section, bandHigh - bandLow + 4);
    created.push(extruded);
    const moved = extruded.translate([0, 0, bandLow - 2]);
    created.push(moved);
    return moved;
  });

  // Start from the full flat half-space, carve each piece's tooth valleys inside its territory, and union its tooth
  // peaks with a generous Z overlap into the flat half so no coplanar horizontal or vertical mask seams occur.
  const buildSideMask = (side: "positive" | "negative") => {
    const flatHalf = side === "positive"
      ? boxSolid(bx0, by0, plan.position, bx1, by1, zTop)
      : boxSolid(bx0, by0, zBottom, bx1, by1, plan.position);
    const keepAbove = side === "positive";
    const notches: ManifoldSolid[] = [];
    const protrusions: ManifoldSolid[] = [];
    teeth.forEach((piece, index) => {
      const territoryBand = territoryBands[index];
      const cutWave = teethHalfSpace(runtime, piece, plan.position, side, !keepAbove, bandLow - 1, bandHigh + 1, reach, piece.tMin - reach, piece.tMax + reach, created);
      const notch = cutWave.intersect(territoryBand);
      created.push(notch);
      notches.push(notch);
      const keepWave = teethHalfSpace(runtime, piece, plan.position, side, keepAbove, bandLow - 1, bandHigh + 1, reach, piece.tMin - reach, piece.tMax + reach, created);
      const protrusion = keepWave.intersect(territoryBand);
      created.push(protrusion);
      protrusions.push(protrusion);
    });
    const carved = flatHalf.subtract(unionOf(runtime, notches, created));
    created.push(carved);
    const mask = carved.add(unionOf(runtime, protrusions, created));
    created.push(mask);
    return mask;
  };

  let posFramed = framedWhole.intersect(buildSideMask("positive"));
  created.push(posFramed);
  let negFramed = framedWhole.intersect(buildSideMask("negative"));
  created.push(negFramed);

  posFramed = dropToothSplinters(runtime, posFramed, framedPositive, "positive", plan.position, maxBand, created);
  negFramed = dropToothSplinters(runtime, negFramed, framedNegative, "negative", plan.position, maxBand, created);
  const cutPositive = posFramed.transform(toWorld);
  created.push(cutPositive);
  const cutNegative = negFramed.transform(toWorld);
  created.push(cutNegative);
  return { positive: cutPositive, negative: cutNegative, pins: null };
}
