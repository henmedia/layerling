"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { PANEL_MOVED_EVENT, type MovablePanelOptions, type useMovablePanel } from "@/lib/useMovablePanel";

/** How far below the area's upper edge a lowered panel stands. */
const LOWERED_TOP = 8;

type Movable = Pick<ReturnType<typeof useMovablePanel<HTMLElement>>, "currentPosition" | "moveTo" | "moved" | "dragging" | "dragMoved"> & { panelRef: { readonly current: HTMLElement | null } };

/**
 * For a movable panel the stylesheet hangs by its lower edge (the view bar's section view and detail level, the history
 * bar): it grows upwards, and its title bar with the close button slipped behind the ribbon as soon as it showed more, or
 * its button moved up. Whenever its top would leave the area it is lowered, for this time only: the spot is not
 * remembered (#1101). From then on it hangs by its upper edge, ends inside the area and scrolls what does not fit; it
 * stays there until it is closed, moved or docked by hand, so it does not jump to and fro with what it shows.
 *
 * `area` is the panel's `area` option.
 */
export function useTitleInView({ panelRef, currentPosition, moveTo, moved, dragging, dragMoved }: Movable, area: NonNullable<MovablePanelOptions["area"]>) {
  /** The area's height the panel was lowered for; null while it hangs in its usual spot or stands where it was dragged. */
  const loweredForRef = useRef<number | null>(null);
  /** False while the panel opens: a spot it remembers is read in the same go, and it does not stand there yet. */
  const [opened, setOpened] = useState(false);

  const check = () => {
    const panel = panelRef.current;
    if (!panel || !opened || dragging) return;
    const height = area(panel)?.clientHeight ?? 0;
    const lowered = loweredForRef.current;
    // Lowered already, it is only fitted to an area that changed its height; put somewhere by hand, it stays there.
    if (moved && (lowered === null || height === 0 || height === lowered)) return;
    const at = currentPosition();
    if (!at || (!moved && at.top >= 0)) return;
    loweredForRef.current = height;
    moveTo({ left: at.left, top: LOWERED_TOP });
  };
  const checkRef = useRef(check);
  checkRef.current = check;

  // After every render, before it is painted: what the panel shows may have grown.
  useLayoutEffect(() => {
    if (!moved || dragMoved) loweredForRef.current = null;
    checkRef.current();
  });
  // Drawn once more before the page is painted, now at the remembered spot if there is one.
  useLayoutEffect(() => setOpened(true), []);

  // What changes without a render of the panel: the view's height, and the bar its button stands in - moved, or laid out
  // in two columns, which takes the button up.
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const onPanelMoved = (event: Event) => {
      if ((event as CustomEvent).detail !== panel) checkRef.current();
    };
    window.addEventListener(PANEL_MOVED_EVENT, onPanelMoved);
    const areaElement = area(panel);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => checkRef.current());
    observer?.observe(panel);
    if (areaElement) observer?.observe(areaElement);
    for (let element = panel.parentElement; element && element !== areaElement && areaElement?.contains(element); element = element.parentElement) observer?.observe(element);
    return () => {
      window.removeEventListener(PANEL_MOVED_EVENT, onPanelMoved);
      observer?.disconnect();
    };
  }, [area, panelRef]);
}
