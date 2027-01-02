import { BooleanOp, type OcctKernel, type ShapeHandle } from "occt-wasm";
import { openMeshEdges } from "@/lib/cadInnerCorners";
import { hasCutTurnedCurve, hasMovedFace, heldByMesh, writtenOutWall } from "@/lib/cadQuickVolume";
import { HOLE_CUT_FAILED_MESSAGE, isCadModifierWasmMemoryFault, PART_LOST_MESSAGE } from "@/lib/cadModifierRuntime";

/**
 * How near two faces or edges may lie to count as one in the cut of a hole from a body: a hole whose end meets a face of the
 * body exactly - the snap grid sets a hole's depth to 5.000, and it then ends on the slope it was pulled through - made
 * a skin as thin as a rounding error that a chamfer then could not get round (forum, DrJones). A thousandth of a
 * millimetre is far below anything printed and above the rounding of a size typed or dragged.
 */
export const HOLE_CUT_FUZZY = 1e-3;

const isMemoryFault = (error: unknown) => isCadModifierWasmMemoryFault(error instanceof Error ? error.message : String(error ?? ""), error instanceof Error ? error.name : "");

/** Lets go of bodies made on the way that are not handed on; one already gone is no reason to lose the cut. */
function letGo(cad: OcctKernel, ...handles: Array<ShapeHandle | null>) {
  for (const handle of new Set(handles)) {
    if (handle === null) continue;
    try {
      cad.release(handle);
    } catch (error) {
      if (isMemoryFault(error)) throw error;
    }
  }
}

/** The body less the hole, with nearly coincident faces and edges within HOLE_CUT_FUZZY taken as one. The plain cut when that fails. */
export function fuzzyCut(cad: OcctKernel, body: ShapeHandle, hole: ShapeHandle): ShapeHandle {
  let cut: ShapeHandle | null = null;
  try {
    cut = cad.booleanOp(BooleanOp.Cut, [body], [hole], { fuzzyValue: HOLE_CUT_FUZZY }).result;
    // Counted in the kernel: getSubShapes would make a handle for every solid only to count them.
    if (cad.isSolid(cut) || cad.subShapeCount(cut, "solid") > 0) return cut;
  } catch (error) {
    // A kernel that has run out of memory is no case for a second try; the worker restarts it.
    if (isMemoryFault(error)) throw error;
  }
  letGo(cad, cut);
  return cad.cut(body, hole);
}

/** Two bodies joined with the play of the edge tool at once, for where the plain fuse is known to have lost one of them. The plain fuse when that fails. */
export function fuzzyJoin(cad: OcctKernel, body: ShapeHandle, part: ShapeHandle): ShapeHandle {
  let fused: ShapeHandle | null = null;
  try {
    fused = cad.booleanOp(BooleanOp.Fuse, [body], [part], { fuzzyValue: HOLE_CUT_FUZZY }).result;
    if (cad.subShapeCount(fused, "solid") > 0) return fused;
  } catch (error) {
    if (isMemoryFault(error)) throw error;
  }
  letGo(cad, fused);
  return cad.fuse(body, part);
}

/**
 * Two parts of a group joined, with faces and edges within HOLE_CUT_FUZZY taken as one, as a hole cuts (#1954): a hook
 * set onto a plate stood 0.00024 mm off it, the plain fuse kept two solids, and a fillet along the joint rounded the
 * hook's own edge inward. The plain fuse comes first and is kept whenever it already makes one body, so a group that
 * joined before keeps its body and the edge numbers its fillets and chamfers refer to; only when it leaves the parts
 * apart is the fuzzy fuse tried, and it is taken when it is valid and joins more of them.
 */
export function fuzzyFuse(cad: OcctKernel, body: ShapeHandle, part: ShapeHandle, isValid: (cad: OcctKernel, shape: ShapeHandle) => boolean = (kernel, shape) => kernel.isValid(shape)): ShapeHandle {
  const plain = cad.fuse(body, part);
  const apart = cad.subShapeCount(plain, "solid");
  if (apart <= 1) return plain;
  let fused: ShapeHandle | null = null;
  try {
    fused = cad.booleanOp(BooleanOp.Fuse, [body], [part], { fuzzyValue: HOLE_CUT_FUZZY }).result;
    const solids = cad.subShapeCount(fused, "solid");
    if (solids > 0 && solids < apart && isValid(cad, fused)) {
      letGo(cad, plain);
      return fused;
    }
  } catch (error) {
    if (isMemoryFault(error)) throw error;
  }
  letGo(cad, fused);
  return plain;
}

/** How far a joined body may fall short of a part's box before the part counts as lost, in mm. */
const LOST_PART_SLACK = 0.01;

/** Joins put right: the least that came back with one of them, in mm³, and how much a change of size may have added to it. */
export type MendedJoins = { least: number; skin: number };

/**
 * What the joins of a group told so far: the volume of the body that goes into the next one, and which had to be put right.
 * `quick` leaves out the look for a missing piece, for joins that have to be done within a time limit.
 */
export type JoinedSoFar = { volume?: number; mended?: MendedJoins; quick?: boolean };

/**
 * How little a join may add to the larger of two bodies before it looks as if the smaller one were lost: a thousandth of the
 * smaller one, and never less than the volumes of large bodies differ by from one reckoning to the next. Below it the join is
 * only looked at more closely.
 */
function joinAddsLittleBelow(one: number, two: number) {
  return 1e-3 * Math.min(one, two) + 1e-6 * Math.max(one, two);
}

/**
 * More than a change of size by `by` mm, or a fuzzy value of it, can add to two bodies: a skin that thick, no wider than the
 * smaller surface.
 */
function moreThanASkin(cad: OcctKernel, one: ShapeHandle, two: ShapeHandle, by: number) {
  return 3 * by * Math.min(pieceHeld(cad, one, () => 0).surface(), pieceHeld(cad, two, () => 0).surface());
}

/** Whether a join left the two bodies side by side although they overlap: its volume then counts the overlap twice. */
function onlyPutTogether(cad: OcctKernel, joined: ShapeHandle, one: ShapeHandle, two: ShapeHandle, skin: number) {
  if (cad.subShapeCount(joined, "solid") < cad.subShapeCount(one, "solid") + cad.subShapeCount(two, "solid")) return false;
  // On copies: a boolean can widen the tolerances of what it is given (#2847).
  const made: ShapeHandle[] = [];
  try {
    made.push(cad.copy(one));
    made.push(cad.copy(two));
    made.push(cad.common(made[0], made[1]));
    return Math.abs(cad.getVolume(made[2])) > skin;
  } finally {
    letGo(cad, ...made);
  }
}

/** Whether a joined body still reaches as far as the body it was made from. */
function reachesAsFar(joined: CadBoundingBox, own: CadBoundingBox, slack = LOST_PART_SLACK) {
  return joined.xmin <= own.xmin + slack && joined.ymin <= own.ymin + slack && joined.zmin <= own.zmin + slack
    && joined.xmax >= own.xmax - slack && joined.ymax >= own.ymax - slack && joined.zmax >= own.zmax - slack;
}

/** A join with more faces than this, FREEFORM_FACES of them freeform, is measured only when boxesShowBoth leaves it open. */
const MEASURED_FACES = 100;
const FREEFORM_FACES = 20;
/**
 * What two bodies share is measured after a join or a cut while they have no more faces than this together: a plate with a
 * hundred holes took 23 s instead of 19 when every hole was, and a group has 30.
 */
const SHARE_MEASURED_FACES = 50;
const PLAIN_SURFACES: ReadonlySet<string> = new Set(["plane", "cylinder", "cone", "sphere", "torus"]);
/** Bodies whose rough boxes overlap by less than this, in mm, may only touch; such a join is always measured. */
const TOUCHING_DEPTH = 0.5;

/** Whether measuring a body takes about as long as making it, as with threads. Plain faces are measured in no time. */
function slowToMeasure(cad: OcctKernel, shape: ShapeHandle) {
  if (cad.subShapeCount(shape, "face") <= MEASURED_FACES) return false;
  const faces = cad.getSubShapes(shape, "face");
  try {
    let freeform = 0;
    return faces.some((face) => !PLAIN_SURFACES.has(cad.surfaceType(face)) && (freeform += 1) >= FREEFORM_FACES);
  } finally {
    letGo(cad, ...faces);
  }
}

/**
 * Whether the rough boxes alone show that a join kept both bodies: each stands out past the other, and the join reaches as
 * far as both. What no box shows is left to the measuring: two bodies that only touch, a screw standing on a plate, can come
 * back as one invalid solid with the one inside out, and of a body in several pieces one can be missing.
 */
