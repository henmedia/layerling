import { BooleanOp, type OcctKernel, type ShapeHandle } from "occt-wasm";
import { openMeshEdges } from "@/lib/cadInnerCorners";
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

/** What the last join of a group measured: the volume of the body that goes into the next one. */
export type JoinedSoFar = { volume?: number };

/**
 * How little a join may add to the larger of two bodies before it looks as if the smaller one were lost: a thousandth of the
 * smaller one, and never less than the volumes of large bodies differ by from one reckoning to the next. Below it the join is
 * only looked at more closely.
 */
function joinAddsLittleBelow(one: number, two: number) {
  return 1e-3 * Math.min(one, two) + 1e-6 * Math.max(one, two);
}

/**
 * More than a change of size by `by` mm, or a fuzzy value of it, can add to or take off two bodies that only touch: a skin
 * that thick, no wider than the smaller surface. (The larger one's would hide a small stud under a cutter the size of the plate.)
 */
function moreThanASkin(cad: OcctKernel, one: ShapeHandle, two: ShapeHandle, by: number) {
  return 3 * by * Math.min(Math.abs(cad.getSurfaceArea(one)), Math.abs(cad.getSurfaceArea(two)));
}

/** Whether a join left the two bodies side by side although they overlap: its volume then counts the overlap twice. */
function onlyPutTogether(cad: OcctKernel, joined: ShapeHandle, one: ShapeHandle, two: ShapeHandle, skin: number) {
  if (cad.subShapeCount(joined, "solid") < cad.subShapeCount(one, "solid") + cad.subShapeCount(two, "solid")) return false;
  // On copies: a boolean can widen the tolerances of what it is given (#2847).
  const [first, second] = [cad.copy(one), cad.copy(two)];
  let shared: ShapeHandle | null = null;
  try {
    shared = cad.common(first, second);
    return Math.abs(cad.getVolume(shared)) > skin;
  } finally {
    letGo(cad, first, second, shared);
  }
}

/** Whether a joined body still reaches as far as the body it was made from. */
function reachesAsFar(joined: CadBoundingBox, own: CadBoundingBox, slack = LOST_PART_SLACK) {
  return joined.xmin <= own.xmin + slack && joined.ymin <= own.ymin + slack && joined.zmin <= own.zmin + slack
    && joined.xmax >= own.xmax - slack && joined.ymax >= own.ymax - slack && joined.zmax >= own.zmax - slack;
}

/** A join with more faces than this is measured only when its rough boxes leave a lost part possible: see boxesShowBoth. */
const MEASURED_FACES = 100;
/** Bodies whose rough boxes overlap by less than this, in mm, may only touch; such a join is always measured. */
const TOUCHING_DEPTH = 0.5;

/**
 * Whether the rough boxes alone show that a join kept both bodies: each stands out past the other, and the join reaches as
 * far as both. The volume of a body with threads takes about as long as joining it, its rough box a few milliseconds.
 * Two bodies that only touch, a screw standing on a plate, can come back with the one inside out, which no box shows.
 */
function boxesShowBoth(cad: OcctKernel, body: ShapeHandle, part: ShapeHandle, joined: ShapeHandle) {
  const [one, two, both] = [body, part, joined].map((shape) => cad.getBoundingBox(shape, { precise: false }));
  return boxesOverlap(one, two, TOUCHING_DEPTH) && !reachesAsFar(one, two, 2 * LOST_PART_SLACK) && !reachesAsFar(two, one, 2 * LOST_PART_SLACK) && reachesAsFar(both, one) && reachesAsFar(both, two);
}

/**
 * fuzzyFuse, checked: with faces a millionth of a millimetre apart the kernel now and then hands back only one of the two
 * bodies, valid and without a word (two boxes of a gate, 0.0000005 mm out of flush: the one was gone). A body that holds
 * no more than one of the two, or reaches less far than either, is therefore put right in other ways: the kernel's repair
 * (two bodies that only touch can come back with the one inside out, so that it counts as less than nothing), the fuzzy
 * fuse, and the part made a hair larger. One that holds more is taken. When none does, the one body lies inside
 * the other, or a part's own shells overlap, and the join stands; only when it reaches less far than a part, it is refused.
 * `soFar`, one object for all the joins of a group, spares measuring the grown body twice.
 */
