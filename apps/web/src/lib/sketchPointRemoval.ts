import { createLocalId } from "@/lib/localIds";
import { preserveOpenPathDirections } from "@/lib/sketchCadProfile";
import { isConstructionSegment } from "@/lib/sketchConstruction";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

/*
 * Deleting one point of a sketch. A point between two sides is bridged: the two neighbours are
 * joined by one side, so an outline stays closed. A point where two lines cross - a circle cut by a
 * straight line, as when a rounded corner is built from a circle (#641) - has four sides. Those used
 * to go all four, and the rest of the circle fell apart. Now the sides that run on through the
 * point are joined in pairs: arc with arc, line with line. A side that turns away is not bridged.
 *
 * A joined curve keeps the size of its arc: the handles of two arcs of a circle are made as long as
 * one arc over both needs, so the circle stays round instead of flattening between the neighbours.
 *
 * The outline and the construction lines are looked at apart: a construction line that meets a corner
 * does not make the corner a crossing (the outline used to fall open there), and a side of the outline
 * is never joined with a construction line into one side.
 */

type Vec = { x: number; z: number };
type HandleSlot = "handleIn" | "handleOut";
/** A handle to move from the slot the removed side read (`from`) to the one the joined side reads (`slot`). */
type HandOver = { point: SketchPoint; slot: HandleSlot; from: HandleSlot; handle: Vec | undefined };

/** Two sides count as running on through the point when they turn by less than this (cos 150°). */
const RUNS_ON_LIMIT = -Math.cos(Math.PI / 6);
/** Beyond this one cubic no longer follows an arc closely; the handles are then kept as they were. */
const MAX_JOINED_ARC = Math.PI * 1.05;

function sub(a: Vec, b: Vec): Vec {
  return { x: a.x - b.x, z: a.z - b.z };
}

function length(v: Vec) {
  return Math.hypot(v.x, v.z);
}

function unit(v: Vec): Vec | null {
  const l = length(v);
  return l > 1e-9 ? { x: v.x / l, z: v.z / l } : null;
}

function dot(a: Vec, b: Vec) {
  return a.x * b.x + a.z * b.z;
}

/** A side without a kind is a line, as everywhere else in the sketch (older sketches saved none). */
function isLine(segment: SketchSegment) {
  return (segment.kind ?? "line") === "line";
}

/** The handle a side uses at one of its ends: handleOut at its start, handleIn at its end. */
function handleAt(point: SketchPoint, segment: SketchSegment): Vec | undefined {
  if (isLine(segment)) return undefined;
  return segment.startId === point.id ? point.handleOut : point.handleIn;
}

/** Which way a side leaves the point: along its handle there, or else straight to its other end. */
function leavingDirection(point: SketchPoint, segment: SketchSegment, other: SketchPoint): Vec | null {
  const handle = handleAt(point, segment);
  return (handle && unit(sub(handle, point))) || unit(sub(other, point));
}

function sameHandle(a: Vec | undefined, b: Vec | undefined) {
  if (!a || !b) return !a && !b;
  return Math.abs(a.x - b.x) <= 1e-6 && Math.abs(a.z - b.z) <= 1e-6;
}

/** Whether the two handles of a point leave it in opposite directions, as those of a smooth point do. */
function runOnInOneLine(point: SketchPoint) {
  if (!point.handleIn || !point.handleOut) return true;
  const inX = point.handleIn.x - point.x;
  const inZ = point.handleIn.z - point.z;
  const outX = point.handleOut.x - point.x;
  const outZ = point.handleOut.z - point.z;
  return Math.abs(inX * outZ - inZ * outX) <= 1e-6 * Math.max(1, Math.hypot(inX, inZ) * Math.hypot(outX, outZ)) && inX * outX + inZ * outZ <= 0;
}

function joinedKind(a: SketchSegment, b: SketchSegment): SketchSegment["kind"] {
  if (isLine(a) && isLine(b)) return "line";
  // A Smooth Curve side joined with a line or another smooth side stays smooth; joined with a plain curve it is a plain
  // curve, so the handles of that end are not laid anew over what was split or flipped there (Antigravity round 2).
  return (a.kind === "smooth" || b.kind === "smooth") && a.kind !== "bezier" && b.kind !== "bezier" ? "smooth" : "bezier";
}

/**
 * The angle and radius of the arc from `end` to the removed point, read from the handle at `end`:
 * a tangent meets the chord of a circular arc at half the arc's angle.
 */
function arcFromHandle(end: SketchPoint, handle: Vec | undefined, removed: SketchPoint) {
  if (!handle) return null;
  const tangent = unit(sub(handle, end));
  const chord = sub(removed, end);
  const chordLength = length(chord);
  const chordDir = unit(chord);
  if (!tangent || !chordDir) return null;
  const half = Math.acos(Math.max(-1, Math.min(1, dot(tangent, chordDir))));
  if (half < 1e-4) return null;
  const turn = Math.sign(chordDir.x * tangent.z - chordDir.z * tangent.x);
  return { angle: 2 * half, radius: chordLength / (2 * Math.sin(half)), turn };
}