function boxesShowBoth(cad: OcctKernel, body: ShapeHandle, part: ShapeHandle, joined: ShapeHandle, isValid: Validity) {
  const [one, two, both] = [body, part, joined].map((shape) => cad.getBoundingBox(shape, { precise: false }));
  const pieces = (shape: ShapeHandle) => cad.subShapeCount(shape, "solid");
  return boxesOverlap(one, two, TOUCHING_DEPTH) && !reachesAsFar(one, two, 2 * LOST_PART_SLACK) && !reachesAsFar(two, one, 2 * LOST_PART_SLACK) && reachesAsFar(both, one) && reachesAsFar(both, two)
    && pieces(joined) >= pieces(body) + pieces(part) - 1 && isValid(cad, joined);
}

/**
 * Whether the meshes show that a join kept both bodies, where one has a moved face and the kernel takes up to half a minute
 * for each volume (after #3296): it is valid, reaches as far as both and holds what they hold less what they share, and a
 * body too small to tell by that lies in it as a whole. What the meshes do not show is left to the kernel.
 */
function meshesShowBoth(cad: OcctKernel, body: ShapeHandle, part: ShapeHandle, joined: ShapeHandle, isValid: Validity) {
  const [one, two, both] = [body, part, joined].map((shape) => heldByMesh(cad, shape));
  if (!one || !two || !both || !isValid(cad, joined)) return false;
  const pieces = (shape: ShapeHandle) => cad.subShapeCount(shape, "solid");
  const box = cad.getBoundingBox(joined, { precise: false });
  if (![body, part].every((own) => reachesAsFar(box, cad.getBoundingBox(own, { precise: false })))) return false;
  try {
    const shared = sharedBy(cad, body, part);
    const unsure = one.slack + two.slack + both.slack;
    const skin = 3 * HOLE_CUT_FUZZY * Math.min(one.surface, two.surface);
    // Two bodies only laid together hold what they share twice, and that can be less than a coarse mesh is off by.
    if (shared > skin && pieces(joined) >= pieces(body) + pieces(part)) return false;
    const missing = one.volume + two.volume - shared - both.volume;
    if (Math.abs(missing) > unsure) return false;
    if (Math.abs(missing) > skin) {
      // The coarse meshes cannot tell: on thin walls they could be off by a fifth of the body.
      const [oneFine, twoFine, bothFine] = [body, part, joined].map((shape) => heldByMesh(cad, shape, true));
      if (!oneFine || !twoFine || !bothFine) return false;
      const still = oneFine.volume + twoFine.volume - shared - bothFine.volume;
      if (Math.abs(still) > skin + Math.min(oneFine.slack + twoFine.slack + bothFine.slack, Math.abs(still - missing))) return false;
    }
    const [smaller, held] = one.volume < two.volume ? [body, one.volume] : [part, two.volume];
    return held - shared > 4 * unsure || sharedBy(cad, joined, smaller) >= held * (1 - SMALL_PART_SLACK);
  } catch (error) {
    if (isMemoryFault(error)) throw error;
    return false;
  }
}

/** How much of a small part may seem to be missing in a join by its meshes, as a share: a coarse one cuts round walls short. */
const SMALL_PART_SLACK = 0.02;

/**
 * The join made anew when a piece of it is missing or counts twice, null when it is right or no other is better. Of a
 * thousand joins of boxes whose faces lie flush but for the rounding of their coordinates one came back like that, valid and
 * larger than either body (four boxes lost 30 of 682 mm³). Two bodies hold what each holds less what they share, and that is
 * measured. The kernel can get it wrong as well: before a join is called wrong it is measured once more with the part a hair
 * larger, and the new join has to hold just that much. Two bodies whose boxes reach well into each other and that are said to
 * share nothing are left as they are: the kernel may have missed it, and a join that counts it twice would fit (two rods
 * one in the other, 8 mm³). A part whose own shells overlap never adds up, and stays as it is as well.
 */
function rejoined(cad: OcctKernel, body: ShapeHandle, part: ShapeHandle, one: number, two: number, got: number, skin: number, looksRight: (shape: ShapeHandle) => boolean): { shape: ShapeHandle; volume: number } | null {
  const slack = skin + 1e-6 * Math.max(one, two);
  let larger: ShapeHandle | null = null;
  try {
    if (cad.subShapeCount(body, "face") + cad.subShapeCount(part, "face") > SHARE_MEASURED_FACES) return null;
    const [first, second] = [body, part].map((shape) => cad.getBoundingBox(shape, { precise: false }));
    const apart = !boxesOverlap(first, second, 0);
    const shared = apart ? 0 : sharedBy(cad, body, part);
    const expected = one + two - shared;
    if (Math.abs(expected - got) <= slack || (shared <= slack && boxesOverlap(first, second, TOUCHING_DEPTH))) return null;
    larger = nudged(cad, part, nudgeSizes(cad, part)[0]);
    if (!apart && Math.abs(one + two - sharedBy(cad, body, larger) - expected) > slack) return null;
    const ways = [
      (own: ShapeHandle, added: ShapeHandle) => cad.fuse(own, added),
      (own: ShapeHandle, added: ShapeHandle) => cad.booleanOp(BooleanOp.Fuse, [own], [added], { fuzzyValue: HOLE_CUT_FUZZY }).result,
    ];
    for (const other of [part, larger]) for (const way of ways) {
      const copies: ShapeHandle[] = [];
      let shape: ShapeHandle | null = null;
      try {
        copies.push(cad.copy(body));
        copies.push(cad.copy(other));
        shape = way(copies[0], copies[1]);
        const volume = Math.abs(cad.getVolume(shape));
        if (Math.abs(expected - volume) <= slack && looksRight(shape)) {
          const right = { shape, volume };
          shape = null;
          return right;
        }
      } catch (error) {
        if (isMemoryFault(error)) throw error;
      } finally {
        letGo(cad, ...copies, shape);
      }
    }
    return null;
  } catch (error) {
    if (isMemoryFault(error)) throw error;
    return null;
  } finally {
    letGo(cad, larger);
  }
}

/**
 * fuzzyFuse, checked: with faces a millionth of a millimetre apart the kernel now and then hands back only one of the two
 * bodies, valid and without a word (two boxes of a gate, 0.0000005 mm out of flush: the one was gone). A body that holds
 * no more than one of the two, or reaches less far than either, is therefore put right in other ways: the kernel's repair
 * (two bodies that only touch can come back with the one inside out, so that it counts as less than nothing), the fuzzy
 * fuse, and the part made a hair larger. One that holds more is taken. When none does, the one body lies inside
 * the other, or a part's own shells overlap, and the join stands; only when it reaches less far than a part, it is refused.
 * Whatever is handed on is looked through for a missing piece (rejoined).
 * `soFar`, one object for all the joins of a group, spares measuring the grown body twice, and says whether one was put
 * right: its edges may then come in another order than those of the plain join.
 */
