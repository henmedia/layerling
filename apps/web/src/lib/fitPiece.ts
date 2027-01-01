import type { ManifoldToplevel, Mat4 } from "manifold-3d";
import * as THREE from "three";
import type { MeshBVH } from "three-mesh-bvh";
import { clearancePairKey, closestPointGeometry, isLatchOnBox, rightWayRound, type ClearanceBox, type ClearanceResult, type ClearanceVec3 } from "@/lib/clearanceCheck";
import type { ClosedLidUnchecked } from "@/lib/closedLid";
import { buildGroupedShapeFromSelection, buildIntersectionShapeFromSelection, disposeManifold, exportBundleScopeOf, shapeToManifoldSolid, visibleExportShapes, type ExportScopedShape } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshAabb } from "@/lib/editorMeshCore";
import { quaternionForShape, rotationPatchFromQuaternion } from "@/lib/geometryRotation";
import { t } from "@/lib/i18n";
import { createLocalId, localIdBase } from "@/lib/localIds";
import { lidOwner } from "@/lib/lidGroup";
import { normalizeLidOptions } from "@/lib/lidTool";
import { noteManifoldFault } from "@/lib/manifoldHandle";
import { hasThickness } from "@/lib/manifoldSkin";
import type { ManifoldSolid } from "@/lib/manifoldSplit";
import { displayShapeName } from "@/lib/shapeCatalog";
import { ensureVasePatternMapsForShapes } from "@/lib/vasePatternMaps";
import { canonicalizeShape, cloneWorkplaneShapeTreeWithFreshIds, isNonSolidShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A fit piece (Discussion #3128): of two parts that go into each other only the place where they do, cut out of both as
 * two small bodies, to print before the parts themselves. The gap between them is the design's own. Both are the
 * intersection of the part with one block, as Intersect makes it: an exact part stays exact in a STEP file.
 */

/** This much of the parts (mm) stays round the fit, so that a wall keeps its thickness. */
export const FIT_PIECE_MARGIN = 3;
/** Of a long fit this much (mm) is proposed, and up to the second value the whole of it. */
const PROPOSED = 20;
const WHOLE_UP_TO = 30;
export const FIT_PIECE_MIN_SIZE = 5;
/** Parts that reach into each other by less than this (mm) only lie against each other. */
const LEAST_DEPTH = 0.2;
/** Faces this far (mm) beyond the narrowest place still belong to the fit; with nothing nearer than FARTHEST there is none. Up to RESTS they touch. */
const CONTACT_REACH = 0.6;
const RESTS = 0.02;
const FARTHEST = 5;
/** A face within 7.5 degrees of an axis, or of square to it, counts as flat along it: a lip with a draft does, a dovetail's flank does not. */
const [ALONG, ACROSS] = [Math.sin(Math.PI / 24), Math.cos(Math.PI / 24)];
/**
 * With more than this share at a slant, of the faces that face along an axis at all, a fit cut short along that axis tests
 * something else: all round of a peg, both flanks of a dovetail. The rounded corners of a long lid stay below it.
 */
const SLANTED_SHARE = 0.6;
/** And with at least this share of all the faces: the chamfer at the end of a long tongue is not what it holds by. */
const SLANTED_LEAST = 0.1;
/** Faces that turn less than 2.5 degrees from each other all look one way; it takes this much of others (mm²) for a fit. */
const [ONE_WAY, LEAST_FIT] = [Math.cos(Math.PI / 72), 0.5];
/** Of a part that fills less than this share of the place its box has in common with the other, only a crumb is in it. */
const CRUMB = 0.01;
/** At most about this many triangles of each part are measured. */
const MAX_SAMPLES = 20_000;

/** One body of the design: its id, the bundle it is in ("" for none), and where the check found it. */
export type FitEnd = { scope: string; id: string; box?: ClearanceBox };

/** The pair a row of the clearance check stands for. With `closing` the first is a lid, set closed by that move. */
export type FitPair = {
  a: FitEnd;
  b: FitEnd;
  near: ClearanceVec3 | null;
  /** The gap the check measured; null where the two touch or overlap. */
  gapMm: number | null;
  closing: { move: number[]; print: [number, number, number, number] } | null;
  unchecked: ClosedLidUnchecked | null;
};

/**
 * Why there is no fit piece. "same": two loose parts of one object; "flat": the two only lie against each other or apart;
 * "screw": a screw lid; "latch": the levers of a draw latch, held to their box by tabs; "short": the length asked for has too little of the fit in it; "open": a part is no closed body; "kind", "changed", "triangles", "failed": as for a closed lid.
 */
export type FitPieceRefusal = "same" | "flat" | "screw" | "latch" | "short" | "open" | ClosedLidUnchecked;

export type FitPieceSizes = {
  /** The length (mm) proposed, and the one that holds the whole fit. */
  size: number;
  whole: number;
  /** Below this the fit is cut through where it only works whole. */
  least: number;
};

export type FitPieceResult =
  | { refused: FitPieceRefusal }
  | (FitPieceSizes & {
    refused: null;
    /** The two pieces where the parts are (a lid's as it prints), when they were asked for. */
    pieces: [WorkplaneShape, WorkplaneShape] | null;
    /** A piece came out in more than one body. */
    loose: boolean;
  });

/** The refusal as the panel and the tool answer say it. */
export function fitPieceRefusalText(refusal: FitPieceRefusal): string {
  const reason = refusal === "same" || refusal === "flat" || refusal === "screw" || refusal === "latch" || refusal === "short" || refusal === "open" ? t(`fitPiece.no.${refusal}`) : t(`clearance.unchecked.${refusal}`);
  return t("fitPiece.no", { reason });
}

const endOf = (part: ClearanceResult["parts"][number]): FitEnd => {
  const id = part.part === null ? part.key : part.key.slice(0, -`#${part.part}`.length);
  return { scope: part.id === id ? "" : part.id, id, box: part.box };
};
/** The parts of a bundle get an id of their own each time it is taken apart: what they are made from stays. */
const sameEnd = (one: FitEnd, other: FitEnd) => one.scope === other.scope && (one.id === other.id || (one.scope !== "" && localIdBase(one.id) === localIdBase(other.id)));

/** What a row of the check's list is to be cut from. The row of a lid and its box stands for the closed lid, however the two lie. */
export function fitPairOf(result: ClearanceResult, key: string): FitPair | null {
  const boxIn = (end: FitEnd) => result.parts.find((part) => {
    const own = endOf(part);
    return own.scope === end.scope && own.id === end.id;
  })?.box;
  const ofLid = (lid: ClearanceResult["lids"][number]): FitPair => ({
    a: { ...lid.ends.lid, box: boxIn(lid.ends.lid) },
    b: { ...lid.ends.body, box: boxIn(lid.ends.body) },
    near: lid.pointBody ?? lid.overlap?.center ?? null, gapMm: lid.gapMm, closing: lid.closing, unchecked: lid.unchecked,
  });
  const lid = result.lids.find((entry) => entry.key === key);
  if (lid) return ofLid(lid);
  const gap = [...result.tight, ...result.fine].find((entry) => clearancePairKey(entry.a, entry.b) === key);
  const touch = result.touching.find((entry) => clearancePairKey(entry.a, entry.b) === key);
  const overlap = result.overlaps.find((entry) => clearancePairKey(entry.a, entry.b) === key);
  const skipped = result.unchecked.find((entry) => clearancePairKey(entry.a, entry.b) === key);
  const found = gap ?? touch ?? overlap ?? skipped;
  if (!found) return null;
  const [a, b] = [found.a, found.b].map((part) => result.parts.find((entry) => entry.key === part));
  if (!a || !b) return null;
  const ends = [endOf(a), endOf(b)];
  const closed = result.lids.find((entry) => entry.closing && ends.some((end) => sameEnd(end, entry.ends.lid)) && ends.some((end) => sameEnd(end, entry.ends.body)));
  if (closed) return ofLid(closed);
  return { a: ends[0], b: ends[1], near: gap?.pointA ?? touch?.point ?? overlap?.center ?? null, gapMm: gap?.gapMm ?? null, closing: null, unchecked: skipped?.reason ?? null };
}

/** The row that says most about the two objects with these ids, as the check's list has it: a lid first, then the narrowest place. */
export function fitPairKey(result: ClearanceResult, [one, other]: readonly string[]): string | null {
  const both = (a: string | undefined, b: string | undefined) => (a === one && b === other) || (a === other && b === one);
  const owner = (key: string) => result.parts.find((part) => part.key === key)?.id;
  const lid = result.lids.find((entry) => both(entry.lid, entry.body));
  const gaps = [...result.tight, ...result.fine].sort((p, q) => p.gapMm - q.gapMm);
  const pair = [...result.overlaps, ...result.touching, ...gaps, ...result.unchecked].find((entry) => both(owner(entry.a), owner(entry.b)));
  // A lid that slides or screws has a row that measures nothing; closed on its box the two have one that does.
  if (lid && (!lid.unchecked || !pair)) return lid.key;
  return pair ? clearancePairKey(pair.a, pair.b) : null;
}

/** How far a box is from being the one of `shape`: first how far it reaches out of that, then how much smaller it is. */
function missesBox(shape: WorkplaneShape, { min, max }: ClearanceBox) {
  const own = meshAabb(shape);
  const beyond = [own.minX - min[0], max[0] - own.maxX, own.minY - min[1], max[1] - own.maxY, own.minZ - min[2], max[2] - own.maxZ];
  return beyond.reduce((sum, by) => sum + (by > 0 ? 1000 * by : -by), 0);
}

type Range = [number, number];
type Box3 = [Range, Range, Range];
const AXES = [0, 1, 2] as const;
const mat4 = (matrix: THREE.Matrix4) => matrix.toArray() as Mat4;
const extent = (range: Range) => range[1] - range[0];
const boxOf = (solid: ManifoldSolid): Box3 => {
  const { min, max } = solid.boundingBox();
  return AXES.map((axis): Range => [min[axis], max[axis]]) as Box3;
};
const common = (one: Box3, other: Box3): Box3 => AXES.map((axis): Range => [Math.max(one[axis][0], other[axis][0]), Math.min(one[axis][1], other[axis][1])]) as Box3;
const grown = (box: Box3, by: number): Box3 => box.map(([low, high]): Range => [low - by, high + by]) as Box3;
const volumeOf = (box: Box3) => box.reduce((product, range) => product * Math.max(0, extent(range)), 1);

/** A bit of a face of the one part that lies beside the other: where, how large, which way it faces and how far the other is. */
type Contact = { of: Side; at: THREE.Vector3; low: THREE.Vector3; high: THREE.Vector3; normal: THREE.Vector3; area: number; gap: number };

/** One of the two parts in the frame the block is cut in. */
type Side = { solid: ManifoldSolid; tree: MeshBVH };

function inBox(runtime: ManifoldToplevel, solid: ManifoldSolid, box: Box3, created: ManifoldSolid[]): ManifoldSolid {
  const cube = runtime.Manifold.cube(box.map(extent) as [number, number, number]);
  const placed = cube.translate(box.map(([low]) => low) as [number, number, number]);
  const cut = solid.intersect(placed);
  created.push(cube, placed, cut);
  return cut;
}

/** The faces of `part`, a piece of `own`, that lie beside `other`. Those the block made are none of its own. */
function contactsOf(part: ManifoldSolid, own: Side, other: Side): Contact[] {
  const mesh = part.getMesh();
  try {
    const { triVerts, vertProperties, numProp } = mesh;
    const step = Math.max(1, Math.ceil(triVerts.length / 3 / MAX_SAMPLES));
    const found: Contact[] = [];
    const corner = (index: number) => new THREE.Vector3(...AXES.map((axis) => vertProperties[triVerts[index] * numProp + axis]) as ClearanceVec3);
    const hit = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 };
    for (let at = 0; at < triVerts.length; at += 3 * step) {
      const corners = [corner(at), corner(at + 1), corner(at + 2)];
      const [a, b, c] = corners;
      const normal = b.clone().sub(a).cross(c.clone().sub(a));
      const area = normal.length() / 2;
      if (area < 1e-6) continue;
      const middle = a.clone().add(b).add(c).divideScalar(3);
      const onOwn = own.tree.closestPointToPoint(middle, hit, 0, 0.02);
      if (!onOwn || onOwn.distance > 0.01) continue;
      normal.normalize();
      let gap = Infinity;
      for (const point of [middle, ...corners.map((outer) => outer.clone().lerp(middle, 0.5))]) {
        const beside = other.tree.closestPointToPoint(point, hit, 0, Math.min(gap, FARTHEST));
        // The end face of a tongue lies near the other part too, but looks past it.
        if (!beside || beside.distance >= gap || (beside.distance > RESTS && Math.abs(beside.point.clone().sub(point).dot(normal)) < 0.5 * beside.distance)) continue;
        gap = beside.distance;
      }
      if (gap === Infinity) continue;
      const span = new THREE.Box3().setFromPoints(corners);
      found.push({ of: own, at: middle, low: span.min, high: span.max, normal, area: area * step, gap });
    }
    return found;
  } finally {
    disposeManifold(mesh);
  }
}

/** `overlap` is what the boxes of the two whole parts have in common. */
type Region = { box: Box3; overlap: Box3; contacts: Contact[] };

/** The bodies of `solid`, those whose boxes meet taken as one: a lip and the skirt round it are one fit, four pegs are four. */
function clustersOf(solid: ManifoldSolid, created: ManifoldSolid[]): Box3[] {
  const bodies = solid.decompose();
  created.push(...bodies);
  const boxes = bodies.filter((body) => hasThickness(body) && body.volume() > 0).map(boxOf);
  for (let at = 0; at < boxes.length; at += 1) {
    const other = boxes.findIndex((box, index) => index > at && common(box, boxes[at]).every((range) => extent(range) > 0));
    if (other < 0) continue;
    const [taken] = boxes.splice(other, 1);
    boxes[at] = AXES.map((axis): Range => [Math.min(boxes[at][axis][0], taken[axis][0]), Math.max(boxes[at][axis][1], taken[axis][1])]) as Box3;
    at = -1;
  }
  return boxes;
}

const bodiesIn = (solid: ManifoldSolid, created: ManifoldSolid[]) => {
  const bodies = solid.decompose();
  created.push(...bodies);
  return bodies.filter((body) => hasThickness(body) && body.volume() > 0).length;
};

/**
 * Whether `side` is the part that goes into the other, as a peg does, and not the one round it: its faces in the fit look
 * outward. Summed over a closed ring of faces that is twice the volume within, above zero for pegs and below it for holes.
 * Along each axis it is taken from the middle of the faces that look along it: the faces two halves meet with all look one
 * way and then count for nothing.
 */
function goesInto(contacts: readonly Contact[], side: Side) {
  return AXES.reduce<number>((total, axis) => {
    const faces = contacts.map(({ of, at, normal, area }) => ({ at: at.getComponent(axis), out: (of === side ? area : -area) * normal.getComponent(axis) }));
    const middle = faces.reduce((sum, { at, out }) => sum + at * Math.abs(out), 0) / (faces.reduce((sum, { out }) => sum + Math.abs(out), 0) || 1);
    return total + faces.reduce((sum, { at, out }) => sum + out * (at - middle), 0);
  }, 0) > 0;
}

/** Where the two reach into each other, in this frame, and the faces that lie beside each other there; null where they do not. */
function regionOf(runtime: ManifoldToplevel, a: Side, b: Side, near: THREE.Vector3 | null, created: ManifoldSolid[]): Region | null {
  // A hair less than the boxes have in common: a rim that rests on the other is not in it.
  const overlap = grown(common(boxOf(a.solid), boxOf(b.solid)), -0.02);
  if (overlap.some((range) => extent(range) < LEAST_DEPTH - 0.04)) return null;
  const parts = [a, b].map((side) => inBox(runtime, side.solid, overlap, created));
  // A round peg in a square hole: the part round the other has nothing within the box of that one.
  const [one, other] = parts.map((part) => (part.volume() < CRUMB * volumeOf(overlap) ? overlap : boxOf(part)));
  let box = common(one, other);
  if (box.some((range) => extent(range) < LEAST_DEPTH - 0.04)) return null;
  const contactsIn = (region: Box3) => {
    const around = grown(region, 1);
    const all = [[a, b], [b, a]].flatMap(([own, other]) => contactsOf(inBox(runtime, own.solid, around, created), own, other));
    // A shoulder that rests on the other part says nothing about the room the rest has.
    const least = all.reduce((lowest, { gap }) => (gap > RESTS ? Math.min(lowest, gap) : lowest), Infinity);
    return all.filter(({ gap }) => gap <= RESTS || gap <= least + CONTACT_REACH);
  };
  const beside = contactsIn(overlap);
  // The part round the other may have but a corner within the box of that one, as beside the slant of a latch's tongue: of
  // the part that goes in all counts that has faces of the two beside each other.
  const index = goesInto(beside, a) ? 0 : 1;
  box = box.map(([low, high], axis): Range => [
    Math.max([one, other][index][axis][0], beside.reduce((least, contact) => Math.min(least, contact.low.getComponent(axis)), low)),
    Math.min([one, other][index][axis][1], beside.reduce((most, contact) => Math.max(most, contact.high.getComponent(axis)), high)),
  ]) as Box3;
  let contacts = contactsIn(box);
  if (!contacts.length) return null;
  // Of several fits beside each other, as four pegs have, the one with the narrowest place is enough, if it holds by itself.
  // Only the part that goes into the other is taken apart like that: the box of a five-sided peg leaves separate corners of
  // the plate, and none of them is a fit of its own.
  const target = near ?? contacts.reduce((best, contact) => (contact.gap < best.gap ? contact : best)).at;
  const clusters = clustersOf(parts[index], created);
  if (clusters.length > 1) {
    const distance = (cluster: Box3) => Math.hypot(...AXES.map((axis) => Math.max(0, cluster[axis][0] - target.getComponent(axis), target.getComponent(axis) - cluster[axis][1])));
    const single = common(box, clusters.reduce((best, cluster) => (distance(cluster) < distance(best) ? cluster : best)));
    if (single.every((range) => extent(range) >= LEAST_DEPTH) && volumeOf(single) <= 0.9 * volumeOf(box)) {
      const own = contactsIn(single);
      const holds = own.some((contact) => contact.of === [a, b][index] && own.some((facing) => facing.of === contact.of && contact.normal.dot(facing.normal) < -0.45 && contact.at.distanceTo(facing.at) > 1));
      if (holds && [a, b].every((side) => bodiesIn(inBox(runtime, side.solid, grown(single, FIT_PIECE_MARGIN), created), created) === 1)) [box, contacts] = [single, own];
    }
  }
  return { box, overlap, contacts };
}

/** The way most of the faces of the fit look, and those that look another way; `first` is the part they are seen from. */
function mainAndOther(contacts: readonly Contact[], first: Side) {
  const out = ({ of, normal }: Contact) => (of === first ? normal : normal.clone().negate());
  // By direction, not by the largest triangle: a flat face can come in many small ones.
  const ways = new Map<string, { way: THREE.Vector3; area: number }>();
  for (const contact of contacts) {
    const way = out(contact);
    const key = way.toArray().map((value) => Math.round(value * 100) || 0).join(" ");
    const have = ways.get(key);
    if (have) have.area += contact.area;
    else ways.set(key, { way, area: contact.area });
  }
  const main = [...ways.values()].reduce((most, entry) => (entry.area > most.area ? entry : most)).way;
  return { alike: contacts.filter((contact) => out(contact).dot(main) >= ONE_WAY), other: contacts.filter((contact) => out(contact).dot(main) < ONE_WAY) };
}

/**
 * Whether the two go into each other in these pieces of them, and not only lie against each other as at a seam: their
 * faces beside each other look more than one way. Measured on the pieces themselves: the box of a face at a slant also
 * covers places the face does not reach.
 */
function holdsFit(pieces: readonly ManifoldSolid[], sides: readonly Side[], region: Region) {
  const reach = region.contacts.reduce((most, { gap }) => Math.max(most, gap), 0);
  const faces = pieces.flatMap((piece, index) => contactsOf(piece, sides[index], sides[1 - index])).filter(({ gap }) => gap <= reach + 1e-3);
  return faces.length > 0 && mainAndOther(faces, sides[0]).other.reduce((sum, { area }) => sum + area, 0) > LEAST_FIT;
}

/**
 * Where a window is sought when none near the narrowest place holds a fit, as where that is a point on the seam or in the
 * middle of a side: where faces that look different ways come together, as at a corner, and at the nearest face of each.
 */
function placesOnFit({ contacts }: Region, first: Side, near: THREE.Vector3): THREE.Vector3[] {
  const { alike, other } = mainAndOther(contacts, first);
  if (!other.length) return [];
  const main = alike.reduce((box, { low, high }) => box.expandByPoint(low).expandByPoint(high), new THREE.Box3());
  const meeting = other.map(({ low, high }) => {
    const [from, to] = [low.clone().max(main.min), high.clone().min(main.max)];
    return { at: from.clone().add(to).multiplyScalar(0.5), apart: AXES.reduce<number>((sum, axis) => sum + Math.max(0, from.getComponent(axis) - to.getComponent(axis)), 0) };
  });
  const least = meeting.reduce((lowest, { apart }) => Math.min(lowest, apart), Infinity);
  const nearest = (places: ReadonlyArray<{ at: THREE.Vector3 }>) => places.reduce((best, place) => (place.at.distanceTo(near) < best.at.distanceTo(near) ? place : best)).at;
  return [meeting.filter(({ apart }) => apart < least + 0.01), other, alike].map(nearest);
}

/** The frame the faces of the fit stand square in: its largest face, and the largest square to that or else, as for a peg with seven sides, the way it goes in. */
function frameOf(contacts: readonly Contact[]): THREE.Quaternion {
  const largest = (from: readonly Contact[]) => {
    const areas = new Map<string, { normal: THREE.Vector3; area: number }>();
    for (const { normal, area } of from) {
      const facing = [normal.x, normal.y, normal.z].find((value) => Math.abs(value) > 1e-3)! < 0 ? normal.clone().negate() : normal;
      const key = facing.toArray().map((value) => value.toFixed(2)).join(" ");
      const have = areas.get(key);
      if (have) have.area += area;
      else areas.set(key, { normal: facing.clone(), area });
    }
    return [...areas.values()].reduce<{ normal: THREE.Vector3; area: number } | null>((best, entry) => (!best || entry.area > best.area ? entry : best), null)?.normal ?? null;
  };
  const first = largest(contacts);
  if (!first) return new THREE.Quaternion();
  const second = (largest(contacts.filter(({ normal }) => Math.abs(normal.dot(first)) < 0.02))?.clone().projectOnPlane(first)
    ?? largest(contacts.filter(({ normal }) => Math.abs(normal.dot(first)) < 0.9))?.clone().cross(first))?.normalize()
    ?? new THREE.Vector3(...(Math.abs(first.y) < 0.9 ? [0, 1, 0] : [1, 0, 0]) as ClearanceVec3).projectOnPlane(first).normalize();
  const directions = [first, second, first.clone().cross(second)];
  // The turn nearest to none: each axis of the scene goes to the direction closest to it.
  const axes: THREE.Vector3[] = [];
  for (const axis of [1, 0]) {
    const unit = new THREE.Vector3().setComponent(axis, 1);
    const at = directions.reduce((best, direction, index) => (Math.abs(direction.dot(unit)) > Math.abs(directions[best].dot(unit)) + 1e-9 ? index : best), 0);
    const [direction] = directions.splice(at, 1);
    axes[axis] = direction.dot(unit) < 0 ? direction.clone().negate() : direction.clone();
  }
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(axes[0], axes[1], axes[0].clone().cross(axes[1])));
}

