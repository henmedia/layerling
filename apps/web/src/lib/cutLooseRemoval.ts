import {
  exactFilledCutterPlan,
  type BuiltLoosePieceHoles,
  type CutLooseSummary,
  type VerifyCutLooseCandidateInput,
} from "@/lib/cutLoosePieces";
import type { WorkplaneShape } from "@/types/layerling";

export interface CutGroupResultLike {
  group: WorkplaneShape | null;
  openGapEdges?: number;
  mergeWarning?: string;
  closedHoles?: number;
  looseSummary?: CutLooseSummary;
  consumed?: boolean;
  failureNotice?: string;
}

export interface ExactReplacementAttempt {
  /** Replacement hole list (`[...holes]`) to group with `host`. */
  holes: WorkplaneShape[];
  /**
   * Indices into `normalSummary.cutterIndices` whose loose pieces this replacement is intended to remove.
   * When omitted, all loose pieces in `normalSummary` are expected to be removed.
   */
  coveredCutterIndices?: number[];
}

export interface RemoveLoosePiecesParams<TResult extends CutGroupResultLike> {
  host: WorkplaneShape;
  /** The holes used for `initialResult`. */
  initialHoles: WorkplaneShape[];
  /** The result of the ordinary cut (`[host, ...initialHoles]`). */
  initialResult: TResult;
  /** Whether the user turned on "Remove loose pieces". */
  removeLoose: boolean;
  /** Returns true when the run was cancelled or the design changed; checked before and after every async step. */
  isStale?: () => boolean;
  /** Error message thrown when `isStale()` becomes true. */
  staleErrorMessage?: string;
  /** Builds a grouped cut result (`[host, ...holes]`), with loose-piece verification enabled. */
  buildCut: (holes: WorkplaneShape[]) => Promise<TResult>;
  /**
   * Strategy A (exact replacement): builds an exact filled hole list (filled cutters for Cut out, filled sketch
   * hole for Punch). Returns null when no exact replacement applies. Any failure or timeout falls through cleanly
   * to Strategy B unless `isStale()` is true.
   */
  buildExactReplacement?: (summary: CutLooseSummary) => Promise<ExactReplacementAttempt | null>;
  /**
   * Strategy B (fallback grown loose-piece holes): builds extra hole shapes from the remaining loose pieces.
   * Any failure or timeout keeps the best valid cut so far unless `isStale()` is true.
   */
  buildFallbackHoles: (group: WorkplaneShape, currentHoles: WorkplaneShape[]) => Promise<BuiltLoosePieceHoles>;
  /**
   * Geometric verification comparing `candidateGroup` against the expected solid (normal cut less removed loose
   * pieces). Must reject any change beyond a thin facet skin.
   */
  verifyCandidate: (input: VerifyCutLooseCandidateInput) => Promise<boolean>;
}

export interface RemoveLoosePiecesOutcome<TResult extends CutGroupResultLike> {
  result: TResult;
  holes: WorkplaneShape[];
  loosePiecesRemoved: number;
  loosePiecesLeft: number;
  /** True when the switch was on and at least one loose piece was present to attempt removal on. */
  looseRemovalAttempted: boolean;
  strategy: "none" | "exact" | "fallback" | "exact+fallback";
}

/**
 * Shared post-cut loose-piece removal pipeline used by both Cut out and Punch (and their tests).
 *
 * 1. When `removeLoose` is off or no loose pieces were found, returns `initialResult` untouched.
 * 2. Strategy A tries an exact filled replacement (exact filled cutter or filled punch outline), verified by part
 *    count, loose count, open gaps, and geometric symmetric-difference comparison against "normal cut less loose".
 * 3. Strategy B adds grown loose-piece fallback hole(s) for any remaining loose pieces, verified by part count,
 *    loose count, open gaps, and the same geometric comparison.
 * 4. Any error or timeout in Strategy A or B falls back to the best valid cut so far (ultimately the ordinary cut)
 *    with `looseRemovalAttempted: true` and the remaining `loosePiecesLeft` count intact. Cancellation or a design
 *    change (`isStale()`) still aborts and throws `staleErrorMessage` as before.
 */
