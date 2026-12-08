import type { ManifoldToplevel, Mat4 } from "manifold-3d";
import { hasThickness } from "@/lib/manifoldSkin";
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
  fromTongues,
  placeSplitConnectors,
  placeSplitDovetails,
  uprightTongueAngle,
  plugHeight,
  splitMagnetPocket,
  splitPlaneFrame,
  toSplitFrame,
  type SectionRing,
  type SplitConnectorOptions,
  type SplitConnectorTally,
  type SplitPlaneFrame,
  type SplitTongue,
} from "@/lib/splitConnectors";

export type ManifoldSolid = ReturnType<ManifoldToplevel["Manifold"]["cube"]>;

/** The same surface facing the other way: a cavity turned into the solid that fills it. */
function invertedManifold(runtime: ManifoldToplevel, source: ManifoldSolid) {
  const mesh = source.getMesh();
  const triVerts = Uint32Array.from(mesh.triVerts);
  for (let index = 0; index < triVerts.length; index += 3) {
    const second = triVerts[index + 1];
    triVerts[index + 1] = triVerts[index + 2];
    triVerts[index + 2] = second;
  }
  const inverted = new runtime.Mesh({ numProp: mesh.numProp, vertProperties: mesh.vertProperties, triVerts });
  try {
    return runtime.Manifold.ofMesh(inverted);
  } finally {
    (mesh as { delete?: () => void }).delete?.();
    (inverted as { delete?: () => void }).delete?.();
  }
}

/**
 * Merges overlapping bodies into one before a split. A closed hollow comes
 * apart into its outer skin and an inward-facing cavity; a union would fill
 * that cavity, so only the outward-facing bodies are united and the cavities
 * are cut back out afterwards.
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

    let solid = runtime.Manifold.union(bodies);
    created.push(solid);
    if (cavities.length > 0) {
      const filled: ManifoldSolid[] = [];
      for (const cavity of cavities) {
        const inverted = invertedManifold(runtime, cavity);
        created.push(inverted);
        filled.push(inverted);
      }
      const cavitySolid = filled.length === 1 ? filled[0] : runtime.Manifold.union(filled);
      created.push(cavitySolid);
      solid = solid.subtract(cavitySolid);
      created.push(solid);
    }
    return {
      solid: solid.status() === "NoError" && solid.numTri() > 0 ? solid : null,
      created,
    };
  } catch (error) {
    // What was made never reaches the caller's list when a step fails: it is freed here.
    new Set(created).forEach((value) => value.delete());
    throw error;
  }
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
    const solid = runtime.Manifold.compose(kept);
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
  /** The lips instead (planSplitLips): each cut face's bore and how wide its ring is. */
  lips?: SplitLip[];
  tally: SplitConnectorTally;
};

/** A lip on one cut face: the holes of the face as outlines of their own, in the plane's frame, and the ring's width. */
export type SplitLip = { bore: SectionRing[]; width: number };

/**
 * The cut face as separate pieces, each its outline and holes in the plane's frame: where both halves have material, a
 * hair either side of the plane. A connector needs both - a plane laid on a step's face meets one half wider than the
 * other, and only what they share is face against face.
 */