type Window = { box: Box3; ends: Array<-1 | 0 | 1> };

/** The places `size` mm of the fit can be kept, best first: the corner with faces in the most directions, the nearest one to the narrowest place among those. */
function windowsOf({ box, contacts }: Region, size: number, near: THREE.Vector3): Window[] {
  const choices = box.map((range, axis): Array<[Range, -1 | 0 | 1]> => {
    if (extent(range) <= size + 1e-6) return [[range, 0]];
    const middle = Math.min(range[1] - size / 2, Math.max(range[0] + size / 2, near.getComponent(axis)));
    return [[[range[0], range[0] + size], -1], [[range[1] - size, range[1]], 1], [[middle - size / 2, middle + size / 2], 0]];
  });
  const windows: Array<{ window: Window; score: number[] }> = [];
  for (const x of choices[0]) for (const y of choices[1]) for (const z of choices[2]) {
    const chosen = [x, y, z];
    const kept = chosen.map(([range]) => range) as Box3;
    const inside = contacts.filter((contact) => AXES.every((axis) => contact.high.getComponent(axis) > kept[axis][0] && contact.low.getComponent(axis) < kept[axis][1]));
    const directions = AXES.filter((axis) => inside.some((contact) => Math.abs(contact.normal.getComponent(axis)) > ACROSS)).length;
    const middles = chosen.filter(([, end], axis) => end === 0 && choices[axis].length > 1).length;
    const away = Math.hypot(...AXES.map((axis) => Math.max(0, kept[axis][0] - near.getComponent(axis), near.getComponent(axis) - kept[axis][1])));
    const score = [inside.length ? 1 : 0, directions, -middles, -away];
    windows.push({ window: { box: kept, ends: chosen.map(([, end]) => end) }, score });
  }
  return windows.sort((one, other) => {
    const differs = one.score.findIndex((value, index) => Math.abs(value - other.score[index]) > 1e-6);
    return differs < 0 ? 0 : other.score[differs] - one.score[differs];
  }).map(({ window }) => window);
}

