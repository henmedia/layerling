import { BooleanOp, type OcctKernel, type ShapeHandle } from "occt-wasm";
import { openMeshEdges } from "@/lib/cadInnerCorners";
import { HOLE_CUT_FAILED_MESSAGE, isCadModifierWasmMemoryFault } from "@/lib/cadModifierRuntime";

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
 * The body less the hole, checked (Discussion #1523): the fuzzy cut first, as always; when that gives a body that is invalid,
 * larger than before or lighter by more than the hole, the plain cut, a looser fuzzy cut and the repaired cut are tried in turn.
 * When none of them comes out right, the error says so, and the edge tool refuses instead of handing on a body that is not
 * the one on screen.
 */
export function checkedHoleCut(cad: OcctKernel, body: ShapeHandle, hole: ShapeHandle, isValid: Validity, merges: CutMerges = {}): ShapeHandle {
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
  const attempts: (() => ShapeHandle)[] = [
    () => fuzzyCut(cad, body, hole),
    () => cad.cut(body, hole),
    () => cad.booleanOp(BooleanOp.Cut, [body], [hole], { fuzzyValue: HOLE_CUT_FUZZY * 10 }).result,
    () => {
      const cut = fuzzyCut(cad, body, hole);
      try {
        return cad.fixShape(cut);
      } finally {
        letGo(cad, cut);
      }
    },
  ];
  for (const attempt of attempts) {
    let cut: ShapeHandle;
    try {
      cut = attempt();
    } catch (error) {
      if (isMemoryFault(error)) throw error;
      continue;
    }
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
    // Neither came out right: both go before the next way is tried.
    letGo(cad, tidied, cut);
  }
  throw new Error(HOLE_CUT_FAILED_MESSAGE);
}

type HoleBox = ReturnType<OcctKernel["getBoundingBox"]>;

function boxesOverlap(a: HoleBox, b: HoleBox, pad: number): boolean {
  return (
    a.xmin <= b.xmax + pad &&
    a.xmax + pad >= b.xmin &&
    a.ymin <= b.ymax + pad &&
    a.ymax + pad >= b.ymin &&
    a.zmin <= b.zmax + pad &&
    a.zmax + pad >= b.zmin
  );
}

/**
 * Cuts multiple holes from `body`. Disjoint holes (by padded bounding box) are grouped into batches and cut in one
 * OCCT boolean operation + one tidy/closed-mesh check; any batch that fails validation falls back to cutting its holes
 * one by one via `checkedHoleCut`.
 */
export function checkedHoleCuts(
  cad: OcctKernel,
  body: ShapeHandle,
  holes: readonly ShapeHandle[],
  isValid: Validity,
  merges: CutMerges = {},
): ShapeHandle {
  if (holes.length === 0) return body;
  if (holes.length === 1) return checkedHoleCut(cad, body, holes[0], isValid, merges);

  const pad = HOLE_CUT_FUZZY * 2;
  const batches: Array<{ holes: ShapeHandle[]; boxes: HoleBox[] }> = [];
  for (const hole of holes) {
    let box: HoleBox | null = null;
    try {
      box = cad.getBoundingBox(hole);
    } catch (error) {
      if (isMemoryFault(error)) throw error;
    }
    if (!box) {
      batches.push({ holes: [hole], boxes: [] });
      continue;
    }
    let placed = false;
    for (const batch of batches) {
      if (batch.boxes.length > 0 && batch.boxes.every((other) => !boxesOverlap(box!, other, pad))) {
        batch.holes.push(hole);
        batch.boxes.push(box);
        placed = true;
        break;
      }
    }
    if (!placed) batches.push({ holes: [hole], boxes: [box] });
  }

  let current = body;
  for (const batch of batches) {
    if (batch.holes.length === 1) {
      current = checkedHoleCut(cad, current, batch.holes[0], isValid, merges);
      continue;
    }
    let batchSucceeded = false;
    let cut: ShapeHandle | null = null;
    let tidied: ShapeHandle | null = null;
    try {
      const before = cad.getBoundingBox(current);
      const slack = CUT_BOX_SLACK + 1e-3 * Math.max(before.xmax - before.xmin, before.ymax - before.ymin, before.zmax - before.zmin);
      const bodyVolume = Math.abs(cad.getVolume(current));
      let holeVolume = 0;
      for (const h of batch.holes) holeVolume += Math.abs(cad.getVolume(h));
      const volumeSlack = CUT_VOLUME_SLACK * Math.max(1, bodyVolume);
      const ref: CutReference = { before, slack, bodyVolume, holeVolume, volumeSlack };

      cut = cad.booleanOp(BooleanOp.Cut, [current], batch.holes, { fuzzyValue: HOLE_CUT_FUZZY }).result;
      if (cad.isSolid(cut) || cad.subShapeCount(cut, "solid") > 0) {
        tidied = merges.opens ? cut : tidiedKeepingCutMeshClosed(cad, cut, isValid, merges);
        if (cutLooksRight(cad, current, batch.holes[0], tidied, isValid, ref)) {
          if (tidied !== cut) letGo(cad, cut);
          current = tidied;
          batchSucceeded = true;
        } else if (tidied !== cut && cutLooksRight(cad, current, batch.holes[0], cut, isValid, ref)) {
          letGo(cad, tidied);
          current = cut;
          batchSucceeded = true;
        }
      }
    } catch (error) {
      if (isMemoryFault(error)) throw error;
    }
    if (!batchSucceeded) {
      letGo(cad, tidied, cut);
      for (const hole of batch.holes) {
        current = checkedHoleCut(cad, current, hole, isValid, merges);
      }
    }
  }
  return current;
}