export function checkedFuse(cad: OcctKernel, body: ShapeHandle, part: ShapeHandle, isValid: Validity, soFar: JoinedSoFar = {}): ShapeHandle {
  const joined = fuzzyFuse(cad, body, part, isValid);
  const bodyVolume = soFar.volume;
  soFar.volume = undefined;
  if (slowToMeasure(cad, joined) && boxesShowBoth(cad, body, part, joined, isValid)) return joined;
  if (([body, part].some((shape) => hasMovedFace(cad, shape)) || [body, part, joined].some((shape) => hasCutTurnedCurve(cad, shape))) && meshesShowBoth(cad, body, part, joined, isValid)) return joined;
  const volumeOf = (shape: ShapeHandle) => Math.abs(cad.getVolume(shape));
  const one = bodyVolume ?? volumeOf(body);
  const two = volumeOf(part);
  const got = volumeOf(joined);
  const larger = Math.max(one, two);
  // The rough boxes first: the precise ones search every curved face for its furthest point.
  const reachesBoth = (shape: ShapeHandle) => [{ precise: false }, {}].some((how) => {
    const box = cad.getBoundingBox(shape, how);
    return [body, part].every((own) => reachesAsFar(box, cad.getBoundingBox(own, how)));
  });
  const reaches = reachesBoth(joined);
  const skin = moreThanASkin(cad, body, part, HOLE_CUT_FUZZY);
  /** Notes a join put right, with what came back by it and how much a change of size can have added. */
  const mended = (back: number, added: number) => {
    soFar.mended = { least: Math.min(soFar.mended?.least ?? back, back), skin: (soFar.mended?.skin ?? 0) + added };
  };
  const handedOn = (shape: ShapeHandle, volume: number) => {
    const better = soFar.quick ? null : rejoined(cad, body, part, one, two, volume, skin, (made) => reachesBoth(made) && isValid(cad, made));
    if (better) {
      letGo(cad, shape);
      mended(Math.abs(better.volume - volume), skin);
    }
    soFar.volume = better?.volume ?? volume;
    return better?.shape ?? shape;
  };
  if (reaches && got > larger + joinAddsLittleBelow(one, two)) return handedOn(joined, got);
  const ways: Array<(own: (made: ShapeHandle) => ShapeHandle) => ShapeHandle> = [
    // On a copy: the repair rewrites what it is given, and the join may be what is handed on.
    (own) => cad.fixShape(own(cad.copy(joined))),
    (own) => cad.booleanOp(BooleanOp.Fuse, [own(cad.copy(body))], [own(cad.copy(part))], { fuzzyValue: HOLE_CUT_FUZZY }).result,
    (own) => cad.fuse(own(cad.copy(body)), own(nudged(cad, part, nudgeSizes(cad, part)[0]))),
  ];
  for (const way of ways) {
    const made: ShapeHandle[] = [];
    let other: ShapeHandle | null = null;
    try {
      other = way((shape) => {
        made.push(shape);
        return shape;
      });
      const now = volumeOf(other);
      // More than the change of size, or the fuzzy value, can add on its own, and no more than both together.
      const more = now > Math.max(got, larger) + skin;
      if ((more || !reaches) && now <= (one + two) * (1 + CUT_VOLUME_SLACK) && now >= larger * (1 - CUT_VOLUME_SLACK) && reachesBoth(other) && isValid(cad, other) && !onlyPutTogether(cad, other, body, part, skin)) {
        const right = handedOn(other, now);
        if (other !== joined) letGo(cad, joined);
        mended(Math.min(one, two, more ? now - got : 0), way === ways[0] ? 0 : skin);
        return right;
      }
    } catch (error) {
      if (isMemoryFault(error)) throw error;
    } finally {
      letGo(cad, ...made);
    }
    if (other !== joined) letGo(cad, other);
  }
  if (reaches) return handedOn(joined, got);
  letGo(cad, joined);
  throw new Error(PART_LOST_MESSAGE);
}

/**
 * A cut body with its faces merged (simplify, then unifySameDomain). That tidying can turn a valid
 * cut into an invalid body: a tapped hole whose chamfer is as long as its pitch (M6, 1 mm, the
 * defaults of a threaded hole) came out of it with a broken shell, and the group could then not be
 * filleted at all ("The grouped body could not be repaired", #938). When it does, the cut as it
 * was is kept.
 */
export function tidiedIfValid(cad: OcctKernel, cut: ShapeHandle, isValid: (cad: OcctKernel, shape: ShapeHandle) => boolean = (kernel, shape) => kernel.isValid(shape)) {
  let simplified: ShapeHandle | null = null;
  let tidied: ShapeHandle | null = null;
  try {
    simplified = cad.simplify(cut);
    tidied = cad.unifySameDomain(simplified);
    if (isValid(cad, tidied) || !isValid(cad, cut)) {
      if (simplified !== tidied && simplified !== cut) letGo(cad, simplified);
      return tidied;
    }
  } catch (error) {
    if (isMemoryFault(error)) throw error;
    // The tidying itself failed; the cut stands.
  }
  // The cut stands, and what the tidying made on the way goes (the cut itself stays the caller's).
  letGo(cad, ...[simplified, tidied].filter((handle) => handle !== cut));
  return cut;
}

type Validity = (cad: OcctKernel, shape: ShapeHandle) => boolean;

/** How far a cut body may reach past the body it was cut from, and how much volume it may lose beyond the hole's, as a share. */
const CUT_BOX_SLACK = 0.01;
const CUT_VOLUME_SLACK = 1e-3;
/** By how much of itself what a cut took may differ from what the hole and the body share, before it is looked at (checkedHoleCut). */
const PART_CUT_SLACK = 0.02;

/**
 * Whether a cut looks like one: valid, no larger than the body it came from, and lighter by no more than the hole (Discussion
 * #1523). A roller-skate plate held two nearly identical tilted holes in one spot; the second left the body invalid, and a later
 * hole cut into that body came back taller than the plate, with the hole standing on it as a solid cylinder.
 */
type CutReference = {
  before: ReturnType<OcctKernel["getBoundingBox"]>;
  slack: number;
  bodyVolume: number;
  holeVolume: number;
  volumeSlack: number;
  body: ShapeHandle;
  /** Set where the body's volume is its mesh's: the cut's has to be as well (takenFrom). */
  meshed: ReturnType<typeof heldByMesh>;
};

function readCutReference(cad: OcctKernel, body: ShapeHandle, hole: ShapeHandle, merges: CutMerges = {}, cut: ShapeHandle | null = null): CutReference {
  const meshed = measuredByMesh(cad, body, hole, merges, cut);
  const before = knownHeavy(cad, body, merges) === "all" && meshed ? meshed.box : knownBox(cad, body, merges);
  const slack = CUT_BOX_SLACK + 1e-3 * Math.max(before.xmax - before.xmin, before.ymax - before.ymin, before.zmax - before.zmin);
  const bodyVolume = meshed?.volume ?? knownVolume(cad, body, merges);
  const holeVolume = pieceHeld(cad, hole, () => knownVolume(cad, hole, merges)).volume;
  const volumeSlack = CUT_VOLUME_SLACK * Math.max(1, bodyVolume);
  return { before, slack, bodyVolume, holeVolume, volumeSlack, body, meshed };
}

export function cutLooksRight(cad: OcctKernel, body: ShapeHandle, hole: ShapeHandle, cut: ShapeHandle, isValid: Validity, cachedRef?: CutReference, merges: CutMerges = {}) {
  try {
    if (!isValid(cad, cut)) return false;
    const reference = cachedRef ?? readCutReference(cad, body, hole, merges, cut);
    const { before, meshed, slack, holeVolume, volumeSlack } = reference;
    // On a wall written out after an offset a precise box takes the kernel up to ten seconds: two meshes first,
    // or the rough box, which holds the precise one.
    const ownMesh = meshed !== null && before === meshed.box;
    const quick = ownMesh ? knownMesh(cad, cut, merges)?.box : knownHeavy(cad, body, merges) ? cad.getBoundingBox(cut, { precise: false }) : null;
    if (!quick || !reachesAsFar(before, quick, slack)) {
      if (!reachesAsFar(ownMesh ? knownBox(cad, body, merges) : before, knownBox(cad, cut, merges), slack)) return false;
    }
    return tookWithin(cad, cut, reference, merges, (taken, unsure) => -taken <= volumeSlack + unsure && taken <= holeVolume + volumeSlack + unsure);
  } catch (error) {
    if (isMemoryFault(error)) throw error;
    return false;
  }
}

/**
 * Merging the faces of one surface (simplify, unifySameDomain) can leave a body the kernel meshes with gaps: the halves of
 * each countersink's cone of a grouped plate joined into one cone came out with a handful of triangles, so the mesh stood
 * open along the circles it meets the plane in, and no fillet of the body got past the editor's check for gaps (Issue
 * #2646: 139 open edges, every size refused). In a draft preview the flat rims of such a gap were capped instead, and a
 * countersunk screw hole closed with a lid while the exact body was right (Discussion #2794). The body before the merge
 * is taken when the merge is what opened its mesh.
 */
export function withoutOpenedMesh(cad: OcctKernel, merged: ShapeHandle, unmerged: ShapeHandle, isValid: (cad: OcctKernel, shape: ShapeHandle) => boolean) {
  const copies: ShapeHandle[] = [];
  const openIn = (body: ShapeHandle) => {
    const copy = cad.copy(body);
    copies.push(copy);
    return openMeshEdges(cad, copy);
  };
  try {
    const faces = cad.subShapeCount(merged, "face");
    // Nothing was merged: nothing to take back. Large bodies are not meshed twice for it.
    const before = cad.subShapeCount(unmerged, "face");
    if (faces > 400 || before > 400 || faces === before) return merged;
    if (openIn(merged) <= 4) return merged;
    // Taken back only when it is a valid body with a closed mesh (a few stray open edges are the kernel's, #2195).
    return isValid(cad, unmerged) && openIn(unmerged) <= 4 ? unmerged : merged;
  } catch (error) {
    if (isMemoryFault(error)) throw error;
    return merged;
  } finally {
    letGo(cad, ...copies);
  }
}

