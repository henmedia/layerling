import { memo, type PointerEvent as ReactPointerEvent, type MouseEvent as ReactMouseEvent, type RefObject } from "react";
import type { SketchPoint, SketchSegment } from "@/types/layerling";

/**
 * What a press, a move or a pass of the pointer over a line or a point of the sketch does. The sketch keeps the
 * latest of these in a ref, so the lines and points below are drawn again only when they look different, not each
 * time the pointer moves a grid step or something else of the sketch changes (Antigravity, round 22).
 */
export type SketchEntityEvents = {
  segmentPointerMove: (event: ReactPointerEvent<SVGPathElement>, segment: SketchSegment) => void;
  segmentPointerLeave: (segment: SketchSegment) => void;
  segmentPointerDown: (event: ReactPointerEvent<SVGPathElement>, segment: SketchSegment) => void;
  pointPointerEnter: (point: SketchPoint) => void;
  pointPointerLeave: (point: SketchPoint) => void;
  pointDoubleClick: (event: ReactMouseEvent<SVGCircleElement>, point: SketchPoint) => void;
  pointPointerDown: (event: ReactPointerEvent<SVGCircleElement>, point: SketchPoint) => void;
};

export const SketchSegmentPath = memo(function SketchSegmentPath({ segment, d, className, events }: {
  segment: SketchSegment;
  d: string;
  className: string;
  events: RefObject<SketchEntityEvents>;
}) {
  return (
    <path
      data-sketch-entity="segment"
      data-segment-id={segment.id}
      className={className}
      d={d}
      onPointerMove={(event) => events.current.segmentPointerMove(event, segment)}
      onPointerLeave={() => events.current.segmentPointerLeave(segment)}
      onPointerDown={(event) => events.current.segmentPointerDown(event, segment)}
    />
  );
});

/**
 * How a point is drawn, so its kind shows at a glance as in Inkscape (Discussion #2625): a circle for a smooth
 * point (its handles stay in line), a square for a point whose handles move on their own (split, or a corner that
 * has handles, as a pie slice does), a diamond for a corner without handles.
 */
export function sketchPointShape(point: Pick<SketchPoint, "x" | "z" | "handleIn" | "handleOut" | "mode">): "circle" | "square" | "diamond" {
  const real = (handle?: { x: number; z: number }) => Boolean(handle && (Math.abs(handle.x - point.x) >= 1e-9 || Math.abs(handle.z - point.z) >= 1e-9));
  const hasIn = real(point.handleIn);
  const hasOut = real(point.handleOut);
  // A point whose handles are gone (a saved project, a smooth point whose sides were deleted) is a corner to the
  // eye, and a smooth one with a single handle has nothing to keep in line (Antigravity round 36).
  if (!hasIn && !hasOut) return "diamond";
  return point.mode === "smooth" && hasIn && hasOut ? "circle" : "square";
}

export const SketchPointCircle = memo(function SketchPointCircle({ point, radius, className, events }: {
  point: SketchPoint;
  radius: number;
  className: string;
  events: RefObject<SketchEntityEvents>;
}) {
  const shape = sketchPointShape(point);
  const common = {
    "data-sketch-entity": "point",
    "data-point-id": point.id,
    "data-point-shape": shape,
    className,
    onPointerEnter: () => events.current.pointPointerEnter(point),
    onPointerLeave: () => events.current.pointPointerLeave(point),
    onDoubleClick: (event: ReactMouseEvent<SVGElement>) => events.current.pointDoubleClick(event as ReactMouseEvent<SVGCircleElement>, point),
    onPointerDown: (event: ReactPointerEvent<SVGElement>) => events.current.pointPointerDown(event as ReactPointerEvent<SVGCircleElement>, point),
  };
  if (shape === "square") {
    const half = radius * 0.88;
    return <rect {...common} x={point.x - half} y={point.z - half} width={half * 2} height={half * 2} />;
  }
  if (shape === "diamond") {
    const reach = radius * 1.3;
    return <polygon {...common} points={`${point.x},${point.z - reach} ${point.x + reach},${point.z} ${point.x},${point.z + reach} ${point.x - reach},${point.z}`} />;
  }
  return <circle {...common} cx={point.x} cy={point.z} r={radius} />;
});