/** How large the piece has to be, how large it is proposed and how large the whole fit is. */
export function fitPieceSizes(region: Region, near: THREE.Vector3): FitPieceSizes {
  const { box, contacts } = region;
  const whole = Math.ceil(Math.max(...box.map(extent)) * 10 - 1e-3) / 10;
  const area = (of: (contact: Contact) => boolean) => contacts.reduce((sum, contact) => sum + (of(contact) ? contact.area : 0), 0);
  const slanted = (contact: Contact, axis: number) => {
    const facing = Math.abs(contact.normal.getComponent(axis));
    return facing > ALONG && facing < ACROSS;
  };
  const onlyWhole = AXES.filter((axis) => {
    const leaning = area((contact) => slanted(contact, axis));
    return leaning > SLANTED_LEAST * area(() => true) && leaning > SLANTED_SHARE * area((contact) => Math.abs(contact.normal.getComponent(axis)) > ALONG);
  });
  let least = Math.max(0, ...onlyWhole.map((axis) => extent(box[axis])));
  if (least < whole) {
    // A rounded corner is kept whole, with a bit of the straight edge behind it.
    const [window] = windowsOf(region, Math.max(PROPOSED, least), near);
    for (const axis of AXES) {
      const end = window.ends[axis];
      if (!end) continue;
      const others = AXES.filter((other) => other !== axis);
      const spans = contacts
        .filter((contact) => slanted(contact, axis) && others.every((other) => contact.high.getComponent(other) > window.box[other][0] && contact.low.getComponent(other) < window.box[other][1]))
        .map((contact): Range => (end < 0 ? [contact.low.getComponent(axis) - box[axis][0], contact.high.getComponent(axis) - box[axis][0]] : [box[axis][1] - contact.high.getComponent(axis), box[axis][1] - contact.low.getComponent(axis)]))
        .sort((one, other) => one[0] - other[0]);
      let reach = 0;
      for (const [from, to] of spans) {
        if (from > reach + 1) break;
        reach = Math.max(reach, to);
      }
      if (reach > 0) least = Math.max(least, reach + FIT_PIECE_MARGIN);
    }
  }
  least = Math.min(whole, Math.max(0, Math.ceil(least * 10 - 1e-3) / 10));
  return { whole, least, size: whole <= WHOLE_UP_TO ? whole : Math.min(whole, Math.max(PROPOSED, least)) };
}