/**
 * What the hole cuts of one group have learnt so far: whether merging the body's faces opens its mesh, and what the kernel
 * said of the bodies on the way. Each cut asks after the body before it, which the cut before had measured already. An
 * answer stays that body's: the kernel gives a handle's number again only once everything in it was let go of. The repair
 * alone changes bodies already measured, and every answer goes with it (checkedHoleCut).
 */
export type CutMerges = {
  opens?: boolean;
  volumes?: Map<ShapeHandle, number>;
  boxes?: Map<ShapeHandle, CadBoundingBox>;
  valid?: Map<ShapeHandle, boolean>;
  moved?: Map<ShapeHandle, boolean>;
  heavy?: Map<ShapeHandle, ReturnType<typeof writtenOutWall>>;
  meshes?: Map<ShapeHandle, ReturnType<typeof heldByMesh>>;
  fineMeshes?: Map<ShapeHandle, ReturnType<typeof heldByMesh>>;
  /** Of the cuts of a body with a moved face: whether the hole took nothing (cutTookNothing). */
  untouched?: Map<ShapeHandle, boolean>;
};

/** Whether the box of a hole reaches into that of a body, by its mesh alone where that says so already: every corner of it lies on the body. */
export function knownToReach(cad: OcctKernel, body: ShapeHandle, hole: ShapeHandle, merges: CutMerges) {
  const meshed = knownHeavy(cad, body, merges) === "all" ? knownMesh(cad, body, merges) : null;
  const two = knownBox(cad, hole, merges);
  return (meshed !== null && boxesOverlap(meshed.box, two)) || boxesOverlap(knownBox(cad, body, merges), two);
}

/** What a body holds, in mm³, asked of the kernel once for all the cuts of a group. */
export function knownVolume(cad: OcctKernel, shape: ShapeHandle, merges: CutMerges) {
  const volumes = merges.volumes ??= new Map<ShapeHandle, number>();
  let volume = volumes.get(shape);
  if (volume === undefined) {
    volume = Math.abs(cad.getVolume(shape));
    volumes.set(shape, volume);
  }
  return volume;
}

function askedOnce<Answer>(known: Map<ShapeHandle, Answer>, shape: ShapeHandle, ask: () => Answer): Answer {
  let answer = known.get(shape);
  if (answer === undefined) {
    answer = ask();
    known.set(shape, answer);
  }
  return answer;
}

/** The precise box of a body, asked once for all the cuts of a group: on a free wall written out after an offset it takes the kernel seconds. */
export const knownBox = (cad: OcctKernel, shape: ShapeHandle, merges: CutMerges) => askedOnce(merges.boxes ??= new Map(), shape, () => cad.getBoundingBox(shape));
const knownMoved = (cad: OcctKernel, shape: ShapeHandle, merges: CutMerges) => askedOnce(merges.moved ??= new Map(), shape, () => hasMovedFace(cad, shape) || hasCutTurnedCurve(cad, shape));
const knownHeavy = (cad: OcctKernel, shape: ShapeHandle, merges: CutMerges) => askedOnce(merges.heavy ??= new Map(), shape, () => writtenOutWall(cad, shape));
const knownMesh = (cad: OcctKernel, shape: ShapeHandle, merges: CutMerges) => askedOnce(merges.meshes ??= new Map(), shape, () => heldByMesh(cad, shape));
const knownFineMesh = (cad: OcctKernel, shape: ShapeHandle, merges: CutMerges) => askedOnce(merges.fineMeshes ??= new Map(), shape, () => heldByMesh(cad, shape, true));

/**
 * The mesh of a body to measure its cuts by, where the body or the hole has a moved face, or one written out with all the
 * others: the kernel takes up to half a minute for each volume over one, and can be wrong by the whole body (after #3296).
 * A free curve turned about an axis counts as moved once it was cut (hasCutTurnedCurve), and it may be this `cut` that does it.
 * Null for all others.
 */
export function measuredByMesh(cad: OcctKernel, body: ShapeHandle, hole: ShapeHandle, merges: CutMerges, cut: ShapeHandle | null = null) {
  return knownMoved(cad, body, merges) || knownMoved(cad, hole, merges) || (cut !== null && knownMoved(cad, cut, merges)) || knownHeavy(cad, body, merges) === "all" || knownHeavy(cad, hole, merges) === "all" ? knownMesh(cad, body, merges) : null;
}

/** The reference to hold this cut against: with the mesh of the body where the cut is what only a mesh measures in time. */
function referenceFor(cad: OcctKernel, reference: CutReference, hole: ShapeHandle, cut: ShapeHandle, merges: CutMerges): CutReference {
  return reference.meshed ? reference : { ...reference, meshed: measuredByMesh(cad, reference.body, hole, merges, cut) };
}

/**
 * What a cut took from its body, and how much that may be off. Both are measured the same way: a mesh's figure against the
 * kernel's own would tell nothing. A cut whose mesh is not closed is left to the kernel.
 */
function takenFrom(cad: OcctKernel, cut: ShapeHandle, { body, bodyVolume, meshed }: CutReference, merges: CutMerges) {
  const left = meshed && knownMesh(cad, cut, merges);
  if (meshed && left) return { taken: meshed.volume - left.volume, unsure: meshed.slack + left.slack };
  return { taken: (meshed ? knownVolume(cad, body, merges) : bodyVolume) - knownVolume(cad, cut, merges), unsure: 0 };
}

/**
 * Whether what a cut took `fits`, asked with what was measured and how much that may be off. By coarse meshes that can be a
 * fifth of a body with thin walls, enough to hide a lost piece: what fits only by that is measured once more by fine ones,
 * and may then be off by no more than the two reckonings differ. Where a fine mesh is not closed the kernel tells.
 */
function tookWithin(cad: OcctKernel, cut: ShapeHandle, reference: CutReference, merges: CutMerges, fits: (taken: number, unsure: number) => boolean) {
  const { taken, unsure } = takenFrom(cad, cut, reference, merges);
  if (fits(taken, 0)) return true;
  if (!unsure || !fits(taken, unsure)) return false;
  const { body } = reference;
  // Over a written-out wall with planes beside it the kernel is quicker than a fine mesh, not where all was written out.
  const moved = [body, cut].some((shape) => knownMoved(cad, shape, merges) || knownHeavy(cad, shape, merges) === "all");
  const before = moved ? knownFineMesh(cad, body, merges) : null;
  const left = before && knownFineMesh(cad, cut, merges);
  if (!before || !left) return fits(knownVolume(cad, body, merges) - knownVolume(cad, cut, merges), 0);
  const closer = before.volume - left.volume;
  return fits(closer, Math.min(before.slack + left.slack, Math.abs(closer - taken)));
}

/**
 * What a small piece holds and its surface: from a fine mesh where a face of it is a moved one or a cut turned curve, else
 * from the kernel. Over a piece of a sketched dome that took the kernel ten seconds for each and came out a third too small,
 * so a right cut looked wrong and one hole took two minutes.
 */
function pieceHeld(cad: OcctKernel, piece: ShapeHandle, volumeOf = () => Math.abs(cad.getVolume(piece))): { volume: number; surface: () => number } {
  const meshed = hasMovedFace(cad, piece) || hasCutTurnedCurve(cad, piece) ? heldByMesh(cad, piece, true) : null;
  return meshed ? { volume: meshed.volume, surface: () => meshed.surface } : { volume: volumeOf(), surface: () => Math.abs(cad.getSurfaceArea(piece)) };
}

/**
 * Whether the cut of a hole took nothing from the body (holeTookNothing). Where the body is measured by its mesh, which is
 * too rough for that, by what lies in the hole's place before and after.
 */
export function cutTookNothing(cad: OcctKernel, body: ShapeHandle, cut: ShapeHandle, hole: ShapeHandle, merges: CutMerges): boolean {
  const meshed = measuredByMesh(cad, body, hole, merges, cut);
  if (meshed === null) return holeTookNothing(knownVolume(cad, body, merges), knownVolume(cad, cut, merges), knownVolume(cad, hole, merges));
  return askedOnce(merges.untouched ??= new Map(), cut, () => {
    try {
      const missedBelow = holeMissedBelow(meshed.volume, pieceHeld(cad, hole, () => knownVolume(cad, hole, merges)).volume);
      const shared = sharedBy(cad, body, hole);
      return shared <= missedBelow || shared - sharedBy(cad, cut, hole) <= Math.max(missedBelow, LEFT_IN_PLACE * shared);
    } catch (error) {
      if (isMemoryFault(error)) throw error;
      return false;
    }
  });
}

