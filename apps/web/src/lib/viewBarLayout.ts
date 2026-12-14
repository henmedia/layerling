"use client";

import { useLayoutEffect, type RefObject } from "react";

/** Safety margin kept below the one-column view bar before switching to two columns (Discussion #2645). */
export const VIEW_BAR_BOTTOM_MARGIN_PX = 10;

export type ViewBarFitMetrics = {
  stageHeight: number;
  barTop: number;
  oneColumnHeight: number;
  margin?: number;
};

/**
 * Decides whether the view bar should switch from one column to two columns:
 * it stays in one column while its rendered one-column height fits inside the work area
 * below its CSS top with `margin` pixels to spare.
 */
export function shouldViewBarUseTwoColumns({
  stageHeight,
  barTop,
  oneColumnHeight,
  margin = VIEW_BAR_BOTTOM_MARGIN_PX,
}: ViewBarFitMetrics): boolean {
  if (!(stageHeight > 0) || !(oneColumnHeight > 0)) return false;
  if (
    !Number.isFinite(stageHeight) ||
    !Number.isFinite(barTop) ||
    !Number.isFinite(oneColumnHeight) ||
    !Number.isFinite(margin)
  ) {
    return false;
  }
  return barTop + oneColumnHeight + margin > stageHeight;
}

const OBSERVED_HTML_ATTRIBUTES = [
  "data-toolbar-size",
  "data-simple-mode",
  "data-simple-mode-enlarge",
  "data-view-cube-position",
];

function readCssTop(bar: HTMLElement): number {
  const inlineTop = bar.style.top;
  if (inlineTop) bar.style.top = "";
  try {
    const parsed = Number.parseFloat(window.getComputedStyle(bar).top);
    return Number.isFinite(parsed) ? parsed : bar.offsetTop;
  } finally {
    if (inlineTop) bar.style.top = inlineTop;
  }
}

/**
 * Measures the view bar's natural one-column height against `.workplane-stage` and toggles
 * `data-two-columns="true"` on the bar element when it does not fit.
 *
 * Measuring removes `data-two-columns` only within the synchronous measurement call and restores
 * the decided value before the browser paints, so there is no flicker. Observer and resize
 * callbacks are coalesced into `requestAnimationFrame` so DOM mutations never happen inside a
 * `ResizeObserver` callback (avoiding "ResizeObserver loop completed with undelivered
 * notifications"), and any changed decision schedules one settle pass on the next frame.
 */
export function useViewBarTwoColumns(
  barRef: RefObject<HTMLElement | null>,
  enabled: boolean,
  contentKey: string,
) {
  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    if (!enabled) {
      delete bar.dataset.twoColumns;
      return;
    }
    const stage = bar.closest<HTMLElement>(".workplane-stage");
    if (!stage) {
      delete bar.dataset.twoColumns;
      return;
    }

    let cancelled = false;
    let rafId: number | null = null;

    const scheduleUpdate = () => {
      if (cancelled) return;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        if (!cancelled) update();
      });
    };

    const update = () => {
      const stageHeight = stage.getBoundingClientRect().height;
      const hadTwoColumns = bar.dataset.twoColumns === "true";
      if (hadTwoColumns) delete bar.dataset.twoColumns;
      let shouldUseTwoColumns = false;
      try {
        const barTop = readCssTop(bar);
        const oneColumnHeight = bar.getBoundingClientRect().height;
        shouldUseTwoColumns = shouldViewBarUseTwoColumns({
          stageHeight,
          barTop,
          oneColumnHeight,
        });
      } finally {
        if (shouldUseTwoColumns) bar.dataset.twoColumns = "true";
        else delete bar.dataset.twoColumns;
      }
      if (shouldUseTwoColumns !== hadTwoColumns) {
        scheduleUpdate();
      }
    };

    update();

    // Observe `.workplane-wrap` (inset: 0 child of `.workplane-stage`) when present:
    // `.workplane-stage` sits at the same DOM depth as `.toolbar-mode-content`, whose
    // ResizeObserver updates `--editor-toolbar-height` synchronously; observing the
    // deeper child lets ResizeObserver deliver the stage resize in the same pass
    // without raising "ResizeObserver loop completed with undelivered notifications."
    const stageResizeTarget = stage.querySelector<HTMLElement>(".workplane-wrap") ?? stage;
    const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(scheduleUpdate) : null;
    resizeObserver?.observe(stageResizeTarget);
    resizeObserver?.observe(bar);

    const mutationObserver = typeof MutationObserver !== "undefined" ? new MutationObserver(scheduleUpdate) : null;
    mutationObserver?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: OBSERVED_HTML_ATTRIBUTES,
    });

    window.addEventListener("resize", scheduleUpdate);

    return () => {
      cancelled = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [barRef, enabled, contentKey]);
}