/** The body as the export writes it, the loose holes that reach it cut out of it as Group cuts them. */
async function wholeBody(shape: WorkplaneShape, visible: readonly WorkplaneShape[]): Promise<WorkplaneShape | null> {
  const scope = exportBundleScopeOf(shape);
  const holes = visible.filter((other) => other.hole && !isNonSolidShape(other) && (scope === undefined || exportBundleScopeOf(other) !== scope));
  const bare = (body: WorkplaneShape): WorkplaneShape => {
    const { exportBundleScope: _scope, exportPatternPair: _pair, ...rest } = cloneWorkplaneShapeTreeWithFreshIds(body, "fit") as ExportScopedShape;
    return { ...rest, locked: false, hidden: false };
  };
  if (!holes.length) return bare(shape);
  const made = await buildGroupedShapeFromSelection([bare(shape), ...holes.map(bare)], Number.POSITIVE_INFINITY);
  // The kernel's memory gave out: the body without its holes would be another one.
  if (!made.group && !made.hasSolid) throw new Error(made.failureNotice);
  // Holes that miss the body leave no group: it is whole as it stands.
  return made.group ? { ...made.group, name: displayShapeName(shape), color: shape.color } : made.consumed ? null : bare(shape);
}

/** `shape` moved as a stiff body by `move`. */
function movedBy(shape: WorkplaneShape, move: THREE.Matrix4): WorkplaneShape {
  const centre = new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z).applyMatrix4(move);
  const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(move)).multiply(quaternionForShape(shape));
  return { ...shape, ...rotationPatchFromQuaternion(turn), x: centre.x, z: centre.z, elevation: centre.y - shape.height / 2 };
}