/** The least share of what a hole and a body have in common that a cut has to take to count as one. */
const LEFT_IN_PLACE = 1e-3;

/** The validity check asked once per body for all the cuts of a group. */
function knownValidity(isValid: Validity, merges: CutMerges): Validity {
  const known = merges.valid ??= new Map<ShapeHandle, boolean>();
  return (cad, shape) => {
    let valid = known.get(shape);
    if (valid === undefined) {
      valid = isValid(cad, shape);
      known.set(shape, valid);
    }
    return valid;
  };
}

/**
 * tidiedIfValid, taken back when the merge opens the mesh. For the places that merge on their own: the body's merge later
 * finds nothing left to compare with (#2794).
 */
export function tidiedKeepingCutMeshClosed(cad: OcctKernel, body: ShapeHandle, isValid: Validity, merges: CutMerges = {}): ShapeHandle {
  const merged = tidiedIfValid(cad, body, isValid);
  if (merged === body) return body;
  const kept = withoutOpenedMesh(cad, merged, body, isValid);
  if (kept !== merged) {
    merges.opens = true;
    letGo(cad, merged);
  }
  return kept;
}

/**
 * How much larger or smaller a hole is made, in mm at its longest ends, when the kernel misses it as it is: more than the
 * rounding of a coordinate some hundred millimetres from the middle (0.00002), far less than anything printed.
 */
const MISSED_NUDGE = 1e-4;

function extents(cad: OcctKernel, shape: ShapeHandle) {
  const box = cad.getBoundingBox(shape);
  const sides = [box.xmax - box.xmin, box.ymax - box.ymin, box.zmax - box.zmin];
  // Beside the middle: a face through the point that stays, such as the step halfway up an L, would not move at all.
  const still = { x: box.xmin + 0.707 * sides[0], y: box.ymin + 0.693 * sides[1], z: box.zmin + 0.721 * sides[2] };
  return { longest: Math.max(...sides, 1e-3), shortest: Math.max(Math.min(...sides), 1e-3), still };
}

/**
 * The two sizes a body is nudged by. Scaled as a whole, a wide flat body hardly moves at its flat faces: it is nudged by
 * more, up to 0.005 mm, which is 0.007 mm at the end further from the point that stays.
 */
function nudgeSizes(cad: OcctKernel, shape: ShapeHandle): [number, number] {
  const { longest, shortest } = extents(cad, shape);
  const flat = Math.max(1, longest / shortest / 4);
  return [MISSED_NUDGE * Math.min(flat, 12), 10 * MISSED_NUDGE * Math.min(flat, 5)];
}

/** The body scaled so that the ends of its longest side move out by `by` mm on average (in, when negative). */
function nudged(cad: OcctKernel, shape: ShapeHandle, by: number): ShapeHandle {
  const { longest, still } = extents(cad, shape);
  return cad.scale(shape, still, 1 + (2 * by) / longest);
}

/** What a body and a hole share counts from here on, in mm³. It is measured on its own, so the size of the body is no matter. */
const SHARED_AT_LEAST = 1e-6;
/** A hole nothing cuts is refused only when it reaches this deep into the body, in mm; less is nothing anybody would see. */
const REFUSED_DEPTH = 0.01;

/**
 * How far two reckonings of the volume of one body may lie apart: on plain faces next to nothing, on stretched spheres and
 * threads some 0.0005 mm³ for small bodies and up to 2.2 ten-millionths of large ones (measured: half a ball stretched to
 * 100 x 100 x 90 mm lost 0.1 mm³ more or less than a small hole in its flat side holds).
 */
function volumeNoise(cad: OcctKernel, body: ShapeHandle, bodyVolume: number) {
  const faces = cad.getSubShapes(body, "face");
  try {
    if (faces.every((face) => PLAIN_SURFACES.has(cad.surfaceType(face)))) return 1e-9 * bodyVolume + 1e-4;
    return 3e-7 * bodyVolume + Math.min(3e-7 * bodyVolume, 1e-3);
  } finally {
    letGo(cad, ...faces);
  }
}

/**
 * How a hole lies to a body. When it reaches into it, `held` is what the two share, in mm³, and `depth` how thick that is, in
 * mm: twice its volume by its surface, which is the thickness of a slab and half the depth of a dent.
 */
type HoleReach = "beside" | "unclear" | { held: number; depth: number };

/** What two bodies share, in mm³ and with its surface in mm², on copies: a boolean can widen the tolerances of what it is given (#2847). */
function sharedBody(cad: OcctKernel, one: ShapeHandle, two: ShapeHandle) {
  const made: ShapeHandle[] = [];
  try {
    made.push(cad.copy(one));
    made.push(cad.copy(two));
    made.push(cad.common(made[0], made[1]));
    const { volume, surface } = pieceHeld(cad, made[2]);
    return volume > SHARED_AT_LEAST ? { volume, surface: surface() } : { volume: 0, surface: 0 };
  } finally {
    letGo(cad, ...made);
  }
}

/** What two bodies share, in mm³. */
const sharedBy = (cad: OcctKernel, one: ShapeHandle, two: ShapeHandle) => sharedBody(cad, one, two).volume;

/**
 * Whether the core of one body, clear of its faces, lies in the other, as it does when the whole body is inside. The core is
 * what the body shares with itself made smaller; a thin frame or two pieces apart move off themselves by a tenth, and are
 * made smaller by less. Without a core to look at the body counts as inside.
 */
function coreInside(cad: OcctKernel, one: ShapeHandle, other: ShapeHandle) {
  const { volume } = pieceHeld(cad, one);
  const { still } = extents(cad, one);
  for (const scale of [0.9, 0.97, 0.99, 0.997]) {
    const made: ShapeHandle[] = [];
    try {
      made.push(cad.copy(one));
      made.push(cad.scale(one, still, scale));
      made.push(cad.common(made[0], made[1]));
      const core = pieceHeld(cad, made[2]).volume;
      if (core > 1e-2 * volume) return sharedBy(cad, other, made[2]) > core / 2;
    } finally {
      letGo(cad, ...made);
    }
  }
  return true;
}

/**
 * How a hole lies to a body, by what the two share with the hole a hair larger and a hair smaller. A cut does not say it: a
 * ball in a bore of its own width takes nothing, and a cut with it, a hair larger, came back valid and 1762 mm³ lighter.
 * The kernel gets what they share wrong as well now and then, at one size or two: where two round faces lie a ten-thousandth
 * of a millimetre apart it takes the whole ball to be inside, and where it misses the hole again it finds nothing. So two
 * sizes have to say the same, and a hole said to be inside as a whole is looked at once more by its core.
 * Two sizes that share more than any skin between them holds, and as much as each other, will do. Less than that may be the
 * skin a hole that only touches shares with the body when it is made larger, or the ring with a post it fits when it is made
 * smaller; that grows with the change of size, and then what is left at no change at all has to come out the same for
 * larger and smaller holes.
 */