export function checkedFuse(cad: OcctKernel, body: ShapeHandle, part: ShapeHandle, isValid: Validity, soFar: JoinedSoFar = {}): ShapeHandle {
  const joined = fuzzyFuse(cad, body, part, isValid);
  const bodyVolume = soFar.volume;
  soFar.volume = undefined;
  if (cad.subShapeCount(joined, "face") > MEASURED_FACES && boxesShowBoth(cad, body, part, joined)) return joined;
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
  if (reaches && got > larger + joinAddsLittleBelow(one, two)) {
    soFar.volume = got;
    return joined;
  }
  const skin = moreThanASkin(cad, body, part, HOLE_CUT_FUZZY);
  const ways: Array<(own: (made: ShapeHandle) => ShapeHandle) => ShapeHandle> = [
    () => cad.fixShape(joined),
    (own) => cad.booleanOp(BooleanOp.Fuse, [own(cad.copy(body))], [own(cad.copy(part))], { fuzzyValue: HOLE_CUT_FUZZY }).result,
    (own) => cad.fuse(own(cad.copy(body)), own(nudged(cad, part, MISSED_NUDGE))),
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
        if (other !== joined) letGo(cad, joined);
        soFar.volume = now;
        return other;
      }
    } catch (error) {
      if (isMemoryFault(error)) throw error;
    } finally {
      letGo(cad, ...made);
    }
    if (other !== joined) letGo(cad, other);
  }
  if (reaches) return joined;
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
};

function readCutReference(cad: OcctKernel, body: ShapeHandle, hole: ShapeHandle): CutReference {
  const before = cad.getBoundingBox(body);
  const slack = CUT_BOX_SLACK + 1e-3 * Math.max(before.xmax - before.xmin, before.ymax - before.ymin, before.zmax - before.zmin);
  const bodyVolume = Math.abs(cad.getVolume(body));
  const holeVolume = Math.abs(cad.getVolume(hole));
  const volumeSlack = CUT_VOLUME_SLACK * Math.max(1, bodyVolume);
  return { before, slack, bodyVolume, holeVolume, volumeSlack };
}