export async function removeLoosePiecesAfterCut<TResult extends CutGroupResultLike>(
  params: RemoveLoosePiecesParams<TResult>,
): Promise<RemoveLoosePiecesOutcome<TResult>> {
  const {
    host,
    initialHoles,
    initialResult,
    removeLoose,
    isStale,
    staleErrorMessage = "Cut cancelled",
    buildCut,
    buildExactReplacement,
    buildFallbackHoles,
    verifyCandidate,
  } = params;

  const checkStale = () => {
    if (isStale?.()) throw new Error(staleErrorMessage);
  };

  let result = initialResult;
  let holes = initialHoles;
  let loosePiecesRemoved = 0;
  let loosePiecesLeft = initialResult.looseSummary?.looseCount ?? 0;

  if (!result.group || !removeLoose || loosePiecesLeft <= 0 || !result.looseSummary) {
    return {
      result,
      holes,
      loosePiecesRemoved: 0,
      loosePiecesLeft,
      looseRemovalAttempted: false,
      strategy: "none",
    };
  }

  let strategy: RemoveLoosePiecesOutcome<TResult>["strategy"] = "none";

  // Strategy A: exact filled cutter / filled punch outline.
  if (buildExactReplacement) {
    try {
      const normalSummary = result.looseSummary;
      const attempt = await buildExactReplacement(normalSummary);
      checkStale();
      if (attempt && attempt.holes.length > 0) {
        const candidate = await buildCut(attempt.holes);
        checkStale();
        const candSummary = candidate.looseSummary;
        if (candidate.group && candSummary && (candidate.openGapEdges ?? 0) <= (result.openGapEdges ?? 0)) {
          const coveredSet = new Set(attempt.coveredCutterIndices ?? normalSummary.cutterIndices);
          const allCovered = normalSummary.cutterIndices.every((idx) => coveredSet.has(idx));
          const removedCount = normalSummary.looseCount - candSummary.looseCount;
          const structurallyOk = allCovered
            ? candSummary.looseCount === 0
              && candSummary.totalParts === normalSummary.totalParts - normalSummary.looseCount
            : removedCount > 0
              && candSummary.cutterIndices.every((idx) => !coveredSet.has(idx))
              && candSummary.totalParts === normalSummary.totalParts - removedCount;

          if (structurallyOk) {
            const geometryOk = await verifyCandidate({
              host,
              baseGroup: result.group,
              baseHoles: holes,
              candidateGroup: candidate.group,
              removedCutterIndices: allCovered ? undefined : Array.from(coveredSet),
            });
            checkStale();
            if (geometryOk) {
              result = candidate;
              holes = attempt.holes;
              loosePiecesRemoved = removedCount;
              loosePiecesLeft = candSummary.looseCount;
              strategy = "exact";
            }
          }
        }
      }
    } catch {
      checkStale();
      // Any failure or timeout in Strategy A falls through cleanly to Strategy B.
    }
  }

  // Strategy B: fallback grown loose-piece hole(s) for any loose pieces still left.
  if (result.group && loosePiecesLeft > 0) {
    try {
      const baseGroup = result.group;
      const baseHoles = holes;
      const built = await buildFallbackHoles(baseGroup, baseHoles);
      checkStale();
      if (built.holes.length > 0 && built.builtLooseIndices.length > 0) {
        const fallbackHoles = [...baseHoles, ...built.holes];
        const candidate = await buildCut(fallbackHoles);
        checkStale();
        const candSummary = candidate.looseSummary;
        if (
          candidate.group
          && candSummary
          && (candidate.openGapEdges ?? 0) <= (result.openGapEdges ?? 0)
          && candSummary.looseCount === built.expectedLooseCount
          && candSummary.totalParts === built.expectedPartCount
        ) {
          const geometryOk = await verifyCandidate({
            host,
            baseGroup,
            baseHoles,
            candidateGroup: candidate.group,
            removedLooseIndices: built.builtLooseIndices.length === built.looseCount ? undefined : built.builtLooseIndices,
          });
          checkStale();
          if (geometryOk) {
            result = candidate;
            holes = fallbackHoles;
            loosePiecesRemoved += built.builtLooseIndices.length;
            loosePiecesLeft = built.expectedLooseCount;
            strategy = strategy === "exact" ? "exact+fallback" : "fallback";
          }
        }
      }
    } catch {
      checkStale();
      // Any failure or timeout in Strategy B keeps the best valid cut so far (ordinary cut or partial Strategy A)
      // with `loosePiecesLeft` intact and `looseRemovalAttempted: true`.
    }
  }

  return {
    result,
    holes,
    loosePiecesRemoved,
    loosePiecesLeft,
    looseRemovalAttempted: true,
    strategy,
  };
}

/**
 * Builds Strategy A's exact filled replacement holes for Cut out:
 * resolves each affected cutter through `exactFilledCutterPlan` (rebuilding multi-child groups cleanly via
 * `groupChildren` so world transforms and remaining holes like outer notches stay intact) and grows each
 * replacement with the caller's `buildCutterHole`.
 */
export async function buildExactCutOutReplacement(params: {
  parts: readonly WorkplaneShape[];
  holes: readonly WorkplaneShape[];
  summary: CutLooseSummary;
  buildCutterHole: (part: WorkplaneShape) => Promise<WorkplaneShape>;
  groupChildren: (children: WorkplaneShape[], name: string) => Promise<WorkplaneShape | null>;
  isStale?: () => boolean;
}): Promise<ExactReplacementAttempt | null> {
  const { parts, holes, summary, buildCutterHole, groupChildren, isStale } = params;
  const filledHoles = new Map<number, WorkplaneShape>();

  for (const cutterIndex of summary.cutterIndices) {
    if (isStale?.()) return null;
    const part = parts[cutterIndex];
    if (!part) continue;
    const pieceBoxes = summary.looseBoxes.filter((box) => box.cutterIndex === cutterIndex);
    const plan = exactFilledCutterPlan(part, pieceBoxes.length > 0 ? pieceBoxes : undefined);
    if (!plan) continue;
    try {
      let filledPart: WorkplaneShape | null;
      if (plan.kind === "shape") {
        filledPart = plan.shape;
      } else {
        filledPart = await groupChildren(plan.children, plan.name);
        if (isStale?.()) return null;
      }
      if (!filledPart) continue;
      const filledHole = await buildCutterHole(filledPart);
      if (isStale?.()) return null;
      filledHoles.set(cutterIndex, filledHole);
    } catch {
      if (isStale?.()) throw new Error("Cut cancelled");
      // Growing or rebuilding this filled cutter failed; skip it so Strategy B handles its loose pieces.
    }
  }

  if (filledHoles.size === 0) return null;
  return {
    holes: holes.map((hole, index) => filledHoles.get(index) ?? hole),
    coveredCutterIndices: Array.from(filledHoles.keys()),
  };
}
