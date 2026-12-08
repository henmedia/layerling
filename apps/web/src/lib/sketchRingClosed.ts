import type { SketchPoint, SketchSegment } from "@/types/layerling";

type RingStep = { segment: SketchSegment; from: SketchPoint; to: SketchPoint };

/** Whether a step bows as the outline samples it: not a line, and both handles facing it are there. */
function stepBows({ segment, from, to }: RingStep) {
  if ((segment.kind ?? "line") === "line") return false;
  const forward = segment.startId === from.id;
  return Boolean(forward ? from.handleOut && to.handleIn : from.handleIn && to.handleOut);
}

/**
 * Whether a walk that came back to its start is a closed outline: three sides or more, or two where one bows - the
 * leaf a curve mirrored on its own ends makes. Two straight sides lie on each other and close nothing.
 */
export function walkClosesRing(steps: readonly RingStep[]) {
  return steps.length >= 3 || (steps.length === 2 && steps.some(stepBows));
}