/**
 * The profile without point `id`. Sides through it are joined where they run on (see above); every
 * other side at the point goes with it.
 */
export function sketchProfileWithoutPoint(profile: SketchProfile, id: string): SketchProfile {
  const removed = profile.points.find((point) => point.id === id);
  if (!removed) return profile;
  const byId = new Map(profile.points.map((point) => [point.id, point]));
  const connected = profile.segments.filter((segment) => segment.startId === id || segment.endId === id);
  const remaining = profile.segments.filter((segment) => segment.startId !== id && segment.endId !== id);
  const otherEnd = (segment: SketchSegment) => byId.get(segment.startId === id ? segment.endId : segment.startId);

  const pairsOf = (sides: SketchSegment[]): Array<[SketchSegment, SketchSegment]> => {
    // Two sides were always bridged, whatever their angle; that stays.
    if (sides.length === 2) return [[sides[0], sides[1]]];
    if (sides.length !== 4) return [];
    const turn = (a: SketchSegment, b: SketchSegment) => {
      const oa = otherEnd(a);
      const ob = otherEnd(b);
      const da = oa && leavingDirection(removed, a, oa);
      const db = ob && leavingDirection(removed, b, ob);
      // A line touching the circle runs on both ways; there the arc keeps to the arc.
      const mixed = isLine(a) !== isLine(b) ? 0.01 : 0;
      return da && db ? dot(da, db) + mixed : 1;
    };
    const [s0, s1, s2, s3] = sides;
    const pairings: Array<Array<[SketchSegment, SketchSegment]>> = [
      [[s0, s1], [s2, s3]],
      [[s0, s2], [s1, s3]],
      [[s0, s3], [s1, s2]],
    ];
    // Only a pair that runs on counts; the pairing that joins the most, and the straightest, wins.
    const score = (pairing: Array<[SketchSegment, SketchSegment]>) =>
      pairing.reduce((sum, [a, b]) => sum + Math.min(0, turn(a, b) - RUNS_ON_LIMIT) - (turn(a, b) <= RUNS_ON_LIMIT ? 1 : 0), 0);
    const best = pairings.reduce((winner, pairing) => (score(pairing) < score(winner) ? pairing : winner));
    return best.filter(([a, b]) => turn(a, b) <= RUNS_ON_LIMIT);
  };
  const pairs = connected.some(isConstructionSegment)
    ? [...pairsOf(connected.filter((segment) => !isConstructionSegment(segment))), ...pairsOf(connected.filter(isConstructionSegment))]
    : pairsOf(connected);

  const points = profile.points.filter((point) => point.id !== id).map((point) => ({ ...point }));
  const pointById = new Map(points.map((point) => [point.id, point]));
  // The handle a curve bends by is taken: one that starts at a point holds its out handle, one that ends there its in handle.
  const heldSlot = (pointId: string, slot: HandleSlot) => remaining.some((segment) =>
    !isLine(segment) && (slot === "handleOut" ? segment.startId === pointId : segment.endId === pointId));
  for (const [a, b] of pairs) {
    // Follow the earlier segment `a`'s drawn direction when bridging so an open line's side stays put (#3115).
    let startSide = a.endId === id ? a : b;
    let endSide = startSide === a ? b : a;
    let startId = startSide.startId === id ? startSide.endId : startSide.startId;
    let endId = endSide.startId === id ? endSide.endId : endSide.startId;
    if (startId === endId) continue;
    // A side of the outline and a construction line between the same two points are two different things;
    // so are a straight side and a curve (halfCircle, pieSlice), or two curves running opposite ways (2-point circle).
    const bridgedIsLine = isLine(a) && isLine(b);
    const duplicate = remaining.some((segment) => {
      if (isConstructionSegment(segment) !== isConstructionSegment(a)) return false;
      if (bridgedIsLine) {
        return isLine(segment)
          && ((segment.startId === startId && segment.endId === endId) || (segment.startId === endId && segment.endId === startId));
      }
      return !isLine(segment) && segment.startId === startId && segment.endId === endId;
    });
    if (duplicate) continue;
    /*
     * Two curves that both end at the removed point, or both start there: the joined side runs from one neighbour
     * to the other, so at one of them it reads the other handle than the removed side did - a point has one handle
     * for the curve that ends at it and one for the curve that starts there. The handle is handed over to that
     * slot where it is free, and what lay there takes its place, as the two handles of a point change places when
     * a curve is turned round. Where another curve bends by that slot, or the point is locked, the side is laid
     * the other way round if that end can take it. Where neither can, the side stays as it always was laid.
     * A line joined with a curve is laid so that the curve's end keeps the handle it had, and the line's end does
     * not read a handle another curve bends by.
     */
    let handedOver = false;
    const naturalFits = (side: SketchSegment, pointId: string, slot: HandleSlot) =>
      isLine(side) ? !heldSlot(pointId, slot) : (side.startId === pointId ? "handleOut" : "handleIn") === slot;
    if ((!isLine(a) || !isLine(b)) && (!naturalFits(startSide, startId, "handleOut") || !naturalFits(endSide, endId, "handleIn"))) {
      const handOver = (pointId: string, side: SketchSegment, slot: HandleSlot): HandOver | "fits" | null => {
        const point = pointById.get(pointId);
        if (!point) return null;
        if (isLine(side)) return heldSlot(pointId, slot) ? null : "fits";
        const handle = handleAt(point, side);
        const from: HandleSlot = side.startId === pointId ? "handleOut" : "handleIn";
        if (from === slot) return "fits";
        if (heldSlot(pointId, slot) || point.locked) return sameHandle(point[slot], handle) ? "fits" : null;
        return { point, slot, from, handle };
      };
      const layings = [
        { startSide, endSide, startId, endId },
        { startSide: endSide, endSide: startSide, startId: endId, endId: startId },
      ];
      // The way round that hands over fewer handles comes first; on a tie the side stays as it was laid.
      const handOvers = (laying: (typeof layings)[number]) =>
        [handOver(laying.startId, laying.startSide, "handleOut"), handOver(laying.endId, laying.endSide, "handleIn")].filter((change) => change !== "fits").length;
      if (handOvers(layings[1]) < handOvers(layings[0])) layings.reverse();
      for (const laying of layings) {
        if (!bridgedIsLine && remaining.some((segment) =>
          isConstructionSegment(segment) === isConstructionSegment(a)
          && !isLine(segment)
          && segment.startId === laying.startId
          && segment.endId === laying.endId)) continue;
        const atStart = handOver(laying.startId, laying.startSide, "handleOut");
        const atEnd = handOver(laying.endId, laying.endSide, "handleIn");
        if (!atStart || !atEnd) continue;
        for (const change of [atStart, atEnd]) {
          if (change === "fits") continue;
          const was = change.point[change.slot];
          change.point[change.slot] = change.handle;
          // The slot it came from is given what lay here, unless another curve still bends by it.
          if (!heldSlot(change.point.id, change.from)) change.point[change.from] = was;
          // With two handles that do not run on in one line a smooth point is a split one.
          if (change.point.mode === "smooth" && !runOnInOneLine(change.point)) change.point.mode = "split";
        }
        ({ startSide, endSide, startId, endId } = laying);
        handedOver = true;
        break;
      }
    }
    remaining.push({
      id: createLocalId("sketch-segment"),
      startId,
      endId,
      kind: joinedKind(a, b),
      ...(a.construction && b.construction ? { construction: true } : {}),
    });
    // Both halves curved, and both read as arcs of one circle: lengthen the handles to the whole arc.
    const start = pointById.get(startId);
    const end = pointById.get(endId);
    if (!start || !end || isLine(a) || isLine(b)) continue;
    // Only a chain that runs one way (start -> removed -> end) hands its handles on as they are:
    // the start's handleOut and the end's handleIn then belonged to the removed sides alone.
    if (!handedOver && (startSide.startId !== startId || endSide.endId !== endId)) continue;
    // A locked point keeps its handles; the editor would refuse the whole deletion over the longer one. That holds
    // for a chain that runs one way too: beside a locked point the joined curve keeps the handles it has.
    if (start.locked || end.locked) continue;
    const startHandle = start.handleOut;
    const endHandle = end.handleIn;
    const startArc = arcFromHandle(start, startHandle, removed);
    const endArc = arcFromHandle(end, endHandle, removed);
    if (!startArc || !endArc || !startHandle || !endHandle) continue;
    // One continuous circular arc turns opposite ways at its two ends (forward from start, backward from end);
    // an S-curve inflection turns the same way and must keep its handles.
    if (startArc.turn === 0 || endArc.turn === 0 || startArc.turn * endArc.turn >= 0) continue;
    const angle = startArc.angle + endArc.angle;
    if (angle > MAX_JOINED_ARC) continue;
    // A free curve is left alone; only two halves of one circle (radii within 10 %) are rounded out.
    if (Math.abs(startArc.radius - endArc.radius) > 0.1 * Math.max(startArc.radius, endArc.radius)) continue;
    const radius = (startArc.radius + endArc.radius) / 2;
    const reach = (4 / 3) * Math.tan(angle / 4) * radius;
    const startDir = unit(sub(startHandle, start));
    const endDir = unit(sub(endHandle, end));
    if (!startDir || !endDir) continue;
    // The new side runs start -> end, so it reads handleOut at its start and handleIn at its end.
    start.handleOut = { x: start.x + startDir.x * reach, z: start.z + startDir.z * reach };
    end.handleIn = { x: end.x + endDir.x * reach, z: end.z + endDir.z * reach };
  }
  return preserveOpenPathDirections(profile, { ...profile, points, segments: remaining });
}
