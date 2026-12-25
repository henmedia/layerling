import type { DimensionUserAxis } from "@/lib/dimensionAxisColors";

/**
 * The axis in front of a number that says where a body stands or how far it moved (Discussion #3042). With the dashed
 * edge of `.position-dimension` it tells these boxes from the sizes, which look the same otherwise, most of all with
 * "Dimension boxes in axis colours" on. Only drawn: the label itself stays the plain number the field opens with.
 */
export function PositionAxisLetter({ axis }: { axis: DimensionUserAxis }) {
  return <span className="position-dimension-axis" aria-hidden="true">{axis.toUpperCase()}</span>;
}
