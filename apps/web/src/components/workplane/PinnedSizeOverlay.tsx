"use client";

import type { CSSProperties } from "react";
import type { PinnedSizeMark, PinnedSizeOverlayState } from "@/components/workplane/viewportTransformOverlays";
import { sizeDimensionAxis } from "@/lib/dimensionAxisColors";
import { pinShiftPx } from "@/lib/pinnedSizes";
import { shownNumber, t } from "@/lib/i18n";

/**
 * The sizes pinned on bodies that are not selected (Discussion #2458). The number selects its body, where it can be
 * typed as usual; the pin lets the size go again.
 */
export function PinnedSizeOverlay({
  overlay,
  onSelect,
  onUnpin,
}: {
  overlay: PinnedSizeOverlayState;
  onSelect: (mark: PinnedSizeMark) => void;
  onUnpin: (mark: PinnedSizeMark) => void;
}) {
  const place = (x: number, y: number) => ({ "--overlay-x": `${x}px`, "--overlay-y": `${y}px` }) as CSSProperties;
  return (
    <div className="pinned-size-overlay" aria-label={t("aria.pinnedSizes")}>
      <svg className="pinned-size-guides" viewBox={`0 0 ${overlay.width} ${overlay.height}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <marker id="pinned-dimension-arrow" markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto-start-reverse" markerUnits="strokeWidth">
            <path d="M8 4 L0 0 L2.8 4 L0 8 Z" />
          </marker>
        </defs>
        {overlay.marks.map((mark) => (
          <g key={mark.key} className="dimension-mark">
            <line className="dimension-extension" x1={mark.e1x1} y1={mark.e1y1} x2={mark.e1x2} y2={mark.e1y2} />
            <line className="dimension-extension" x1={mark.e2x1} y1={mark.e2y1} x2={mark.e2x2} y2={mark.e2y2} />
            <line className="dimension-line" x1={mark.x1} y1={mark.y1} x2={mark.x2} y2={mark.y2} />
          </g>
        ))}
      </svg>
      {overlay.marks.map((mark) => (
        <span key={`${mark.key}-label`}>
          <button
            className="dimension-label pinned-size-value"
            data-axis={sizeDimensionAxis(mark.axis, mark.quarterTurned)}
            type="button"
            style={place(mark.labelX, mark.labelY)}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => onSelect(mark)}
          >
            {shownNumber(mark.label)}
          </button>
          <button
            className="dimension-pin pinned"
            data-axis={sizeDimensionAxis(mark.axis, mark.quarterTurned)}
            type="button"
            aria-pressed="true"
            title={t("transform.unpinSize")}
            aria-label={t("transform.unpinSize")}
            style={{ ...place(mark.labelX, mark.labelY), "--pin-shift": `${pinShiftPx(mark.label)}px` } as CSSProperties}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => onUnpin(mark)}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 1.5l5 5-1.6.6-2.3 2.3.3 3.1-1 1-3-3-4 4-.9-.9 4-4-3-3 1-1 3.1.3 2.3-2.3z" /></svg>
          </button>
        </span>
      ))}
    </div>
  );
}