export function splitCutFacePieces(runtime: ManifoldToplevel, positive: ManifoldSolid, negative: ManifoldSolid, frame: SplitPlaneFrame, position: number, created: Disposable[]) {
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
  const face = runtime.CrossSection.intersection(upper, lower);
  created.push(face);
  const pieces = face.decompose();
  created.push(...pieces);
  return pieces.filter((piece) => piece.area() > 1e-6).map((piece) => piece.toPolygons() as SectionRing[]);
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

/** How far a cut's connectors may reach into each half along the normal, mm (Infinity: as far as the half goes). */
export type SplitConnectorRoom = { above: number; below: number };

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
 * its room reaches.
 */
export function planSplitConnectors(runtime: ManifoldToplevel, wholePositive: ManifoldSolid, wholeNegative: ManifoldSolid, normal: readonly [number, number, number], position: number, options: SplitConnectorOptions, created: Disposable[], room?: SplitConnectorRoom): SplitConnectorPlan {
  const frame = splitPlaneFrame(normal);
  const pieces = splitCutFacePieces(runtime, wholePositive, wholeNegative, frame, position, created);
  const positive = room ? halfWithinRoom(wholePositive, normal, position, room.above, 1, created) : wholePositive;
  const negative = room ? halfWithinRoom(wholeNegative, normal, position, room.below, -1, created) : wholeNegative;
  if (options.kind === "dovetail") return planSplitDovetails(runtime, positive, frame, position, pieces, options, created);
  if (options.kind === "lip") return planSplitLips(runtime, positive, frame, position, pieces, options, created);
  const magnets = options.kind === "magnets";
  const placed = placeSplitConnectors(pieces, connectorPlacement(options));
  const toFrame = toSplitFrame(frame);
  // A magnet's pocket must lie in its half with a wall beside it and a skin below; its glue well may open into a hollow.
  const pocket = magnets ? splitMagnetPocket(options) : null;
  // A filament dowel keeps less: the room it was placed with on the cut face, all the way down (Discussion #1986).
  const probeRadius = filamentDowels(options) ? filamentDowelEdgeMargin() : (pocket ? pocket.pocketDiameter / 2 : connectorHoleRadius(options)) + HOLE_SIDE_WALL;
  const probeLength = (pocket ? pocket.pocketDepth : options.depth) + CONNECTOR_FLOOR_SKIN;
  const fits = (half: ManifoldSolid, upward: boolean) => {
    if (!placed.points.length) return [];
    const probe = runtime.Manifold.cylinder(probeLength, probeRadius, probeRadius, CONNECTOR_SIDES);
    created.push(probe);
    const probes = placed.points.map(([a, b]) => {
      const placedProbe = probe.translate([a, b, upward ? position + SECTION_STEP : position - SECTION_STEP - probeLength]);
      created.push(placedProbe);
      return placedProbe;
    });
    const framed = half.transform(toFrame);
    created.push(framed);
    const inside = framed.intersect(unionOf(runtime, probes, created));
    created.push(inside);
    return probes.map((each) => {
      const kept = inside.intersect(each);
      created.push(kept);
      return kept.volume() >= PROBE_INSIDE * each.volume();
    });
  };
  const above = fits(positive, true);
  const below = options.kind === "dowels" || magnets ? fits(negative, false) : above.map(() => true);
  const points = placed.points.filter((_, index) => above[index] && below[index]);
  return {
    frame,
    position,
    points,
    tongues: [],
    tally: { placed: points.length, faces: placed.faces, tooSmall: placed.tooSmall, tooThin: placed.points.length - points.length },
  };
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

const ringArea = (ring: SectionRing) => ring.reduce((sum, [x, y], index) => {
  const [nx, ny] = ring[(index + 1) % ring.length];
  return sum + x * ny - nx * y;
}, 0) / 2;

/**
 * The thinnest wall of a piece round its bore, in mm, up to LIP_WALL_SEARCH: how far the bore's outline can move out
 * before it passes the piece's outer outline.
 */
function thinnestWall(runtime: ManifoldToplevel, outer: SectionRing, bore: SectionRing[], created: Disposable[]) {
  const around = new runtime.CrossSection([outer as [number, number][]], "Positive");
  created.push(around);
  const inner = new runtime.CrossSection(bore as [number, number][][], "Positive");
  created.push(inner);
  const stays = (distance: number) => {
    const grown = inner.offset(distance, "Miter", LIP_MITER);
    try {
      const past = grown.subtract(around);
      try {
        return past.area() <= 1e-4;
      } finally {
        past.delete();
      }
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

function planSplitLips(runtime: ManifoldToplevel, positive: ManifoldSolid, frame: SplitPlaneFrame, position: number, pieces: SectionRing[][], options: SplitConnectorOptions, created: Disposable[]): SplitConnectorPlan {
  const framed = positive.transform(toSplitFrame(frame));
  created.push(framed);
  const reach = framed.boundingBox().max[2] - position;
  const lips: SplitLip[] = [];
  let tooSmall = 0;
  let tooThin = 0;
  for (const rings of pieces) {
    const outer = rings.find((ring) => ringArea(ring) > 0);
    // A hole runs the other way round than its piece; turned about it is the outline of the bore.
    const bore = rings.filter((ring) => ringArea(ring) < 0).map((ring) => [...ring].reverse() as unknown as SectionRing);
    const width = outer && bore.length ? lipWidthFor(thinnestWall(runtime, outer, bore, created), options) : null;
    if (width === null) tooSmall += 1;
    else if (reach < options.depth + CONNECTOR_FLOOR_SKIN) tooThin += 1;
    else lips.push({ bore, width });
  }
  return { frame, position, points: [], tongues: [], lips, tally: { placed: lips.length, faces: pieces.length, tooSmall, tooThin } };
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

function applySplitLips(runtime: ManifoldToplevel, positive: ManifoldSolid, negative: ManifoldSolid, plan: SplitConnectorPlan, options: SplitConnectorOptions, created: Disposable[]) {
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
  const height = options.depth - connectorEndPlay(options.clearance);
  const stands: ManifoldSolid[] = [];
  const recesses: ManifoldSolid[] = [];
  for (const lip of plan.lips ?? []) {
    const lead = Math.min(LIP_LEAD, lip.width / 3);
    stands.push(
      slab(lipRing(runtime, lip, lip.width, LIP_BORE_OVERLAP, created), -CONNECTOR_OVERLAP, height - LIP_LEAD_DEPTH),
      slab(lipRing(runtime, lip, lip.width - lead, LIP_BORE_OVERLAP, created), height - LIP_LEAD_DEPTH - CONNECTOR_OVERLAP, height),
    );
    recesses.push(
      slab(lipRing(runtime, lip, lip.width + options.clearance, LIP_BORE_OVERLAP, created), -CONNECTOR_OVERLAP, options.depth),
      slab(lipRing(runtime, lip, lip.width + options.clearance + lead, LIP_BORE_OVERLAP, created), -CONNECTOR_OVERLAP, LIP_LEAD_DEPTH),
    );
  }
  // Cut out of the other half, so only where the body has material: a lip stops at a hole in the wall, follows a wall
  // that leans, and takes the bore's own faces - its rings reach a hair into the bore, so no two faces lie on each other.
  const kept = unionOf(runtime, stands, created).intersect(positive);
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
 */
function planSplitDovetails(runtime: ManifoldToplevel, positive: ManifoldSolid, frame: SplitPlaneFrame, position: number, pieces: SectionRing[][], options: SplitConnectorOptions, created: Disposable[]): SplitConnectorPlan {
  const found = placeSplitDovetails(pieces, options, uprightTongueAngle(frame));
  const placed = found;
  const measures = { ...options, dovetailWidth: found.dovetailWidth, dovetailDepth: found.dovetailDepth };
  let kept = placed.tongues;
  if (kept.length) {
    const framed = positive.transform(toSplitFrame(frame));
    created.push(framed);
    const half = dovetailTopWidth(measures) / 2 + options.clearance / Math.cos((options.dovetailAngle * Math.PI) / 180) + HOLE_SIDE_WALL;
    const height = dovetailGrooveDepth(measures) + CONNECTOR_FLOOR_SKIN;
    kept = kept.filter((tongue) => {
      const [start, end] = tongue.hold;
      const quarter = (end - start) / 4;
      const probe = tongueBox(runtime, tongue, position, [start + quarter, end - quarter], half, SECTION_STEP, SECTION_STEP + height, created);
      const inside = framed.intersect(probe);
      created.push(inside);
      return inside.volume() >= PROBE_INSIDE * probe.volume();
    });
  }
  return {
    frame,
    position,
    points: [],
    tongues: kept,
    dovetail: { dovetailWidth: found.dovetailWidth, dovetailDepth: found.dovetailDepth, turned: found.turned, upright: found.upright },
    tally: { placed: kept.length, faces: placed.faces, tooSmall: placed.tooSmall, tooThin: placed.tongues.length - kept.length },
  };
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
  const grooves = unionOf(runtime, plan.tongues.map((tongue) => {
    const [along] = alongTongues(tongue.angle, middle);
    return grooveSolid(runtime, tongue, along - reach, along + reach, plan.position, options, created);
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
  tongues = tonguesGoingOn(runtime, plan, framedPositive, framedNegative, tongues, held ?? cut, reach, options, created);
  const toWorld = fromSplitFrame(plan.frame);
  const cutPositive = grooved.transform(toWorld);
  created.push(cutPositive);
  const movedTongues = tongues.transform(toWorld);
  created.push(movedTongues);
  const joined = negative.add(movedTongues);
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
  const ends = plan.tongues.map((tongue) => tongue.segments.map((segment) => tongueEndsGoingOn(runtime, framedPositive, tongue, segment, plan.position, options, created)));
  if (!ends.some((segments) => segments.some((end) => end.start || end.end))) return tongues;
  const far = 2 * reach;
  const carried = unionOf(runtime, plan.tongues.flatMap((tongue, index) => tongue.segments.map((segment, part) => {
    const { start, end } = ends[index][part];
    return tongueSolid(runtime, tongue, segment, plan.position, options, created, { start: start ? far : 0, end: end ? far : 0 });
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

export function applySplitConnectors(
  runtime: ManifoldToplevel,
  positive: ManifoldSolid,
  negative: ManifoldSolid,
  plan: SplitConnectorPlan,
  options: SplitConnectorOptions,
  beside: { min: readonly number[]; max: readonly number[] },
  created: Disposable[],
): { positive: ManifoldSolid; negative: ManifoldSolid; pins: ManifoldSolid | null } {
  if (options.kind === "dovetail") return plan.tongues.length ? applySplitDovetails(runtime, positive, negative, plan, { ...options, ...dovetailSizeOf(plan) }, created) : { positive, negative, pins: null };
  if (options.kind === "lip") return plan.lips?.length ? applySplitLips(runtime, positive, negative, plan, options, created) : { positive, negative, pins: null };
  if (!plan.points.length || options.kind === "none") return { positive, negative, pins: null };
  const toWorld = fromSplitFrame(plan.frame);
  const world = (solids: ManifoldSolid[]) => {
    const moved = unionOf(runtime, solids, created).transform(toWorld);
    created.push(moved);
    return moved;
  };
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
    const joined = negative.add(world(pegs));
    created.push(joined);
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
