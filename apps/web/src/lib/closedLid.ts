import type { ManifoldToplevel, Mat4 } from "manifold-3d";
import * as THREE from "three";
import type { ClearanceBox, ClearanceVec3 } from "@/lib/clearanceCheck";
import { disposeManifold, restoreGroupedChildren, targetsToManifoldSolid } from "@/lib/editorBooleans";
import { quaternionForShape, rotationPatchFromQuaternion } from "@/lib/geometryRotation";
import { isLidBox, lidBodyUnderTexture, lidBodyUp, lidGroupBody, lidGroupPart, lidOwner } from "@/lib/lidGroup";
import { isRenamedOwner } from "@/lib/localIds";
import { DIMPLE_PLAY, LID_FITS, lidBoxTurn, lidForShapes, normalizeLidOptions, type LidOptions } from "@/lib/lidTool";
import { freeManifold } from "@/lib/manifoldHandle";
import type { ManifoldSolid } from "@/lib/manifoldSplit";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The fit of a lid on its box, for Check clearance (Discussion #3126). A lid lies beside its box, or on it, where the two
 * touch at the rim: neither says how much room its lip or its rim has. So the lid is set closed on the box in thought,
 * wherever it lies, and the narrowest gap beside it is measured, level by level: the rim it rests on does not count.
 */

/** Closed, a common volume from this size on (mm³) means the lid does not go on; below it is rounding where the two meet. */
const LID_OVERLAP_MM3 = 0.1;
/** A gap this much (mm) below the least one still passes: a round lip and its opening are polygons, each with corners of its own. */
const LID_GAP_TOLERANCE = 0.03;
/** The lid is measured lifted by this much (mm), so that the rim it rests on is no common volume. */
const LIFT = 0.01;
/** Levels (mm) are taken this far above and below each height at which either body changes. */
const BESIDE_LEVEL = 0.01;
/** At most this many levels are measured; a finely rounded edge has more heights than that. */
const MAX_LEVELS = 60;
/** This share of the lid Make lid makes for the box now must be in the lid that is there, or it is not the lid of this box any more. */
const SAME_LID = 0.75;
/** From this share on the two lids are the same, but for rounding. */
const ALIKE = 0.99999;
/** And from this share on where the lid that is there is an exact body and the fresh one a mesh: round, their polygons differ. */
const NEARLY_ALIKE = 0.998;
/** From this share on another way a lid can lie counts as the same all round, but for what its corners have. */
const SAME_ALL_ROUND = 0.9;

/**
 * Why a fit was not measured. "kind": the lid does not go straight down (screwed, locked, slid in, hinged, latched, split,
 * tethered); "changed": the lid or the box is not what Make lid made any more; "triangles" and "failed" as for a pair.
 */
export type ClosedLidUnchecked = "kind" | "changed" | "triangles" | "failed";

export type ClosedLid = {
  /** The key of the row this stands for in the list and the view. */
  key: string;
  /** The objects' ids, a part of a bundle under the bundle's. */
  lid: string;
  body: string;
  lidName: string;
  bodyName: string;
  unchecked: ClosedLidUnchecked | null;
  /** The narrowest gap beside the closed lid; null where nothing lies beside it (a flat lid) or the lid does not go on. */
  gapMm: number | null;
  /** Less room than the least gap a lid is made with. */
  tight: boolean;
  /** Where that gap is: on the lid as it is closed, and on the body. */
  pointLid: ClearanceVec3 | null;
  pointBody: ClearanceVec3 | null;
  /** The two bodies: their ids, and the bundle each is in ("" for none). */
  ends: { lid: { scope: string; id: string }; body: { scope: string; id: string } };
  /** The move (a 4 x 4 matrix, column by column) that closes the lid from where it lies, and the turn (x, y, z, w) from closed to how it prints. */
  closing: { move: number[]; print: [number, number, number, number] } | null;
  /** Set when the closed lid runs into the body: the common volume, as an overlap of the clearance check has it. */
  overlap: { volumeMm3: number; center: ClearanceVec3; box: ClearanceBox; positions: number[] } | null;
};

export type LidAndBody = { lid: WorkplaneShape; body: WorkplaneShape };

/** The least gap a lid needs: this printer's play when it is measured, otherwise the tightest fit Make lid offers. */
export function closedLidLeastGap(play: number | null) {
  return play ?? LID_FITS[0];
}

/** Whether `lid` was made for `shape`. A box taken into a bundle, or out of one, got an id made from its own. */
export function isBoxOfLid(shape: WorkplaneShape, lid: WorkplaneShape) {
  if (!lid.lidFor || shape.id === lid.id) return false;
  return shape.id === lid.lidFor.body || (!shape.lidFor && isRenamedOwner(shape.id, lid.lidFor.body));
}

/** The box of each lid among `shapes`, and the lids of each box, that are visible in the design but not among `shapes`. */
export function lidMates(shapes: readonly WorkplaneShape[], design: readonly WorkplaneShape[]): WorkplaneShape[] {
  const ids = new Set(shapes.map((shape) => shape.id));
  const owners = new Set(shapes.flatMap((chosen) => {
    const owner = lidOwner(design, chosen);
    return owner ? [owner.id] : [];
  }));
  return design.filter((shape) => {
    if (ids.has(shape.id) || shape.hidden) return false;
    if (owners.has(shape.id)) return true;
    const owner = lidOwner(design, shape);
    return Boolean(owner && ids.has(owner.id));
  });
}

/** Whether this lid is closed by setting it straight down on its box. */
export function lidGoesStraightDown(given: Partial<Record<keyof LidOptions, unknown>>) {
  const options = normalizeLidOptions(given);
  return ["plug", "cap", "both", "flat"].includes(options.type) && !options.hinge && !options.latches && !options.tether && options.split === "none";
}

/** What Make lid made the lid for: the body as it stands, without what the lid itself put into its group. */
function lidTargets(body: WorkplaneShape): WorkplaneShape[] {
  const bare = lidBodyUnderTexture(body);
  const box = lidGroupBody(bare, isLidBox);
  if (box) return [box];
  return bare.groupedShapes?.some(lidGroupPart) ? restoreGroupedChildren(bare).filter((part) => !lidGroupPart(part)) : [bare];
}

const matrixOf = (turn: THREE.Quaternion) => new THREE.Matrix4().makeRotationFromQuaternion(turn);
const mat4 = (matrix: THREE.Matrix4) => matrix.toArray() as Mat4;
const pointBy = (point: ClearanceVec3, matrix: THREE.Matrix4) => new THREE.Vector3(...point).applyMatrix4(matrix).toArray() as ClearanceVec3;
const mid = (box: ClearanceBox): ClearanceVec3 => [0, 1, 2].map((axis) => (box.min[axis] + box.max[axis]) / 2) as ClearanceVec3;

function boxOf(solid: ManifoldSolid): ClearanceBox {
  const { min, max } = solid.boundingBox();
  return { min: [min[0], min[1], min[2]], max: [max[0], max[1], max[2]] };
}

/** The corners of a solid about the vertical through its centre of mass: how far out, how high and in which direction (degrees). */
function cornersAbout(solid: ManifoldSolid) {
  const mesh = solid.getMesh();
  try {
    const at = (corner: number, axis: number) => mesh.vertProperties[mesh.triVerts[corner] * mesh.numProp + axis];
    const [ox, oy, oz] = [0, 1, 2].map((axis) => at(0, axis));
    let [six, x, z] = [0, 0, 0];
    for (let corner = 0; corner < mesh.triVerts.length; corner += 3) {
      const [a, b, c] = [0, 1, 2].map((next) => new THREE.Vector3(at(corner + next, 0) - ox, at(corner + next, 1) - oy, at(corner + next, 2) - oz));
      const volume = a.dot(new THREE.Vector3().crossVectors(b, c));
      six += volume;
      x += volume * (a.x + b.x + c.x);
      z += volume * (a.z + b.z + c.z);
    }
    const [mx, mz] = [ox + x / (4 * six), oz + z / (4 * six)];
    const low = solid.boundingBox().min[1];
    return Array.from({ length: mesh.vertProperties.length / mesh.numProp }, (_, index) => {
      const [px, py, pz] = [0, 1, 2].map((axis) => mesh.vertProperties[index * mesh.numProp + axis]);
      return { out: Math.hypot(px - mx, pz - mz), height: py - low, turn: THREE.MathUtils.radToDeg(Math.atan2(-(pz - mz), px - mx)) };
    });
  } finally {
    disposeManifold(mesh);
  }
}

/** The turns about the vertical that could bring `lid` to stand as `fresh`: by the corners there are fewest of, such as a tab's. */
function turnsByCorners(lid: ManifoldSolid, fresh: ManifoldSolid): number[] {
  const rings = new Map<string, number[]>();
  for (const { out, height, turn } of cornersAbout(fresh)) {
    if (out < 1) continue;
    const ring = `${out.toFixed(1)} ${height.toFixed(1)}`;
    rings.set(ring, [...(rings.get(ring) ?? []), turn]);
  }
  const [ring, turns] = [...rings].sort(([, one], [, other]) => one.length - other.length)[0] ?? [];
  if (!ring || !turns || turns.length > 16) return [];
  const [out, height] = ring.split(" ").map(Number);
  return cornersAbout(lid).filter((corner) => Math.abs(corner.out - out) < 0.06 && Math.abs(corner.height - height) < 0.06).slice(0, 16).map((corner) => turns[0] - corner.turn);
}

/** The directions (degrees) the largest upright sides of a solid face, largest first. */
function sidesOf(solid: ManifoldSolid): number[] {
  const mesh = solid.getMesh();
  try {
    const areas = new Map<number, number>();
    const corner = (index: number) => new THREE.Vector3(...[0, 1, 2].map((axis) => mesh.vertProperties[mesh.triVerts[index] * mesh.numProp + axis]) as ClearanceVec3);
    for (let at = 0; at < mesh.triVerts.length; at += 3) {
      const from = corner(at);
      const side = corner(at + 1).sub(from).cross(corner(at + 2).sub(from));
      const area = side.length();
      if (area < 1e-6 || Math.abs(side.y) > area * 0.01) continue;
      const turn = Math.round(THREE.MathUtils.radToDeg(Math.atan2(-side.z, side.x)) * 100) / 100;
      areas.set(turn, (areas.get(turn) ?? 0) + area);
    }
    const largest = Math.max(...areas.values());
    return [...areas].filter(([, area]) => area > largest / 2).sort(([, one], [, other]) => other - one).map(([turn]) => turn);
  } finally {
    disposeManifold(mesh);
  }
}

/** The turns that could bring `lid` to stand as `fresh` by their large sides; none for a round one, which has no such side. */
function turnsBySides(lid: ManifoldSolid, fresh: ManifoldSolid): number[] {
  const sides = sidesOf(lid);
  const [to] = sidesOf(fresh);
  return to === undefined || sides.length > 16 ? [] : sides.map((side) => to - side);
}

/** The volume `solid`, moved `by` so far, has in common with `other`. */
function sharedVolume(solid: ManifoldSolid, other: ManifoldSolid, by: ClearanceVec3) {
  const moved = solid.translate(by);
  try {
    const common = moved.intersect(other);
    try {
      return common.volume();
    } finally {
      disposeManifold(common);
    }
  } finally {
    disposeManifold(moved);
  }
}

/**
 * The move that lays `lid` over `fresh`, the lid as Make lid makes it for the box now. Either may have been moved, turned
 * or turned over since, and the lid may have been resized or got a grip of its own: then the side it shares with the
 * fresh one counts. `share` says how much of the fresh lid is in the one that is there. The best comes first, and alone
 * where it is the same lid, unless `every` way it can lie is asked for.
 */
type LaidOver = { share: number; move: THREE.Matrix4 };
function laidOver(runtime: ManifoldToplevel, lid: ManifoldSolid, fresh: ManifoldSolid, bodyTurn: number, tab: boolean, created: ManifoldSolid[], every = false): LaidOver[] {
  const target = boxOf(fresh);
  // Of another height it was scaled, or got something on top: where it rests on the rim cannot be told any more.
  const height = ({ min, max }: ClearanceBox) => max[1] - min[1];
  if (Math.abs(height(boxOf(lid)) - height(target)) > 0.02) return [];
  const volume = fresh.volume();
  const degrees = lidBoxTurn(runtime, fresh);
  const found: LaidOver[] = [];
  for (const over of [false, true]) {
    if (found.some(({ share }) => share > 0.95)) break;
    const flip = new THREE.Matrix4().makeRotationX(over ? Math.PI : 0);
    const flipped = over ? lid.transform(mat4(flip)) : lid;
    if (over) created.push(flipped);
    const square = degrees - lidBoxTurn(runtime, flipped);
    const tried = new Set<number>();
    for (const turn of [0, bodyTurn, square, square + 90, square + 180, square + 270, ...turnsByCorners(flipped, fresh), ...turnsBySides(flipped, fresh)]) {
      const rounded = Math.round((((turn % 360) + 360) % 360) * 1000);
      if (tried.has(rounded)) continue;
      tried.add(rounded);
      const turned = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(turn)).multiply(flip);
      // Tried and freed at once: a lid that lies otherwise takes some hundred of them.
      const placed = lid.transform(mat4(turned));
      try {
        const box = boxOf(placed);
        const [low, high] = [[0, 1, 2].map((axis) => target.min[axis] - box.min[axis]), [0, 1, 2].map((axis) => target.max[axis] - box.max[axis])];
        const places = [0, 1, 2].map((axis) => {
          const middle = (low[axis] + high[axis]) / 2;
          if (Math.abs(low[axis] - high[axis]) < 0.01) return [middle];
          // A tab or an added grip sticks out on one side; a lid that was only made narrower lies in the middle.
          return tab || low[axis] > high[axis] ? [middle, low[axis], high[axis]] : [middle];
        });
        for (const x of places[0]) for (const y of places[1]) for (const z of places[2]) {
          const share = sharedVolume(placed, fresh, [x, y, z]) / volume;
          const laid = { share, move: new THREE.Matrix4().makeTranslation(x, y, z).multiply(turned) };
          if (share > ALIKE && !every) return [laid];
          found.push(laid);
        }
      } finally {
        disposeManifold(placed);
      }
    }
  }
  // Shares that differ by rounding alone keep the order they were tried in.
  return found.sort((one, other) => Math.round((other.share - one.share) * 1e6));
}