function holeReach(cad: OcctKernel, body: ShapeHandle, hole: ShapeHandle, bodyVolume: number, holeVolume: number) {
  const [small, large] = nudgeSizes(cad, hole);
  const surface = pieceHeld(cad, hole, () => 0).surface();
  /** More than the change of size between two holes can add to what they share with the body. */
  const skin = (by: number) => 3 * Math.abs(by) * surface;
  const shares = new Map<number, ReturnType<typeof sharedBody>>();
  /** What the body and the hole changed by `by` share; nothing when the kernel fails. */
  const sharedAt = (by: number) => {
    const known = shares.get(by);
    if (known !== undefined) return known.volume;
    let tool: ShapeHandle | null = null;
    let shared = { volume: 0, surface: 0 };
    try {
      tool = nudged(cad, hole, by);
      shared = sharedBody(cad, body, tool);
    } catch (error) {
      if (isMemoryFault(error)) throw error;
    } finally {
      letGo(cad, tool);
    }
    shares.set(by, shared);
    return shared.volume;
  };
  const thick = (held: number, by: number) => (2 * held) / (shares.get(by)?.surface || 1);
  const measured = (): HoleReach => {
    // A hole beside the body, or against a side of it, shares nothing when it is made smaller and a skin at most when larger.
    if (sharedAt(-large) === 0 && sharedAt(-small) === 0 && sharedAt(large) <= skin(large)) return "beside";
    const sizes = [-small, small, -large, large];
    for (const [index, first] of sizes.entries()) {
      for (const second of sizes.slice(index + 1)) {
        const [one, two] = [sharedAt(first), sharedAt(second)];
        if (Math.min(one, two) <= Math.max(skin(first), skin(second)) || Math.abs(two - one) > skin(second - first)) continue;
        const growth = (two - one) / (second - first);
        const held = one - first * growth;
        return { held, depth: thick(held, first) };
      }
    }
    const pairs = [[large, 2 * large], [small, large], [small, 2 * large]] as const;
    /** What is shared at no change of size, by two sizes on one side, and what a millimetre more adds to it. */
    const atNoChange = (sign: 1 | -1, [first, second]: readonly [number, number]) => {
      const [one, two] = [sharedAt(sign * first), sharedAt(sign * second)];
      return one && two ? (second * one - first * two) / (second - first) : null;
    };
    for (const larger of pairs) {
      const out = atNoChange(1, larger);
      for (const smaller of out !== null ? pairs : []) {
        const inward = atNoChange(-1, smaller);
        if (out === null || inward === null) continue;
        const held = Math.min(out, inward);
        if (held <= SHARED_AT_LEAST || Math.max(out, inward) - held > 0.1 * held) continue;
        return { held, depth: thick(held, -smaller[0]) };
      }
    }
    // A turned cylinder or a cone in a bore of its own shape: made smaller it moves into the wall a little as well. What it
    // shares then goes down to nothing with the change of size, on either side.
    const fades = (sign: 1 | -1) => sharedAt(sign * large) <= skin(large) && sharedAt(sign * small) <= (2 * small / large) * sharedAt(sign * large) + SHARED_AT_LEAST;
    return fades(1) && fades(-1) ? "beside" : "unclear";
  };
  let reach = measured();
  if (typeof reach === "object") {
    // Let in by less than the fuzzy value it only touches: the fuzzy cut takes the two faces for one, and rightly.
    if (reach.depth <= HOLE_CUT_FUZZY) reach = "beside";
    else if ((reach.held > 0.99 * holeVolume && !coreInside(cad, hole, body)) || (reach.held > 0.99 * bodyVolume && !coreInside(cad, body, hole))) reach = "beside";
  }
  return { reach, sharedAt, skin, small, large };
}

/** Whether a hole surely takes nothing from the body: it lies beside it, against a side of it, or in a hole that is there. */
export function holeLiesBeside(cad: OcctKernel, body: ShapeHandle, hole: ShapeHandle) {
  return holeReach(cad, body, hole, pieceHeld(cad, body).volume, pieceHeld(cad, hole).volume).reach === "beside";
}

/**
 * The cut of a hole the kernel missed: a hole that ends on a face of the body but for the rounding of its coordinates can
 * go through without cutting anything (reported on Facebook, after #2847). Made a hair larger, or smaller, it is cut.
 * A cut is taken only when it is valid and took what the two share (holeReach). Of the larger and the smaller hole the one
 * that leaves fewer faces is taken: the other may leave a step as thin as the change. Without a cut, `reach` says how the
 * hole lies.
 */
function nudgedHoleCut(cad: OcctKernel, body: ShapeHandle, hole: ShapeHandle, reference: CutReference, isValid: Validity, settle: (cut: ShapeHandle) => ShapeHandle | null): { cut: ShapeHandle | null; reach: HoleReach } {
  const { bodyVolume, holeVolume } = reference;
  const { reach, sharedAt, skin, small, large } = holeReach(cad, body, hole, bodyVolume, holeVolume);
  if (typeof reach === "string") return { cut: null, reach };
  const { held } = reach;
  const plainNoise = reference.meshed ? 0 : volumeNoise(cad, body, bodyVolume);
  /** The body less the hole changed by `by`, valid and lighter by what the two share; null when the kernel gives another. */
  const cutBy = (by: number) => {
    const shared = sharedAt(by);
    if (!shared || Math.abs(shared - held) > skin(by) + 0.1 * held) return null;
    let copy: ShapeHandle | null = null;
    let tool: ShapeHandle | null = null;
    let cut: ShapeHandle | null = null;
    let settled: ShapeHandle | null = null;
    try {
      copy = cad.copy(body);
      tool = nudged(cad, hole, by);
      cut = cad.cut(copy, tool);
      const own = referenceFor(cad, { ...reference, body }, hole, cut, {});
      const { meshed } = own;
      const noise = meshed ? 2 * meshed.slack : plainNoise;
      const fits = (taken: number, unsure: number) => Math.abs(taken - shared) <= (meshed ? PART_CUT_SLACK * shared + unsure : noise + CUT_VOLUME_SLACK * shared);
      if (!tookWithin(cad, cut, own, {}, fits) || !isValid(cad, cut)) return null;
      // Too little for the volume of a large body to tell: then nothing of the body may be left where the hole is.
      if (shared < 4 * noise && sharedBy(cad, cut, tool) > shared / 10) return null;
      settled = settle(cut);
      cut = null;
      if (settled === null) return null;
      const right = { cut: settled, faces: cad.subShapeCount(settled, "face") };
      settled = null;
      return right;
    } catch (error) {
      if (isMemoryFault(error)) throw error;
      return null;
    } finally {
      letGo(cad, copy, tool, cut, settled);
    }
  };
  for (const size of [small, large, 2 * large]) {
    let best: { cut: ShapeHandle; faces: number } | null = null;
    for (const by of [size, -size]) {
      const made = cutBy(by);
      if (made === null) continue;
      if (best !== null && made.faces >= best.faces) {
        letGo(cad, made.cut);
        continue;
      }
      if (best) letGo(cad, best.cut);
      best = made;
    }
    if (best) return { cut: best.cut, reach };
  }
  return { cut: null, reach };
}

/**
 * The body less the hole, checked (Discussion #1523): the fuzzy cut first, as always; when that gives a body that is invalid,
 * larger than before or lighter by more than the hole, the plain cut, a looser fuzzy cut and the repaired cut are tried in turn.
 * When none of them comes out right, the error says so, and the edge tool refuses instead of handing on a body that is not
 * the one on screen. With fuzzyOnCopy, a hole none of them cut is tried a hair larger and smaller (nudgedHoleCut), and one
 * that reaches into the body and is still not cut is refused as well.
 */