/** The solid of `shape`; null when it is no closed body. */
function closedSolid(runtime: ManifoldToplevel, shape: WorkplaneShape, created: ManifoldSolid[]): ManifoldSolid | null {
  try {
    const solid = shapeToManifoldSolid(runtime, shape, created);
    if (!solid) return null;
    created.push(solid);
    return solid.status() === "NoError" && solid.numTri() > 0 ? rightWayRound(runtime, solid, created) : null;
  } catch (error) {
    if (noteManifoldFault(error)) throw error;
    return null;
  }
}

/**
 * The fit piece of a pair among `source`, the shapes the check was made with: how large it is proposed and, with `make`,
 * the two pieces for `size` (the proposed one without). Nothing in `source` changes.
 */
export async function fitPiece(source: readonly WorkplaneShape[], pair: FitPair, options: { size?: number; make?: boolean } = {}): Promise<FitPieceResult> {
  if (pair.a.id === pair.b.id && pair.a.scope === pair.b.scope) return { refused: "same" };
  await ensureVasePatternMapsForShapes(source);
  const { visible } = visibleExportShapes(source);
  // The box of a lid as the check finds it, also one in a group: only among what is in the same bundle.
  const boxOfLid = (lid: WorkplaneShape) => lidOwner(visible.filter((shape) => exportBundleScopeOf(shape) === exportBundleScopeOf(lid)), lid);
  const matching = (end: FitEnd) => visible.filter((shape) => !shape.hole && sameEnd({ scope: exportBundleScopeOf(shape) ?? "", id: shape.id }, end));
  // In a bundle the halves of a split or the pieces of a puzzle can have one base: the one that stands where the check found it.
  const best = (end: FitEnd) => {
    const all = matching(end);
    if (all.length < 2 || !end.box) return all[0];
    const box = end.box;
    return all.map((shape) => ({ shape, off: missesBox(shape, box) })).reduce((least, next) => (next.off < least.off ? next : least)).shape;
  };
  let found: Array<WorkplaneShape | undefined> = [best(pair.a), best(pair.b)];
  if (found[0] === found[1]) {
    // In a bundle, a lid made up to 1.217.0 for a box that was in a group has the box's base.
    const both = matching(pair.a);
    const lid = both.find((shape) => shape.lidFor && both.includes(boxOfLid(shape)!));
    found = [lid, lid && boxOfLid(lid)!];
  } else if (found[0]?.lidFor && !pair.b.box) {
    const owner = boxOfLid(found[0]);
    if (owner && matching(pair.b).includes(owner)) found[1] = owner;
  }
  const screwed = [found, [...found].reverse()].some(([lid, body]) => lid?.lidFor && body && boxOfLid(lid) === body && ["screw", "screwIn"].includes(normalizeLidOptions(lid!.lidFor!.options).type));
  if (screwed) return { refused: "screw" };
  if (pair.unchecked) return { refused: pair.unchecked };
  if (!found[0] || !found[1]) return { refused: "failed" };
  if (isLatchOnBox(found[0], found[1], source)) return { refused: "latch" };
  const runtime = await getManifoldRuntime();
  const created: ManifoldSolid[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  try {
    const bodies = [await wholeBody(found[0], visible), await wholeBody(found[1], visible)];
    if (!bodies[0] || !bodies[1]) return { refused: "open" };
    if (pair.closing) bodies[0] = movedBy(bodies[0], new THREE.Matrix4().fromArray(pair.closing.move));
    const solids = bodies.map((body) => closedSolid(runtime, body!, created));
    if (!solids[0] || !solids[1]) return { refused: "open" };
    const inFrame = (frame: THREE.Quaternion) => {
      const back = new THREE.Matrix4().makeRotationFromQuaternion(frame.clone().invert());
      const sides = solids.map((solid): Side => {
        const turned = solid!.transform(mat4(back));
        created.push(turned);
        const geometry = closestPointGeometry(turned);
        geometries.push(geometry);
        return { solid: turned, tree: geometry.boundsTree as MeshBVH };
      });
      const near = pair.near ? new THREE.Vector3(...pair.near).applyMatrix4(back) : null;
      const region = regionOf(runtime, sides[0], sides[1], near, created);
      return region && { frame, sides, region, near: near ?? region.contacts.reduce((best, contact) => (contact.gap < best.gap ? contact : best)).at };
    };
    let cut = inFrame(new THREE.Quaternion());
    if (!cut) return { refused: "flat" };
    // Parts that stand at an angle are cut square to their own faces.
    const frame = frameOf(cut.region.contacts);
    if (frame.angleTo(new THREE.Quaternion()) > 1e-3) {
      const turned = inFrame(frame);
      // They overlapped along the plate's axes only: seen square to their own faces they lie beside each other.
      if (!turned) return { refused: "flat" };
      const square = ({ contacts }: Region) => contacts.reduce((sum, { area, normal }) => sum + (normal.toArray().some((value) => Math.abs(value) > ACROSS) ? area : 0), 0) / contacts.reduce((sum, { area }) => sum + area, 0);
      const better = square(turned.region) > square(cut.region) + 0.1 || volumeOf(turned.region.box) < 0.9 * volumeOf(cut.region.box);
      if (better && volumeOf(turned.region.overlap) < 1.02 * volumeOf(cut.region.overlap)) cut = turned;
    }
    const sizes = fitPieceSizes(cut.region, cut.near);
    if (!options.make) return { refused: null, ...sizes, pieces: null, loose: false };
    const size = Math.min(sizes.whole, Math.max(Math.min(FIT_PIECE_MIN_SIZE, sizes.whole), options.size ?? sizes.size));
    const { sides, region } = cut;
    // The margin goes outside the fit, not where it is cut short.
    const blockWith = (window: Window, margin: number) => window.box.map(([low, high], axis): Range => {
      const full = region.box[axis];
      return [low > full[0] + 1e-6 ? low : low - margin, high < full[1] - 1e-6 ? high : high + margin];
    }) as Box3;
    const piecesIn = (block: Box3) => sides.map((side) => inBox(runtime, side.solid, block, created));
    // Beside the point of a triangle a corner can hold nothing of one of the two, and beside a tongue that runs at an angle nothing but the seam.
    const bothIn = (pieces: readonly ManifoldSolid[]) => pieces.every((piece) => piece.volume() > 1);
    const holds = (choice: Window) => {
      const pieces = piecesIn(blockWith(choice, FIT_PIECE_MARGIN));
      return bothIn(pieces) && holdsFit(pieces, sides, region);
    };
    let window: Window | undefined;
    if (size < sizes.whole) {
      const tried = new Set<string>();
      for (const place of [cut.near, ...placesOnFit(region, sides[0], cut.near)]) {
        window ??= windowsOf(region, size, place).find((choice) => {
          // The corners are the same ones for every place.
          const key = choice.box.flat().map((value) => value.toFixed(6)).join(" ");
          if (tried.has(key)) return false;
          tried.add(key);
          return holds(choice);
        });
      }
      // A longer piece only helps where the whole fit can be told from a seam; one too small or too shallow for that is cut as long as asked.
      if (!window && holds(windowsOf(region, sizes.whole, cut.near)[0])) return { refused: "short" };
    }
    window ??= windowsOf(region, size, cut.near).find((choice) => bothIn(piecesIn(blockWith(choice, FIT_PIECE_MARGIN))));
    if (!window) return { refused: "flat" };
    // Where something of a part comes along loose, another margin may do.
    const margin = [FIT_PIECE_MARGIN, 2, 4, 6, 9, 13].find((value) => piecesIn(blockWith(window, value)).every((piece) => bodiesIn(piece, created) === 1));
    const block = blockWith(window, margin ?? FIT_PIECE_MARGIN);
    const volumes = piecesIn(block).map((piece) => piece.volume());
    const [width, height, depth] = block.map(extent);
    const centre = new THREE.Vector3(...block.map(([low, high]) => (low + high) / 2) as ClearanceVec3).applyQuaternion(cut.frame);
    const pieces: WorkplaneShape[] = [];
    for (const [index, body] of bodies.entries()) {
      const name = t("fitPiece.name", { name: displayShapeName(found[index]!) });
      const cutter = canonicalizeShape({
        id: createLocalId("fit-block"), name: t("shape.box"), kind: "box", color: body!.color, ...rotationPatchFromQuaternion(cut.frame),
        width, height, depth, size: Math.max(width, depth), x: centre.x, z: centre.z, elevation: centre.y - height / 2, locked: false, hidden: false,
      } as WorkplaneShape);
      const { group, failureNotice } = await buildIntersectionShapeFromSelection([body!, cutter], Number.POSITIVE_INFINITY);
      if (failureNotice) throw new Error(failureNotice);
      const solid = group && closedSolid(runtime, group, created);
      // The stand-in for a mesh the kernel refuses is a skin, not a body.
      if (!group || !solid || Math.abs(solid.volume() - volumes[index]) > Math.max(0.1, volumes[index] * 0.01)) return { refused: "open" };
      const piece = canonicalizeShape({ ...group, name, color: found[index]!.color, groupOperation: "intersection" });
      pieces.push(index === 0 && pair.closing ? { ...piece, ...rotationPatchFromQuaternion(new THREE.Quaternion(...pair.closing.print).multiply(quaternionForShape(piece))) } : piece);
    }
    return { refused: null, ...sizes, size, pieces: pieces as [WorkplaneShape, WorkplaneShape], loose: margin === undefined };
  } finally {
    for (const geometry of geometries) {
      geometry.boundsTree = undefined;
      geometry.dispose();
    }
    for (const solid of new Set(created)) {
      try {
        disposeManifold(solid);
      } catch {
        // Freed already.
      }
    }
  }
}