/** The heights at which a body changes, from its corners. */
function heightsOf(solid: ManifoldSolid): number[] {
  const mesh = solid.getMesh();
  try {
    const heights = new Set<number>();
    for (let at = 1; at < mesh.vertProperties.length; at += mesh.numProp) heights.add(Math.round(mesh.vertProperties[at] * 1000) / 1000);
    return [...heights];
  } finally {
    disposeManifold(mesh);
  }
}

type Point = readonly [number, number];
type FlatGap = { gapMm: number; lid: Point; body: Point };

/** The place on the edge from `a` to `b` nearest to `point`. */
function nearestOnEdge([x, y]: Point, a: Point, b: Point): Point {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const length = dx * dx + dy * dy;
  const along = length > 0 ? Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / length)) : 0;
  return [a[0] + along * dx, a[1] + along * dy];
}

/** The narrowest gap between two outlines that do not cross, where it is less than `best`: it always ends at a corner of one of them. */
function gapBetween(lid: readonly Point[][], body: readonly Point[][], best: FlatGap | null): FlatGap | null {
  let found = best;
  let least = best?.gapMm ?? Infinity;
  const from = (corners: readonly Point[][], outlines: readonly Point[][], ofLid: boolean) => {
    for (const outline of outlines) for (let at = 0; at < outline.length; at += 1) {
      const [a, b] = [outline[at], outline[(at + 1) % outline.length]];
      const [minX, maxX, minY, maxY] = [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])];
      for (const ring of corners) for (const point of ring) {
        if (point[0] < minX - least || point[0] > maxX + least || point[1] < minY - least || point[1] > maxY + least) continue;
        const near = nearestOnEdge(point, a, b);
        const gapMm = Math.hypot(point[0] - near[0], point[1] - near[1]);
        if (gapMm >= least) continue;
        least = gapMm;
        found = ofLid ? { gapMm, lid: point, body: near } : { gapMm, lid: near, body: point };
      }
    }
  };
  from(lid, body, true);
  from(body, lid, false);
  return found;
}