export function checkedHoleCut(
  cad: OcctKernel,
  body: ShapeHandle,
  hole: ShapeHandle,
  validity: Validity,
  merges: CutMerges = {},
  fuzzyOnCopy = false,
  partBoxes?: readonly CadBoundingBox[],
): ShapeHandle {
  const isValid = knownValidity(validity, merges);
  let cachedRef: CutReference | undefined;
  const looksRight = (candidate: ShapeHandle) => {
    // Read anew for the first cut that only a mesh measures in time (measuredByMesh).
    if (!cachedRef || (!cachedRef.meshed && knownMoved(cad, candidate, merges))) {
      try {
        cachedRef = readCutReference(cad, body, hole, merges, candidate);
      } catch (error) {
        if (isMemoryFault(error)) throw error;
        return false;
      }
    }
    return cutLooksRight(cad, body, hole, candidate, isValid, cachedRef, merges);
  };
  const attempts: ((given: ShapeHandle) => ShapeHandle)[] = [
    (given) => fuzzyCut(cad, given, hole),
    (given) => cad.cut(given, hole),
    (given) => cad.booleanOp(BooleanOp.Cut, [given], [hole], { fuzzyValue: HOLE_CUT_FUZZY * 10 }).result,
    (given) => {
      const cut = fuzzyCut(cad, given, hole);
      // The repair rewrites faces the cut shares with the body and with the cuts before: a torus of 395 mm³ in a group held
      // nothing after it. What a body measured by its mesh lost is read off that body later on, so there a copy is repaired.
      const copy = (cachedRef ? cachedRef.meshed : measuredByMesh(cad, body, hole, merges)) ? cad.copy(cut) : null;
      try {
        return cad.fixShape(copy ?? cut);
      } finally {
        if (copy === null) {
          // What was measured before is asked again.
          merges.volumes?.clear();
          merges.boxes?.clear();
          merges.valid?.clear();
          merges.meshes?.clear();
          merges.fineMeshes?.clear();
          merges.untouched?.clear();
        }
        letGo(cad, cut, copy);
      }
    },
  ];
  // The fuzzy cut can widen the tolerances of the body it is given, and every cut after it then misses the hole too (Issue
  // #2847). fuzzyOnCopy gives each way a copy of its own; it is asked for only once a hole went through untouched.
  const run = (attempt: (given: ShapeHandle) => ShapeHandle) => {
    if (!fuzzyOnCopy) return attempt(body);
    const copy = cad.copy(body);
    try {
      return attempt(copy);
    } finally {
      letGo(cad, copy);
    }
  };
  // A cut that took nothing away is right when the hole lies beside the body. When the hole's box reaches into the body's,
  // the other ways are tried as well, and the first that takes something away is taken (Issue #2847: two boxes of a grouped
  // gate lay 0.0000003 mm apart where a capsule hole went through them; the fuzzy cut gave the body back as it was, the
  // plain cut cut it, and without this the fillet after it filled the hole in without a word).
  let reaches: boolean | undefined;
  const tookNothing = (candidate: ShapeHandle) => {
    if (!cachedRef) return false;
    // The volume first: a cut that took something away is done with, without a second look at the boxes.
    if (!(cachedRef.meshed ? cutTookNothing(cad, fresh ?? body, candidate, hole, merges) : holeTookNothing(cachedRef.bodyVolume, knownVolume(cad, candidate, merges), cachedRef.holeVolume))) return false;
    reaches ??= boxesReachIntoAny(cad, body, hole, partBoxes, cachedRef.before);
    return reaches;
  };
  let untouched: ShapeHandle | null = null;
  const taken = (candidate: ShapeHandle) => {
    if (!tookNothing(candidate)) return true;
    if (untouched === null) untouched = candidate;
    else letGo(cad, candidate);
    return false;
  };
  /** The cut that took nothing, given to the caller; whatever else ends this function lets it go. */
  const handedOut = () => {
    const given = untouched as unknown as ShapeHandle;
    untouched = null;
    return given;
  };
  // The cut with its faces merged, or as it was where the merge spoilt it; null, and both let go, where neither is right.
  const settled = (cut: ShapeHandle): ShapeHandle | null => {
    // Once a merge had to be taken back, the holes after it are not merged at all: the same faces would open the mesh
    // again, at two meshings a hole. The body's own merge at the end still tries once.
    const tidied = merges.opens ? cut : tidiedKeepingCutMeshClosed(cad, cut, isValid, merges);
    if (looksRight(tidied)) {
      if (tidied !== cut) letGo(cad, cut);
      return tidied;
    }
    if (tidied !== cut && looksRight(cut)) {
      letGo(cad, tidied);
      return cut;
    }
    letGo(cad, tidied, cut);
    return null;
  };
  // A cut can be valid and still take only a part of what the hole and the body share, or more (holes at some seven places in
  // 1400 random groups: 63 mm³ instead of 119). What they share tells it, and the hole a hair larger or smaller is cut then;
  // where that gives nothing two sizes agree on, the cut stays as it is. On a large stretched sphere this finds a missed hole
  // as well: its volume, reckoned anew, comes out by more lighter than a small hole holds.
  // Measured on the body as it was before the cuts, which widen its tolerances.
  const checkable = cad.subShapeCount(body, "face") + cad.subShapeCount(hole, "face") <= SHARE_MEASURED_FACES;
  const fresh = checkable ? cad.copy(body) : null;
  const whole = (cut: ShapeHandle) => {
    if (!cachedRef || fresh === null) return cut;
    const { bodyVolume } = cachedRef;
    let other: ShapeHandle | null = null;
    try {
      const { taken: took, unsure: byMesh } = takenFrom(cad, cut, cachedRef, merges);
      const shared = sharedBy(cad, fresh, hole);
      // Two per cent: with cones and cylinders the volume of the body differs by a tenth of a cubic millimetre between cuts.
      const slack = PART_CUT_SLACK * Math.max(took, shared) + HOLE_CUT_FUZZY * pieceHeld(cad, hole, () => 0).surface();
      // A large stretched body does not tell a small hole by its volume: then what is left in the hole's place does.
      const unsure = byMesh || 2 * volumeNoise(cad, body, bodyVolume);
      const fits = (taken: number, off: number) => Math.abs(taken - shared) <= slack + (byMesh ? off : unsure);
      const agrees = tookWithin(cad, cut, cachedRef, merges, fits);
      if (agrees && (shared > 4 * unsure || shared <= slack || sharedBy(cad, cut, hole) <= shared / 10)) return cut;
      other = nudgedHoleCut(cad, fresh, hole, cachedRef, isValid, settled).cut;
      if (other === null) return cut;
      // It may be what they share that came out wrong: a cut the changed hole bears out stays, and the edges it has.
      const own = referenceFor(cad, cachedRef, hole, other, merges);
      const right = !agrees && tookWithin(cad, other, own, merges, (taken, off) => Math.abs(taken - took) <= slack + (byMesh || (own !== cachedRef && own.meshed) ? off : unsure));
      letGo(cad, right ? other : cut);
      return right ? cut : other;
    } catch (error) {
      if (isMemoryFault(error)) throw error;
      letGo(cad, other);
      return cut;
    }
  };
  try {
    for (const attempt of attempts) {
      let cut: ShapeHandle;
      try {
        cut = run(attempt);
      } catch (error) {
        if (isMemoryFault(error)) throw error;
        continue;
      }
      const right = settled(cut);
      if (right !== null && taken(right)) return whole(right);
    }
    // No way took anything away: the hole may well lie beside the body. The caller sees that nothing was cut, and asks once
    // more with fuzzyOnCopy; then a hole that does reach into the body is found, and cut or refused.
    if (untouched !== null && !fuzzyOnCopy) return handedOut();
    if (fuzzyOnCopy && cachedRef) {
      const { cut, reach } = nudgedHoleCut(cad, body, hole, cachedRef, isValid, settled);
      if (cut !== null) return cut;
      const missed = typeof reach === "object" && reach.depth > REFUSED_DEPTH;
      if (untouched !== null && !missed) return handedOut();
      // Every way of cutting it broke the body, as with a ball that fits its bore: a hole that takes nothing, or too little to
      // be seen, need not be cut.
      if (untouched === null && !missed && reach !== "unclear") return cad.copy(body);
    }
    throw new Error(HOLE_CUT_FAILED_MESSAGE);
  } finally {
    letGo(cad, fresh, untouched);
  }
}

/**
 * How little a hole cut may take away and still count as having taken nothing (Issue #2847): a millionth of the smaller of
 * the body and the hole and at most 0.1 mm³, so that a large hole that trims a small stud off a large body counts as cut,
 * and never less than the rounding of the body's volume, a ten-billionth of it. A cut that missed takes nothing to within
 * that rounding.
 */
export function holeMissedBelow(bodyVolume: number, holeVolume: number) {
  return Math.max(Math.min(1e-6 * Math.min(bodyVolume, holeVolume), 0.1), 1e-10 * Math.max(1, bodyVolume));
}

/** Whether a hole cut took nothing away from a body of `before` mm³, leaving `after` (Issue #2847). */
export function holeTookNothing(before: number, after: number, holeVolume: number) {
  return before - after <= holeMissedBelow(before, holeVolume);
}

export type CadBoundingBox = ReturnType<OcctKernel["getBoundingBox"]>;

function boxesOverlap(one: CadBoundingBox, two: CadBoundingBox, room = HOLE_CUT_FUZZY) {
  return one.xmin + room < two.xmax && two.xmin + room < one.xmax && one.ymin + room < two.ymax && two.ymin + room < one.ymax && one.zmin + room < two.zmax && two.zmin + room < one.zmax;
}

/**
 * Whether the bounding boxes of two bodies overlap with some room in them, so that the one can reach into the other. The
 * body's box can be handed in when it is known already.
 */
export function boxesReachInto(cad: OcctKernel, body: ShapeHandle, hole: ShapeHandle, bodyBox?: CadBoundingBox) {
  return boxesOverlap(bodyBox ?? cad.getBoundingBox(body), cad.getBoundingBox(hole));
}

/**
 * Whether `hole` reaches into `body`, narrowed to its constituent solids' bounding boxes when known: a hole sitting in
 * the open corner of an L-shaped or framed multi-part group lies inside the group's outer box without touching any part.
 */
export function boxesReachIntoAny(cad: OcctKernel, body: ShapeHandle, hole: ShapeHandle, partBoxes?: readonly CadBoundingBox[], bodyBox?: CadBoundingBox) {
  if (!partBoxes?.length) return boxesReachInto(cad, body, hole, bodyBox);
  const two = cad.getBoundingBox(hole);
  return partBoxes.some((one) => boxesOverlap(one, two));
}