export function cutLooksRight(cad: OcctKernel, body: ShapeHandle, hole: ShapeHandle, cut: ShapeHandle, isValid: Validity, cachedRef?: CutReference) {
  try {
    if (!isValid(cad, cut)) return false;
    const { before, slack, bodyVolume, holeVolume, volumeSlack } = cachedRef ?? readCutReference(cad, body, hole);
    const after = cad.getBoundingBox(cut);
    if (after.xmin < before.xmin - slack || after.ymin < before.ymin - slack || after.zmin < before.zmin - slack) return false;
    if (after.xmax > before.xmax + slack || after.ymax > before.ymax + slack || after.zmax > before.zmax + slack) return false;
    const cutVolume = Math.abs(cad.getVolume(cut));
    return cutVolume <= bodyVolume + volumeSlack && bodyVolume - cutVolume <= holeVolume + volumeSlack;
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

/** What the hole cuts of one group have learnt so far: whether merging the body's faces opens its mesh. */
export type CutMerges = { opens?: boolean };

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

/** The body scaled about the middle of its box so that each end of its longest side moves out by `by` mm (in, when negative). */
function nudged(cad: OcctKernel, shape: ShapeHandle, by: number): ShapeHandle {
  const box = cad.getBoundingBox(shape);
  const longest = Math.max(box.xmax - box.xmin, box.ymax - box.ymin, box.zmax - box.zmin);
  const middle = { x: (box.xmin + box.xmax) / 2, y: (box.ymin + box.ymax) / 2, z: (box.zmin + box.zmax) / 2 };
  return cad.scale(shape, middle, 1 + (2 * by) / Math.max(longest, 1e-3));
}

/**
 * The cut of a hole the kernel missed: a hole that ends on a face of the body but for the rounding of its coordinates can
 * go through without cutting anything (reported on Facebook, after #2847). Made a hair larger, or smaller, it is cut.
 * `reached` says whether the hole reaches into the body at all: what the change of its size alone can take off, a skin on
 * a hole that only touches the body, does not count. Of the two sizes the one that leaves fewer faces is taken: the other
 * may leave a step as thin as the change.
 */
function nudgedHoleCut(cad: OcctKernel, body: ShapeHandle, hole: ShapeHandle, bodyVolume: number, settle: (cut: ShapeHandle) => ShapeHandle | null): { cut: ShapeHandle | null; reached: boolean } {
  const skin = moreThanASkin(cad, body, hole, 1);
  let reached = false;
  let best: { cut: ShapeHandle; faces: number } | null = null;
  for (const size of [MISSED_NUDGE, 10 * MISSED_NUDGE]) {
    for (const by of [size, -size]) {
      let copy: ShapeHandle | null = null;
      let tool: ShapeHandle | null = null;
      try {
        copy = cad.copy(body);
        tool = nudged(cad, hole, by);
        const cut = cad.cut(copy, tool);
        if (bodyVolume - Math.abs(cad.getVolume(cut)) <= size * skin) {
          letGo(cad, cut);
          // The smaller one takes no more than the larger one did.
          if (by > 0) break;
          continue;
        }
        reached = true;
        const settled = settle(cut);
        if (settled === null) continue;
        const faces = cad.subShapeCount(settled, "face");
        if (best === null || faces < best.faces) {
          if (best) letGo(cad, best.cut);
          best = { cut: settled, faces };
        } else letGo(cad, settled);
      } catch (error) {
        if (isMemoryFault(error)) throw error;
      } finally {
        letGo(cad, copy, tool);
      }
    }
    if (best) break;
  }
  return { cut: best?.cut ?? null, reached };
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
  isValid: Validity,
  merges: CutMerges = {},
  fuzzyOnCopy = false,
  partBoxes?: readonly CadBoundingBox[],
): ShapeHandle {
  let cachedRef: CutReference | undefined;
  const looksRight = (candidate: ShapeHandle) => {
    if (!cachedRef) {
      try {
        cachedRef = readCutReference(cad, body, hole);
      } catch (error) {
        if (isMemoryFault(error)) throw error;
        return false;
      }
    }
    return cutLooksRight(cad, body, hole, candidate, isValid, cachedRef);
  };
  const attempts: ((given: ShapeHandle) => ShapeHandle)[] = [
    (given) => fuzzyCut(cad, given, hole),
    (given) => cad.cut(given, hole),
    (given) => cad.booleanOp(BooleanOp.Cut, [given], [hole], { fuzzyValue: HOLE_CUT_FUZZY * 10 }).result,
    (given) => {
      const cut = fuzzyCut(cad, given, hole);
      try {
        return cad.fixShape(cut);
      } finally {
        letGo(cad, cut);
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
    if (!holeTookNothing(cachedRef.bodyVolume, Math.abs(cad.getVolume(candidate)), cachedRef.holeVolume)) return false;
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
  for (const attempt of attempts) {
    let cut: ShapeHandle;
    try {
      cut = run(attempt);
    } catch (error) {
      if (isMemoryFault(error)) throw error;
      continue;
    }
    const right = settled(cut);
    if (right !== null && taken(right)) {
      if (untouched !== null) letGo(cad, untouched);
      return right;
    }
  }
  // No way took anything away: the hole may well lie beside the body. The caller sees that nothing was cut, and asks once
  // more with fuzzyOnCopy; then a hole that does reach into the body is found, and cut or refused.
  if (untouched !== null && (!fuzzyOnCopy || !cachedRef)) return untouched;
  if (untouched !== null && cachedRef) {
    const again = nudgedHoleCut(cad, body, hole, cachedRef.bodyVolume, settled);
    if (!again.reached) return untouched;
    letGo(cad, untouched);
    if (again.cut !== null) return again.cut;
  }
  throw new Error(HOLE_CUT_FAILED_MESSAGE);
}

/**
 * How little a hole cut may take away and still count as having taken nothing (Issue #2847): a millionth of the smaller of
 * the body and the hole, so that a 1 mm hole in a plate half a metre wide counts as cut, and never less than the rounding of
 * the body's volume, a ten-billionth of it. A cut that missed takes nothing to within that rounding.
 */
export function holeMissedBelow(bodyVolume: number, holeVolume: number) {
  return Math.max(1e-6 * Math.min(bodyVolume, holeVolume), 1e-10 * Math.max(1, bodyVolume));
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
