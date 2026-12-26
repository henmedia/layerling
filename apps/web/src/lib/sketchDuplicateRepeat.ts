import { copySketchSelection, type SketchClipboard } from "@/lib/sketchClipboard";
import type { SketchSelection } from "@/lib/sketchSelection";
import type { SketchPoint, SketchProfile } from "@/types/layerling";

/*
 * Duplicate in the sketch repeats the last move, as in the 3D editor (Discussion #3081). Its own memory, not the one of
 * `duplicateMove.ts`: a copy in 3D is made in the original's place, here it is made on a free spot beside it. So the
 * step counts from the original and not from where the copy was made.
 */

type Vec = { x: number; z: number };

export type SketchDuplicateChain = {
  /** What was copied, before any line of a copy was split where it crosses another: each repeat pastes this. */
  source: SketchClipboard;
  /** From the source to the copy made last. */
  total: Vec;
  /** From the copy before (or the original) to the copy made last. */
  step: Vec;
  /** A copy dragged off with Alt, or moved after Duplicate, is repeated; one still on its free spot is not. */
  repeats: boolean;
  /** The copy made last as it was made, to see what happened to it since, and the selection it was made with. */
  copy: SketchClipboard;
  selection: SketchSelection;
};

const EPSILON = 1e-6;
const add = (a: Vec, b: Vec): Vec => ({ x: Number((a.x + b.x).toFixed(6)), z: Number((a.z + b.z).toFixed(6)) });
const isZero = (value: Vec) => Math.abs(value.x) < EPSILON && Math.abs(value.z) < EPSILON;

function selectionIds(selection: SketchSelection): string[] {
  if (!selection) return [];
  if (selection.kind !== "multiple") return [`${selection.kind}:${selection.id}`];
  return [
    ...selection.pointIds.map((id) => `point:${id}`),
    ...selection.segmentIds.map((id) => `segment:${id}`),
    ...(selection.imageIds ?? []).map((id) => `image:${id}`),
  ];
}

/** Whether exactly the copy made last is selected. */
export function sketchDuplicateChainSelected(chain: SketchDuplicateChain, selection: SketchSelection): boolean {
  if (chain.selection === selection) return true;
  const made = new Set(selectionIds(chain.selection));
  const now = selectionIds(selection);
  return made.size === now.length && now.every((id) => made.has(id));
}

/** The chain after a copy was laid into the sketch, `total` away from its source; `profile` is the sketch with it. */
export function startSketchDuplicateChain(
  profile: SketchProfile,
  selection: SketchSelection,
  source: SketchClipboard,
  placement: { total: Vec; step: Vec; repeats: boolean },
): SketchDuplicateChain | null {
  const copy = copySketchSelection(profile, selection);
  return copy ? { source, ...placement, copy, selection } : null;
}

/** A point or picture without its place and its lock, to see whether anything else about it changed. */
const rest = <T extends { x: number; z: number; locked?: boolean }>(part: T, also: Partial<T> = {}) =>
  JSON.stringify({ ...part, x: 0, z: 0, locked: undefined, ...also });

/** How far a copy was moved since it was made; null where it was turned, resized or changed in any other way. */
function moveSince(made: SketchClipboard, now: SketchClipboard): Vec | null {
  if (made.points.length !== now.points.length || made.images.length !== now.images.length) return null;
  if (JSON.stringify(made.segments) !== JSON.stringify(now.segments)) return null;
  const from = made.points[0] ?? made.images[0];
  const to = now.points[0] ?? now.images[0];
  if (!from || !to) return null;
  const move = { x: to.x - from.x, z: to.z - from.z };
  const follows = (a: Vec | undefined, b: Vec | undefined) =>
    a && b ? Math.abs(b.x - a.x - move.x) < EPSILON && Math.abs(b.z - a.z - move.z) < EPSILON : !a && !b;
  const noHandles: Partial<SketchPoint> = { handleIn: undefined, handleOut: undefined };
  const pointsFollow = made.points.every((point, index) => {
    const moved = now.points[index];
    return follows(point, moved) && follows(point.handleIn, moved.handleIn) && follows(point.handleOut, moved.handleOut)
      && rest(point, noHandles) === rest(moved, noHandles);
  });
  const imagesFollow = made.images.every((image, index) => follows(image, now.images[index]) && rest(image) === rest(now.images[index]));
  return pointsFollow && imagesFollow ? move : null;
}

/** Whether a copy moved by the offset stays where a sketch may reach at all (`sketchFarthestReach`). */
function staysInReach(source: SketchClipboard, offset: Vec, reach: { halfWidth: number; halfDepth: number }) {
  return [...source.points, ...source.images].every((part) =>
    Math.abs(part.x + offset.x) <= reach.halfWidth && Math.abs(part.z + offset.z) <= reach.halfDepth);
}

/**
 * Where the next Duplicate puts its copy when it repeats the last move: `total` from the chain's source. Null where
 * there is nothing to repeat, and the copy then goes on a free spot: another selection, a copy nobody moved, one that
 * was turned, resized or redrawn, one put back on its original, or a step past the farthest a sketch may reach.
 */
export function repeatSketchDuplicate(
  chain: SketchDuplicateChain | null,
  profile: SketchProfile,
  selection: SketchSelection,
  reach: { halfWidth: number; halfDepth: number },
): { source: SketchClipboard; total: Vec; step: Vec } | null {
  if (!chain || !sketchDuplicateChainSelected(chain, selection)) return null;
  const now = copySketchSelection(profile, selection);
  const move = now && moveSince(chain.copy, now);
  if (!move || (!chain.repeats && isZero(move))) return null;
  const step = add(chain.step, move);
  if (isZero(step)) return null;
  const total = add(add(chain.total, move), step);
  return staysInReach(chain.source, total, reach) ? { source: chain.source, total, step } : null;
}
