"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";
import { clampPanelPosition, isNearDock, PANEL_GRAB_HEIGHT, parsePanelPosition, type PanelPosition } from "@/lib/panelPosition";
import { capturePointer, dragHeldByAnotherPointer } from "@/lib/pointerCapture";

/** Controls inside the title bar keep their own clicks; only the bar itself moves the panel. */
const NOT_A_HANDLE = "button, a, input, select, textarea";

export type MovablePanelOptions = {
  /** Added while the panel floats - for a panel docked to an edge, the edges and height that let it float. */
  floatingStyle?: CSSProperties;
  /**
   * Where the stylesheet docks the panel, in the same terms as a moved
   * position. Dropping the panel close to it docks it again. Without it, the
   * spot the panel was dragged away from counts as its dock.
   */
  dockedAt?: (area: { width: number; height: number }, panel: { width: number }) => PanelPosition;
  /**
   * The area the panel moves in; by default the element it is positioned in
   * (its offset parent). A panel that sits deeper - the section panel hangs on
   * its button in the camera bar - names the editor area here. Its position is
   * then kept in the area's terms and turned into its own offset parent's.
   */
  area?: (panel: HTMLElement) => HTMLElement | null;
  /**
   * Where a press does not start a move. By default every control in the title bar keeps its own clicks; a handle that
   * is a button itself (the camera bar's, which also folds the bar away) names only the other controls here and tells
   * a click from a drag by how far the pointer went.
   */
  handleIgnores?: string;
  /**
   * How far the pointer may go, in pixels, before a press on the handle becomes a move. A handle that is a button itself
   * names the slop it still takes as a click: the camera bar's fold button folded on a press that wandered a few pixels
   * while the bar also moved and kept that spot (Antigravity, 04.12.2026). By default any movement is a move.
   */
  dragSlop?: number;
  /** The whole panel stays inside the area, not only its title bar - for a bar of buttons, where a hidden button is lost. */
  keepInside?: boolean;
  /**
   * A bar lying over the top of the area that the panel's top stays below. The shape library hangs from the toolbar
   * and moves in the whole editor: dragged up past the toolbar, its title bar slipped under it and could not be
   * grabbed again, and the remembered spot brought it back there every time (#1418). A spot remembered up there is
   * pulled back below the bar when the panel opens.
   */
  below?: (panel: HTMLElement) => HTMLElement | null;
  /**
   * The panel's usual spot, where the stylesheet hangs it, is pulled into the area when it runs past the edge, without
   * being remembered. The shape library hangs from the Shapes group, which can stand at the right end of the ribbon
   * (#1550); from there it ran off the window.
   */
  fitUsualSpot?: boolean;
  /**
   * How much of the panel, in its own pixels, stays in the area when it is dragged down or opens at a remembered spot
   * low in the area; by default its title bar. A tool panel keeps its buttons and a few rows in view too: dragged far
   * down it shrank to its title bar, and the next tool opened there as a strip of one line (Discussion #2158).
   */
  keptHeight?: (panel: HTMLElement) => number;
  /**
   * A moved panel is put back inside also when the panel itself or what it hangs in changes size: the favourites bar
   * ran out of the view when the controls were made larger and when it unfolded near an edge (Discussion #2327), and so
   * did the properties, moved on a phone held sideways and opened upright. The area's own size is watched for every
   * panel. Not for a panel with `keptHeight`, which would stay as low as its shortest content once let it.
   */
  watchSize?: boolean;
};

/** Where the panel stands in its area, and what that means for its own offset parent. */
type Placement = { position: PanelPosition; origin: PanelPosition; scale: number; areaHeight: number; keptHeight: number };

/**
 * Sent on the window after a panel was dragged, dropped, docked or put somewhere, once the page shows it there. A
 * panel that hangs inside another one (the tape measure's buttons on the measure bar or the view bar) keeps its spot in
 * the area, but counts its left and top from the bar's corner: moving the bar carried it along, up past the area's
 * edge, where it was cut off and seemed gone (Discussion #2220). On this event it measures that corner again.
 */
export const PANEL_MOVED_EVENT = "layerling:panel-moved";