/** More bodies than this are not measured against each other: every pair whose boxes meet is. */
const MEASURED_BODIES = 40;
/** A join of more bodies than this is not asked whether it holds more than they do. */
const JOIN_EXCESS_BODIES = 16;
/** A join of several bodies with more faces than this is not measured: each of them is held against all of it. */
const JOIN_MEASURED_FACES = 200;

/** What several bodies hold together, in mm³: exact for two and where none overlap, else the least and the most. */
type HeldTogether = { least: number; most: number; slack: number };

/** `each` says what the bodies hold one by one, `pair` what two of them share. */
function heldTogether(each: ReadonlyArray<{ volume: number; surface: number }>, pair: (one: number, two: number) => number, mended: boolean): HeldTogether {
  const sum = each.reduce((total, { volume }) => total + volume, 0);
  const largest = Math.max(0, ...each.map(({ volume }) => volume));
  let twice = 0;
  for (let one = 0; one < each.length; one += 1) for (let two = 0; two < one; two += 1) twice += pair(one, two);
  // A skin on all but the largest, which the others are added to; ten times as thick where a body may have been nudged.
  const surfaces = each.map(({ surface }) => surface);
  const slack = (mended ? 10 : 1) * MISSED_NUDGE * (surfaces.reduce((total, surface) => total + surface, 0) - (each.length > 1 ? Math.max(0, ...surfaces) : 0)) + 1e-6 * sum + 1e-4;
  // Counted once each less counted in pairs is too little by what three share, and by no more than that.
  return { least: Math.max(largest, sum - twice), most: sum - (each.length > 1 ? (2 / each.length) * twice : 0), slack };
}

const within = (volume: number, { least, most, slack }: HeldTogether) => volume >= least - slack && volume <= most + slack;

/** Whether measuring what the bodies share takes no longer than making them. */
export function quickToShare(cad: OcctKernel, bodies: readonly ShapeHandle[]) {
  if (bodies.length > MEASURED_BODIES) return false;
  const faces = bodies.map((body) => cad.subShapeCount(body, "face")).sort((one, two) => two - one);
  return faces.length < 2 || faces[0] + faces[1] <= SHARE_MEASURED_FACES;
}

/** Boxes that overlap by less than this, in mm, may belong to bodies that only touch. */
const MEETING_DEPTH = 0.01;

/**
 * What two bodies share, kept as a body in `made`. Said to share nothing although their boxes reach into each other, they are
 * asked once more with the second a hair larger: with faces nearly flush the kernel misses what they share as well (48 mm³
 * of two boxes).
 */
function sharedPiece(cad: OcctKernel, one: ShapeHandle, two: ShapeHandle, made: ShapeHandle[], larger = false) {
  const [first, second] = [one, two].map((body) => cad.getBoundingBox(body, { precise: false }));
  const nothing = { shape: null, volume: 0, surface: 0 };
  if (!boxesOverlap(first, second, 0)) return nothing;
  for (const by of boxesOverlap(first, second, MEETING_DEPTH) ? [...(larger ? [] : [0]), nudgeSizes(cad, two)[0]] : [0]) {
    made.push(cad.copy(one));
    made.push(by === 0 ? cad.copy(two) : nudged(cad, two, by));
    const shape = cad.common(made[made.length - 2], made[made.length - 1]);
    made.push(shape);
    const volume = Math.abs(cad.getVolume(shape));
    if (volume > SHARED_AT_LEAST) return { shape, volume, surface: Math.abs(cad.getSurfaceArea(shape)) };
  }
  return nothing;
}

/**
 * Whether a cut with several holes at once took what it should (the STEP export, after Issue #2847): with faces a millionth
 * of a millimetre out of flush the kernel cuts a hole in part or not at all, or hands back nothing, valid and without a word.
 * What the body and each hole share says how much has to be gone. Where many faces make that slow, the cut counts as right.
 * `body` and `holes` are as they were before the cut, which can widen their tolerances. `mended`: the cut is one of
 * checkedHoleCut, which may have changed the size of a hole by a hair.
 */
export function cutHoldsWhatItShould(cad: OcctKernel, body: ShapeHandle, holes: readonly ShapeHandle[], cut: ShapeHandle, mended = false): boolean {
  if (!quickToShare(cad, [body, ...holes])) return true;
  const made: ShapeHandle[] = [];
  try {
    const own = Math.abs(cad.getVolume(body));
    const taken = holes.map((hole) => sharedPiece(cad, body, hole, made)).filter((piece): piece is typeof piece & { shape: ShapeHandle } => piece.shape !== null);
    const should = heldTogether(taken, (one, two) => sharedPiece(cad, taken[one].shape, taken[two].shape, made).volume, mended);
    const left = Math.abs(cad.getVolume(cut));
    if (!within(own - left, should)) return false;
    // With three holes or more that overlap there is room between least and most: then nothing may be left where a hole is.
    if (should.most - should.least <= should.slack || cad.subShapeCount(cut, "face") > SHARE_MEASURED_FACES) return true;
    return holes.every((hole) => sharedBy(cad, cut, hole) <= should.slack);
  } finally {
    letGo(cad, ...made);
  }
}

/**
 * Whether a join of several bodies at once holds them all, as cutHoldsWhatItShould does for a cut. Two bodies hold what each
 * holds less what they share. With more, each has to lie in the join, and no two of its solids in one place. `mended`: the
 * join is one of checkedFuse, which may have changed the size of a body by a hair; two bodies are then measured the other
 * way as well, and one that fits either is right.
 */
export function joinHoldsAll(cad: OcctKernel, bodies: readonly ShapeHandle[], joined: ShapeHandle, mended = false): boolean {
  const made: ShapeHandle[] = [];
  try {
    const each = bodies.map((body) => ({ volume: Math.abs(cad.getVolume(body)), surface: Math.abs(cad.getSurfaceArea(body)) }));
    const held = Math.abs(cad.getVolume(joined));
    // Never less than the largest holds, nor more than all of them together. Too many faces, and that is all that is asked.
    const all = each.reduce((sum, { volume }) => sum + volume, 0);
    if (held < Math.max(...each.map(({ volume }) => volume)) - 1e-3 * all || held > (1 + 1e-3) * all) return false;
    if (!quickToShare(cad, bodies)) return true;
    if (bodies.length === 2) {
      return (mended ? [false, true] : [false]).some((larger) => within(held, heldTogether(each, () => sharedPiece(cad, bodies[0], bodies[1], made, larger).volume, mended)));
    }
    if (cad.subShapeCount(joined, "face") > JOIN_MEASURED_FACES) return true;
    const play = (mended ? 10 : 1) * MISSED_NUDGE;
    const missing = (body: ShapeHandle, { volume, surface }: { volume: number; surface: number }) => {
      const slack = play * surface + 1e-6 * volume + 1e-4;
      if (sharedBy(cad, joined, body) >= volume - slack) return false;
      // The kernel gets what they share wrong now and then as well: only a body that is missing at two sizes is.
      const smaller = nudged(cad, body, -nudgeSizes(cad, body)[0]);
      made.push(smaller);
      return sharedBy(cad, joined, smaller) < Math.abs(cad.getVolume(smaller)) - slack;
    };
    if (bodies.some((body, index) => missing(body, each[index]))) return false;
    const solids = cad.getSubShapes(joined, "solid");
    made.push(...solids);
    const least = play * Math.min(...each.map(({ surface }) => surface)) + 1e-4;
    // Nor may it hold more than they do, as with a hollow between them that closed up: without them nothing is left of it.
    // Cut off at once and one by one, as either can go wrong. Not with so many that joining them in pairs is no way out.
    const most = play * each.reduce((sum, { surface }) => sum + surface, 0) + 1e-6 * all + 1e-4;
    const leaves = (rest: ShapeHandle) => {
      made.push(rest);
      return Math.abs(cad.getVolume(rest)) > most;
    };
    const oneByOne = () => bodies.reduce((rest, body) => {
      const cut = cad.cut(rest, body);
      made.push(cut);
      return cut;
    }, joined);
    if (bodies.length <= JOIN_EXCESS_BODIES && leaves(cad.cutAll(joined, [...bodies])) && leaves(oneByOne())) return false;
    return !solids.some((one, index) => solids.slice(0, index).some((two) => sharedPiece(cad, one, two, made).volume > least));
  } finally {
    letGo(cad, ...made);
  }
}
