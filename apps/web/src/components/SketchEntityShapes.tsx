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

export const SketchPointCircle = memo(function SketchPointCircle({ point, radius, className, events }: {
  point: SketchPoint;
  radius: number;
  className: string;
  events: RefObject<SketchEntityEvents>;
}) {
  return (
    <circle
      data-sketch-entity="point"
      className={className}
      cx={point.x}
      cy={point.z}
      r={radius}
      onPointerEnter={() => events.current.pointPointerEnter(point)}
      onPointerLeave={() => events.current.pointPointerLeave(point)}
      onDoubleClick={(event) => events.current.pointDoubleClick(event, point)}
      onPointerDown={(event) => events.current.pointPointerDown(event, point)}
    />
  );
});