/**
 * Lets a docked panel be moved by its title bar, inside its area, and docked
 * again. Docked, the stylesheet places it; moved, it floats where it was
 * dropped. The spot is remembered in this browser under `storageKey`.
 * Dropping it near its dock (`dockedAt`) or double-clicking the title bar
 * docks it again. Spread `handleProps` on the title bar, put `panelRef` and
 * `style` on the panel.
 */
export function useMovablePanel<T extends HTMLElement = HTMLDivElement>(storageKey: string, { floatingStyle, dockedAt, area, handleIgnores = NOT_A_HANDLE, dragSlop = 0, keepInside = false, below, fitUsualSpot = false, keptHeight, watchSize = false }: MovablePanelOptions = {}) {
  const panelRef = useRef<T>(null);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const placementRef = useRef(placement);
  placementRef.current = placement;
  const dragRef = useRef<{ pointerId: number; heldBy: Element | null; startX: number; startY: number; left: number; top: number; moved?: boolean; to?: PanelPosition } | null>(null);
  /** The spot the panel was dragged away from, when it was docked. */
  const dockRef = useRef<PanelPosition | null>(null);
  const [dragging, setDragging] = useState(false);
  // Moved by the pointer in this drag: a click on the handle (to fold the panel) moves nothing.
  const [dragMoved, setDragMoved] = useState(false);
  const areaRef = useRef(area);
  areaRef.current = area;
  const belowRef = useRef(below);
  belowRef.current = below;
  const keptHeightRef = useRef(keptHeight);
  keptHeightRef.current = keptHeight;
  /**
   * Where the panel was put - remembered, dropped or moved to - before it was pulled into the window or below the bar.
   * A window or bar that changes size places it again from here, not from where the last change pushed it: the
   * toolbar grows for a moment while it fits itself again, and a panel pushed down under it then stayed down (#1525).
   */
  const wantedRef = useRef<PanelPosition | null>(null);
  /** Set when this panel was moved by hand or by `moveTo`: the panels inside it are told once the page shows it. */
  const announceRef = useRef(false);

  /**
   * The area, where the panel stands in it, and where the corner its own
   * left/top count from lies in it. It works the same for a panel placed
   * absolutely, fixed to the window (no offset parent: the window) or hung on
   * a button. Positions are screen pixels in the area; a panel inside a scaled
   * bar (the camera bar shrinks on flat windows) is converted by `scale`.
   */
  const measure = useCallback(() => {
    const panel = panelRef.current;
    if (!panel) return null;
    const parent = panel.offsetParent instanceof HTMLElement ? panel.offsetParent : null;
    const areaElement = areaRef.current?.(panel) ?? parent;
    if (!areaElement) return null;
    // Layout offsets, not the panel's own screen box: a panel opening with a
    // scale animation would otherwise be measured a few pixels off.
    const parentRect = parent?.getBoundingClientRect();
    const base = parent && parentRect
      ? { left: parentRect.left + parent.clientLeft, top: parentRect.top + parent.clientTop }
      : { left: 0, top: 0 };
    const computed = window.getComputedStyle(panel);
    // The panel's own CSS zoom (the shape library follows the toolbar size, #509) scales its lengths, its offsets
    // and its left and top alike: an offset of 10 lies 7.5 screen pixels from its parent at a zoom of 0.75.
    const ownZoom = Number.parseFloat(computed.zoom);
    const scale = (parent && parentRect && parent.offsetWidth > 0 ? parentRect.width / parent.offsetWidth || 1 : 1) * (Number.isFinite(ownZoom) && ownZoom > 0 ? ownZoom : 1);
    const areaRect = areaElement.getBoundingClientRect();
    // A fixed panel is measured by its screen box. The pinned shape library is fixed inside the workplane, which is a
    // size container: the browser names the workplane as its offset parent and gives an offset of 0, yet places it
    // from the window. Counted from the workplane, the remembered spot came out by the toolbar's height, and the
    // library opened under the toolbar, out of reach (#1525). It has no opening animation to throw the box off.
    const fixedBox = computed.position === "fixed" ? panel.getBoundingClientRect() : null;
    const current = fixedBox
      ? { left: fixedBox.left - (areaRect.left + areaElement.clientLeft), top: fixedBox.top - (areaRect.top + areaElement.clientTop) }
      : {
          left: base.left + panel.offsetLeft * scale - (areaRect.left + areaElement.clientLeft),
          top: base.top + panel.offsetTop * scale - (areaRect.top + areaElement.clientTop),
        };
    // Floating, the panel is placed absolutely: its left/top count from the offset parent's corner.
    // A panel the stylesheet only sets in the flow - the settings window is centred by its
    // container and is `position: relative` - stands somewhere else when docked, and taking that
    // spot for the corner pushed a remembered position off by that much each time it opened (#219).
    const placed = computed.position === "absolute" || computed.position === "fixed";
    const leftValue = placed ? Number.parseFloat(computed.left) : Number.NaN;
    const topValue = placed ? Number.parseFloat(computed.top) : Number.NaN;
    return {
      panel,
      area: areaElement,
      current,
      scale,
      origin: {
        left: current.left - (Number.isFinite(leftValue) ? leftValue : panel.offsetLeft) * scale,
        top: current.top - (Number.isFinite(topValue) ? topValue : panel.offsetTop) * scale,
      },
    };
  }, []);

  const place = useCallback((next: PanelPosition, screenWidth?: number) => {
    const measured = measure();
    if (!measured) return null;
    const { panel, area: areaElement, origin, scale } = measured;
    const bar = belowRef.current?.(panel);
    const minTop = bar ? bar.getBoundingClientRect().bottom - (areaElement.getBoundingClientRect().top + areaElement.clientTop) : 0;
    // A panel that is shorter than what it keeps in view stays inside whole. Its height never drops below what it keeps,
    // as the max-height below follows that, so measuring it while it is dragged lower does not shrink the amount.
    const height = panel.getBoundingClientRect().height;
    const keepsMore = keptHeightRef.current;
    // Never more than the area has below the bar, though: on a low area (a phone held sideways, a strongly zoomed page)
    // the panel would otherwise grow taller than the area and its buttons would lie below the cut.
    const room = Math.max(PANEL_GRAB_HEIGHT, areaElement.clientHeight - minTop);
    const kept = keepInside ? height : keepsMore ? Math.max(PANEL_GRAB_HEIGHT, Math.min(height, keepsMore(panel) * scale, room)) : PANEL_GRAB_HEIGHT;
    const position = clampPanelPosition(next, { width: screenWidth ?? panel.offsetWidth * scale, height: kept }, { width: areaElement.clientWidth, height: areaElement.clientHeight }, minTop);
    return { position, origin, scale, areaHeight: areaElement.clientHeight, keptHeight: kept };
  }, [measure, keepInside]);

  const store = useCallback((next: PanelPosition | null) => {
    try {
      if (next) window.localStorage.setItem(storageKey, JSON.stringify(next));
      else window.localStorage.removeItem(storageKey);
    } catch {
      // Private windows and blocked storage: the panel still moves, it just is not remembered.
    }
  }, [storageKey]);

  // The remembered spot, read before the first paint so a panel that mounts often
  // (the inspector, with every selection) does not jump there visibly.
  useLayoutEffect(() => {
    let stored: PanelPosition | null = null;
    try {
      stored = parsePanelPosition(window.localStorage.getItem(storageKey));
    } catch {
      stored = null;
    }
    wantedRef.current = stored;
    if (stored) {
      setPlacement(place(stored));
      return;
    }
    if (!fitUsualSpot) return;
    const measured = measure();
    if (measured && measured.current.left + measured.panel.getBoundingClientRect().width > measured.area.clientWidth + 1) setPlacement(place(measured.current));
  }, [place, measure, storageKey, fitUsualSpot]);

  // A smaller window pulls the panel back in, and so does a bar above it that grows - the toolbar after a change of
  // the control size, or when its groups no longer fold - so the title bar stays below it (#1525).
  const placeAgain = useCallback(() => {
    const current = placementRef.current;
    if (!current) return;
    // While it is dragged it stands where the pointer takes it, not at the spot from before the drag.
    const next = place(dragRef.current?.to ?? wantedRef.current ?? current.position);
    // Out of sight there is nothing to measure (the editor behind the overview; an area it names itself has no size
    // then): the panel is placed again as soon as its area shows, and stays where it was put until then.
    if (!next || next.areaHeight <= 0) return;
    // A window dragged larger or smaller sends many of these; where nothing changed, the panel is not set again.
    if (
      next.position.left === current.position.left && next.position.top === current.position.top &&
      next.origin.left === current.origin.left && next.origin.top === current.origin.top && next.scale === current.scale &&
      next.areaHeight === current.areaHeight && next.keptHeight === current.keptHeight
    ) return;
    // Put back inside, a bar takes the panels that hang in it along: they are told, as after a drag.
    if (next.position.left !== current.position.left || next.position.top !== current.position.top) announceRef.current = true;
    setPlacement(next);
  }, [place]);
  // A remembered spot is measured while the stylesheet still docks the panel. Where the floating one is wider (the
  // properties on a phone), it is placed once more before the page is painted, or it stood out at the area's edge.
  const floats = placement !== null;
  useLayoutEffect(() => {
    if (floats && watchSize) placeAgain();
  }, [floats, watchSize, placeAgain]);
  useEffect(() => {
    window.addEventListener("resize", placeAgain);
    const panel = panelRef.current;
    const bar = panel ? belowRef.current?.(panel) : null;
    const watched = bar ? [bar] : [];
    // The view gets lower while the window keeps its size when the ribbon unfolds or grows, or the focus mode ends: every
    // panel standing low in it lay below its edge then, its title bar out of reach.
    const areaElement = panel ? areaRef.current?.(panel) ?? (panel.offsetParent instanceof HTMLElement ? panel.offsetParent : null) : null;
    if (areaElement) watched.push(areaElement);
    if (watchSize && panel) {
      watched.push(panel);
      // And what it hangs in: the view bar takes a second column a frame after the view got lower, and its button, which
      // the panel's left and top count from, stands elsewhere then. The panel is out of their flow: it changes no size there.
      for (let element = panel.parentElement; element && element !== areaElement && areaElement?.contains(element); element = element.parentElement) watched.push(element);
    }
    // A drag down shortens the panel; that is no change to put it back for, at the spot from before the drag.
    const onSize = () => {
      if (!dragRef.current) placeAgain();
    };
    const observer = watched.length > 0 && typeof ResizeObserver !== "undefined" ? new ResizeObserver(onSize) : null;
    watched.forEach((element) => observer?.observe(element));
    return () => {
      window.removeEventListener("resize", placeAgain);
      observer?.disconnect();
    };
  }, [placeAgain, watchSize]);

  // This panel moved: tell the others, after the page has laid it out at its new spot.
  useLayoutEffect(() => {
    if (!announceRef.current) return;
    announceRef.current = false;
    window.dispatchEvent(new CustomEvent(PANEL_MOVED_EVENT, { detail: panelRef.current }));
  }, [placement]);

  // Another panel moved: a panel of this one's that floats measures the corner its left and top count from again, and
  // stays where it was put in the area.
  useEffect(() => {
    const onPanelMoved = (event: Event) => {
      const current = placementRef.current;
      const panel = panelRef.current;
      if (!current || !panel || (event as CustomEvent).detail === panel) return;
      const next = place(wantedRef.current ?? current.position);
      if (!next) return;
      if (next.origin.left === current.origin.left && next.origin.top === current.origin.top && next.scale === current.scale) return;
      setPlacement(next);
    };
    window.addEventListener(PANEL_MOVED_EVENT, onPanelMoved);
    return () => window.removeEventListener(PANEL_MOVED_EVENT, onPanelMoved);
  }, [place]);

  /**
   * Where the panel stands in its area right now, in screen pixels, and the scale between its own pixels and the
   * screen's - for a panel that is pulled larger from its left edge and has to move with it.
   */
  const currentPosition = useCallback(() => {
    const measured = measure();
    return measured ? { ...measured.current, scale: measured.scale } : null;
  }, [measure]);

  /** Puts the panel at `next` as if it had been dragged there; `screenWidth` is the width it is about to have. */
  const moveTo = useCallback((next: PanelPosition, screenWidth?: number) => {
    const placed = place(next, screenWidth);
    if (placed) {
      wantedRef.current = placed.position;
      announceRef.current = true;
      setPlacement(placed);
    }
    return placed?.position ?? null;
  }, [place]);

  /** Keeps where the panel stands now, after a move that was not a drag of the title bar. */
  const keepPosition = useCallback(() => {
    const position = placementRef.current?.position;
    if (position) store(position);
  }, [store]);

  const onPointerDown = useCallback((event: PointerEvent<HTMLElement>) => {
    const measured = measure();
    if (event.button !== 0 || !measured || dragHeldByAnotherPointer(dragRef.current, event.pointerId)) return;
    if (event.target instanceof Element && event.target.closest(handleIgnores)) return;
    event.preventDefault();
    capturePointer(event.currentTarget, event.pointerId);
    const { left, top } = measured.current;
    if (!placementRef.current) {
      dockRef.current = { left, top };
      // A remembered spot that was not used (the panel opened out of sight) is none to go back to during the drag.
      wantedRef.current = null;
    }
    dragRef.current = { pointerId: event.pointerId, heldBy: event.currentTarget, startX: event.clientX, startY: event.clientY, left, top };
    setDragging(true);
  }, [measure, handleIgnores]);

  const onPointerMove = useCallback((event: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) <= dragSlop) return;
      drag.moved = true;
      setDragMoved(true);
    }
    announceRef.current = true;
    drag.to = { left: drag.left + event.clientX - drag.startX, top: drag.top + event.clientY - drag.startY };
    setPlacement(place(drag.to));
  }, [place, dragSlop]);

  const endDrag = useCallback((event: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDragging(false);
    setDragMoved(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    // A click moved nothing: where the panel stands (perhaps put there by the page, not the user) is not kept as chosen.
    if (!drag.moved) return;
    const measured = measure();
    // The drag also ends when the panel or the whole editor is hidden: nothing can be measured then.
    const shown = measured !== null && measured.area.clientWidth > 0 && measured.area.clientHeight > 0 && measured.panel.offsetWidth > 0;
    // From where the pointer took it, not from what is drawn: let go of in the same frame, the last move is not drawn yet.
    const dropped = (shown && drag.to ? place(drag.to) : placementRef.current)?.position;
    if (!dropped) return;
    const dock = shown && dockedAt
      ? dockedAt({ width: measured.area.clientWidth, height: measured.area.clientHeight }, { width: measured.panel.offsetWidth * measured.scale })
      : dockRef.current;
    if (dock && isNearDock(dropped, dock)) {
      wantedRef.current = null;
      announceRef.current = true;
      setPlacement(null);
      store(null);
      return;
    }
    wantedRef.current = dropped;
    store(dropped);
  }, [dockedAt, measure, place, store]);

  const onDoubleClick = useCallback((event: MouseEvent<HTMLElement>) => {
    if (event.target instanceof Element && event.target.closest(handleIgnores)) return;
    wantedRef.current = null;
    announceRef.current = placementRef.current !== null;
    setPlacement(null);
    store(null);
  }, [store, handleIgnores]);

  /** Back to where the stylesheet puts the panel, keeping what is remembered (a pull the panel's owner made for now). */
  const release = useCallback(() => {
    wantedRef.current = null;
    announceRef.current = placementRef.current !== null;
    setPlacement(null);
  }, []);

  const style: CSSProperties | undefined = placement
    ? {
        ...floatingStyle,
        left: (placement.position.left - placement.origin.left) / placement.scale,
        top: (placement.position.top - placement.origin.top) / placement.scale,
        // Down to the area's lower edge, but never less than what stays inside it: the title bar, or more (`keptHeight`).
        ...(keepInside ? {} : { maxHeight: Math.max(placement.keptHeight, placement.areaHeight - placement.position.top - 32) / placement.scale }),
      }
    : undefined;

  return {
    panelRef,
    style,
    /** True once the panel has been moved away from where the stylesheet puts it. */
    moved: placement !== null,
    dragging,
    /** True while a drag has really moved the panel. */
    dragMoved,
    currentPosition,
    /** Puts a moved panel back inside its area, from the spot it was put at: for a panel that changed its size itself. */
    placeAgain,
    moveTo,
    release,
    keepPosition,
    handleProps: { onPointerDown, onPointerMove, onPointerUp: endDrag, onPointerCancel: endDrag, onLostPointerCapture: endDrag, onDoubleClick },
  };
}