/** The narrowest gap between two bodies within the same level (y), over the levels both reach; null where nothing of the one lies beside the other. */
function gapBeside(lid: ManifoldSolid, body: ManifoldSolid, created: ManifoldSolid[]) {
  const [a, b] = [boxOf(lid), boxOf(body)];
  const [low, high] = [Math.max(a.min[1], b.min[1]), Math.min(a.max[1], b.max[1])];
  const all = [...new Set([low, high, ...heightsOf(lid), ...heightsOf(body)].flatMap((height) => [height - BESIDE_LEVEL, height + BESIDE_LEVEL]))]
    .filter((level) => level > low && level < high).sort((p, q) => p - q);
  const levels = all.length <= MAX_LEVELS ? all : Array.from({ length: MAX_LEVELS }, (_, at) => all[Math.round((at * (all.length - 1)) / (MAX_LEVELS - 1))]);
  // Slices are taken across z: both are turned up for it.
  const up = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  const down = up.clone().invert();
  const upright: ManifoldSolid[] = [];
  for (const solid of [lid, body]) {
    const turned = solid.transform(mat4(up));
    created.push(turned);
    upright.push(turned);
  }
  let best: FlatGap | null = null;
  let at = 0;
  for (const level of levels) {
    const slices: ReturnType<ManifoldSolid["slice"]>[] = [];
    try {
      for (const solid of upright) slices.push(solid.slice(level));
      const common = slices[0].intersect(slices[1]);
      slices.push(common);
      const meet = common.toPolygons()[0]?.[0] as Point | undefined;
      const found: FlatGap | null = meet ? { gapMm: 0, lid: meet, body: meet } : gapBetween(slices[0].toPolygons() as Point[][], slices[1].toPolygons() as Point[][], best);
      if (!found || found === best) continue;
      best = found;
      at = level;
      if (meet) break;
    } finally {
      slices.forEach(freeManifold);
    }
  }
  return best && { gapMm: best.gapMm, pointLid: pointBy([best.lid[0], best.lid[1], at], down), pointBody: pointBy([best.body[0], best.body[1], at], down) };
}

/**
 * Sets `lid` closed on `body` in thought and measures it. `lidSolid` and `bodySolid` are the two as they are printed, in
 * the scene. Where the lid goes comes from Make lid itself: it is made again for the box as it stands now, which says how
 * that lid is closed (`LidShapeResult.closed`), and the lid that is there is laid over it.
 */
export async function closedLidFit(
  runtime: ManifoldToplevel, { lid, body, upOf }: LidAndBody & { upOf?: WorkplaneShape }, lidSolid: ManifoldSolid, bodySolid: ManifoldSolid,
  least: number, created: ManifoldSolid[],
): Promise<Pick<ClosedLid, "unchecked" | "gapMm" | "tight" | "pointLid" | "pointBody" | "closing" | "overlap">> {
  const none = { unchecked: null, closing: null, gapMm: null, tight: false, pointLid: null, pointBody: null, overlap: null };
  if (!lid.lidFor || !lidGoesStraightDown(lid.lidFor.options)) return { ...none, unchecked: "kind" };
  // The box with the end up that the lid was made for, about its own middle.
  const frame = upOf ?? body;
  const [x, y, z] = lid.lidFor.up ?? lidBodyUp(frame);
  const madeUp = new THREE.Vector3(frame.mirrorX ? -x : x, frame.mirrorY ? -y : y, frame.mirrorZ ? -z : z).applyQuaternion(quaternionForShape(frame)).normalize();
  const standing = new THREE.Quaternion().setFromUnitVectors(madeUp, new THREE.Vector3(0, 1, 0));
  const ahead = new THREE.Vector3(1, 0, 0).applyQuaternion(quaternionForShape(body)).applyQuaternion(standing);
  const bodyTurn = Math.atan2(-ahead.z, ahead.x);
  const keep = (solid: ManifoldSolid) => {
    created.push(solid);
    return solid;
  };
  const straight = keep(lidSolid.transform(mat4(matrixOf(quaternionForShape(lid).invert()))));
  // A tab, magnets or click bumps on a lid that is no rectangle go by the plate's directions, not by the box's: turned since,
  // the box would get them elsewhere. So where the lid does not match, the box is taken as it stands square as well.
  let placed: { over: LaidOver; closed: THREE.Matrix4; turn: THREE.Quaternion; fresh: ManifoldSolid } | null = null;
  for (const turn of [standing, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -bodyTurn).multiply(standing)]) {
    if (placed && (placed.over.share > ALIKE || Math.abs(bodyTurn) < 1e-4)) break;
    const made = await lidForShapes(lidTargets({ ...body, ...rotationPatchFromQuaternion(turn.clone().multiply(quaternionForShape(body))) }), normalizeLidOptions(lid.lidFor.options));
    if (!made.lid || !made.closed) continue;
    const fresh = targetsToManifoldSolid(runtime, [made.lid], created);
    if (!fresh) continue;
    const [over] = laidOver(runtime, straight, fresh, turn === standing ? THREE.MathUtils.radToDeg(bodyTurn) : 0, lid.lidFor.options.handle === "tab", created);
    if (over && (!placed || over.share > placed.over.share)) placed = { over, closed: new THREE.Matrix4().fromArray([...made.closed]), turn, fresh };
  }
  if (!placed || placed.over.share < SAME_LID) return { ...none, unchecked: "changed" };
  // Measured in the frame the lid prints in, so on a sloping rim the levels lie along the rim.
  const centre = new THREE.Vector3(body.x, (body.elevation ?? 0) + body.height / 2, body.z);
  const closing = new THREE.Matrix4().makeTranslation(centre).multiply(matrixOf(placed.turn.clone().invert())).multiply(new THREE.Matrix4().makeTranslation(centre.clone().negate())).multiply(placed.closed);
  const around = keep(bodySolid.transform(mat4(closing.clone().invert())));
  // Lifted off the body: the way up on the body is the way down, or up for a stacking top, as the lid prints.
  const rise = new THREE.Vector3(0, 1, 0).transformDirection(placed.closed.clone().invert()).y > 0 ? LIFT : -LIFT;
  const closedAs = (move: THREE.Matrix4) => {
    const lying = keep(straight.transform(mat4(move)));
    const lifted = keep(lying.translate([0, rise, 0]));
    const common = keep(lifted.intersect(around));
    return { move, lying, common, volumeMm3: common.volume() };
  };
  let { move, lying, common, volumeMm3 } = closedAs(placed.over.move);
  if (volumeMm3 >= LID_OVERLAP_MM3) {
    // A lid that is the same all round goes on in more than one way, and past magnets in the corners in some of them only.
    for (const other of laidOver(runtime, straight, placed.fresh, 0, false, created, true)) {
      if (other.share < SAME_ALL_ROUND) break;
      const turned = closedAs(other.move);
      if (turned.volumeMm3 >= LID_OVERLAP_MM3) continue;
      ({ move, lying, common, volumeMm3 } = turned);
      break;
    }
  }
  const closed = {
    move: closing.clone().multiply(move).multiply(matrixOf(quaternionForShape(lid).invert())).toArray(),
    print: new THREE.Quaternion().setFromRotationMatrix(closing).invert().toArray(),
  };
  if (volumeMm3 >= LID_OVERLAP_MM3) {
    // As large as the fresh lid but not where that one is: its bumps or its tab went elsewhere, and nothing is in the way for it.
    const astray = placed.over.share < (lid.lidFor.options.clickBumps ? ALIKE : NEARLY_ALIKE) && Math.abs(straight.volume() / placed.fresh.volume() - 1) < 1e-3;
    if (astray) return { ...none, unchecked: "changed" };
    const shown = keep(common.transform(mat4(closing)));
    const mesh = shown.getMesh();
    let positions: number[];
    try {
      positions = Array.from(mesh.triVerts, (corner) => [0, 1, 2].map((axis) => mesh.vertProperties[corner * mesh.numProp + axis])).flat();
    } finally {
      disposeManifold(mesh);
    }
    const box = boxOf(shown);
    return { ...none, closing: closed, overlap: { volumeMm3, center: mid(box), box, positions } };
  }
  const beside = gapBeside(lying, around, created);
  // Click bumps snap into dimples with less room than the lid has: that is their fit, not a lid that is too tight.
  const leastGap = lid.lidFor.options.clickBumps ? Math.min(least, DIMPLE_PLAY) : least;
  if (!beside) return { ...none, closing: closed };
  return { ...none, closing: closed, gapMm: beside.gapMm, tight: beside.gapMm < leastGap - LID_GAP_TOLERANCE, pointLid: pointBy(beside.pointLid, closing), pointBody: pointBy(beside.pointBody, closing) };
}
